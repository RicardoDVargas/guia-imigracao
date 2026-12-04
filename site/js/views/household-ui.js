// Painel "Quem vai": uma pessoa, casal ou família. Usado no simulador, na calculadora e nas páginas de país.
import { esc, money } from '../ui.js';
import { parseNum } from '../calc.js';
import { normalize, addPerson, removePerson, savingsBR, defaultRole, MANUAL, NONE, label } from '../household.js';

export const getHousehold = ctx => normalize(ctx.state.household);

const fmt = v => (v === null || v === undefined || v === '' ? '' : String(v).replace('.', ','));

// mode "br": renda de cada pessoa no Brasil + gastos, dívidas, animais e poupança da casa.
// mode "abroad": trabalho de cada pessoa no país escolhido.
export function renderHousehold(ctx, { mode = 'br', country = null } = {}) {
  const h = getHousehold(ctx);
  const s = savingsBR(h);
  const roles = country?.jobs?.roles || [];
  const def = country ? defaultRole(country) : null;
  const rows = h.people.map((p, i) => {
    const pick = country ? p.jobs?.[country.code] : undefined;
    const sel = pick === undefined ? def?.role : pick;
    const jobSel = country ? `<div><label for="job-${esc(p.id)}">Trabalho em ${esc(country.name)}</label><select id="job-${esc(p.id)}" data-f="job" data-id="${esc(p.id)}">
        ${roles.map(r => `<option value="${esc(r.role)}" ${sel === r.role ? 'selected' : ''}>${esc(r.role)}${r.level === 'entrada' ? ' · entrada' : ''}</option>`).join('')}
        <option value="${MANUAL}" ${sel === MANUAL ? 'selected' : ''}>Digitar o salário líquido</option>
        <option value="${NONE}" ${sel === NONE ? 'selected' : ''}>Não vai trabalhar no início</option>
      </select></div>
      ${sel === MANUAL ? `<div class="manual"><label for="man-${esc(p.id)}">Salário líquido por mês (${esc(country.currency)})</label><input id="man-${esc(p.id)}" data-f="manual" data-id="${esc(p.id)}" inputmode="decimal" value="${esc(fmt(p.manual?.[country.code]))}"></div>` : ''}` : '';
    const income = mode === 'br' ? `<div><label for="inc-${esc(p.id)}">Renda líquida hoje (R$/mês)</label><input id="inc-${esc(p.id)}" data-f="incomeBR" data-id="${esc(p.id)}" inputmode="decimal" value="${esc(fmt(p.incomeBR))}"></div>` : '';
    return `<div class="person ${mode === 'br' && country ? 'wide' : ''}">
      <span class="tag" aria-hidden="true">${i + 1}</span>
      <div><label for="name-${esc(p.id)}">Nome ou apelido</label><input id="name-${esc(p.id)}" data-f="name" data-id="${esc(p.id)}" value="${esc(p.name)}" autocomplete="off"></div>
      ${income}${jobSel}
      <button type="button" class="ghost" data-rm-person="${esc(p.id)}" ${h.people.length < 2 ? 'disabled' : ''} aria-label="Tirar ${esc(p.name)}">Tirar</button>
    </div>`;
  }).join('');
  const house = mode === 'br' ? `<div class="form-grid">
      <div><label for="hh-exp">Gastos da casa por mês, com aluguel (R$)</label><input id="hh-exp" data-h="expensesBR" inputmode="decimal" value="${esc(fmt(h.expensesBR))}"></div>
      <div><label for="hh-debt">Parcelas de dívidas por mês (R$)</label><input id="hh-debt" data-h="debtMonthly" inputmode="decimal" value="${esc(fmt(h.debtMonthly))}"></div>
      <div><label for="hh-debtEnd">Mês em que as dívidas acabam</label><input id="hh-debtEnd" data-h="debtEnd" type="month" value="${esc(h.debtEnd)}"></div>
      <div><label for="hh-saved">Já guardado hoje (R$)</label><input id="hh-saved" data-h="saved" inputmode="decimal" value="${esc(fmt(h.saved))}"></div>
      <div><label for="hh-pets">Gatos que vão junto</label><input id="hh-pets" data-h="pets" inputmode="numeric" value="${esc(h.pets)}"></div>
    </div>
    <p class="small" id="hh-sum">${summaryLine(h, s)}</p>` : '';
  return `<section class="card" id="household" aria-label="Quem vai">
    <h2 style="margin-top:0">Quem vai: ${esc(label(h))}</h2>
    ${h.isExample ? '<p class="small muted">Valores de exemplo: troque pelos seus. Tudo fica salvo só neste navegador.</p>' : ''}
    <div class="hh-actions" role="group" aria-label="Tamanho do grupo">
      <button type="button" class="ghost" data-preset="1">Vou sozinho(a)</button>
      <button type="button" class="ghost" data-preset="2">Casal</button>
      <button type="button" class="ghost" data-add-person>+ Adicionar pessoa</button>
    </div>
    <div class="people">${rows}</div>
    ${house}
  </section>`;
}

function summaryLine(h, s) {
  return `Renda somada ${money(s.income)} · sobra hoje <b>${money(s.now)}</b> por mês${h.debtMonthly ? ` · depois das dívidas <b>${money(s.after)}</b>` : ''}.`;
}

// Liga os campos. onChange(h) roda a cada digitação; mudanças de estrutura salvam e redesenham a página.
export function mountHousehold(root, ctx, { country = null, onChange = () => {} } = {}) {
  const box = root.querySelector('#household');
  if (!box) return;
  let h = getHousehold(ctx);
  let t;
  const persist = (now = false) => {
    clearTimeout(t);
    const save = () => ctx.save('household', strip(h));
    if (now) return save();
    t = setTimeout(save, 600);
  };
  const structural = async next => { h = next; await persist(true); ctx.rerender(); };

  box.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.f && el.dataset.id) {
      h = { ...h, people: h.people.map(p => {
        if (p.id !== el.dataset.id) return p;
        if (el.dataset.f === 'name') return { ...p, name: el.value };
        if (el.dataset.f === 'incomeBR') return { ...p, incomeBR: parseNum(el.value) ?? 0 };
        if (el.dataset.f === 'manual' && country) return { ...p, manual: { ...p.manual, [country.code]: parseNum(el.value) } };
        return p;
      }) };
    } else if (el.dataset.h) {
      const k = el.dataset.h;
      h = { ...h, [k]: k === 'debtEnd' ? el.value : k === 'pets' ? Math.max(0, Math.round(parseNum(el.value) ?? 0)) : (parseNum(el.value) ?? 0) };
    } else return;
    const sum = box.querySelector('#hh-sum');
    if (sum) sum.innerHTML = summaryLine(h, savingsBR(h));
    persist();
    onChange(h);
  });
  box.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.f !== 'job' || !country) return;
    structural({ ...h, people: h.people.map(p => (p.id === el.dataset.id ? { ...p, jobs: { ...p.jobs, [country.code]: el.value } } : p)) });
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.addPerson !== undefined) structural(addPerson(h));
    else if (b.dataset.rmPerson) structural(removePerson(h, b.dataset.rmPerson));
    else if (b.dataset.preset) {
      const want = Number(b.dataset.preset);
      let next = h;
      while (next.people.length < want) next = addPerson(next);
      next = { ...next, people: next.people.slice(0, want) };
      structural(next);
    }
  });
}

const strip = h => { const { isExample, ...rest } = h; return rest; };
