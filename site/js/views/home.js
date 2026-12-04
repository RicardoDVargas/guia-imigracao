import { esc, money, paragraphs, list } from '../ui.js';
import { rankCountries, moveCost } from '../calc.js';
import { DEFAULT_WEIGHTS } from './shared.js';
import { getHousehold } from './household-ui.js';

const STATUS = { alta: 'Rota aberta', media: 'Com preparo', baixa: 'Difícil' };
const thousands = v => `${Math.round(v / 1000).toLocaleString('pt-BR')} mil`;

function bestRoute(c) {
  const rs = c.visa_routes || [];
  return rs.find(r => r.fit === 'alta') || rs.find(r => r.fit === 'media') || rs[0] || null;
}

export function render(ctx) {
  const w = { ...DEFAULT_WEIGHTS, ...(ctx.state.weights || {}) };
  const h = getHousehold(ctx);
  const ranked = rankCountries(ctx.data.countries, w);
  const s = ctx.data.summary;
  const who = `${h.people.length === 1 ? '1 pessoa' : `${h.people.length} pessoas`}${h.pets ? ` + ${h.pets} ${h.pets === 1 ? 'gato' : 'gatos'}` : ''}`;
  const rows = ranked.map((t, i) => {
    const c = ctx.data.byCode[t.code];
    const r = bestRoute(c);
    const mc = r ? moveCost(c, r.id, { people: h.people.length, pets: h.pets }, ctx.fx) : null;
    const yrs = r?.years_to_citizenship > 0 ? r.years_to_citizenship : c.citizenship?.years;
    const fit = r?.fit || 'baixa';
    return `<a class="row" href="#${esc(c.code)}" aria-label="${esc(c.name)}: ${esc(STATUS[fit])}">
      <span class="pos">${i + 1}</span>
      <span class="gate">${esc(c.code.toUpperCase())}</span>
      <span class="dest">${esc(c.name)}</span>
      <span class="route">${esc(r?.name || '—')}</span>
      <span class="cost">${mc ? `R$ ${thousands(mc.totalMin)}–${thousands(mc.totalMax)}` : '—'}</span>
      <span class="cit">${yrs ? `${esc(yrs)} anos` : '—'}</span>
      <span class="st ${esc(fit)}"><i></i>${esc(STATUS[fit])}</span>
    </a>`;
  }).join('');
  return `
  <section class="hero">
    <div>
      <h1>${esc(s?.headline || 'Para onde ir, quanto custa e quando dá para embarcar')}</h1>
      ${s?.lead ? `<div class="lede">${paragraphs(s.lead)}</div>` : ''}
    </div>
    <div class="cta"><a class="btn" href="#simulador">Simular a minha mudança</a><a class="btn ghost" href="#ranking">Mudar os pesos</a></div>
  </section>
  <div class="board" role="region" aria-label="Painel de partidas: países ranqueados">
    <div class="head"><span>#</span><span>Portão</span><span>Destino</span><span>Rota mais indicada</span><span>Custo para ${esc(who)}</span><span style="text-align:right">Cidadania</span><span>Situação</span></div>
    ${rows}
    <div class="foot">Ordem pela nota ponderada do <a href="#ranking">ranking</a> (pesos ${ctx.state.weights ? 'seus' : 'padrão'}). Custo total da mudança na rota mais indicada, com reserva para os primeiros meses. Cidadania: anos até poder pedir por essa rota. Mude quem vai no <a href="#simulador">simulador</a>.</div>
  </div>
  ${s?.findings?.length ? `<h2>O que a pesquisa mostrou</h2>${list(s.findings)}` : ''}
  ${s?.next?.length ? `<h2>Por onde começar</h2>${list(s.next)}` : ''}
  <h2>Como usar este guia</h2>
  <div class="grid">
    <a class="card" href="#simulador" style="text-decoration:none;color:inherit"><h3 style="margin-top:0">Custo da mudança</h3><p class="small">Informe quem vai (sozinho, casal ou família), a renda de cada um e os gastos: o simulador soma vistos, passagens, gatos e reserva e mostra o mês do embarque.</p></a>
    <a class="card" href="#calculadora" style="text-decoration:none;color:inherit"><h3 style="margin-top:0">Poder de compra</h3><p class="small">Escolha o trabalho de cada pessoa lá fora e compare a sobra do mês, carro, casa e viagens com o Brasil.</p></a>
    <a class="card" href="#plano" style="text-decoration:none;color:inherit"><h3 style="margin-top:0">Meu plano</h3><p class="small">Fases de hoje até a cidadania, com etapas para marcar, controle da poupança e anotações.</p></a>
    <a class="card" href="#fontes" style="text-decoration:none;color:inherit"><h3 style="margin-top:0">Fontes</h3><p class="small">Cada número com link, data de checagem e resultado da revalidação.</p></a>
  </div>`;
}
