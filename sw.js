/* Keeps Vasek working offline, and picks up updates straight away when online.
   - The page itself (index.html): always asks GitHub for the newest copy first; the saved copy is only used offline.
   - app.js / shell.js carry a version number in their address, so a new version is a new file and is fetched fresh.
   - Fonts and the Firebase code: the saved copy is shown at once and refreshed in the background. */
const CACHE = 'vasek-202612250401';
const SHELL = ['./', 'index.html', 'app.js?v=202612250401', 'shell.js?v=202612250401', 'firebase-config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
// If any file won't download, the install fails and the working version (with its saved copy) stays; the browser tries again later.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Before the old copies go, bring the fonts and the Firebase code across: without them the next start would need a connection.
const keepOthers = async old => {
  const to = await caches.open(CACHE);
  for (const k of old) {
    const from = await caches.open(k);
    for (const r of await from.keys()) if (new URL(r.url).origin !== self.location.origin && !(await to.match(r))) await to.put(r, await from.match(r));
  }
};
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => ks.filter(k => k !== CACHE)).then(old => keepOthers(old).catch(() => {}).then(() => Promise.all(old.map(k => caches.delete(k))))).then(() => self.clients.claim()));
});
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
