// Offline support.
// The page itself is network-first, so a new version shows the first time you open the app.
// If the network is slow (over 3 seconds) or offline, the cached copy is used instead.
// Other files (icon, manifest) are served from cache and refreshed in the background.
const CACHE = 'barlog-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (isPage) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const net = fetch(req, { cache: 'no-store' }).then(r => { if (r.ok) c.put(req, r.clone()); return r; });
      const cached = () => c.match(req, { ignoreSearch: true }).then(h => h || c.match('./index.html'));
      const timeout = new Promise(res => setTimeout(() => res(null), 3000));
      try {
        const r = await Promise.race([net, timeout]);
        if (r) return r;
        return (await cached()) || net;
      } catch (err) { return (await cached()) || Response.error(); }
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req);
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
