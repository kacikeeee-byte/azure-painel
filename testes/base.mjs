/* Servidor local e aparelhos simulados para os testes de tela. */
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
let pw;
for (const d of [import.meta.url, 'file:///opt/npm-tools/node_modules/']) {
  try {
    pw = createRequire(d)('playwright');
    break;
  } catch {
    /* tenta o próximo */
  }
}
export const { chromium } = pw;
const TIPO = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};
export function servidor(raiz = 'site') {
  return new Promise(ok => {
    const s = http
      .createServer((q, r) => {
        let p = join(raiz, decodeURIComponent(new URL(q.url, 'http://x').pathname));
        if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
        if (!existsSync(p)) {
          r.writeHead(404);
          r.end();
          return;
        }
        r.writeHead(200, { 'content-type': TIPO[extname(p)] || 'application/octet-stream' });
        r.end(readFileSync(p));
      })
      .listen(0, () => ok({ url: `http://localhost:${s.address().port}/`, fecha: () => s.close() }));
  });
}
export const TELAS = {
  bluefy: { width: 390, height: 643 },
  pe: { width: 390, height: 844 },
  baixa: { width: 844, height: 300 },
  media: { width: 844, height: 340 },
  deitado: { width: 844, height: 390 },
  note: { width: 1440, height: 900 },
  pequeno: { width: 320, height: 568 },
};
/** Abre uma aba com o erro de console guardado em pg.erros. */
export async function aba(nav, url, { tela = 'bluefy', escuro = true, antes, sw = false, escala = 2 } = {}) {
  const cx = await nav.newContext({
    viewport: TELAS[tela],
    deviceScaleFactor: escala,
    colorScheme: escuro ? 'dark' : 'light',
    hasTouch: true,
    serviceWorkers: sw ? 'allow' : 'block',
    locale: 'pt-BR',
  });
  const pg = await cx.newPage();
  pg.erros = [];
  pg.on('pageerror', e => pg.erros.push('erro: ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
  pg.on('console', m => {
    if (m.type() === 'error' && !/net::ERR|Failed to load resource/.test(m.text()))
      pg.erros.push('console: ' + m.text());
  });
  await cx.route(
    u => !['localhost'].includes(u.hostname),
    r => r.abort(),
  );
  if (antes) await pg.addInitScript(antes);
  await pg.goto(url);
  await pg.waitForSelector('#abas button');
  return pg;
}
