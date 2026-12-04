// Funções puras de cálculo — sem DOM, testadas em tests/calc.test.mjs.

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const round1 = v => Math.round(v * 10) / 10;

export function toBRL(amount, currency, fx) {
  const a = num(amount);
  if (a === null) return null;
  if (currency === 'BRL') return a;
  const r = num(fx?.rates?.[currency]);
  return r && r > 0 ? a * r : null;
}

export function monthsToBuy(price, monthlySurplus) {
  const p = num(price), s = num(monthlySurplus);
  if (!p || p <= 0 || !s || s <= 0) return null;
  return round1(p / s);
}

// Meses para quitar um empréstimo L pagando P por mês a juros mensais r. null se nunca.
function payoffMonths(L, r, P) {
  if (L <= 0) return 0;
  if (r === 0) return L / P;
  if (P <= L * r) return null;
  return -Math.log(1 - (r * L) / P) / Math.log(1 + r);
}

export function homeYears({ price, downPct, ratePct, years, monthlySurplus, payAllSurplus = false }) {
  const p = num(price), s = num(monthlySurplus), d = num(downPct) ?? 0, y = num(years), rp = num(ratePct) ?? 0;
  if (!p || p <= 0 || !s || s <= 0 || !y || y <= 0) return null;
  const down = (p * d) / 100;
  const loan = p - down;
  const r = rp / 100 / 12;
  const n = y * 12;
  const installment = r === 0 ? loan / n : (loan * r) / (1 - Math.pow(1 + r, -n));
  const downMonths = round1(down / s);
  let payoff;
  if (payAllSurplus) payoff = payoffMonths(loan, r, s);
  else payoff = installment <= s ? n : null;
  return {
    downMonths,
    installment,
    fits: installment <= s,
    cashYears: round1(p / s / 12),
    yearsTotal: payoff === null ? null : round1(downMonths / 12 + payoff / 12),
  };
}

export function rankCountries(countries, weights) {
  const keys = Object.keys(weights || {}).filter(k => (num(weights[k]) ?? 0) > 0);
  const byName = (a, b) => a.name.localeCompare(b.name, 'pt');
  if (!keys.length) return countries.map(c => ({ code: c.code, name: c.name, score: null })).sort(byName);
  return countries.map(c => {
    let sum = 0, w = 0;
    for (const k of keys) {
      const v = num(c.scores?.[k]?.value);
      if (v === null) continue;
      sum += v * weights[k]; w += weights[k];
    }
    return { code: c.code, name: c.name, score: w ? round1(sum / w) : null };
  }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || byName(a, b));
}

export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

export function simulateSavings({ start = 0, monthlyNow = 0, monthlyAfterDebt, debtEndYm = null, extras = [], goal, fromYm, yieldPctYear = 0, maxMonths = 120 }) {
  const after = num(monthlyAfterDebt) ?? num(monthlyNow) ?? 0;
  const r = (num(yieldPctYear) ?? 0) / 100 / 12;
  let bal = num(start) ?? 0, reachedYm = null;
  const months = [];
  for (let i = 0; i < maxMonths; i++) {
    const ym = addMonths(fromYm, i);
    bal = bal * (1 + r) + (debtEndYm && ym > debtEndYm ? after : (num(monthlyNow) ?? 0));
    for (const e of extras) if (e.ym === ym) bal += num(e.amount) ?? 0;
    months.push({ ym, balance: Math.round(bal) });
    if (reachedYm === null && num(goal) !== null && bal >= goal) reachedYm = ym;
  }
  return { months, reachedYm };
}

// Escala de consumo da OCDE modificada: 1º adulto 1, cada pessoa a mais 0,5. Os custos de vida da pesquisa
// foram levantados para 2 pessoas (1,5), então o fator para n pessoas é (1 + 0,5·(n−1)) / 1,5.
export function householdFactor(n) {
  const k = Math.max(1, Math.round(num(n) ?? 1));
  return (1 + 0.5 * (k - 1)) / 1.5;
}

