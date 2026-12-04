import { esc, money } from '../ui.js';
import { parseNum } from '../calc.js';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const n = parseNum;

function planState(ctx) {
  const p = ctx.state.plan || {};
  return { done: p.done || {}, custom: p.custom || [], target: p.target || '', general: p.general || '' };
}

export function render(ctx) {
  const ps = planState(ctx);
  const sv = ctx.state.savings || { entries: [], goal: null };
  const phases = ctx.data.planTemplate.phases || [];
  const all = phases.flatMap(f => [...f.steps, ...ps.custom.filter(c => c.phase === f.id)]);
  const done = all.filter(s => ps.done[s.id]).length;
  const total = (sv.entries || []).reduce((a, e) => a + (n(e.amount) || 0), 0);
  const goal = n(sv.goal);
  const opts = ctx.data.countries.map(c => `<option value="${esc(c.code)}" ${ps.target === c.code ? 'selected' : ''}>${esc(c.name)}</option>`).join('');

  return `
  <h1>Meu plano de mudança</h1>
  <p class="lede">O caminho de hoje até a cidadania, em fases. Marque cada etapa concluída, acrescente as suas e lance cada depósito da poupança. Fica salvo neste navegador; use Exportar no rodapé para levar a outro aparelho.</p>
  <div class="two">
    <div class="card">
      <h2 style="margin-top:0">Progresso</h2>
      <div class="kpis"><div class="kpi"><b>${done} de ${all.length}</b><span>etapas concluídas</span></div>
      <div class="kpi"><b>${money(total)}</b><span>guardados para a mudança${goal ? ` de ${money(goal)}` : ''}</span></div></div>
      <div class="progress" aria-label="Etapas"><i style="width:${all.length ? (done / all.length) * 100 : 0}%"></i></div>
      <label for="target">País escolhido (até agora)</label>
      <select id="target"><option value="">Ainda não decidimos</option>${opts}</select>
    </div>
    <div class="card">
      <h2 style="margin-top:0">Poupança da mudança</h2>
      <form id="dep" class="form-grid">
        <div><label for="d-date">Data</label><input id="d-date" name="date" type="date" value="${today()}"></div>
        <div><label for="d-amount">Valor (R$, negativo para retirada)</label><input id="d-amount" name="amount" inputmode="decimal" required></div>
        <div><label for="d-note">Observação</label><input id="d-note" name="note" placeholder="ex.: venda do sofá"></div>
        <div style="align-self:end"><button type="submit">Lançar</button></div>
      </form>
      <label for="goal">Meta (R$) — copie do simulador</label><input id="goal" inputmode="decimal" value="${esc(goal ?? '')}">
      ${goal ? `<div class="progress" style="margin-top:10px"><i style="width:${Math.min(100, (total / goal) * 100)}%"></i></div>` : ''}
      <details><summary>Lançamentos (${(sv.entries || []).length})</summary><div class="in">
        ${(sv.entries || []).length ? `<table class="stack"><thead><tr><th>Data</th><th class="n">Valor</th><th>Obs.</th><th></th></tr></thead><tbody>
          ${[...sv.entries].map((e, i) => [e, i]).reverse().map(([e, i]) => `<tr><td>${esc(e.date)}</td><td class="n">${money(n(e.amount))}</td><td>${esc(e.note || '')}</td><td><button type="button" class="ghost" data-del="${i}" aria-label="Apagar lançamento">Apagar</button></td></tr>`).join('')}
        </tbody></table>` : '<p class="muted">Nenhum lançamento ainda.</p>'}
      </div></details>
    </div>
  </div>

  ${phases.map(f => {
    const steps = [...f.steps, ...ps.custom.filter(c => c.phase === f.id)];
    const d = steps.filter(s => ps.done[s.id]).length;
    return `<section class="phase"><h2>${esc(f.title)}</h2><p class="muted"><b>${esc(f.when)}</b> · ${esc(f.goal)} · ${d}/${steps.length}</p>
      ${steps.map(s => `<div class="step ${ps.done[s.id] ? 'done' : ''}"><input type="checkbox" id="c-${esc(s.id)}" data-step="${esc(s.id)}" ${ps.done[s.id] ? 'checked' : ''}>
        <label for="c-${esc(s.id)}" style="margin:0;font-weight:400"><span class="s-title"><b>${esc(s.title)}</b></span>${s.detail ? `<br><span class="small muted">${esc(s.detail)}</span>` : ''}${s.custom ? ` <button type="button" class="ghost rm" data-rm="${esc(s.id)}" aria-label="Remover etapa">remover</button>` : ''}</label></div>`).join('')}
      <form class="add" data-phase="${esc(f.id)}" style="display:flex;gap:8px;margin-top:10px"><input name="t" placeholder="Acrescentar etapa nesta fase" aria-label="Nova etapa"><button type="submit" class="ghost">Adicionar</button></form>
    </section>`;
  }).join('')}

  <h2>Anotações gerais</h2>
  <textarea id="general" placeholder="Decisões, dúvidas, links, ideias…">${esc(ps.general)}</textarea>
  <p class="status" id="st"></p>`;
}

