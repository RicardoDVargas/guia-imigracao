// Carrega os JSON de pesquisa e monta o índice global de fontes.
export const COUNTRY_CODES = ['pt', 'es', 'ie', 'nl', 'de', 'ca', 'us', 'nz'];
export const SPECIAL_CODES = ['espanha-netos', 'italia', 'brasil-base'];

async function getJSON(path) {
  try {
    const r = await fetch(path, { cache: 'no-cache' });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

export async function loadAll(onProgress = () => {}) {
  let done = 0;
  const total = COUNTRY_CODES.length + SPECIAL_CODES.length + 2;
  const tick = x => { onProgress(++done, total); return x; };
  const [summary, fx, planTemplate, countries, specials] = await Promise.all([
    getJSON('data/summary.json'),
    getJSON('data/fx.json').then(tick),
    getJSON('data/plan-template.json').then(tick),
    Promise.all(COUNTRY_CODES.map(c => getJSON(`data/countries/${c}.json`).then(tick))),
    Promise.all(SPECIAL_CODES.map(c => getJSON(`data/special/${c}.json`).then(tick))),
  ]);
  const data = {
    summary,
    fx: fx || { date: null, rates: {} },
    planTemplate: planTemplate || { phases: [] },
    countries: countries.filter(Boolean),
    special: Object.fromEntries(SPECIAL_CODES.map((c, i) => [c, specials[i]]).filter(([, v]) => v)),
  };
  data.byCode = Object.fromEntries(data.countries.map(c => [c.code, c]));
  data.sources = new Map();
  for (const doc of [...data.countries, ...Object.values(data.special)]) {
    for (const s of doc.sources || []) data.sources.set(`${doc.code}:${s.id}`, { ...s, owner: doc.code, ownerName: doc.name });
  }
  return data;
}
