// Helpers de interface: escape, formatação, links de fonte.
import { toBRL } from './calc.js';

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const safeUrl = u => (typeof u === 'string' && u.startsWith('https://') ? u : null);

const SYM = { BRL: 'R$', EUR: '€', USD: 'US$', CAD: 'C$', NZD: 'NZ$' };
export function money(v, cur = 'BRL', { decimals = 0 } = {}) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '—';
  const n = v.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return `${SYM[cur] || cur + ' '}${SYM[cur] ? ' ' : ''}${n}`.replace('  ', ' ');
}
export function range(min, max, cur) {
  if (min == null && max == null) return '—';
  if (min == null || max == null || min === max) return money(min ?? max, cur);
  return `${money(min, cur)} – ${money(max, cur).replace(/^\S+\s/, '')}`;
}
// "€ 1.200 (≈ R$ 7.300)"
export function dual(v, cur, fx) {
  if (cur === 'BRL') return money(v, 'BRL');
  const b = toBRL(v, cur, fx);
  return b == null ? money(v, cur) : `${money(v, cur)} <span class="brl">≈ ${money(b, 'BRL')}</span>`;
}
export function dualRange(min, max, cur, fx) {
  if (cur === 'BRL') return range(min, max, 'BRL');
  const bm = toBRL(min ?? max, cur, fx), bM = toBRL(max ?? min, cur, fx);
  const brl = bm == null ? '' : ` <span class="brl">≈ ${range(bm, bM, 'BRL')}</span>`;
  return range(min, max, cur) + brl;
}
export const months = v => (v == null ? 'sem dado' : v < 1 ? 'menos de 1 mês' : `${v.toLocaleString('pt-BR')} ${v === 1 ? 'mês' : 'meses'}`);
export const years = v => (v == null ? 'não fecha' : `${v.toLocaleString('pt-BR')} ${v === 1 ? 'ano' : 'anos'}`);

// Marcadores de fonte: <button class="src" data-src="pt:s1">
export function src(code, ids) {
  if (!Array.isArray(ids) || !ids.length) return '';
  return `<span class="srcs">${ids.map(id => `<button type="button" class="src" data-src="${esc(code)}:${esc(id)}" aria-label="Ver fonte">${esc(id.replace(/^s/, ''))}</button>`).join('')}</span>`;
}

export const VERIF_LABEL = { verificado: 'Verificado', corrigido: 'Corrigido na revalidação', 'nao-confirmado': 'Não confirmado' };

export function paragraphs(text) {
  return String(text ?? '').split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
}
export const list = (arr, cls = '') => (Array.isArray(arr) && arr.length ? `<ul class="${cls}">${arr.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
