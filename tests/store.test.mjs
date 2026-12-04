import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../site/js/store.js';

function memStorage() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m };
}
function fakeDb() {
  const docs = new Map(), calls = [];
  return {
    calls, docs,
    doc(path) {
      return {
        path,
        async get() { return { exists: docs.has(path), data: () => docs.get(path) }; },
        async set(d) { calls.push([path, d]); docs.set(path, d); },
      };
    },
  };
}

test('db null → local mode, values persist in storage', async () => {
  const storage = memStorage();
  const s = await createStore({ use: async () => null, storage });
  assert.equal(s.mode, 'local');
  await s.set('plan', { a: 1 });
  assert.deepEqual(await s.get('plan'), { a: 1 });
  assert.ok(storage._m.has('guia-imigracao:plan'));
});

test('use never resolves → local after timeout', async () => {
  const s = await createStore({ use: () => new Promise(() => {}), storage: memStorage(), timeoutMs: 20 });
  assert.equal(s.mode, 'local');
});

test('use rejects → local', async () => {
  const s = await createStore({ use: async () => { throw new Error('x'); }, storage: memStorage(), timeoutMs: 20 });
  assert.equal(s.mode, 'local');
});

test('db ok → writes state/<key> with {value}', async () => {
  const db = fakeDb();
  const s = await createStore({ use: async () => db, storage: memStorage() });
  assert.equal(s.mode, 'db');
  await s.set('plan', { done: ['x'] });
  assert.deepEqual(db.calls[0], ['state/plan', { value: { done: ['x'] } }]);
  assert.deepEqual(await s.get('plan'), { done: ['x'] });
});

test('db missing doc falls back to local copy', async () => {
  const storage = memStorage();
  storage.setItem('guia-imigracao:notes', JSON.stringify({ pt: 'oi' }));
  const s = await createStore({ use: async () => fakeDb(), storage });
  assert.deepEqual(await s.get('notes'), { pt: 'oi' });
});

test('db write failure keeps local copy and reports', async () => {
  const db = fakeDb();
  db.doc = path => ({ async get() { return { exists: false }; }, async set() { throw { code: 'invalid_argument' }; } });
  const storage = memStorage();
  const s = await createStore({ use: async () => db, storage });
  const errs = [];
  s.onError = e => errs.push(e);
  await s.set('plan', { a: 2 });
  assert.deepEqual(await s.get('plan'), { a: 2 });
  assert.equal(errs.length, 1);
});

test('storage that throws does not break the store', async () => {
  const storage = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
  const s = await createStore({ use: async () => null, storage });
  await s.set('k', 1);
  assert.equal(await s.get('k'), 1); // memória da sessão
});