// Regras: per "pessoa" × nº de pessoas; "um"/"titular" × 1 (só uma pessoa); "familia" (ou o antigo "casal") × 1;
// "gato" × nº de animais. alt: itens alternativos — o mínimo usa o mais barato do grupo, o máximo o mais caro.
// routes: item só entra nas rotas listadas. pets: item que só existe por causa dos animais (sai com 0 animais).
// reserve: dinheiro de sobrevivência; se for "familia", foi pesado para 2 pessoas e é ajustado por householdFactor.
// O simulador conta o maior entre (soma das reservas) e a comprovação financeira — é o mesmo dinheiro.
// proof_of_funds: per "pessoa" (× n) ou "titular" (valor + extra_per_person por pessoa a mais).
export function moveCost(country, routeId, { scenario = 'juntos', people = 2, pets, cats } = {}, fx) {
  const n = Math.max(1, Math.round(num(people) ?? 2));
  const np = Math.max(0, Math.round(num(pets ?? cats) ?? 0));
  const split = scenario === 'separados' && n > 1;
  const route = (country.visa_routes || []).find(r => r.id === routeId);
  const raw = [
    ...(country.costs?.pre_departure || []).map(x => ({ ...x, group: 'Antes de ir' })),
    ...(route?.costs || []).map(x => ({ ...x, min: x.min ?? x.amount, max: x.max ?? x.amount, group: 'Visto e estudo' })),
    ...(country.costs?.arrival || []).map(x => ({ ...x, group: 'Chegada' })),
  ].filter(x => (!Array.isArray(x.routes) || !x.routes.length || x.routes.includes(routeId)) && !(x.pets && !(np > 0)));

  const items = [], missing = [];
  const fixed = { min: 0, max: 0, fmin: 0, fmax: 0 };
  const alts = new Map();
  const res = { min: 0, max: 0, fmin: 0, fmax: 0 };
  for (const x of raw) {
    const per = x.per || 'familia';
    const shared = per === 'familia' || per === 'casal';
    let qty = per === 'gato' ? np : per === 'pessoa' ? n : 1;
    let firstQty = split ? (per === 'gato' ? 0 : per === 'pessoa' ? 1 : qty) : qty;
    if (x.reserve && shared) { qty = householdFactor(n); firstQty = split ? householdFactor(1) : qty; }
    const lo = toBRL(num(x.min) ?? num(x.max), x.currency, fx);
    const hi = toBRL(num(x.max) ?? num(x.min), x.currency, fx);
    if (lo === null || hi === null) { missing.push(x.item); continue; }
    const it = { item: x.item, group: x.reserve ? 'Reserva para os primeiros meses' : x.group, per, qty: Math.round(qty * 100) / 100, brlMin: lo * qty, brlMax: hi * qty, currency: x.currency, notes: x.notes, source_ids: x.source_ids || [], alt: x.alt || null, reserve: !!x.reserve };
    items.push(it);
    const v = { min: lo * qty, max: hi * qty, fmin: lo * firstQty, fmax: hi * firstQty };
    if (x.reserve) for (const k in res) res[k] += v[k];
    else if (x.alt) { const g = alts.get(x.alt) || { min: Infinity, max: -Infinity, fmin: Infinity, fmax: -Infinity }; g.min = Math.min(g.min, v.min); g.max = Math.max(g.max, v.max); g.fmin = Math.min(g.fmin, v.fmin); g.fmax = Math.max(g.fmax, v.fmax); alts.set(x.alt, g); }
    else for (const k in fixed) fixed[k] += v[k];
  }
  for (const g of alts.values()) for (const k in fixed) fixed[k] += g[k];

  const pf = route?.proof_of_funds || country.costs?.proof_of_funds;
  let proof = null;
  if (pf && (num(pf.amount) || num(pf.extra_per_person))) {
    const b = toBRL(num(pf.amount) ?? 0, pf.currency, fx), e = toBRL(num(pf.extra_per_person) ?? 0, pf.currency, fx);
    if (b === null || e === null) missing.push('Comprovação financeira');
    else {
      const per = pf.per || 'titular';
      const total = per === 'pessoa' ? b * n : per === 'titular' || per === 'um' ? b + e * (n - 1) : b;
      proof = { total, first: split ? b : total };
    }
  }
  const reserveMin = Math.max(res.min, proof?.total ?? 0), reserveMax = Math.max(res.max, proof?.total ?? 0);
  const firstResMin = Math.max(res.fmin, proof?.first ?? 0), firstResMax = Math.max(res.fmax, proof?.first ?? 0);
  return {
    items, missing, proof: proof?.total ?? null, people: n, pets: np,
    reserveMin, reserveMax,
    totalMin: fixed.min + reserveMin, totalMax: fixed.max + reserveMax,
    firstStageMin: fixed.fmin + firstResMin, firstStageMax: fixed.fmax + firstResMax,
  };
}

// Lê número digitado no formato brasileiro ("1.500,50") ou simples ("1500.5"). null se vazio/inválido.
export function parseNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v ?? '').replace(/[^\d.,-]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const x = Number(s);
  return Number.isFinite(x) ? x : null;
}
