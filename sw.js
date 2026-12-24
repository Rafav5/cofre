/* Service worker: o app abre sem internet. Arquivos próprios: rede primeiro (pega atualizações), cache como reserva. */
const VERSAO = 'cofre-v11';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'core.js', 'trofeus.js', 'avisos.js', 'motor.js', 'ia.js', 'bens.js', 'sprites.js', 'app.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r && r.status === 200) { const c = r.clone(); caches.open(VERSAO).then((ca) => ca.put(e.request, c)); }
      return r;
    }).catch(() => caches.match(e.request).then((m) => m || caches.match('index.html')))
  );
});
