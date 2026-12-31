/* Funciona sem internet. Os arquivos do app vêm do aparelho na hora; a versão nova baixa por trás e entra quando a pessoa aceita. */
const VERSAO = '63ddac7e',
  /* o Azure e o Azure F30 moram no mesmo endereço e dividem este depósito: cada um só mexe no que é seu */
  PRE = 'azuref30-',
  APP = PRE + 'app-' + VERSAO,
  ARTE = PRE + 'arte-1',
  MAPA = PRE + 'mapa-2';
const BASE = ["./index.html","./app.js?v=63ddac7e","./app.css?v=63ddac7e","./manifest.webmanifest","./icone-180.png","./icone-192.png","./icone-512.png","./fontes/b612-latin-400-normal.woff2","./fontes/b612-latin-700-normal.woff2"];
self.addEventListener('install', e =>
  e.waitUntil(caches.open(APP).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' }))))),
);
self.addEventListener('message', e => {
  if (e.data === 'assume') self.skipWaiting();
  if (e.data === 'versao') e.ports[0].postMessage(VERSAO);
});
self.addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith(PRE) && ![APP, ARTE, MAPA].includes(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  ),
);
const guardado = async (nome, r, max) => {
  const c = await caches.open(nome),
    m = await c.match(r);
  if (m) return m;
  const x = await fetch(r);
  if (x.ok || x.type === 'opaque') {
    c.put(r, x.clone());
    if (max)
      c.keys().then(ks => {
        if (ks.length > max) ks.slice(0, 300).forEach(k => c.delete(k));
      });
  }
  return x;
};
self.addEventListener('fetch', e => {
  const r = e.request,
    u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.hostname === 'tile.openstreetmap.org') {
    e.respondWith(guardado(MAPA, r, 2500));
    return;
  }
  if (u.origin !== location.origin) return;
  const raiz = new URL('./', self.registration.scope).pathname;
  if (!u.pathname.startsWith(raiz)) return;
  const p = u.pathname.slice(raiz.length);
  if (p.startsWith('f30/')) return;
  if (p.startsWith('classico')) {
    e.respondWith(
      fetch(r)
        .then(x => {
          if (x.ok) caches.open(ARTE).then(c => c.put(r, x.clone()));
          return x.clone();
        })
        .catch(() => caches.match(r)),
    );
    return;
  }
  if (p.startsWith('skins/')) {
    e.respondWith(guardado(ARTE, r));
    return;
  }
  e.respondWith(
    caches
      .open(APP)
      .then(c => c.match(p === '' ? './index.html' : r, { ignoreSearch: p === '' || p === 'index.html' }))
      .then(m => m || fetch(r)),
  );
});
