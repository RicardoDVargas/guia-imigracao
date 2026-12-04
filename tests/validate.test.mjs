import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateCountry, validateSpecial } from '../scripts/validate-data.mjs';

const CRIT = ['poder_compra','seguranca','facilidade_visto','custo_entrada','tempo_cidadania','emprego_perfil','qualidade_vida','clima','familia'];
const src = { id: 's1', title: 'T', url: 'https://x.gov', publisher: 'P', kind: 'oficial', topic: 'x', checked_at: '2026-12-03', verification: 'verificado' };
function minimal() {
  return {
    code: 'pt', name: 'Portugal', currency: 'EUR',
    summary: { verdict: 'ok', pros: [], cons: [] },
    scores: Object.fromEntries(CRIT.map(c => [c, { value: 5, why: 'x', source_ids: ['s1'] }])),
    visa_routes: [], costs: { pre_departure: [], arrival: [] }, cities: [],
    jobs: { roles: [] }, purchasing_power: {}, safety: {}, culture: [], laws: [],
    health_family: {}, pets: {}, consultancies: {}, citizenship: {},
    sources: [structuredClone(src)],
  };
}

test('minimal valid country has no errors', () => {
  assert.deepEqual(validateCountry(minimal()), []);
});
test('unknown source id is an error', () => {
  const c = minimal(); c.laws.push({ title: 'a', text: 'b', source_ids: ['s9'] });
  assert.ok(validateCountry(c).some(e => e.includes('s9')));
});
test('non-https url is an error', () => {
  const c = minimal(); c.sources[0].url = 'http://x.gov';
  assert.ok(validateCountry(c).some(e => e.includes('https')));
});
test('bad checked_at is an error', () => {
  const c = minimal(); c.sources[0].checked_at = '03/12/2026';
  assert.ok(validateCountry(c).some(e => e.includes('checked_at')));
});
test('bad verification is an error', () => {
  const c = minimal(); c.sources[0].verification = 'ok';
  assert.ok(validateCountry(c).some(e => e.includes('verification')));
});
test('score out of range is an error', () => {
  const c = minimal(); c.scores.clima.value = 11;
  assert.ok(validateCountry(c).some(e => e.includes('clima')));
});
test('missing score key is an error', () => {
  const c = minimal(); delete c.scores.familia;
  assert.ok(validateCountry(c).some(e => e.includes('familia')));
});
test('special validates sections source ids', () => {
  const s = { code: 'x', name: 'X', sections: [{ title: 't', text: 'x', source_ids: ['s2'] }], checklist: [], sources: [structuredClone(src)] };
  assert.ok(validateSpecial(s).some(e => e.includes('s2')));
  s.sections[0].source_ids = ['s1'];
  assert.deepEqual(validateSpecial(s), []);
});
