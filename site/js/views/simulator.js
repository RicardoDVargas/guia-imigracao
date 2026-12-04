import { esc, money, src } from '../ui.js';
import { moveCost, simulateSavings, parseNum } from '../calc.js';
import { savingsBR } from '../household.js';
import { FIT } from './shared.js';
import { renderHousehold, mountHousehold, getHousehold } from './household-ui.js';

const n = parseNum;
let ro; // um único ResizeObserver por vez, mesmo navegando entre páginas
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const ymLabel = ym => { if (!ym) return '—'; const [y, m] = ym.split('-'); return `${MES[Number(m) - 1]}/${y}`; };
const rng = (a, b) => (Math.round(a) === Math.round(b) ? money(a) : `${money(a)} – ${money(b).replace('R$ ', '')}`);
const PER = { pessoa: 'por pessoa', um: 'uma pessoa', titular: 'titular', familia: 'por família', casal: 'por família', gato: 'por gato' };

export function render(ctx) {
  const s = ctx.state.profile?.sim || {};
  const h = getHousehold(ctx);
  const sel = s.country && ctx.data.byCode[s.country] ? s.country : 'es';
  const opts = ctx.data.countries.map(c => `<option value="${esc(c.code)}" ${sel === c.code ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  const f = (id, label, val, extra = '') => `<div><label for="${id}">${label}</label><input id="${id}" name="${id}" value="${esc(val)}" ${extra}></div>`;
  return `
  <h1>Quanto custa a mudança e quando dá para embarcar</h1>
  <p class="lede">Escolha o destino e a rota de visto. O simulador soma tudo o que a pesquisa levantou — documentos, vistos, passagens, os gatos (se você levar), a chegada e a comprovação financeira — para ${esc(h.people.length === 1 ? '1 pessoa' : `${h.people.length} pessoas`)}, e mostra em que mês a poupança alcança esse valor.</p>
  <div id="top" aria-live="polite"></div>
  <div class="simforms">
    <form id="sim" class="card" style="margin-bottom:16px">
      <h2 style="margin-top:0">Destino</h2>
      <div class="form-grid">
        <div><label for="country">País</label><select id="country" name="country">${opts}</select></div>
        <div style="grid-column:span 2"><label for="route">Rota de visto</label><select id="route" name="route"></select></div>
        ${h.people.length > 1 ? `<div><label for="scenario">Como vão</label><select id="scenario" name="scenario"><option value="juntos">Todos juntos</option><option value="separados" ${s.scenario === 'separados' ? 'selected' : ''}>Uma pessoa vai antes</option></select></div>` : '<input type="hidden" id="scenario" name="scenario" value="juntos">'}
        <div><label for="goalKind">Meta</label><select id="goalKind" name="goalKind"><option value="max">Valor alto (mais seguro)</option><option value="min" ${s.goalKind === 'min' ? 'selected' : ''}>Valor baixo</option></select></div>
        ${f('yieldPct', 'Rendimento da poupança (% ao ano)', s.yieldPct ?? 0, 'inputmode="decimal"')}
        ${f('assets', 'Venda de bens na saída (R$)', s.assets ?? '', 'inputmode="decimal" placeholder="carro, móveis…"')}
        ${f('assetsYm', 'Mês da venda', s.assetsYm ?? '', 'type="month"')}
      </div>
    </form>
    ${renderHousehold(ctx, { mode: 'br' })}
    <div id="mini" class="mini" aria-hidden="true"></div>
  </div>
  <div id="out"></div>`;
}

export function mount(root, ctx) {
  const form = root.querySelector('#sim'), out = root.querySelector('#out'), $ = id => form.elements[id];
  const saved = ctx.state.profile?.sim || {};
  const fillRoutes = keep => {
    const c = ctx.data.byCode[$('country').value];
    const pick = keep && saved.route && c?.visa_routes?.some(r => r.id === saved.route) ? saved.route : (c?.visa_routes || []).find(r => r.fit === 'alta')?.id;
    $('route').innerHTML = (c?.visa_routes || []).map(r => `<option value="${esc(r.id)}" ${pick === r.id ? 'selected' : ''}>${esc(r.name)} · ${esc(FIT[r.fit] || '')}</option>`).join('');
  };
  ro?.disconnect();

  const compute = (h = getHousehold(ctx)) => {
    const c = ctx.data.byCode[$('country').value];
    if (!c) { out.textContent = 'Sem dados.'; return; }
    const route = c.visa_routes.find(r => r.id === $('route').value);
    const split = $('scenario').value === 'separados' && h.people.length > 1;
    const mc = moveCost(c, $('route').value, { scenario: split ? 'separados' : 'juntos', people: h.people.length, pets: h.pets }, ctx.fx);
    const goal = $('goalKind').value === 'min' ? mc.firstStageMin : mc.firstStageMax;
    const fromYm = thisMonth();
    const extras = n($('assets').value) ? [{ ym: $('assetsYm').value || fromYm, amount: n($('assets').value) }] : [];
    const sv = savingsBR(h);
    const hasDebt = h.debtMonthly > 0 && h.debtEnd;
    const sim = simulateSavings({ start: h.saved, monthlyNow: hasDebt ? sv.now : sv.after, monthlyAfterDebt: sv.after, debtEndYm: hasDebt ? h.debtEnd : null, extras, goal, fromYm, yieldPctYear: n($('yieldPct').value) ?? 0, maxMonths: 180 });
    const groups = {};
    for (const it of mc.items) (groups[it.group] ||= []).push(it);
    const who = h.people.length === 1 ? '1 pessoa' : `${h.people.length} pessoas`;
    root.querySelector('#top').innerHTML = `
      <div class="board sim" style="margin:8px 0 16px">
        <div class="head"><span>Destino e rota</span><span>Meta (${esc(who)}${h.pets ? ` + ${h.pets} ${h.pets === 1 ? 'gato' : 'gatos'}` : ''})</span><span>Embarque previsto</span></div>
        <div class="row">
          <span data-l="Destino e rota"><span class="dest">${esc(c.name)}</span><br><span class="route">${esc(route?.name || '')}</span></span>
          <span class="dest big" data-l="Meta (${esc(who)})">${money(goal)}</span>
          <span data-l="Embarque previsto" class="st big ${sim.reachedYm ? 'alta' : 'baixa'}"><i></i>${sim.reachedYm ? ymLabel(sim.reachedYm) : 'Não chega em 15 anos'}</span>
        </div>
        <div class="foot">Custo total ${rng(mc.totalMin, mc.totalMax)}${split ? ` · para a primeira pessoa ir: ${rng(mc.firstStageMin, mc.firstStageMax)}` : ''} · guardando ${money(hasDebt ? sv.now : sv.after)}/mês${hasDebt ? ` até ${ymLabel(h.debtEnd)} e ${money(sv.after)}/mês depois` : ''}.</div>
      </div>
      ${sv.after <= 0 ? '<div class="note"><b>Com esses números não sobra dinheiro no mês.</b> Ajuste rendas e gastos em “Quem vai” para ver quando dá para embarcar.</div>' : ''}
      <div class="card" style="margin-bottom:18px"><h2 style="margin-top:0">${sim.reachedYm ? `A poupança chega à meta em ${ymLabel(sim.reachedYm)}` : 'A poupança ainda não chega à meta'}</h2><div class="fig"><svg id="chart" role="img" aria-label="Poupança acumulada mês a mês e a linha da meta"></svg></div></div>`;
    root.querySelector('#mini').innerHTML = `Meta ${money(goal)} · ${sim.reachedYm ? `embarque em <b>${ymLabel(sim.reachedYm)}</b>` : '<b>não chega em 15 anos</b>'}`;
    out.innerHTML = `
      <h2>Custos detalhados para ${esc(who)}</h2>
      ${mc.missing.length ? `<div class="note">Sem câmbio para: ${esc(mc.missing.join(', '))}. Confira o câmbio em Poder de compra.</div>` : ''}
      ${Object.entries(groups).map(([g, items]) => `<h3>${esc(g)}</h3><div class="scroll"><table class="stack"><thead><tr><th>Item</th><th class="n">Conta</th><th class="n">Valor (R$)</th></tr></thead><tbody>
        ${items.map(i => `<tr><td>${esc(i.item)}${i.alt ? ' <span class="pill">alternativa</span>' : ''} ${src(c.code, i.source_ids)}${i.notes ? `<br><span class="small muted">${esc(i.notes)}</span>` : ''}</td><td class="n">${i.reserve && (i.per === 'familia' || i.per === 'casal') ? `ajustado × ${esc(i.qty.toLocaleString('pt-BR'))}` : `${esc(i.qty.toLocaleString('pt-BR'))} · ${esc(PER[i.per] || i.per)}`}</td><td class="n">${rng(i.brlMin, i.brlMax)}</td></tr>`).join('')}
        </tbody>${items.some(i => i.alt || i.reserve) ? '' : `<tfoot><tr><td>Subtotal</td><td></td><td class="n">${rng(items.reduce((a, i) => a + i.brlMin, 0), items.reduce((a, i) => a + i.brlMax, 0))}</td></tr></tfoot>`}</table></div>`).join('')}
      <div class="note"><b>Reserva para os primeiros meses:</b> ${rng(mc.reserveMin, mc.reserveMax)}. ${mc.proof ? `É o maior valor entre a comprovação financeira do visto (${money(mc.proof)}) e o custo de vida dos primeiros meses sem salário — é o mesmo dinheiro, então não somamos os dois.` : 'Custo de vida dos primeiros meses sem salário.'} Os gastos de vida foram pesquisados para 2 pessoas e ajustados para ${esc(who)} (escala da OCDE: 1ª pessoa 1, cada pessoa a mais 0,5). Itens “alternativa” são opções entre si: o valor baixo usa a mais barata e o alto, a mais cara.</div>
      <p class="small muted">Valores em moeda estrangeira convertidos pelo câmbio de ${esc(ctx.data.fx.date || '—')} (editável em Poder de compra).</p>`;
    const svg = root.querySelector('#chart');
    ro?.disconnect();
    const draw = () => {
      if (!svg.isConnected) { ro?.disconnect(); return; }
      const W = svg.clientWidth, H = svg.clientHeight, pad = { l: W < 520 ? 44 : 64, r: 14, t: 20, b: 30 };
      const pts = sim.months;
      const end = Math.min(pts.length, sim.reachedYm ? pts.findIndex(p => p.ym === sim.reachedYm) + 13 : pts.length);
      const max = Math.max(goal || 0, ...pts.slice(0, end).map(p => p.balance)) * 1.08 || 1;
      const xs = i => pad.l + (i / Math.max(1, end - 1)) * (W - pad.l - pad.r), ys = v => H - pad.b - (Math.max(0, v) / max) * (H - pad.t - pad.b);
      const line = pts.slice(0, end).map((p, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)},${ys(p.balance).toFixed(1)}`).join('');
      const area = `${line}L${xs(end - 1).toFixed(1)},${H - pad.b}L${pad.l},${H - pad.b}Z`;
      const tick = v => (W < 520 ? `${Math.round(v / 1000)} mil` : money(v).replace('R$ ', ''));
      const ticks = [0, 0.5, 1].map(f => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${ys(max * f)}" y2="${ys(max * f)}" stroke="var(--line)"/><text x="${pad.l - 8}" y="${ys(max * f) + 4}" text-anchor="end" font-size="13" fill="var(--muted)">${tick(max * f)}</text>`).join('');
      const step = end > 96 ? 2 : 1;
      const yrs = pts.slice(0, end).map((p, i) => (p.ym.endsWith('-01') && Number(p.ym.slice(0, 4)) % step === 0 ? `<text x="${xs(i)}" y="${H - 8}" font-size="13" text-anchor="middle" fill="var(--muted)">${p.ym.slice(0, 4)}</text>` : '')).join('');
      const ri = sim.reachedYm ? pts.findIndex(p => p.ym === sim.reachedYm) : -1;
      const mark = ri >= 0 ? `<circle cx="${xs(ri)}" cy="${ys(goal)}" r="7" fill="var(--sign)" stroke="var(--ink)" stroke-width="2"/><text x="${Math.min(xs(ri), W - pad.r - 4)}" y="${ys(goal) - 14}" text-anchor="${xs(ri) > W - 120 ? 'end' : 'middle'}" font-size="14" font-weight="600" fill="var(--ink)">${ymLabel(sim.reachedYm)}</text>` : '';
      svg.innerHTML = `${ticks}${yrs}
        <path d="${area}" fill="var(--ink)" opacity=".9"/>
        <line x1="${pad.l}" x2="${W - pad.r}" y1="${ys(goal)}" y2="${ys(goal)}" stroke="var(--sign)" stroke-width="4"/>
        <text x="${pad.l + 8}" y="${ys(goal) - 8}" font-size="13" font-weight="600" fill="var(--ink)" paint-order="stroke" stroke="var(--bg)" stroke-width="4">meta ${money(goal)}</text>${mark}`;
    };
    ro = new ResizeObserver(draw); ro.observe(svg);
  };

  let t;
  form.addEventListener('input', e => {
    if (e.target.name === 'country') fillRoutes(false);
    compute();
    clearTimeout(t);
    t = setTimeout(() => ctx.save('profile', { ...(ctx.state.profile || {}), sim: Object.fromEntries(new FormData(form).entries()) }), 600);
  });
  form.addEventListener('submit', e => e.preventDefault());
  fillRoutes(true);
  mountHousehold(root, ctx, { onChange: compute });
  compute();
}
