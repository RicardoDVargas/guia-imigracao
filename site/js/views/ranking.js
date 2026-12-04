import { esc } from '../ui.js';
import { rankCountries } from '../calc.js';
import { CRITERIA, DEFAULT_WEIGHTS } from './shared.js';

export function render(ctx) {
  const w = { ...DEFAULT_WEIGHTS, ...(ctx.state.weights || {}) };
  return `
  <h1>Qual país combina mais com você</h1>
  <p>Cada país recebeu uma nota de 0 a 10 em nove critérios, sempre com justificativa e fonte na página do país. Aqui você decide o <b>peso</b> de cada critério, e o ranking (e o painel de partidas da página inicial) muda na hora. Os pesos iniciais priorizam poder de compra e segurança e deixam o clima sem peso.</p>
  <div class="two">
    <div class="card"><h2 style="margin-top:0">Ranking</h2><div class="bars" id="rank"></div><p class="status" id="rank-note"></p></div>
    <div class="card"><h2 style="margin-top:0">Pesos (0 a 5)</h2>
      <form id="weights">${CRITERIA.map(([k, l]) => `<label for="w-${k}">${esc(l)}: <span id="wv-${k}">${w[k]}</span></label><input type="range" id="w-${k}" name="${k}" min="0" max="5" step="1" value="${w[k]}">`).join('')}</form>
      <button type="button" class="ghost" id="reset">Voltar aos pesos iniciais</button>
    </div>
  </div>
  <h2>Notas lado a lado</h2>
  <div class="scroll"><table id="matrix"></table></div>`;
}

export function mount(root, ctx) {
  const form = root.querySelector('#weights');
  const countries = ctx.data.countries;
  const read = () => Object.fromEntries(CRITERIA.map(([k]) => [k, Number(form.elements[k].value)]));
  const draw = w => {
    const r = rankCountries(countries, w);
    const allNull = r.every(x => x.score == null);
    root.querySelector('#rank-note').textContent = allNull ? 'Todos os pesos estão em zero: mostrando em ordem alfabética.' : 'Média ponderada das notas.';
    root.querySelector('#rank').innerHTML = r.map((x, i) => `<div class="bar"><a href="#${esc(x.code)}">${i + 1}. ${esc(x.name)}</a><span class="t"><i style="width:${(x.score ?? 0) * 10}%"></i></span><span class="v">${x.score == null ? '—' : esc(x.score.toLocaleString('pt-BR'))}</span></div>`).join('');
    CRITERIA.forEach(([k]) => { root.querySelector('#wv-' + k).textContent = w[k]; });
  };
  const head = `<thead><tr><th>Critério</th>${countries.map(c => `<th class="n"><a href="#${esc(c.code)}">${esc(c.name)}</a></th>`).join('')}</tr></thead>`;
  root.querySelector('#matrix').innerHTML = head + `<tbody>${CRITERIA.map(([k, l]) => `<tr><td>${esc(l)}</td>${countries.map(c => `<td class="n">${esc(c.scores?.[k]?.value ?? '—')}</td>`).join('')}</tr>`).join('')}</tbody>`;
  let t;
  form.addEventListener('input', () => {
    const w = read(); draw(w);
    clearTimeout(t); t = setTimeout(() => ctx.save('weights', w), 600);
  });
  root.querySelector('#reset').addEventListener('click', () => {
    CRITERIA.forEach(([k]) => { form.elements[k].value = DEFAULT_WEIGHTS[k]; });
    draw(DEFAULT_WEIGHTS); ctx.save('weights', DEFAULT_WEIGHTS);
  });
  draw(read());
}
