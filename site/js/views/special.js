// Páginas especiais: nacionalidade espanhola por avós e cidadania italiana por descendência.
import { esc, src, paragraphs } from '../ui.js';

const FIELDS = [
  ['neto_nasc', 'Sua data e cidade de nascimento'],
  ['avo_lado', 'Avô ou avó espanhol(a)? Lado do pai ou da mãe?'],
  ['avo_nome', 'Nome completo do avô ou da avó (como no documento espanhol, se souber)'],
  ['avo_nasc_data', 'Data de nascimento do avô ou da avó'],
  ['avo_nasc_local', 'Cidade e província de nascimento na Espanha'],
  ['avo_chegada', 'Ano aproximado em que chegou ao Brasil'],
  ['avo_naturalizada', 'Naturalizou-se brasileiro(a)? Quando? (sim / não / não sei)'],
  ['pai_nome', 'Nome completo do pai ou da mãe que é filho(a) do espanhol(a)'],
  ['pai_nasc', 'Data e cidade de nascimento desse pai ou mãe'],
  ['pai_cartorio', 'Cartório onde ele(a) foi registrado(a), se souber'],
  ['avo_casamento', 'Cidade e ano do casamento dos avós, se souber'],
  ['contato', 'Tem contato com essa parte da família? (sim / não)'],
];

export function render(ctx, code) {
  const s = ctx.data.special[code];
  if (!s) return `<h1>Página ainda sem dados</h1><p class="muted">A pesquisa desta frente ainda não foi carregada.</p>`;
  const S = ids => src(s.code, ids);
  const form = code === 'espanha-netos' ? renderForm(ctx) : '';
  return `
  <h1>${esc(s.name)}</h1>
  ${s.verdict ? `<div class="note"><b>Conclusão:</b> ${esc(s.verdict)}</div>` : ''}
  ${(s.sections || []).map(x => `<section><h2>${esc(x.title)}</h2>${paragraphs(x.text)} ${S(x.source_ids)}</section>`).join('')}
  ${(s.checklist || []).length ? `<h2>Passo a passo</h2><div class="scroll"><table class="stack"><thead><tr><th>Passo</th><th>Onde</th><th>Custo</th></tr></thead><tbody>
    ${s.checklist.map((c, i) => `<tr><td><b>${i + 1}.</b> ${esc(c.step)} ${S(c.source_ids)}</td><td>${esc(c.where)}</td><td>${esc(c.cost)}</td></tr>`).join('')}</tbody></table></div>` : ''}
  ${form}`;
}

function renderForm(ctx) {
  const v = ctx.state.spain || {};
  return `<section><h2>O que você já sabe</h2>
    <p>Preencha só o que souber. Fica salvo só neste navegador. Com esses dados, os pedidos de certidão acima ficam bem mais rápidos.</p>
    <form id="spain" class="form-grid">${FIELDS.map(([k, l]) => `<div><label for="f-${k}">${esc(l)}</label><input id="f-${k}" name="${k}" value="${esc(v[k] || '')}"></div>`).join('')}</form>
    <p class="status" id="spain-status"></p>
    <h3>Pronto para levar ao advogado</h3>
    <p class="small muted">Resumo para copiar e enviar numa consulta.</p>
    <textarea id="spain-summary" readonly></textarea>
    <button type="button" id="copy" class="ghost">Copiar resumo</button></section>`;
}

export function mount(root, ctx, code) {
  if (code !== 'espanha-netos') return;
  const form = root.querySelector('#spain');
  if (!form) return;
  const sum = root.querySelector('#spain-summary');
  const summarize = v => `Consulta: possível nacionalidade espanhola por avô ou avó espanhol(a).\nNeto(a): nascido(a) em ${v.neto_nasc || '____'} (Brasil).\n` +
    FIELDS.filter(([k]) => k !== 'neto_nasc').map(([k, l]) => `${l}: ${v[k] || 'não informado'}`).join('\n');
  const read = () => Object.fromEntries(new FormData(form).entries());
  sum.value = summarize(ctx.state.spain || {});
  let t;
  form.addEventListener('input', () => {
    const v = read();
    sum.value = summarize(v);
    clearTimeout(t);
    t = setTimeout(async () => { await ctx.save('spain', v); root.querySelector('#spain-status').textContent = 'Salvo.'; }, 800);
  });
  form.addEventListener('submit', e => e.preventDefault());
  root.querySelector('#copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(sum.value); root.querySelector('#spain-status').textContent = 'Resumo copiado.'; }
    catch { sum.select(); root.querySelector('#spain-status').textContent = 'Selecionei o texto: use Ctrl+C / copiar.'; }
  });
}
