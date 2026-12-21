// Работа без интернета: сначала пробуем сеть (чтобы новые уроки приходили сразу),
// а если сети нет — отдаём сохранённую копию.
const V = 'nl-v1';
const SHELL = ['./', 'index.html', 'data.json', 'manifest.webmanifest', 'vendor/marked.min.js',
  'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const keep = (req, res) => {
  if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(V).then(c => c.put(req, copy)); }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    // data.json всегда сверяем с сервером, чтобы новый урок появился без задержки
    const net = url.pathname.endsWith('/data.json') ? fetch(req.url, { cache: 'no-cache' }) : fetch(req);
    e.respondWith(net.then(res => keep(req, res)).catch(() =>
      caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
    return;
  }

  // шрифты Google: берём из копии, если есть
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => keep(req, res))));
  }
});
