import { esc, safeUrl, src, dual, dualRange, money, months, years, paragraphs, list } from '../ui.js';
import { moveCost } from '../calc.js';
import { CRITERIA, powerFor, scoreColor, FIT, TYPE_LABEL, brlOf } from './shared.js';
import { scenarioAbroad } from '../household.js';
import { getHousehold } from './household-ui.js';

const SECTIONS = [
  ['resumo', 'Resumo'], ['vistos', 'Vistos'], ['custos', 'Custo total'], ['cidades', 'Cidades'],
  ['emprego', 'Emprego'], ['poder', 'Poder de compra'], ['seguranca', 'Segurança'], ['cultura', 'Cultura'],
  ['leis', 'Leis'], ['familia', 'Saúde e família'], ['gatos', 'Gatos'], ['cidadania', 'Cidadania'],
  ['consultorias', 'Consultorias'], ['notas', 'Minhas notas'],
];

const PER = { pessoa: 'por pessoa', um: 'uma pessoa', titular: 'titular', familia: 'por família', casal: 'por família', gato: 'por gato' };
const proofLabel = pf => (pf.per === 'pessoa' ? 'por pessoa' : pf.extra_per_person ? `para o titular, mais ${money(pf.extra_per_person, pf.currency)} por pessoa a mais` : pf.per === 'titular' ? 'para o titular' : '');

