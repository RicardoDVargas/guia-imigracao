// Abre cada rota do site em dist/ e reporta erros de console. Uso: node scripts/smoke.mjs [largura]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
const root = new URL('../dist/', import.meta.url).pathname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const srv = http.createServer(async (q, r) => {
  try { const p = join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); const b = await readFile(p); r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8765);
const routes = ['inicio','plano','ranking','calculadora','simulador','pt','es','ie','nl','de','ca','us','nz','espanha-netos','italia','fontes'];
const width = Number(process.argv[2] || 1280);
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width, height: 900 } });
const errs = [];
pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
pg.on('pageerror', e => errs.push(String(e)));
await pg.goto('http://localhost:8765/index.html#inicio');
await pg.waitForSelector('#app h1', { timeout: 15000 });
for (const r of routes) {
  await pg.evaluate(h => { location.hash = h; }, r);
  await pg.waitForTimeout(250);
  const h1 = await pg.$eval('#app h1', e => e.textContent).catch(() => '(sem h1)');
  const overflow = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  console.log(`${r.padEnd(14)} ${overflow ? 'OVERFLOW ' : ''}${h1.slice(0, 70)}`);
  if (process.env.SHOTS) await pg.screenshot({ path: `${process.env.SHOTS}/${r}-${width}.png`, fullPage: false });
}
console.log(errs.length ? `ERROS:\n${[...new Set(errs)].join('\n')}` : 'Sem erros de console');
await b.close(); srv.close();
