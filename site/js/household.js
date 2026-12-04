// Quem vai: 1 pessoa, casal ou família/grupo. Funções puras, testadas em tests/household.test.mjs.
import { householdFactor, parseNum } from './calc.js';

const num = v => { const x = parseNum(v); return x === null ? null : x; };
export const MANUAL = '#manual';
export const NONE = '';

export const EXAMPLE = {
  people: [
    { id: 'p1', name: 'Pessoa 1', incomeBR: 4200, jobs: {}, manual: {} },
    { id: 'p2', name: 'Pessoa 2', incomeBR: 3300, jobs: {}, manual: {} },
  ],
  expensesBR: 5400,
  debtMonthly: 0,
  debtEnd: '',
  pets: 0,
  saved: 0,
};

export function normalize(h) {
  const src = h && Array.isArray(h.people) && h.people.length ? h : EXAMPLE;
  const people = src.people.map((p, i) => ({
    id: String(p.id || `p${i + 1}`),
    name: String(p.name ?? `Pessoa ${i + 1}`),
    incomeBR: num(p.incomeBR) ?? 0,
    jobs: p.jobs && typeof p.jobs === 'object' ? { ...p.jobs } : {},
    manual: p.manual && typeof p.manual === 'object' ? { ...p.manual } : {},
  }));
  return {
    people,
    expensesBR: num(src.expensesBR) ?? 0,
    debtMonthly: num(src.debtMonthly) ?? 0,
    debtEnd: typeof src.debtEnd === 'string' ? src.debtEnd : '',
    pets: Math.max(0, Math.round(num(src.pets) ?? 0)),
    saved: num(src.saved) ?? 0,
    isExample: !(h && Array.isArray(h.people) && h.people.length),
  };
}

export const label = h => (h.people.length === 1 ? '1 pessoa' : `${h.people.length} pessoas`);

export function addPerson(h) {
  const ids = new Set(h.people.map(p => p.id));
  let i = h.people.length + 1;
  while (ids.has(`p${i}`)) i++;
  return { ...h, people: [...h.people, { id: `p${i}`, name: `Pessoa ${h.people.length + 1}`, incomeBR: 0, jobs: {}, manual: {} }] };
}
export function removePerson(h, id) {
  if (h.people.length <= 1) return h;
  return { ...h, people: h.people.filter(p => p.id !== id) };
}

// Sobra mensal no Brasil hoje (com dívidas) e depois que as dívidas acabam.
export function savingsBR(h) {
  const income = h.people.reduce((a, p) => a + (p.incomeBR || 0), 0);
  const after = income - (h.expensesBR || 0);
  return { income, now: after - (h.debtMonthly || 0), after };
}

// Cargo padrão para quem ainda não escolheu: o primeiro de nível "entrada" da pesquisa.
export function defaultRole(country) {
  const roles = country.jobs?.roles || [];
  return roles.find(r => r.level === 'entrada' && r.net_month) || roles.find(r => r.net_month) || null;
}

// Renda líquida de cada pessoa no país (moeda local).
export function jobsAbroad(country, h) {
  const roles = country.jobs?.roles || [];
  return h.people.map(p => {
    const pick = p.jobs?.[country.code];
    if (pick === NONE) return { person: p, role: null, net: 0, how: 'none' };
    if (pick === MANUAL) return { person: p, role: null, net: num(p.manual?.[country.code]) ?? 0, how: 'manual' };
    const role = roles.find(r => r.role === pick) || defaultRole(country);
    return { person: p, role, net: num(role?.net_month) ?? 0, how: pick ? 'chosen' : 'default' };
  });
}

// Custo de vida mensal no país: aluguel (1 quarto até 2 pessoas, 2 quartos a partir de 3) + gastos ajustados
// pelo tamanho da família (a pesquisa levantou os gastos para 2 pessoas).
export function livingAbroad(country, h, { city: cityName, rentKey } = {}) {
  const city = (country.cities || []).find(c => c.name === cityName) || country.cities?.[0] || null;
  const n = h.people.length;
  const key = rentKey || (n <= 2 ? 'rent_1br' : 'rent_2br');
  const rent = num(city?.[key]) ?? num(city?.rent_1br);
  const base = num(city?.living_couple_ex_rent);
  const living = base === null ? null : base * householdFactor(n);
  const cost = rent !== null && living !== null ? rent + living : null;
  return { city, rentKey: key, rent, living, cost, currency: city?.currency || country.currency };
}

export function scenarioAbroad(country, h, opts = {}) {
  const jobs = jobsAbroad(country, h);
  const income = jobs.reduce((a, j) => a + j.net, 0);
  const lv = livingAbroad(country, h, opts);
  const surplus = lv.cost !== null ? income - lv.cost : null;
  return { ...lv, jobs, income, surplus };
}
