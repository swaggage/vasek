/* Keeps Vasek working offline, and picks up updates straight away when online.
   - The page itself (index.html): always asks GitHub for the newest copy first; the saved copy is used offline.
   - app.js / shell.js carry a version number in their address, so a new version is a new file and is fetched fresh.
   - A page and its two scripts only ever change together. A new page is shown once its scripts are here too, and until then the
     version already saved opens, all of it. GitHub answers app.js?v=new with yesterday's file for a while, so what's inside is checked.
   - Fonts and the Firebase code: the saved copy is shown at once and refreshed in the background. */
const VERSION = '202612251132', CACHE = 'vasek-202612251132';
const PARTS = v => ['app.js?v=' + v, 'shell.js?v=' + v];
const SHELL = ['./', 'index.html', ...PARTS(VERSION), 'firebase-config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const whole = async (r, v) => { if (!r.ok || !(await r.clone().text()).includes(v)) throw new Error('not that version'); return r; }; // each of the page, app.js and shell.js holds its version number
// If any file won't download, the install fails and the working version (with its saved copy) stays; the browser tries again later.
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const got = await Promise.all(SHELL.map(async (u, i) => { const r = await fetch(new Request(u, { cache: 'reload' })); if (!r.ok) throw new Error(u); return i < 4 ? whole(r, VERSION) : r; }));
    const c = await caches.open(CACHE); await Promise.all(SHELL.map((u, i) => c.put(u, got[i]))); await self.skipWaiting();
  })());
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
// The newest page, if everything it needs is here or arrives in time
async function newest(c, u, gone) {
  const res = await timeout(fetch(u.origin + u.pathname, { cache: 'no-cache', credentials: 'same-origin' }), 4000);
  if (!res.ok) throw new Error('page ' + res.status);
  const v = ((await res.clone().text()).match(/shell\.js\?v=(\d+)/) || [])[1]; if (!v) return res;
  const need = []; for (const p of PARTS(v)) if (!(await c.match(p))) need.push(p);
  const got = await Promise.all(need.map(p => fetch(p, { cache: 'no-cache' }).then(r => whole(r, v)))); if (gone()) throw new Error('slow');
  await Promise.all(need.map((p, i) => c.put(p, got[i]))); await c.put('./', res.clone()); return res;
}
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), mine = u.origin === self.location.origin;
  const ok = mine || u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com' || (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/'));
  if (!ok || (mine && u.pathname.includes('/__/'))) return;
  if (r.mode === 'navigate') {
    let late = false; setTimeout(() => { late = true; }, 6500); // then the saved version opens, and the update waits for next time
    e.respondWith(caches.open(CACHE).then(c => timeout(newest(c, u, () => late), 6500).catch(async () => (await c.match('./')) || (await c.match('index.html')) || fetch(r))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(r), part = mine && u.searchParams.has('v'); // exact address, so app.js?v=new never gets an old copy
    if (part) return hit || timeout(fetch(r, { cache: 'no-cache' }), 15000).catch(() => Response.error()); // a version never changes, so a saved one needs no second look
    const net = fetch(r, mine ? { cache: 'no-cache' } : undefined).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res; }).catch(() => hit || c.match(r, { ignoreSearch: true }));
    return hit || net;
  }));
});
