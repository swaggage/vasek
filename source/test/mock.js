// Minimal stand-in for the artifact runtime's db + user capabilities (local testing only)
if (!("__VASEK_START" in window)) window.__VASEK_START = "day"; // older tests start on Today
(() => {
  const data = new Map(); // path -> object
  const listeners = new Set();
  const seed = window.__SEED || {};
  for (const k in seed) data.set(k, seed[k]);
  const snapDoc = (path) => ({ id: path.split('/').pop(), exists: data.has(path), data: () => data.has(path) ? JSON.parse(JSON.stringify(data.get(path))) : undefined, metadata: { fromCache: false, hasPendingWrites: false } });
  const notify = () => listeners.forEach(f => f());
  const docRef = (path) => ({
    id: path.split('/').pop(), path,
    get: async () => snapDoc(path),
    set: async (b) => { data.set(path, JSON.parse(JSON.stringify(b))); setTimeout(notify, 5); window.__writes = (window.__writes || 0) + 1; },
    update: async (b) => { data.set(path, Object.assign({}, data.get(path), b)); setTimeout(notify, 5); },
    merge: async (b) => { const dm = (x, y) => { const o = Object.assign({}, x); for (const k in y) o[k] = y[k] && typeof y[k] === 'object' && !Array.isArray(y[k]) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? dm(o[k], y[k]) : JSON.parse(JSON.stringify(y[k])); return o; }; data.set(path, dm(data.get(path) || {}, b)); setTimeout(notify, 5); window.__writes = (window.__writes || 0) + 1; },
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
  const atomic = async fn => { const W = []; const r = await fn({ get: async p => data.has(p) ? JSON.parse(JSON.stringify(data.get(p))) : null, set: (p, d) => { W.push([p, JSON.parse(JSON.stringify(d))]); } }); if (window.__txFail) throw Object.assign(new Error('offline'), { code: 'unavailable' }); W.forEach(([p, d]) => data.set(p, d)); setTimeout(notify, 5); return r; };
  const db = { doc: docRef, collection: colRef, atomic };
  const user = { id: async () => 'u123', isOwner: async () => true };
  window.__data = data; window.__notify = notify;
  const downloads = { save: async ({ filename, data }) => { if (window.__dlFail) { const e = new Error('x'); e.code = window.__dlFail; throw e; } window.__saved = { filename, data: typeof data === 'string' ? data : '[binary]' }; return { status: 'saved' }; } };
  window.claude = { use: (n) => new Promise(r => setTimeout(() => r(n === 'db' ? db : n === 'user' ? user : n === 'downloads' ? downloads : null), 50)) };
})();