export function mount(root, ctx) {
  const st = root.querySelector('#st');
  const goalEl = root.querySelector('#goal'), genEl = root.querySelector('#general');
  let t1, t2;
  // a anotação geral em edição sempre vai junto: um rerender nunca apaga o que está sendo digitado
  const savePlan = async patch => { await ctx.save('plan', { ...planState(ctx), general: genEl.value, ...patch }); };
  const saveSv = async patch => { await ctx.save('savings', { entries: [], goal: null, ...(ctx.state.savings || {}), goal: n(goalEl.value), ...patch }); };
  const rerender = async () => {
    clearTimeout(t1); clearTimeout(t2);
    if (n(goalEl.value) !== (ctx.state.savings?.goal ?? null)) await saveSv({});
    if (genEl.value !== (planState(ctx).general ?? '')) await savePlan({});
    ctx.rerender();
  };

  root.querySelectorAll('[data-step]').forEach(cb => cb.addEventListener('change', async () => {
    const done = { ...planState(ctx).done };
    if (cb.checked) done[cb.dataset.step] = today(); else delete done[cb.dataset.step];
    await savePlan({ done }); rerender();
  }));
  root.querySelectorAll('form.add').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const t = f.elements.t.value.trim(); if (!t) return;
    const custom = [...planState(ctx).custom, { id: 'c' + Date.now(), phase: f.dataset.phase, title: t, custom: true }];
    await savePlan({ custom }); rerender();
  }));
  root.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', async e => {
    e.preventDefault();
    await savePlan({ custom: planState(ctx).custom.filter(c => c.id !== b.dataset.rm) }); rerender();
  }));
  root.querySelector('#target').addEventListener('change', e => savePlan({ target: e.target.value }));
  root.querySelector('#dep').addEventListener('submit', async e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target).entries());
    if (n(v.amount) === null) return;
    await saveSv({ entries: [...(ctx.state.savings?.entries || []), { date: v.date, amount: n(v.amount), note: v.note }] });
    rerender();
  });
  root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
    const entries = [...(ctx.state.savings?.entries || [])]; entries.splice(Number(b.dataset.del), 1);
    await saveSv({ entries }); rerender();
  }));
  root.querySelector('#goal').addEventListener('input', e => { clearTimeout(t1); t1 = setTimeout(async () => { await saveSv({ goal: n(e.target.value) }); st.textContent = 'Meta salva.'; }, 800); });
  root.querySelector('#general').addEventListener('input', e => { clearTimeout(t2); st.textContent = 'Digitando…'; t2 = setTimeout(async () => { await savePlan({ general: e.target.value }); st.textContent = 'Salvo.'; }, 800); });
}
