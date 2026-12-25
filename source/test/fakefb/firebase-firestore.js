const data = window.__fsData = new Map(); const subs = new Set();
const norm = p => p.replace(/^\/+|\/+$/g, '');
export const persistentLocalCache = o => o; export const persistentMultipleTabManager = () => ({});
export const initializeFirestore = () => ({ root: true });
const meta = { fromCache: false, hasPendingWrites: false };
export const doc = (base, ...segs) => { const pre = base && base.root ? '' : base.path + '/'; const id = segs.length ? segs.join('/') : Math.random().toString(36).slice(2); const path = norm(pre + id); return { type: 'doc', path, id: path.split('/').pop() }; };
export const collection = (base, ...segs) => { const pre = base && base.root ? '' : base.path + '/'; const path = norm(pre + segs.join('/')); return { type: 'col', path, id: path.split('/').pop() }; };
const dsnap = r => ({ id: r.id, exists: () => data.has(r.path), data: () => data.has(r.path) ? JSON.parse(JSON.stringify(data.get(r.path))) : undefined, metadata: meta });
const qsnap = c => { const docs = [...data.keys()].filter(k => k.startsWith(c.path + '/') && !k.slice(c.path.length + 1).includes('/')).sort().filter(k => !c.w || (c.w.op === '==' ? (data.get(k) || {})[c.w.k] === c.w.v : (data.get(k) || {})[c.w.k] >= c.w.v)).map(k => dsnap({ path: k, id: k.split('/').pop() })); return { docs, size: docs.length, empty: !docs.length, metadata: meta }; };
export const where = (k, op, v) => ({ k, op, v }); export const query = (c, w) => ({ ...c, w });
const ping = () => setTimeout(() => subs.forEach(f => f()), 5);
// window.__lose(path): the server stops answering whoever listens there (a listener that fails is over, like the real one)
const ears = new Set(); window.__lose = path => { let n = 0; for (const e of [...ears]) if (e.path === path) { ears.delete(e); subs.delete(e.f); n++; e.bad && e.bad(Object.assign(new Error('lost'), { code: 'unavailable' })); } return n; };
export const onSnapshot = (r, opts, next, bad) => { const f = () => next(r.type === 'doc' ? dsnap(r) : qsnap(r)), e = { path: r.path, f, bad }; subs.add(f); ears.add(e); setTimeout(() => subs.has(f) && f(), 20); return () => { subs.delete(f); ears.delete(e); }; };
export const waitForPendingWrites = async () => { if (window.__offline) await new Promise(() => {}); };
const dm = (x, y) => { const o = Object.assign({}, x); for (const k in y) o[k] = y[k] && typeof y[k] === 'object' && !Array.isArray(y[k]) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? dm(o[k], y[k]) : JSON.parse(JSON.stringify(y[k])); return o; };
const DEL = { __del: true }; export const deleteField = () => DEL;
export class FieldPath { constructor(...s) { if (!s.length || s.some(x => typeof x !== 'string' || !x)) throw new Error('bad path'); this.s = s; } }
const setAt = (o, s, v) => { let at = o; for (const k of s.slice(0, -1)) at = at[k] && typeof at[k] === 'object' && !Array.isArray(at[k]) ? at[k] : (at[k] = {}); const k = s[s.length - 1]; if (v === DEL) delete at[k]; else { if (v === undefined) throw new Error('Unsupported field value: undefined'); at[k] = JSON.parse(JSON.stringify(v)); } };
const getAt = (o, s) => s.reduce((a, k) => { if (a == null || !(k in a)) throw new Error('Field path not in data: ' + s.join('.')); return a[k]; }, o);
const copy = p => JSON.parse(JSON.stringify(data.get(p) || {}));
// window.__refuse(path): the server says no to this write. Like the real one, it says so after the change has already shown on the page.
const no = r => { if (window.__refuse && window.__refuse(r.path)) { window.__refused = (window.__refused || 0) + 1; throw Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' }); } if (window.__offline) return new Promise(() => {}); };
const flat = (v, at, path) => { if (Array.isArray(v) && v.some(Array.isArray)) { const m = 'Function setDoc() called with invalid data. Nested arrays are not supported (found in field ' + at + ' in document ' + path + ')'; console.error(m); throw Object.assign(new Error(m), { code: 'invalid-argument' }); } if (v && typeof v === 'object') for (const k in v) flat(v[k], at ? at + '.' + k : k, path); }; // the real database refuses a list inside a list
const doSet = (r, d, o) => { flat(d, '', r.path); if (o && o.mergeFields) { const x = copy(r.path); for (const f of o.mergeFields) setAt(x, f.s, getAt(d, f.s)); data.set(r.path, x); } else data.set(r.path, o && o.merge ? dm(data.get(r.path) || {}, d) : JSON.parse(JSON.stringify(d))); };
const doUpd = (r, a) => { a.forEach((v, i) => i % 2 && flat(v, '', r.path)); if (!data.has(r.path)) throw Object.assign(new Error('No document to update'), { code: 'not-found' }); const x = copy(r.path); for (let i = 0; i < a.length; i += 2) setAt(x, a[i].s, a[i + 1]); data.set(r.path, x); };
export const setDoc = async (r, d, o) => { const w = no(r); doSet(r, d, o); ping(); await w; };
export const updateDoc = async (r, ...a) => { const w = no(r); doUpd(r, a); ping(); await w; };
export const deleteDoc = async r => { const w = no(r); data.delete(r.path); ping(); await w; };
export const writeBatch = () => { const W = []; return { set: (r, d, o) => W.push([r, () => doSet(r, d, o)]), update: (r, ...a) => W.push([r, () => doUpd(r, a)]), delete: r => W.push([r, () => data.delete(r.path)]), commit: async () => { const w = W.map(([r]) => no(r)); W.forEach(x => x[1]()); ping(); await Promise.all(w); } }; };
export const getDoc = async r => dsnap(r);
export const runTransaction = async (fs, fn) => { const W = []; const r = await fn({ get: async r => dsnap(r), set: (r, d) => { flat(d, '', r.path); W.push([r.path, JSON.parse(JSON.stringify(d))]); } }); W.forEach(([p, d]) => data.set(p, d)); ping(); return r; };
