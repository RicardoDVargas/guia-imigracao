import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toBRL, monthsToBuy, homeYears, rankCountries, simulateSavings, moveCost, addMonths, householdFactor } from '../site/js/calc.js';

const fx = { rates: { EUR: 6, USD: 5 } };

test('toBRL converts and handles missing', () => {
  assert.equal(toBRL(100, 'EUR', fx), 600);
  assert.equal(toBRL(100, 'BRL', fx), 100);
  assert.equal(toBRL(1, 'XYZ', fx), null);
  assert.equal(toBRL(undefined, 'EUR', fx), null);
  assert.equal(toBRL(NaN, 'EUR', fx), null);
});

test('monthsToBuy', () => {
  assert.equal(monthsToBuy(30000, 3000), 10);
  assert.equal(monthsToBuy(30000, 0), null);
  assert.equal(monthsToBuy(30000, -5), null);
  assert.equal(monthsToBuy(0, 100), null);
});

test('homeYears: down payment then payoff', () => {
  const r = homeYears({ price: 300000, downPct: 20, ratePct: 0, years: 30, monthlySurplus: 2000 });
  assert.equal(r.downMonths, 30);              // 60000 / 2000
  assert.equal(Math.round(r.installment), 667); // 240000/360
  assert.equal(r.cashYears, 12.5);             // 300000/2000/12
  assert.equal(r.yearsTotal, 2.5 + 30);        // parcela cabe → prazo cheio
});
test('homeYears: paying the whole surplus shortens the loan', () => {
  const r = homeYears({ price: 300000, downPct: 20, ratePct: 0, years: 30, monthlySurplus: 2000, payAllSurplus: true });
  assert.equal(r.yearsTotal, 2.5 + 10);        // 240000/2000/12
});
test('homeYears: surplus never covers interest', () => {
  const r = homeYears({ price: 1e6, downPct: 10, ratePct: 12, years: 30, monthlySurplus: 100, payAllSurplus: true });
  assert.equal(r.yearsTotal, null);
});
test('homeYears: invalid input', () => {
  assert.equal(homeYears({ price: 0, downPct: 20, ratePct: 3, years: 30, monthlySurplus: 100 }), null);
  assert.equal(homeYears({ price: 1000, downPct: 20, ratePct: 3, years: 30, monthlySurplus: 0 }), null);
});

const C = (code, name, v) => ({ code, name, scores: { a: { value: v.a }, b: { value: v.b } } });
test('rankCountries weighted average sorted desc', () => {
  const r = rankCountries([C('x', 'Xis', { a: 2, b: 10 }), C('y', 'Ypsilon', { a: 8, b: 4 })], { a: 3, b: 1 });
  assert.deepEqual(r.map(x => x.code), ['y', 'x']);
  assert.equal(r[0].score, 7);                 // (8*3+4)/4
});
test('rankCountries zero weights → alphabetical, null score', () => {
  const r = rankCountries([C('z', 'Zeta', { a: 9, b: 9 }), C('a', 'Alfa', { a: 1, b: 1 })], { a: 0, b: 0 });
  assert.deepEqual(r.map(x => x.code), ['a', 'z']);
  assert.equal(r[0].score, null);
});
test('rankCountries missing score counts as no data (ignored)', () => {
  const r = rankCountries([{ code: 'q', name: 'Q', scores: { a: { value: 6 } } }], { a: 1, b: 1 });
  assert.equal(r[0].score, 6);
});

test('addMonths', () => {
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2027-01', 24), '2029-01');
});
test('simulateSavings reaches goal after debt ends', () => {
  const r = simulateSavings({ start: 0, monthlyNow: 500, monthlyAfterDebt: 2000, debtEndYm: '2027-02', goal: 5000, fromYm: '2027-01' });
  // jan 500, fev 1000, mar 3000, abr 5000
  assert.equal(r.reachedYm, '2027-04');
  assert.equal(r.months[0].balance, 500);
});
test('simulateSavings extras (venda do carro)', () => {
  const r = simulateSavings({ start: 0, monthlyNow: 100, monthlyAfterDebt: 100, goal: 10000, fromYm: '2027-01', extras: [{ ym: '2027-02', amount: 9800 }] });
  assert.equal(r.reachedYm, '2027-02');
});
test('simulateSavings never reaching goal stops at 120 months', () => {
  const r = simulateSavings({ start: 0, monthlyNow: 0, monthlyAfterDebt: 0, goal: 1000, fromYm: '2027-01' });
  assert.equal(r.reachedYm, null);
  assert.equal(r.months.length, 120);
});

