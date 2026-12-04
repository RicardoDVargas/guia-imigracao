// Armazenamento do progresso: db do artefato (compartilhado entre aparelhos) com cópia local.
const PREFIX = 'guia-imigracao:';

function withTimeout(p, ms) {
  return new Promise(resolve => {
    const t = setTimeout(() => resolve(null), ms);
    Promise.resolve(p).then(v => { clearTimeout(t); resolve(v); }, () => { clearTimeout(t); resolve(null); });
  });
}

export async function createStore({ use, storage = globalThis.localStorage, timeoutMs = 10000 } = {}) {
  const mem = new Map();
  const local = {
    get(k) {
      try { const v = storage?.getItem(PREFIX + k); if (v !== null && v !== undefined) return JSON.parse(v); } catch {}
      return mem.has(k) ? mem.get(k) : undefined;
    },
    set(k, v) {
      mem.set(k, v);
      try { storage?.setItem(PREFIX + k, JSON.stringify(v)); } catch {}
    },
  };

  let db = null;
  try { db = use ? await withTimeout(use('db'), timeoutMs) : null; } catch { db = null; }

  const queues = new Map(); // uma escrita por vez por documento
  const store = {
    mode: db ? 'db' : 'local',
    onError: null,
    async get(key) {
      if (db) {
        try {
          const snap = await withTimeout(db.doc('state/' + key).get(), timeoutMs);
          if (snap && snap.exists) {
            const v = snap.data()?.value;
            local.set(key, v);
            return v;
          }
        } catch (e) { store.onError?.(e); }
      }
      return local.get(key);
    },
    async set(key, value) {
      local.set(key, value);
      if (!db) return;
      const prev = queues.get(key) || Promise.resolve();
      const next = prev.then(() => db.doc('state/' + key).set({ value })).catch(e => { store.onError?.(e); });
      queues.set(key, next);
      await next;
    },
  };
  return store;
}
