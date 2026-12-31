/* Funciona sem internet. Os arquivos do app vêm do aparelho na hora; a versão nova baixa por trás e entra quando a pessoa aceita. */
const VERSAO = 'c7ae2f19',
  APP = 'azure-app-' + VERSAO,
  ARTE = 'azure-arte-1',
  MAPA = 'azure-mapa-2';
const BASE = ["./index.html","./app.js?v=c7ae2f19","./app.css?v=c7ae2f19","./manifest.webmanifest","./icone-180.png","./icone-192.png","./icone-512.png","./fontes/b612-latin-400-normal.woff2","./fontes/b612-latin-700-normal.woff2"];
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
      .then(ks => Promise.all(ks.filter(k => ![APP, ARTE, MAPA].includes(k)).map(k => caches.delete(k))))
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