const country = {
  costs: {
    pre_departure: [
      { item: 'Passagem', min: 3000, max: 5000, currency: 'BRL', per: 'pessoa' },
      { item: 'Transporte gato', min: 1000, max: 2000, currency: 'BRL', per: 'gato' },
    ],
    arrival: [{ item: 'Caução', min: 1000, max: 1000, currency: 'EUR', per: 'casal' }],
    proof_of_funds: { amount: 1000, currency: 'EUR', per: 'pessoa' },
  },
  visa_routes: [{ id: 'v', costs: [{ item: 'Taxa visto', amount: 100, currency: 'EUR', per: 'pessoa' }] }],
};
test('moveCost juntos multiplies per pessoa and per gato', () => {
  const r = moveCost(country, 'v', { scenario: 'juntos', cats: 2 }, fx);
  // passagem 6000–10000, gatos 2000–4000, caução 6000, visto 1200, fundos 12000
  assert.equal(r.totalMin, 6000 + 2000 + 6000 + 1200 + 12000);
  assert.equal(r.totalMax, 10000 + 4000 + 6000 + 1200 + 12000);
  assert.equal(r.firstStageMin, r.totalMin);
});
test('moveCost separados: first stage carries one person', () => {
  const r = moveCost(country, 'v', { scenario: 'separados', cats: 2 }, fx);
  assert.equal(r.totalMin, 6000 + 2000 + 6000 + 1200 + 12000);
  // 1ª etapa: 1 passagem, 1 visto, 1 fundos, caução; gatos vão com o segundo
  assert.equal(r.firstStageMin, 3000 + 6000 + 600 + 6000);
});
test('moveCost unknown currency is flagged, not NaN', () => {
  const c = structuredClone(country); c.costs.arrival[0].currency = 'XYZ';
  const r = moveCost(c, 'v', { scenario: 'juntos', cats: 2 }, fx);
  assert.ok(Number.isFinite(r.totalMin));
  assert.equal(r.missing.length, 1);
});

// Regras v2: per "um", alternativas (alt), itens só de algumas rotas (routes), reserva vs comprovação.
const c2 = {
  costs: {
    pre_departure: [
      { item: 'Passagem', min: 1000, max: 1000, currency: 'BRL', per: 'pessoa' },
      { item: 'Só rota w', min: 777, max: 777, currency: 'BRL', per: 'casal', routes: ['w'] },
    ],
    arrival: [
      { item: 'Caução Braga', min: 1000, max: 1000, currency: 'BRL', per: 'casal', alt: 'caucao' },
      { item: 'Caução Lisboa', min: 3000, max: 3000, currency: 'BRL', per: 'casal', alt: 'caucao' },
      { item: '3 meses de vida', min: 5000, max: 6000, currency: 'BRL', per: 'casal', reserve: true },
    ],
    proof_of_funds: { amount: 8000, currency: 'BRL', per: 'casal' },
  },
  visa_routes: [{ id: 'v', costs: [{ item: 'Faculdade', amount: 2000, currency: 'BRL', per: 'um' }] }, { id: 'w', costs: [] }],
};
test('moveCost v2: um, alt, routes, reserve', () => {
  const r = moveCost(c2, 'v', { scenario: 'juntos', cats: 2 }, fx);
  // passagem 2000 + faculdade 2000 + caução min 1000 / max 3000 + reserva max(5000|6000, 8000)=8000
  assert.equal(r.totalMin, 2000 + 2000 + 1000 + 8000);
  assert.equal(r.totalMax, 2000 + 2000 + 3000 + 8000);
  assert.ok(!r.items.some(i => i.item === 'Só rota w'));
  assert.ok(r.items.find(i => i.item === 'Caução Lisboa').alt);
  assert.equal(r.reserveMin, 8000);
});
test('moveCost v2: reserve larger than proof wins', () => {
  const c = structuredClone(c2); c.costs.proof_of_funds.amount = 1000;
  const r = moveCost(c, 'v', { scenario: 'juntos', cats: 2 }, fx);
  assert.equal(r.reserveMin, 5000);
  assert.equal(r.reserveMax, 6000);
});
test('moveCost: route proof_of_funds overrides country', () => {
  const c = structuredClone(c2);
  c.visa_routes[0].proof_of_funds = { amount: 20000, currency: 'BRL', per: 'casal' };
  const r = moveCost(c, 'v', { scenario: 'juntos', cats: 2 }, fx);
  assert.equal(r.reserveMin, 20000);
  const w = moveCost(c, 'w', { scenario: 'juntos', cats: 2 }, fx);
  assert.equal(w.reserveMin, 8000);
});

