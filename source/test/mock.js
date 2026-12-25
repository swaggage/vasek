// Minimal stand-in for the artifact runtime's db + user capabilities (local testing only)
if (!("__VASEK_START" in window)) window.__VASEK_START = "day"; // older tests start on Today
(() => {
  const data = new Map(); // path -> object
  const listeners = new Set();
  const seed = window.__SEED || {};
  for (const k in seed) data.set(k, seed[k]);
  const snapDoc = (path) => ({ id: path.split('/').pop(), exists: data.has(path), data: () => data.has(path) ? JSON.parse(JSON.stringify(data.get(path))) : undefined, metadata: { fromCache: false, hasPendingWrites: false } });
  const notify = () => listeners.forEach(f => f());
  const putAt = (x, L) => { const o = JSON.parse(JSON.stringify(x || {})); for (const [p, v] of L) { let at = o; for (const k of p.slice(0, -1)) at = at[k] && typeof at[k] === 'object' && !Array.isArray(at[k]) ? at[k] : (at[k] = {}); const k = p[p.length - 1]; if (v === undefined) delete at[k]; else at[k] = JSON.parse(JSON.stringify(v)); } return o; };
  const flat = (v, at, path) => { if (Array.isArray(v) && v.some(Array.isArray)) { const m = 'Function setDoc() called with invalid data. Nested arrays are not supported (found in field ' + at + ' in document ' + path + ')'; console.error(m); throw Object.assign(new Error(m), { code: 'invalid-argument' }); } if (v && typeof v === 'object') for (const k in v) flat(v[k], at ? at + '.' + k : k, path); }; // the real database refuses a list inside a list
  const docRef = (path) => ({
    id: path.split('/').pop(), path,
    get: async () => snapDoc(path),
    set: async (b) => { flat(b, '', path); data.set(path, JSON.parse(JSON.stringify(b))); setTimeout(notify, 5); window.__writes = (window.__writes || 0) + 1; },
    put: async (L) => { flat(L.map(x => ({ v: x[1] })), '', path); data.set(path, putAt(data.get(path), L)); setTimeout(notify, 5); window.__writes = (window.__writes || 0) + 1; },
    change: async (L) => { flat(L.map(x => ({ v: x[1] })), '', path); if (!data.has(path)) return; data.set(path, putAt(data.get(path), L)); setTimeout(notify, 5); window.__writes = (window.__writes || 0) + 1; }, // like the website's: something deleted elsewhere stays deleted
    update: async (b) => { flat(b, '', path); data.set(path, Object.assign({}, data.get(path), b)); setTimeout(notify, 5); },
    merge: async (b) => { flat(b, '', path); const dm = (x, y) => { const o = Object.assign({}, x); for (const k in y) o[k] = y[k] && typeof y[k] === 'object' && !Array.isArray(y[k]) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? dm(o[k], y[k]) : JSON.parse(JSON.stringify(y[k])); return o; }; data.set(path, dm(data.get(path) || {}, b)); setTimeout(notify, 5); window.__writes = (window.__writes || 0) + 1; },
    delete: async () => { data.delete(path); setTimeout(notify, 5); },
    onSnapshot: (next) => { const f = () => next(snapDoc(path)); listeners.add(f); setTimeout(f, 30); return () => listeners.delete(f); },
    collection: (c) => colRef(path + '/' + c),
  });
  const colRef = (path) => ({
    path, doc: (id) => docRef(path + '/' + (id || Math.random().toString(36).slice(2))),
    onSnapshot: (next) => {
      const f = () => {
        const docs = [...data.keys()].filter(k => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/')).sort().map(snapDoc);
        next({ docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: { fromCache: false, hasPendingWrites: false } });
      };
      listeners.add(f); setTimeout(f, 40); return () => listeners.delete(f);
    },
  });
  const atomic = async fn => { const W = []; const r = await fn({ get: async p => data.has(p) ? JSON.parse(JSON.stringify(data.get(p))) : null, set: (p, d) => { flat(d, '', p); W.push([p, JSON.parse(JSON.stringify(d))]); } }); if (window.__txFail) throw Object.assign(new Error('offline'), { code: 'unavailable' }); W.forEach(([p, d]) => data.set(p, d)); setTimeout(notify, 5); return r; };
  const batch = async ops => { window.__batches = (window.__batches || 0) + 1; for (const [p, how, d] of ops) await docRef(p)[how](d); };
  const db = { doc: docRef, collection: colRef, atomic, batch, settled: async () => ({ ok: !window.__noAnswer }) };
  const user = { id: async () => 'u123', isOwner: async () => true };
  window.__data = data; window.__notify = notify;
  const downloads = { save: async ({ filename, data }) => { if (window.__dlFail) { const e = new Error('x'); e.code = window.__dlFail; throw e; } window.__saved = { filename, data: typeof data === 'string' ? data : '[binary]' }; return { status: 'saved' }; } };
  window.claude = { use: (n) => new Promise(r => setTimeout(() => r(n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? downloads : null), 50)) };
})();
// Stand-in for Open-Meteo, so no test needs the internet. window.__WX changes the weather: one number for every hour, or a list
// starting at this hour. window.__wxDown makes it fail. Every address asked for is kept in window.__wxCalls.
(() => {
  const real = window.fetch; window.__wxCalls = [];
  window.fetch = async (u, o) => {
    if (!/^https:\/\/api\.open-meteo\.com\//.test(String(u))) return real(u, o);
    window.__wxCalls.push(String(u)); if (window.__wxDown) throw new TypeError('Failed to fetch');
    const X = Object.assign({ c: 9, f: null, p: 10, mm: 0, w: 3, v: 7, g: 12 }, window.__WX), h0 = new Date(); h0.setHours(0, 0, 0, 0); const n0 = new Date().getHours();
    const at = (k, i) => { const x = X[k]; return Array.isArray(x) ? x[Math.max(0, Math.min(x.length - 1, i - n0))] : x; }, L = (k, d) => Array.from({ length: 48 }, (_, i) => at(k, i) ?? (d ? at(d, i) : null));
    const H = { time: Array.from({ length: 48 }, (_, i) => h0.getTime() / 1000 + i * 3600), temperature_2m: L('c'), apparent_temperature: L('f', 'c'), precipitation_probability: L('p'), precipitation: L('mm'), weather_code: L('w'), wind_speed_10m: L('v'), wind_gusts_10m: L('g'), is_day: Array.from({ length: 48 }, (_, i) => +(i % 24 >= 8 && i % 24 < 16)) };
    return new Response(JSON.stringify({ timezone: new URL(u).searchParams.get('timezone') === 'auto' ? 'Europe/Moscow' : 'Europe/London', hourly: H }), { status: window.__wxStatus || 200, headers: { 'Content-Type': 'application/json' } });
  };
})();
