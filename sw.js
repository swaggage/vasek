/* Keeps Vasek working offline, and picks up updates straight away when online.
   - The page itself (index.html): always asks GitHub for the newest copy first; the saved copy is only used offline.
   - app.js / shell.js carry a version number in their address, so a new version is a new file and is fetched fresh.
   - Fonts and the Firebase code: the saved copy is shown at once and refreshed in the background. */
const CACHE = 'vasek-202612092245';
const SHELL = ['./', 'index.html', 'app.js?v=202612092245', 'shell.js?v=202612092245', 'firebase-config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))]);
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), mine = u.origin === self.location.origin;
  const ok = mine || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com' || (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/'));
  if (!ok || (mine && u.pathname.includes('/__/'))) return;
  if (r.mode === 'navigate') { // newest page first (4 s), saved page when offline
    e.respondWith(caches.open(CACHE).then(async c => {
      try { const res = await timeout(fetch(u.origin + u.pathname, { cache: 'no-cache', credentials: 'same-origin' }), 4000); if (res && res.ok) c.put('./', res.clone()); return res; }
      catch (_) { return (await c.match('./')) || (await c.match('index.html')) || Response.error(); }
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(r); // exact address, so app.js?v=new never gets an old copy
    const net = fetch(r, mine ? { cache: 'no-cache' } : undefined).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res; }).catch(() => hit || c.match(r, { ignoreSearch: true }));
    return hit || net;
  }));
});
