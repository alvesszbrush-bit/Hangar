// Service worker do Alv Files. Rede primeiro (para atualizações chegarem), cache como reserva offline.
const CACHE = 'hangar-alvfiles-1.8.1';
const SHELL = ['./', './index.html', './ui/app.js?v=1.8.1', './diag.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './bg.jpg', './logo.png', './splash-1290x2796.jpg', './splash-1179x2556.jpg', './splash-1284x2778.jpg', './splash-1170x2532.jpg',
  './ui/app.css', './ui/app.js', './ui/panel.js', './ui/util.js', './ui/dialogs.js', './ui/viewers.js', './ui/home.js', './ui/i18n.js', './ui/theme.js',
  './core/zip.js', './core/zipwrite.js', './core/text.js', './core/dds.js',
  './vfs/archive.js', './vfs/opfs.js', './vfs/opfs-worker.js', './vfs/session.js', './vfs/ops.js', './vfs/rar.js', './vendor/unrar/index.js', './vendor/unrar/Extractor.js', './vendor/unrar/ExtractorData.js', './vendor/unrar/ExtractorData.helper.js', './vendor/unrar/unrar.singleton.js', './vendor/unrar/unrar.js', './vendor/unrar/unrar.wasm'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k.startsWith('hangar-')).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)).catch(() => {}); return res; }).catch(() => caches.match(r)));
});
