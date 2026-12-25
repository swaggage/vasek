/* =====================================================================================================
   DEMO MODE, 1 of 3: THE WALL. Runs before app.js, and only on the page opened with ?demo=
   The app itself is the real one, unchanged. What it can reach is not:
   - localStorage, sessionStorage   two empty lists in memory. The real ones are read once, for the look, colours and language.
   - indexedDB, caches              not there, so neither Money's keys, the safety copies nor Firebase's store can be opened.
   - the internet                   answered from made-up data or refused. A Content-Security-Policy makes the browser refuse too.
   - the phone app                  not there, so no alarm, reminder, widget, location or phone time call can be made.
   - the database                   a list in memory (demoDb). shell.js, which holds Firebase and the sign-in, is never loaded.
   Everything goes when the page closes. If any part can't be put in place, demoWall() throws and the demo doesn't start.
   ===================================================================================================== */
const demoReal = k => { try { return window.localStorage.getItem(k); } catch (_) { return null; } }; // asked before the wall goes up, never after
class DemoStore { // what localStorage can do, in memory
  constructor(seed, heard) { this.m = new Map(Object.entries(seed)); this.heard = heard; }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(String(k)) ? this.m.get(String(k)) : null; }
  setItem(k, v) { this.m.set(String(k), String(v)); if (this.heard) this.heard(String(k), String(v)); }
  removeItem(k) { this.m.delete(String(k)); }
  clear() { this.m.clear(); }
}
function demoWall({ local, heard, answer, place, say }) {
  const put = (o, k, value) => { Object.defineProperty(o, k, { value, configurable: false, writable: false, enumerable: true }); if (o[k] !== value) throw new Error('demo wall: ' + k); };
  const no = () => Promise.reject(new TypeError('Not in the demo'));
  const csp = document.createElement('meta'); csp.httpEquiv = 'Content-Security-Policy'; // the browser's own lock, behind the ones below
  csp.content = "connect-src 'none'; img-src 'self' data: blob:; form-action 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'"; document.head.appendChild(csp);
  put(window, 'localStorage', new DemoStore(local, heard)); put(window, 'sessionStorage', new DemoStore({}));
  for (const k of ['indexedDB', 'caches', 'BroadcastChannel', 'WebSocket', 'EventSource', 'XMLHttpRequest', 'Worker', 'SharedWorker', 'cookieStore']) if (k in window) put(window, k, undefined);
  put(window, 'fetch', async u => { const j = answer(String((u && u.url) || u)); if (!j) return no(); return new Response(JSON.stringify(j), { status: 200, headers: { 'Content-Type': 'application/json' } }); });
  put(window, 'open', () => { say(); return null; });
  // In the phone app this is the way to everything Android does. Its own messages still arrive (paused, resumed), so it has to answer to them.
  put(window, 'Capacitor', { isNativePlatform: () => false, getPlatform: () => 'web', PluginHeaders: [], Plugins: {}, nativePromise: no, nativeCallback: () => '', addListener: () => ({ remove() {} }), fromNative() {}, triggerEvent: () => false });
  put(window, 'Notification', class { static get permission() { return 'denied'; } static requestPermission() { return Promise.resolve('denied'); } close() {} });
  for (const k of ['serviceWorker', 'storage', 'credentials', 'locks', 'usb', 'bluetooth', 'contacts']) if (k in navigator) put(navigator, k, undefined);
  put(navigator, 'sendBeacon', () => false);
  put(navigator, 'geolocation', { getCurrentPosition: ok => setTimeout(() => ok({ coords: { latitude: place.la, longitude: place.lo } }), 200), watchPosition: () => 0, clearWatch() {} }); // “Where I am” is the made-up town
  addEventListener('click', e => { // links lead out of the demo, so they only say so. The app still hears the tap
    const a = e.target.closest && e.target.closest('a[href]'); if (!a || /^#/.test(a.getAttribute('href')) || a.closest('#demobar')) return;
    e.preventDefault(); say();
  }, true);
}

/* The database: what shell.js hands the app, over a list in memory. No Firebase, and nothing to send. */
function demoDb(docs) {
  const data = new Map(Object.entries(docs)), ears = new Set(), copy = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x)), isO = x => !!x && typeof x === 'object' && !Array.isArray(x), meta = { fromCache: false, hasPendingWrites: false };
  const snap = p => ({ id: p.split('/').pop(), exists: data.has(p), data: () => copy(data.get(p)), metadata: meta }), up = p => p.slice(0, p.lastIndexOf('/'));
  const tell = p => setTimeout(() => ears.forEach(e => (e.path === p || e.path === up(p)) && e.go()), 5);
  const join = (x, y) => { const o = Object.assign({}, x); for (const k in y) o[k] = isO(y[k]) && isO(o[k]) ? join(o[k], y[k]) : copy(y[k]); return o; };
  const at = (x, L) => { const o = copy(x) || {}; for (const [p, v] of L) { let a = o; for (const k of p.slice(0, -1)) a = isO(a[k]) ? a[k] : (a[k] = {}); const k = p[p.length - 1]; if (v === undefined) delete a[k]; else a[k] = copy(v); } return o; };
  const HOW = { set: (p, d) => data.set(p, copy(d)), merge: (p, d) => data.set(p, join(data.get(p) || {}, d)), put: (p, L) => data.set(p, at(data.get(p), L)), change: (p, L) => data.has(p) && data.set(p, at(data.get(p), L)), delete: p => data.delete(p) };
  const act = (how, p, d) => { HOW[how](p, d); tell(p); return Promise.resolve(); };
  const hear = (path, go) => { const e = { path, go }; ears.add(e); setTimeout(() => ears.has(e) && go(), 0); return () => ears.delete(e); };
  const doc = p => ({ id: p.split('/').pop(), path: p, get: async () => snap(p), set: d => act('set', p, d), merge: d => act('merge', p, d), put: L => act('put', p, L), change: L => act('change', p, L), delete: () => act('delete', p), onSnapshot: next => hear(p, () => next(snap(p))), collection: c => col(p + '/' + c) });
  const col = (p, w) => ({
    path: p, doc: id => doc(p + '/' + (id || Math.random().toString(36).slice(2))), since: (k, v) => col(p, x => x && x[k] >= v),
    onSnapshot: next => hear(p, () => { const L = [...data.keys()].filter(k => up(k) === p && (!w || w(data.get(k)))).sort().map(snap); next({ docs: L, size: L.length, empty: !L.length, metadata: meta, docChanges: () => [] }); }),
  });
  return {
    doc, collection: p => col(p), batch: async ops => { for (const [p, how, d] of ops) act(how, p, d); }, settled: async () => ({ ok: true }),
    atomic: async fn => { const W = [], r = await fn({ get: async p => data.has(p) ? copy(data.get(p)) : null, set: (p, d) => { W.push([p, copy(d)]); } }); for (const [p, d] of W) act('set', p, d); return r; },
  };
}
