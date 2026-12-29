// Приложение открывается без сети. Меняйте номер при каждом обновлении.
// Кэши других приложений на этом же адресе остаются на месте.
const V = 'nurgul-cleaning-almaty-3', FILES = ['./', 'index.html', 'config.js', 'css/app.css', 'css/fonts.css', ...['protect', 'util', 'price', 'totp', 'api', 'art', 'ui', 'site', 'worker', 'admin', 'app', 'qrcode'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('nurgul-cleaning-almaty-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin || !e.request.url.startsWith(registration.scope)) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.open(V).then(c => c.match(e.request, { ignoreSearch: true }).then(r => r || c.match('index.html'))))); });
