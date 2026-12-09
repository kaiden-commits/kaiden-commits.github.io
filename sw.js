// Makes the site installable and gives a kind page when there is no signal. Books are never stored.
const V = 'sm1';
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(['/offline', '/style.css', '/icon.svg'])).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('/offline'))); });
