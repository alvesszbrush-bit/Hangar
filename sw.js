// Service worker do Hangar. Rede primeiro (para atualizações chegarem), cache como reserva offline.
const CACHE = 'hangar-0.2.0-etapa1';
const SHELL = ['./', './index.html', './diag.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png',
  './ui/app.css', './ui/app.js', './ui/panel.js', './ui/util.js', './core/zip.js', './vfs/archive.js', './vfs/opfs.js', './vfs/session.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k.startsWith('hangar-')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)).catch(() => {}); return res; }).catch(() => caches.match(r)));
});