export function render(ctx, code) {
  const c = ctx.data.byCode[code];
  if (!c) return `<h1>País ainda sem dados</h1><p>A pesquisa deste país ainda não foi carregada.</p>`;
  const fx = ctx.fx, S = ids => src(c.code, ids);
  const cur = c.currency;
  const h = getHousehold(ctx);
  const who = `${h.people.length === 1 ? '1 pessoa' : `${h.people.length} pessoas`}${h.pets ? ` + ${h.pets} ${h.pets === 1 ? 'gato' : 'gatos'}` : ''}`;
  const sc = scenarioAbroad(c, h);
  const pw = powerFor(c, sc, fx);
  const firstRoute = (c.visa_routes || []).find(r => r.fit === 'alta') || c.visa_routes?.[0];
  const mc = firstRoute ? moveCost(c, firstRoute.id, { scenario: 'juntos', people: h.people.length, pets: h.pets }, fx) : null;

  const scores = CRITERIA.map(([k, label]) => {
    const s = c.scores?.[k];
    if (!s) return '';
    return `<div class="bar"><span>${esc(label)}</span><span class="t"><i style="width:${Math.max(0, Math.min(10, s.value)) * 10}%"></i></span><span class="v">${esc(s.value)}</span></div>
      <p class="small muted" style="margin:-4px 0 6px">${esc(s.why)} ${S(s.source_ids)}</p>`;
  }).join('');

  const routes = (c.visa_routes || []).map(r => `
    <details ${r === firstRoute ? 'open' : ''}><summary>${esc(r.name)} <span class="pill ${esc(r.fit)}">${esc(FIT[r.fit] || r.fit)}</span> <span class="pill">${esc(TYPE_LABEL[r.type] || r.type)}</span></summary>
    <div class="in">
      <p><b>Por que esse encaixe:</b> ${esc(r.fit_why)} ${S(r.source_ids)}</p>
      <div class="two"><div>
        <h3>Requisitos</h3>${list(r.requirements)}
        <h3>Cônjuge</h3><p>${!r.spouse ? 'Sem dado.' : r.spouse.can_join ? `Pode acompanhar${r.spouse.can_work ? ' e pode trabalhar.' : ', mas não pode trabalhar.'}` : 'Não acompanha por esta rota.'} ${esc(r.spouse?.notes || '')}</p>
      </div><div>
        <h3>Na prática</h3>
        <p><b>Trabalho:</b> ${esc(r.work_rights)}<br><b>Duração:</b> ${esc(r.duration)}<br><b>Tempo de análise:</b> ${esc(r.processing_time)}</p>
        <p><b>Caminho até a residência permanente:</b> ${esc(r.path_to_pr)}</p>
        <p><b>Anos até poder pedir a cidadania:</b> ${r.years_to_citizenship > 0 ? esc(r.years_to_citizenship) : 'não se aplica por esta rota'}</p>
      </div></div>
      ${(r.costs || []).length ? `<h3>Custos desta rota</h3><table class="stack"><thead><tr><th>Item</th><th>Por</th><th class="n">Valor</th></tr></thead><tbody>${r.costs.map(x => `<tr><td>${esc(x.item)} ${S(x.source_ids)}${x.notes ? `<br><span class="small muted">${esc(x.notes)}</span>` : ''}</td><td>${esc(PER[x.per] || x.per || 'por família')}</td><td class="n">${dualRange(x.min ?? x.amount, x.max ?? x.amount, x.currency, fx)}</td></tr>`).join('')}</tbody></table>` : ''}
    </div></details>`).join('');

  const costRows = arr => (arr || []).map(x => `<tr><td>${esc(x.item)} ${S(x.source_ids)}${x.notes ? `<br><span class="small muted">${esc(x.notes)}</span>` : ''}</td><td>${esc(PER[x.per] || x.per || 'por família')}</td><td class="n">${dualRange(x.min, x.max, x.currency, fx)}</td></tr>`).join('');
  const costTable = arr => (arr || []).length ? `<table class="stack"><thead><tr><th>Item</th><th>Por</th><th class="n">Valor</th></tr></thead><tbody>${costRows(arr)}</tbody></table>` : '<p class="muted">Sem dados.</p>';

  const cities = (c.cities || []).map(ct => `<tr><td><b>${esc(ct.name)}</b><br><span class="small muted">${esc(ct.why)}</span> ${S(ct.source_ids)}</td>
      <td class="n">${dual(ct.rent_1br, ct.currency || cur, fx)}</td><td class="n">${dual(ct.rent_2br, ct.currency || cur, fx)}</td><td class="n">${dual(ct.living_couple_ex_rent, ct.currency || cur, fx)}</td>
      <td>${['custo', 'qualidade_vida', 'trabalho', 'clima', 'seguranca'].map(k => `<span class="nowrap">${{ custo: 'Custo', qualidade_vida: 'Qualidade', trabalho: 'Trabalho', clima: 'Clima', seguranca: 'Segurança' }[k]} ${esc(ct.ratings?.[k] ?? '—')}</span>`).join(' · ')}<br><span class="small muted">${esc(ct.climate || '')}</span></td></tr>`).join('');

  const roles = (c.jobs?.roles || []).map(r => `<tr><td>${esc(r.role)}${r.notes ? `<br><span class="small muted">${esc(r.notes)}</span>` : ''} ${S(r.source_ids)}</td><td>${r.level === 'entrada' ? 'Entrada' : 'Na área'}</td>
      <td class="n">${r.gross_month_min === 0 ? `só comissão, até ${dual(r.gross_month_max, r.currency || cur, fx)}` : dualRange(r.gross_month_min, r.gross_month_max, r.currency || cur, fx)}</td><td class="n">${dual(r.net_month, r.currency || cur, fx)}</td></tr>`).join('');

  const pp = c.purchasing_power || {};
  const notes = ctx.state.notes?.[c.code] || '';

  return `
  <p class="muted"><a href="#inicio">Início</a> · País</p>
  <div class="signhead"><span class="gate" aria-hidden="true">${esc(c.code.toUpperCase())}</span><h1>${esc(c.name)}</h1></div>
  <p class="small muted">Idioma: ${esc(c.language || '—')} · Moeda: ${esc(cur)} · Pesquisa atualizada em ${esc(c.updated_at || '—')}</p>
  <nav class="toc" aria-label="Seções do país">${SECTIONS.map(([id, l]) => `<a href="#${c.code}" data-jump="${id}">${l}</a>`).join('')}</nav>

  <section id="s-resumo">
    <div class="note"><b>Veredito:</b> ${esc(c.summary?.verdict)}</div>
    <div class="two"><div><h3>A favor</h3>${list(c.summary?.pros)}</div><div><h3>Contra</h3>${list(c.summary?.cons)}</div></div>
    <h3>Notas por critério (0 a 10)</h3><div class="bars">${scores}</div>
  </section>

  <section id="s-vistos"><h2>Como entrar legalmente</h2>
    <p>Rotas pesquisadas para brasileiros de 20 a 35 anos que ainda não têm oferta de emprego garantida. A primeira aberta é a de melhor encaixe hoje; o “encaixe” vale para esse perfil geral.</p>${routes || '<p class="muted">Sem dados.</p>'}
  </section>

  <section id="s-custos"><h2>Custo total da mudança</h2>
    ${mc ? `<div class="kpis"><div class="kpi"><b>${money(mc.totalMin)} – ${money(mc.totalMax).replace('R$ ', '')}</b><span>total estimado para ${esc(who)}, rota “${esc(firstRoute.name)}” (mude quem vai no <a href="#simulador">simulador</a>)</span></div>
      <div class="kpi"><b>${c.costs?.emergency_months ? `${esc(c.costs.emergency_months)} meses` : 'sem dado'}</b><span>de reserva de emergência recomendada (já inclusa em “Chegada”, quando informada)</span></div></div>
      <p class="small">Monte outros cenários (outra rota, um vai antes, poupança) no <a href="#simulador">simulador de custo da mudança</a>.</p>` : ''}
    ${c.costs?.proof_of_funds ? `<div class="note"><b>Comprovação financeira exigida:</b> ${dual(c.costs.proof_of_funds.amount, c.costs.proof_of_funds.currency, fx)} ${esc(proofLabel(c.costs.proof_of_funds))}. ${esc(c.costs.proof_of_funds.notes || '')} ${S(c.costs.proof_of_funds.source_ids)}</div>` : ''}
    <h3>Antes de ir (no Brasil)</h3>${costTable(c.costs?.pre_departure)}
    <h3>Na chegada</h3>${costTable(c.costs?.arrival)}
  </section>

  <section id="s-cidades"><h2>Cidades: custo de vida e comparação</h2>
    <div class="scroll"><table class="stack"><thead><tr><th>Cidade</th><th class="n">Aluguel 1 quarto</th><th class="n">Aluguel 2 quartos</th><th class="n">Gastos de 2 pessoas sem aluguel</th><th>Notas (0–10)</th></tr></thead><tbody>${cities}</tbody></table></div>
  </section>

  <section id="s-emprego"><h2>Emprego</h2>
    ${paragraphs(c.jobs?.summary)}
    <div class="kpis">
      ${c.jobs?.unemployment ? `<div class="kpi"><b>${esc(c.jobs.unemployment.value)}%</b><span>desemprego (${esc(c.jobs.unemployment.date)}) ${S(c.jobs.unemployment.source_ids)}</span></div>` : ''}
      ${c.jobs?.minimum_wage ? `<div class="kpi"><b>${money(c.jobs.minimum_wage.amount, c.jobs.minimum_wage.currency || cur, { decimals: c.jobs.minimum_wage.period === 'hora' ? 2 : 0 })}</b><span>salário mínimo por ${esc(c.jobs.minimum_wage.period)} ${S(c.jobs.minimum_wage.source_ids)}</span></div>` : ''}
    </div>
    <div class="scroll"><table class="stack"><thead><tr><th>Função</th><th>Nível</th><th class="n">Bruto/mês</th><th class="n">Líquido/mês</th></tr></thead><tbody>${roles}</tbody></table></div>
    ${c.jobs?.tax_notes ? `<h3>Impostos sobre o salário</h3>${paragraphs(c.jobs.tax_notes)}` : ''}
    ${c.jobs?.shortage_lists ? `<h3>Profissões em falta</h3>${paragraphs(c.jobs.shortage_lists)}` : ''}
  </section>

  <section id="s-poder"><h2>Poder de compra</h2>
    <p>Cenário: ${sc.jobs.map(j => `${esc(j.person.name)} como ${esc(j.how === 'none' ? 'não trabalha' : j.how === 'manual' ? 'salário digitado' : j.role?.role || '—')}`).join(', ')}, morando em ${esc(sc.city?.name || '—')} (${sc.rentKey === 'rent_2br' ? '2 quartos' : '1 quarto'}). Renda líquida ${dual(sc.income, sc.currency, fx)}, custo de vida ${dual(sc.cost, sc.currency, fx)}, <b>sobra ${dual(sc.surplus, sc.currency, fx)} por mês</b>. Troque cargos, pessoas e cidade em <a href="#calculadora">Poder de compra</a>.</p>
    <div class="kpis">
      <div class="kpi"><b>${months(pw.carNew)}</b><span>para um ${esc(pp.car_new?.model || 'carro novo')} à vista (${dual(pp.car_new?.price, pp.car_new?.currency || cur, fx)}) ${S(pp.car_new?.source_ids)}</span></div>
      <div class="kpi"><b>${months(pw.carUsed)}</b><span>para um ${esc(pp.car_used?.model || 'seminovo')} (${dual(pp.car_used?.price, pp.car_used?.currency || cur, fx)}) ${S(pp.car_used?.source_ids)}</span></div>
      <div class="kpi"><b>${years(pw.home?.yearsTotal)}</b><span>para ter a casa quitada usando toda a sobra: ${esc(pp.home?.desc || '')} em ${esc(pp.home?.city || '')}, ${dual(pp.home?.price, pp.home?.currency || cur, fx)} ${S(pp.home?.source_ids)}</span></div>
    </div>
    ${pp.mortgage ? `<p><b>Financiamento:</b> entrada de ${esc(pp.mortgage.down_payment_pct)}%, juros de cerca de ${esc(pp.mortgage.rate_pct)}% ao ano, até ${esc(pp.mortgage.max_years)} anos. ${esc(pp.mortgage.foreigners || '')} ${S(pp.mortgage.source_ids)}</p>` : ''}
    ${(pw.trips || []).length ? `<h3>Viagens</h3><table class="stack"><thead><tr><th>Viagem</th><th class="n">Custo</th><th class="n">Cabem na sobra de 1 mês</th></tr></thead><tbody>${pw.trips.map(t => `<tr><td>${esc(t.desc)} ${S(t.source_ids)}</td><td class="n">${dual(t.cost, t.currency || cur, fx)}</td><td class="n">${t.perMonth == null ? '—' : esc(t.perMonth.toLocaleString('pt-BR'))}</td></tr>`).join('')}</tbody></table>` : ''}
  </section>

  <section id="s-seguranca"><h2>Segurança</h2>${paragraphs(c.safety?.summary)}
    ${(c.safety?.indicators || []).length ? `<table class="stack"><thead><tr><th>Indicador</th><th>Valor</th><th>Data</th></tr></thead><tbody>${c.safety.indicators.map(i => `<tr><td>${esc(i.name)} ${S(i.source_ids)}</td><td>${esc(i.value)}</td><td>${esc(i.date)}</td></tr>`).join('')}</tbody></table>` : ''}
  </section>

  <section id="s-cultura"><h2>Cultura</h2><div class="grid">${(c.culture || []).map(x => `<div class="card"><h3 style="margin-top:0">${esc(x.title)}</h3>${paragraphs(x.text)}</div>`).join('')}</div></section>

  <section id="s-leis"><h2>Leis que você precisa saber</h2>${(c.laws || []).map(l => `<details><summary>${esc(l.title)}</summary><div class="in">${paragraphs(l.text)} ${S(l.source_ids)}</div></details>`).join('')}</section>

  <section id="s-familia"><h2>Saúde, família e estudo</h2>
    <div class="grid">
      <div class="card"><h3 style="margin-top:0">Saúde</h3>${paragraphs(c.health_family?.health)}</div>
      <div class="card"><h3 style="margin-top:0">Licença maternidade e paternidade</h3>${paragraphs(c.health_family?.parental_leave)}</div>
      <div class="card"><h3 style="margin-top:0">Creche e escola</h3>${paragraphs(c.health_family?.childcare_school)}</div>
      <div class="card"><h3 style="margin-top:0">Estudar Psicologia</h3>${paragraphs(c.health_family?.psychology_study)}</div>
    </div><p>${S(c.health_family?.source_ids)}</p>
  </section>

  <section id="s-gatos"><h2>Levando gatos</h2>${paragraphs(c.pets?.summary)}
    ${c.pets?.quarantine ? `<div class="note"><b>Quarentena:</b> ${esc(c.pets.quarantine)}</div>` : ''}
    ${(c.pets?.steps || []).length ? `<h3>Passo a passo</h3><ol>${c.pets.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
    ${costTable(c.pets?.costs)} <p>${S(c.pets?.source_ids)}</p>
  </section>

  <section id="s-cidadania"><h2>Cidadania</h2>
    <div class="kpis"><div class="kpi"><b>${c.citizenship?.years ? `${esc(c.citizenship.years)} anos` : 'sem dado'}</b><span>de residência legal para pedir${c.citizenship?.note ? ` — ${esc(c.citizenship.note)}` : ''}</span></div>
    <div class="kpi"><b>${c.citizenship?.dual_allowed === false ? 'Não' : c.citizenship?.dual_allowed ? 'Sim' : '—'}</b><span>mantém a cidadania brasileira</span></div></div>
    ${list(c.citizenship?.requirements)} ${S(c.citizenship?.source_ids)}
  </section>

  <section id="s-consultorias"><h2>Consultorias e quem pode ajudar</h2>
    ${paragraphs(c.consultancies?.regulation)}
    ${(c.consultancies?.how_to_verify || []).length ? `<h3>Como checar se é confiável</h3>${list(c.consultancies.how_to_verify)}` : ''}
    ${(c.consultancies?.entities || []).length ? `<table class="stack"><thead><tr><th>Quem</th><th>Tipo</th><th>Observação</th></tr></thead><tbody>${c.consultancies.entities.map(e => { const u = safeUrl(e.url); return `<tr><td>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(e.name)}</a>` : esc(e.name)}</td><td>${esc({ 'orgao-oficial': 'Órgão oficial', registro: 'Registro oficial', associacao: 'Associação', empresa: 'Empresa (não é recomendação)' }[e.kind] || e.kind)}</td><td>${esc(e.notes)}</td></tr>`; }).join('')}</tbody></table>` : ''}
    ${(c.consultancies?.scam_alerts || []).length ? `<div class="note"><b>Alertas de golpe</b>${list(c.consultancies.scam_alerts)}</div>` : ''}
  </section>

  <section id="s-notas"><h2>Nossas notas sobre ${esc(c.name)}</h2>
    <label for="notes">Anotações (salvas automaticamente)</label>
    <textarea id="notes" placeholder="Dúvidas, impressões, contatos, vídeos que assistimos…">${esc(notes)}</textarea>
    <p class="status" id="notes-status"></p>
  </section>`;
}

export function mount(root, ctx, code) {
  root.querySelectorAll('[data-jump]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    root.querySelector('#s-' + a.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  const ta = root.querySelector('#notes');
  if (!ta) return;
  let t;
  ta.addEventListener('input', () => {
    clearTimeout(t);
    root.querySelector('#notes-status').textContent = 'Digitando…';
    t = setTimeout(async () => {
      await ctx.save('notes', { ...(ctx.state.notes || {}), [code]: ta.value });
      root.querySelector('#notes-status').textContent = 'Salvo.';
    }, 800);
  });
}