test('moveCost: pets-only items drop out with zero cats', () => {
  const c = structuredClone(c2);
  c.costs.pre_departure.push({ item: 'Estadia com gatos', min: 900, max: 900, currency: 'BRL', per: 'um', pets: true });
  const withCats = moveCost(c, 'v', { scenario: 'juntos', cats: 2 }, fx);
  const noCats = moveCost(c, 'v', { scenario: 'juntos', cats: 0 }, fx);
  assert.equal(withCats.totalMin - noCats.totalMin, 900);
  assert.ok(!noCats.items.some(i => i.item === 'Estadia com gatos'));
});

import { parseNum } from '../site/js/calc.js';
test('parseNum accepts Brazilian and plain formats', () => {
  assert.equal(parseNum('1.500'), 1500);
  assert.equal(parseNum('1.500,50'), 1500.5);
  assert.equal(parseNum('1500,5'), 1500.5);
  assert.equal(parseNum('6.0696'), 6.0696);
  assert.equal(parseNum('1500'), 1500);
  assert.equal(parseNum(' R$ 2.000 '), 2000);
  assert.equal(parseNum(''), null);
  assert.equal(parseNum('abc'), null);
  assert.equal(parseNum(42), 42);
});

// Família de qualquer tamanho
const hh = {
  costs: {
    pre_departure: [{ item: 'Passagem', min: 1000, max: 1000, currency: 'BRL', per: 'pessoa' }],
    arrival: [
      { item: 'Caução', min: 900, max: 900, currency: 'BRL', per: 'familia' },
      { item: 'Vida 3 meses (base 2 pessoas)', min: 6000, max: 6000, currency: 'BRL', per: 'familia', reserve: true },
    ],
  },
  visa_routes: [
    { id: 'p', costs: [], proof_of_funds: { amount: 1000, currency: 'BRL', per: 'pessoa' } },
    { id: 't', costs: [], proof_of_funds: { amount: 5000, currency: 'BRL', per: 'titular', extra_per_person: 2000 } },
  ],
};
test('householdFactor: 1 pessoa, casal e família', () => {
  assert.equal(householdFactor(2), 1);
  assert.equal(Math.round(householdFactor(1) * 100), 67);
  assert.equal(Math.round(householdFactor(4) * 100), 167);
});
test('moveCost: 1 pessoa — passagem ×1 e reserva menor', () => {
  const r = moveCost(hh, 'p', { people: 1, pets: 0 }, fx);
  assert.equal(r.totalMin, 1000 + 900 + 4000); // reserva 6000×(1/1,5)=4000 > comprovação 1000
});
test('moveCost: 4 pessoas — passagem ×4, comprovação por pessoa', () => {
  const r = moveCost(hh, 'p', { people: 4, pets: 0 }, fx);
  assert.equal(r.totalMin, 4000 + 900 + 10000); // reserva 6000×2,5/1,5=10000 > comprovação 4000
});
test('moveCost: comprovação do titular + extra por pessoa', () => {
  const r = moveCost(hh, 't', { people: 3, pets: 0 }, fx);
  assert.equal(r.proof, 5000 + 2 * 2000);
  assert.equal(r.reserveMin, 9000);
});
test('moveCost: aceita cats como sinônimo de pets', () => {
  const a = moveCost(country, 'v', { cats: 1 }, fx), b = moveCost(country, 'v', { pets: 1 }, fx);
  assert.equal(a.totalMin, b.totalMin);
});
