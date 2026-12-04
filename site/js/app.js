import { loadAll, COUNTRY_CODES } from './data.js';
import { createStore } from './store.js';
import { esc, safeUrl, VERIF_LABEL } from './ui.js';
import * as home from './views/home.js';
import * as country from './views/country.js';
import * as ranking from './views/ranking.js';
import * as calculator from './views/calculator.js';
import * as simulator from './views/simulator.js';
import * as plan from './views/plan.js';
import * as special from './views/special.js';
import * as sources from './views/sources.js';

const app = document.getElementById('app');
const KEYS = ['household', 'profile', 'plan', 'savings', 'notes', 'spain', 'weights'];

const ROUTES = {
  inicio: home, ranking, calculadora: calculator, simulador: simulator, plano: plan, fontes: sources,
  'espanha-netos': special, italia: special,
};

{
  const loading = document.getElementById('loading');
  const data = await loadAll((d, t) => { if (loading) loading.textContent = `Carregando a pesquisa… ${d} de ${t} arquivos`; });
  const store = await createStore({ use: n => (window.claude?.use ? window.claude.use(n) : null) });
  const state = {};
  await Promise.all(KEYS.map(async k => { state[k] = (await store.get(k)) ?? null; }));

  const modeEl = document.getElementById('storemode');
  modeEl.textContent = store.mode === 'db'
    ? 'Seu progresso é salvo na sua conta e aparece em qualquer aparelho com o mesmo login.'
    : 'O que você preenche fica salvo só neste navegador. Para levar a outro aparelho ou dividir com quem vai junto, use Exportar e Importar.';
  store.onError = () => { modeEl.textContent = 'Não consegui salvar na conta agora; a cópia deste aparelho está guardada.'; };

  const ctx = {
    data, state, store,
    get fx() {
      const o = state.profile?.fx || {};
      return { ...data.fx, rates: { ...data.fx.rates, ...Object.fromEntries(Object.entries(o).filter(([, v]) => v > 0)) } };
    },
    async save(key, value) { state[key] = value; await store.set(key, value); },
    rerender: () => route(true),
  };

  function route(keepScroll = false) {
    const name = (location.hash || '#inicio').slice(1) || 'inicio';
    const isCountry = COUNTRY_CODES.includes(name);
    const view = isCountry ? country : ROUTES[name] || home;
    const param = name;
    for (const a of document.querySelectorAll('#nav a')) {
      if (a.getAttribute('href') === '#' + name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    const y = scrollY;
    try {
      app.innerHTML = `<div class="wrap">${view.render(ctx, param)}</div>`;
      view.mount?.(app, ctx, param);
    } catch (e) {
      console.error(e);
      app.innerHTML = `<div class="wrap"><h1>Algo deu errado nesta página</h1><p>${esc(e.message)}</p></div>`;
    }
    window.scrollTo(0, keepScroll ? y : 0);
  }
  window.addEventListener('hashchange', () => route());
  route();

  // Exportar, importar e apagar o progresso (arquivo .json)
  const io = document.getElementById('ioStatus');
  document.getElementById('exportBtn').addEventListener('click', () => {
    const payload = { app: 'guia-imigracao', version: 1, exported_at: new Date().toISOString(), state: Object.fromEntries(KEYS.map(k => [k, state[k] ?? null])) };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    const d = new Date();
    a.href = URL.createObjectURL(blob);
    a.download = `guia-imigracao-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    io.textContent = 'Arquivo exportado. Guarde-o ou envie para quem vai junto.';
  });
  document.getElementById('importFile').addEventListener('change', async e => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      if (obj?.app !== 'guia-imigracao' || typeof obj.state !== 'object') throw new Error('arquivo de outro programa');
      for (const k of KEYS) if (k in obj.state) await ctx.save(k, obj.state[k]);
      io.textContent = 'Progresso importado.';
      route(true);
    } catch (err) { io.textContent = `Não consegui importar: ${err.message}.`; }
    e.target.value = '';
  });
  const resetBtn = document.getElementById('resetBtn');
  let armed = false;
  resetBtn.addEventListener('click', async () => {
    if (!armed) { armed = true; resetBtn.textContent = 'Clique de novo para apagar tudo'; setTimeout(() => { armed = false; resetBtn.textContent = 'Apagar meus dados deste navegador'; }, 4000); return; }
    for (const k of KEYS) await ctx.save(k, null);
    armed = false; resetBtn.textContent = 'Apagar meus dados deste navegador';
    io.textContent = 'Dados apagados deste navegador.';
    route();
  });

  // Painel de fonte
  const pop = document.getElementById('srcpop');
  document.addEventListener('click', ev => {
    const b = ev.target.closest('button.src');
    if (!b) { if (!ev.target.closest('#srcpop')) pop.hidden = true; return; }
    const s = data.sources.get(b.dataset.src);
    if (!s) { pop.innerHTML = '<p>Fonte não encontrada.</p>'; }
    else {
      const url = safeUrl(s.url);
      pop.innerHTML = `<p><b>${esc(s.title)}</b><br><span class="muted">${esc(s.publisher || '')} · ${s.kind === 'oficial' ? 'fonte oficial' : 'fonte secundária'}</span></p>
        <p class="small">Conferida em ${esc(s.checked_at)} · <b class="v-${esc(s.verification)}">${esc(VERIF_LABEL[s.verification] || s.verification)}</b>${s.notes ? `<br>${esc(s.notes)}` : ''}</p>
        ${url ? `<p><a href="${esc(url)}" target="_blank" rel="noopener">Abrir a fonte</a></p>` : ''}`;
    }
    const r = b.getBoundingClientRect();
    pop.hidden = false;
    const w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left - 20)) + 'px';
    pop.style.top = (r.bottom + h + 12 < innerHeight ? r.bottom + 6 : Math.max(8, r.top - h - 6)) + 'px';
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') pop.hidden = true; });
  addEventListener('scroll', () => { pop.hidden = true; }, { passive: true });
}
