import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, addPerson, removePerson, savingsBR, jobsAbroad, livingAbroad, scenarioAbroad, MANUAL, NONE } from '../site/js/household.js';

const country = {
  code: 'xx', currency: 'EUR',
  jobs: { roles: [
    { role: 'Gerente', level: 'perfil', net_month: 3000 },
    { role: 'Atendente', level: 'entrada', net_month: 1500 },
  ] },
  cities: [{ name: 'A', rent_1br: 900, rent_2br: 1200, living_couple_ex_rent: 1500, currency: 'EUR' }],
};

test('normalize: vazio vira exemplo de 2 pessoas, marcado como exemplo', () => {
  const h = normalize(null);
  assert.equal(h.people.length, 2);
  assert.equal(h.isExample, true);
  assert.equal(normalize({ people: [{ name: 'Ana', incomeBR: '2.000' }] }).people[0].incomeBR, 2000);
});
test('add e remove pessoa; nunca fica sem ninguém', () => {
  let h = normalize({ people: [{ id: 'p1', incomeBR: 1 }] });
  h = addPerson(h);
  assert.equal(h.people.length, 2);
  assert.notEqual(h.people[0].id, h.people[1].id);
  h = removePerson(h, h.people[1].id);
  assert.equal(removePerson(h, h.people[0].id).people.length, 1);
});
test('savingsBR: soma as rendas, tira gastos e dívidas', () => {
  const h = normalize({ people: [{ incomeBR: 3000 }, { incomeBR: 2000 }], expensesBR: 3500, debtMonthly: 500 });
  assert.deepEqual(savingsBR(h), { income: 5000, now: 1000, after: 1500 });
});
test('jobsAbroad: padrão entrada, escolhido, manual e não trabalha', () => {
  const h = normalize({ people: [
    { id: 'a', jobs: {} },
    { id: 'b', jobs: { xx: 'Gerente' } },
    { id: 'c', jobs: { xx: MANUAL }, manual: { xx: '2.200' } },
    { id: 'd', jobs: { xx: NONE } },
  ] });
  assert.deepEqual(jobsAbroad(country, h).map(j => j.net), [1500, 3000, 2200, 0]);
});
test('livingAbroad: 1 pessoa paga menos gastos; 3 pessoas usam 2 quartos', () => {
  const one = livingAbroad(country, normalize({ people: [{}] }));
  assert.equal(one.rent, 900);
  assert.equal(one.living, 1000);
  const three = livingAbroad(country, normalize({ people: [{}, {}, {}] }));
  assert.equal(three.rent, 1200);
  assert.equal(three.living, 2000);
});
test('scenarioAbroad: sobra = renda − custo', () => {
  const s = scenarioAbroad(country, normalize({ people: [{ jobs: { xx: 'Gerente' } }] }));
  assert.equal(s.surplus, 3000 - 1900);
});
