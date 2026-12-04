// Valida os JSON de pesquisa: schema mínimo + todas as referências de fontes.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CRITERIA = ['poder_compra','seguranca','facilidade_visto','custo_entrada','tempo_cidadania','emprego_perfil','qualidade_vida','clima','familia'];
const VERIF = ['verificado','corrigido','nao-confirmado'];
const KINDS = ['oficial','secundaria'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function collectRefs(node, path, out) {
  if (Array.isArray(node)) node.forEach((v, i) => collectRefs(v, `${path}[${i}]`, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === 'sources') continue;
      if (k === 'source_ids') {
        if (!Array.isArray(v)) out.push({ path, id: null });
        else v.forEach(id => out.push({ path, id }));
      } else collectRefs(v, `${path}.${k}`, out);
    }
  }
}

function checkSources(obj, errs) {
  const ids = new Set();
  if (!Array.isArray(obj.sources)) { errs.push('sources ausente'); return ids; }
  for (const s of obj.sources) {
    const tag = `fonte ${s.id}`;
    if (!s.id) errs.push('fonte sem id');
    else if (ids.has(s.id)) errs.push(`${tag}: id duplicado`);
    ids.add(s.id);
    if (typeof s.url !== 'string' || !s.url.startsWith('https://')) errs.push(`${tag}: url deve começar com https://`);
    if (!DATE.test(s.checked_at || '')) errs.push(`${tag}: checked_at inválido (${s.checked_at})`);
    if (!VERIF.includes(s.verification)) errs.push(`${tag}: verification inválido (${s.verification})`);
    if (s.kind && !KINDS.includes(s.kind)) errs.push(`${tag}: kind inválido (${s.kind})`);
    if (!s.title) errs.push(`${tag}: sem título`);
  }
  return ids;
}

function checkRefs(obj, ids, errs) {
  const refs = [];
  collectRefs(obj, obj.code || '', refs);
  for (const r of refs) {
    if (r.id === null) errs.push(`${r.path}: source_ids deve ser lista`);
    else if (!ids.has(r.id)) errs.push(`${r.path}: fonte inexistente ${r.id}`);
  }
}

export function validateCountry(c) {
  const errs = [];
  for (const k of ['code','name','currency','summary','scores','visa_routes','costs','cities','jobs','purchasing_power','safety','culture','laws','health_family','pets','consultancies','citizenship'])
    if (c[k] === undefined) errs.push(`campo ausente: ${k}`);
  for (const cr of CRITERIA) {
    const s = c.scores?.[cr];
    if (!s) { errs.push(`score ausente: ${cr}`); continue; }
    if (typeof s.value !== 'number' || s.value < 0 || s.value > 10) errs.push(`score ${cr} fora de 0–10 (${s.value})`);
  }
  const ids = checkSources(c, errs);
  checkRefs(c, ids, errs);
  return errs;
}

export function validateSpecial(s) {
  const errs = [];
  for (const k of ['code','name','sections']) if (s[k] === undefined) errs.push(`campo ausente: ${k}`);
  const ids = checkSources(s, errs);
  checkRefs(s, ids, errs);
  return errs;
}

// CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
  let total = 0;
  const run = (dir, fn) => {
    const d = join(root, dir);
    if (!existsSync(d)) return;
    for (const f of readdirSync(d).filter(f => f.endsWith('.json'))) {
      let errs;
      try { errs = fn(JSON.parse(readFileSync(join(d, f), 'utf8'))); }
      catch (e) { errs = [`JSON inválido: ${e.message}`]; }
      if (errs.length) { console.log(`\n${dir}/${f}: ${errs.length} erro(s)`); errs.slice(0, 40).forEach(e => console.log('  - ' + e)); }
      total += errs.length;
    }
  };
  run('countries', validateCountry);
  run('special', validateSpecial);
  console.log(total ? `\nFALHOU — ${total} erros` : 'OK — 0 erros');
  process.exit(total ? 1 : 0);
}
