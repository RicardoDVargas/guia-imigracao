import { esc, safeUrl, VERIF_LABEL } from '../ui.js';

export function render(ctx) {
  const all = [...ctx.data.sources.values()];
  const counts = all.reduce((a, s) => ((a[s.verification] = (a[s.verification] || 0) + 1), a), {});
  const owners = [...new Set(all.map(s => s.ownerName))];
  return `
  <h1>Fontes</h1>
  <p>Todas as ${all.length} fontes usadas na pesquisa. Cada uma foi conferida na primeira pesquisa e passou por uma revalidação independente; as que não deu para confirmar (página fora do ar, valor não exibido) estão marcadas como “não confirmada”. Use esta página para aprofundar ou validar qualquer número.</p>
  <div class="kpis">
    <div class="kpi"><b>${counts.verificado || 0}</b><span>verificadas</span></div>
    <div class="kpi"><b>${counts.corrigido || 0}</b><span>corrigidas na revalidação</span></div>
    <div class="kpi"><b>${counts['nao-confirmado'] || 0}</b><span>não confirmadas (use com cuidado)</span></div>
    <div class="kpi"><b>${all.filter(s => s.kind === 'oficial').length}</b><span>fontes oficiais</span></div>
  </div>
  <div class="form-grid">
    <div><label for="q">Buscar</label><input id="q" type="search" placeholder="Ex.: visto, aluguel, gatos…"></div>
    <div><label for="fo">País ou tema</label><select id="fo"><option value="">Todos</option>${owners.map(o => `<option>${esc(o)}</option>`).join('')}</select></div>
    <div><label for="fv">Situação</label><select id="fv"><option value="">Todas</option>${Object.entries(VERIF_LABEL).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
    <div><label for="fk">Tipo</label><select id="fk"><option value="">Todos</option><option value="oficial">Oficial</option><option value="secundaria">Secundária</option></select></div>
  </div>
  <p class="status" id="count"></p>
  <div id="list"></div>`;
}

export function mount(root, ctx) {
  const all = [...ctx.data.sources.values()];
  const $ = id => root.querySelector('#' + id);
  const draw = () => {
    const q = $('q').value.trim().toLowerCase(), o = $('fo').value, v = $('fv').value, k = $('fk').value;
    const rows = all.filter(s => (!o || s.ownerName === o) && (!v || s.verification === v) && (!k || s.kind === k)
      && (!q || `${s.title} ${s.publisher} ${s.topic} ${s.notes || ''}`.toLowerCase().includes(q)));
    $('count').textContent = `${rows.length} fonte(s)`;
    const groups = {};
    for (const s of rows) (groups[s.ownerName] ||= []).push(s);
    $('list').innerHTML = Object.entries(groups).map(([g, ss]) => `<h2>${esc(g)}</h2>
      <div class="scroll"><table class="stack"><thead><tr><th>Fonte</th><th>Tema</th><th>Tipo</th><th>Conferida</th><th>Situação</th></tr></thead><tbody>
      ${ss.map(s => { const u = safeUrl(s.url); return `<tr><td>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(s.title)}</a>` : esc(s.title)}<br><span class="small muted">${esc(s.publisher || '')}${s.notes ? ' · ' + esc(s.notes) : ''}</span></td>
        <td>${esc(s.topic || '')}</td><td>${s.kind === 'oficial' ? 'Oficial' : 'Secundária'}</td><td class="nowrap">${esc(s.checked_at)}</td><td class="v-${esc(s.verification)}"><b>${esc(VERIF_LABEL[s.verification] || s.verification)}</b></td></tr>`; }).join('')}
      </tbody></table></div>`).join('') || '<p class="muted">Nenhuma fonte com esses filtros.</p>';
  };
  ['q', 'fo', 'fv', 'fk'].forEach(id => $(id).addEventListener('input', draw));
  draw();
}
