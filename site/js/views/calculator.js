import { esc, money, months, years } from '../ui.js';
import { toBRL, monthsToBuy, homeYears, parseNum } from '../calc.js';
import { savingsBR, scenarioAbroad } from '../household.js';
import { powerFor } from './shared.js';
import { renderHousehold, mountHousehold, getHousehold } from './household-ui.js';

const n = parseNum;
const CUR = ['EUR', 'USD', 'CAD', 'NZD'];

export function render(ctx) {
  const p = ctx.state.profile || {};
  const code = p.country && ctx.data.byCode[p.country] ? p.country : 'pt';
  const c = ctx.data.byCode[code];
  const opts = ctx.data.countries.map(x => `<option value="${esc(x.code)}" ${x.code === code ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  const fxr = ctx.data.fx.rates || {};
  return `
  <h1>Poder de compra: quanto o seu trabalho rende lá fora</h1>
  <p class="lede">A sobra do mês (renda líquida menos moradia e gastos) e quanto tempo ela leva para comprar um carro, juntar a entrada de uma casa e pagar uma viagem — no Brasil de hoje e no país escolhido.</p>
  <div class="two" style="align-items:start">
    <div>
      <form class="card" id="calc" style="margin-bottom:16px">
        <div class="form-grid">
          <div><label for="country">País</label><select id="country" name="country">${opts}</select></div>
          <div><label for="city">Cidade</label><select id="city" name="city">${(c.cities || []).map(x => `<option ${x.name === p.city ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
          <div><label for="rentKey">Moradia</label><select id="rentKey" name="rentKey"><option value="">Automático (2 quartos a partir de 3 pessoas)</option><option value="rent_1br" ${p.rentKey === 'rent_1br' ? 'selected' : ''}>Apartamento 1 quarto</option><option value="rent_2br" ${p.rentKey === 'rent_2br' ? 'selected' : ''}>Apartamento 2 quartos</option></select></div>
        </div>
        <details><summary>Câmbio usado (${esc(ctx.data.fx.date || 'sem data')})</summary><div class="in form-grid">
          ${CUR.map(k => `<div><label for="fx-${k}">1 ${k} em R$</label><input id="fx-${k}" name="fx-${k}" inputmode="decimal" value="${esc(p.fx?.[k] ?? fxr[k] ?? '')}"></div>`).join('')}
          <div style="align-self:end"><button type="button" class="ghost" id="fxReset">Voltar ao câmbio do Banco Central</button></div>
        </div></details>
      </form>
      ${renderHousehold(ctx, { mode: 'br', country: c })}
    </div>
    <div class="card" id="out" aria-live="polite" style="position:sticky;top:12px"></div>
  </div>`;
}

export function mount(root, ctx) {
  const form = root.querySelector('#calc'), out = root.querySelector('#out');
  const $ = id => form.elements[id];
  const country = () => ctx.data.byCode[$('country').value];
  const fxNow = () => ({ rates: Object.fromEntries(CUR.map(k => [k, n($('fx-' + k).value)])) });

  const compute = (h = getHousehold(ctx)) => {
    const c = country();
    if (!c) { out.textContent = 'Sem dados do país.'; return; }
    const fx = fxNow();
    const b = ctx.data.special['brasil-base'] || {};
    const bpp = b.purchasing_power || {}, bm = bpp.mortgage || {};
    const br = savingsBR(h);
    const brSurplus = br.after;
    const brP = {
      carNew: monthsToBuy(bpp.car_new?.price, brSurplus), carUsed: monthsToBuy(bpp.car_used?.price, brSurplus),
      home: homeYears({ price: bpp.home?.price, downPct: bm.down_payment_pct, ratePct: bm.rate_pct, years: bm.max_years, monthlySurplus: brSurplus, payAllSurplus: true }),
      trip: bpp.travel?.[0],
    };
    const sc = scenarioAbroad(c, h, { city: $('city').value, rentKey: $('rentKey').value || undefined });
    const pw = powerFor(c, sc, fx);
    const cur = sc.currency, pp = c.purchasing_power || {};
    const sBRL = toBRL(sc.surplus, cur, fx);
    const row = (label, a, bb) => `<tr><td>${label}</td><td class="n">${a}</td><td class="n">${bb}</td></tr>`;
    const better = sBRL !== null && brSurplus > 0 ? sBRL / brSurplus : null;
    out.innerHTML = `
      <h2 style="margin-top:0">${better === null ? 'Resultado' : better >= 1 ? `Lá sobra ${better.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}× mais por mês` : 'No Brasil sobra mais por mês'}</h2>
      <div class="kpis"><div class="kpi"><b>${money(sBRL)}</b><span>sobra por mês em ${esc(c.name)} (${money(sc.surplus, cur)})</span></div>
      <div class="kpi"><b>${money(brSurplus)}</b><span>sobra por mês no Brasil, sem dívidas</span></div></div>
      <div class="scroll"><table class="stack"><thead><tr><th></th><th class="n">Brasil</th><th class="n">${esc(c.name)}</th></tr></thead><tbody>
        ${row('Renda líquida', money(br.income), `${money(sc.income, cur)}<br><span class="brl">≈ ${money(toBRL(sc.income, cur, fx))}</span>`)}
        ${row(`Moradia + gastos<br><span class="small muted">${esc(sc.city?.name || '')}, ${sc.rentKey === 'rent_2br' ? '2 quartos' : '1 quarto'}</span>`, money(h.expensesBR), `${money(sc.cost, cur)}<br><span class="brl">≈ ${money(toBRL(sc.cost, cur, fx))}</span>`)}
        ${row(`Carro novo<br><span class="small muted">${esc(bpp.car_new?.model || '')} × ${esc(pp.car_new?.model || '')}</span>`, months(brP.carNew), months(pw.carNew))}
        ${row(`Carro seminovo<br><span class="small muted">${esc(bpp.car_used?.model || '')} × ${esc(pp.car_used?.model || '')}</span>`, months(brP.carUsed), months(pw.carUsed))}
        ${row('Entrada da casa', months(brP.home?.downMonths), months(pw.home?.downMonths))}
        ${row('Casa quitada usando toda a sobra', years(brP.home?.yearsTotal), years(pw.home?.yearsTotal))}
        ${row(`Viagem<br><span class="small muted">${esc(brP.trip?.desc || '')} × ${esc(pw.trips?.[0]?.desc || '')}</span>`, brP.trip?.cost && brSurplus > 0 ? `${(brSurplus / brP.trip.cost).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} por mês` : '—', pw.trips?.[0]?.perMonth != null ? `${pw.trips[0].perMonth.toLocaleString('pt-BR')} por mês` : '—')}
      </tbody></table></div>
      <p class="small muted">Renda lá fora: ${sc.jobs.map(j => `${esc(j.person.name)} — ${j.how === 'none' ? 'não trabalha' : j.how === 'manual' ? 'salário digitado' : esc(j.role?.role || 'sem dado')}`).join('; ')}. Os gastos lá fora foram pesquisados para 2 pessoas e ajustados para ${h.people.length === 1 ? '1 pessoa' : `${h.people.length} pessoas`}. “Não fecha” quando a sobra não cobre os juros.</p>`;
  };

  let t;
  const saveProfile = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const v = Object.fromEntries(new FormData(form).entries());
      const base = ctx.data.fx.rates || {};
      const fx = Object.fromEntries(CUR.map(k => [k, n(v['fx-' + k])]).filter(([k, x]) => x && x !== base[k]));
      CUR.forEach(k => delete v['fx-' + k]);
      ctx.save('profile', { ...(ctx.state.profile || {}), ...v, fx });
    }, 500);
  };
  form.addEventListener('input', async e => {
    if (e.target.name === 'country') {
      clearTimeout(t);
      await ctx.save('profile', { ...(ctx.state.profile || {}), country: e.target.value, city: '' });
      ctx.rerender();
      return;
    }
    compute();
    saveProfile();
  });
  form.addEventListener('submit', e => e.preventDefault());
  root.querySelector('#fxReset')?.addEventListener('click', () => {
    for (const k of CUR) $('fx-' + k).value = ctx.data.fx.rates?.[k] ?? '';
    form.dispatchEvent(new Event('input', { bubbles: true }));
  });
  mountHousehold(root, ctx, { country: country(), onChange: compute });
  compute();
}
