/* =====================================================================================================
   MONEY, LOCKED AND ENCRYPTED
   Two separate things, both off until you switch them on (Money, Privacy and lock):
   1. Encryption: balances, spending, subscriptions and goals are scrambled on your device before they're saved online.
      - A random key does the scrambling. It lives in this browser or phone app, marked "can't be read out" (dingus-lock).
      - Your recovery code (16 characters, 80 random bits) is the only other way to that key: it's stretched with
        PBKDF2-SHA-256, 600,000 rounds (OWASP's figure), and opens a wrapped copy of the key saved next to your data.
        Dingus never saves the code itself.
      - Nothing readable is removed until the code has been typed back once, best on a second device. Then: a full copy on
        this device, everything read fresh, sealed, opened again and compared, and saved in one go (all or nothing).
      - "Turn encryption off" puts the readable layout back the same way.
   2. The lock: your fingerprint, face or the device's own PIN opens Money on this device, and amounts are hidden
      everywhere else until then. It guards the screen; encryption guards what's saved online.
   Data: money { lock: { v, kid (which key), salt, it, w (wrapped key), on, at },
                 e: { bal, pay, subs: {id}, goals: {id}, learn: {h}, subNo: {h} } }   h is a keyed hash, so shop names don't show
         money/months/<YYYY-MM> { e: {id} }   ids, month names and how many entries there are stay visible.
   Every entry is sealed by itself (AES-256-GCM, tied to its place), so the phone and laptop adding things at once still
   merge. Readable entries that turn up later (an old tab, an old backup) are sealed as soon as a device with the key sees them.
   ===================================================================================================== */
const VL = { raw: null, rawM: null, L: null, KS: {}, keys: Promise.resolve(), seq: 0, seen: new Map(), mine: new Map(), bad: 0, open: false, pref: '', hid: 0, ask: 0, hello: null, from: null, kept: false, asking: false, tries: 0 }; // from: what S.money was made from; kept: it's this device's own copy, not checked with the database yet
VL.first = new Promise(r => { VL.go = r; });
try { VL.pref = localStorage.getItem('vasek.mlock') || ''; } catch (_) {}
const PLAINK = ['bal', 'pay', 'subs', 'learn', 'goals', 'subNo', 'buys'];
const vlOn = () => !!(VL.L && VL.L.on);
const vlKey = () => (VL.L && VL.KS[VL.L.kid]) || null;
const vlMiss = () => vlOn() && !!VL.keysIn && !vlKey(); // encrypted, and this device hasn't been given the code yet
const mlPriv = () => !!VL.pref; // the lock is switched on for this device
const mLocked = () => !!VL.pref && !VL.open && (VL.pref === 'n' || !VL.raw || vlOn()); // on a computer the code is the way back in, so no code, no lock
const mHid = () => mLocked() || vlMiss();

/* ---------- codes and keys ---------- */
const U8 = s => new TextEncoder().encode(s);
const b64 = u => { let s = ''; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U: nothing to mix up when you write it down
const codeMake = (n = 16) => [...rnd(n)].map(x => B32[x & 31]).join('');
const codeShow = c => c.match(/.{1,4}/g).join('-');
const CYR2 = { А: 'A', В: 'B', Е: 'E', З: '3', К: 'K', М: 'M', Н: 'H', О: '0', Р: 'P', С: 'C', Т: 'T', У: 'Y', Х: 'X' }; // the same letters from a Russian keyboard
const codeRead = s => String(s || '').toUpperCase().replace(/[А-Я]/g, c => CYR2[c] || c).replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
const AES = { name: 'AES-GCM', length: 256 };
async function codeKey(code, salt, it) {
  const k = await crypto.subtle.importKey('raw', U8(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: Math.min(5e6, it) }, k, AES, false, ['encrypt', 'decrypt']);
}
async function keysFrom(mk, kid) { // one key for the values, one for hiding words used as names; neither can be read out again
  const h = await crypto.subtle.importKey('raw', mk, 'HKDF', false, ['deriveKey']);
  const d = (info, alg, use) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: U8('dingus money ' + kid), info: U8(info) }, h, alg, false, use);
  return { kid, enc: await d('values', AES, ['encrypt', 'decrypt']), mac: await d('names', { name: 'HMAC', hash: 'SHA-256', length: 256 }, ['sign']) };
}
async function lockMake() { // a new code, its key, and the wrapped copy that goes online
  const code = codeMake(), kid = codeMake(8), mk = rnd(32), salt = rnd(16), it = 600000, iv = rnd(12);
  const w = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: U8('dingus|key|' + kid) }, await codeKey(code, salt, it), mk));
  const K = await keysFrom(mk, kid); mk.fill(0);
  return { code, K, lock: { v: 1, kid, salt: b64(salt), it, w: b64(iv) + '.' + b64(w), on: false, at: Date.now() } };
}
async function lockTry(L, text) { // the key, or null if that isn't the code
  const code = codeRead(text); if (code.length !== 16 || !isObj(L)) return null;
  try {
    const [iv, w] = String(L.w).split('.').map(unb64);
    const mk = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: U8('dingus|key|' + L.kid) }, await codeKey(code, unb64(L.salt), L.it), w));
    const K = await keysFrom(mk, L.kid); mk.fill(0); return K;
  } catch (_) { return null; }
}
async function vSeal(K, path, val) {
  const raw = U8(JSON.stringify(val)), u = new Uint8Array(Math.ceil(raw.length / 128) * 128).fill(32), iv = rnd(12); u.set(raw); // padded, so the length doesn't give a big amount away
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: U8('dingus|' + K.kid + '|' + path) }, K.enc, u)), out = new Uint8Array(12 + c.length);
  out.set(iv); out.set(c, 12); return '1.' + K.kid + '.' + b64(out);
}
const blobKid = b => typeof b === 'string' ? b.split('.')[1] : '';
async function vOpen(KS, path, blob) { // undefined if this device can't open it
  const id = path + '|' + blob, hit = VL.seen.get(id); if (hit !== undefined) return JSON.parse(hit);
  const K = KS[blobKid(blob)]; if (!K) return undefined;
  try {
    const u = unb64(blob.split('.')[2]), t = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: U8('dingus|' + K.kid + '|' + path) }, K.enc, u.subarray(12)));
    const v = JSON.parse(t); VL.seen.set(id, t.trimEnd()); return v;
  } catch (_) { return undefined; }
}
const hashName = async (K, box, w) => b64(new Uint8Array(await crypto.subtle.sign('HMAC', K.mac, U8(box + '|' + w))).subarray(0, 12)).replace(/\+/g, '-').replace(/\//g, '_');

/* ---------- the keys kept on this device ---------- */
function lkDB() {
  return new Promise((res, rej) => {
    if (!window.indexedDB || !window.crypto || !crypto.subtle) return rej(new Error('no store'));
    const r = indexedDB.open('dingus-lock', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('k', { keyPath: 'id' });
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
  });
}
async function keysLoad() {
  try { const db = await lkDB(), L = await cpReq(db, 'k', 'readonly', s => s.getAll()); db.close(); for (const x of L) if (x.uid === store.uid) VL.KS[x.K.kid] = x.K; }
  catch (e) { console.warn('Dingus lock', e); }
  VL.keysIn = true;
}
async function keyKeep(K) { const db = await lkDB(); await cpReq(db, 'k', 'readwrite', s => s.put({ id: store.uid + '/' + K.kid, uid: store.uid, K, at: Date.now() })); db.close(); VL.KS[K.kid] = K; try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (_) {} }

/* ---------- reading: what's saved → what Dingus works with ---------- */
async function vlRead(raw, rawM, KS) { // opens everything, then lays readable entries that turned up later on top
  const e = isObj(raw.e) ? raw.e : {}, out = { money: { bal: null, pay: null, subs: {}, learn: {}, goals: {}, subNo: {}, buys: {} }, months: {}, bad: 0, old: new Set() }, kid = isObj(raw.lock) ? raw.lock.kid : '';
  const get = async (where, path, b) => { if (b == null) return null; if (blobKid(b) !== kid) out.old.add(where); const v = await vOpen(KS, path, b); if (v === undefined) out.bad++; return v === undefined ? null : plain(v); };
  const M1 = out.money, jobs = [];
  for (const k of ['bal', 'pay']) jobs.push(get('', k, e[k]).then(v => { M1[k] = v; }));
  for (const k of ['subs', 'goals', 'buys']) for (const id in e[k] || {}) jobs.push(get('', k + '/' + id, e[k][id]).then(v => { if (v) M1[k][id] = v; }));
  for (const k of ['learn', 'subNo']) for (const h in e[k] || {}) jobs.push(get('', k + '/' + h, e[k][h]).then(v => { if (Array.isArray(v)) M1[k][v[0]] = v[1]; }));
  for (const m in rawM) { const E1 = rawM[m].e || {}, T = out.months[m] = {}; for (const id in E1) jobs.push(get(m, 'tx/' + m + '/' + id, E1[id]).then(v => { if (v) T[id] = v; })); }
  await Promise.all(jobs);
  if (PLAINK.some(k => k in raw)) out.old.add('');
  if (isObj(raw.bal)) M1.bal = raw.bal;
  if ('pay' in raw) M1.pay = raw.pay || null;
  const lay = (to, from) => { for (const id in from || {}) { const v = from[id]; if (isObj(v)) to[id] = isObj(to[id]) ? Object.assign({}, to[id], v) : v; else if (v == null) delete to[id]; else to[id] = v; } };
  for (const k of ['subs', 'learn', 'goals', 'subNo', 'buys']) lay(M1[k], raw[k]);
  for (const m in rawM) if ('tx' in rawM[m]) { out.old.add(m); lay(out.months[m], rawM[m].tx); }
  return out;
}
const isSealed = (raw, rawM) => isObj(raw.e) || Object.values(rawM || {}).some(d => isObj(d.e));
const vlRedraw = () => { if (S.view === 'life' || S.view === 'day' || S.view === 'home') scheduleRender(); };
function vlTake(raw, rawM) { // a change arrived, from this device or the other one
  if (raw) { VL.raw = raw; VL.L = isObj(raw.lock) ? raw.lock : null; VL.go(); try { if (vlOn()) localStorage.setItem('vasek.menc', '1'); else localStorage.removeItem('vasek.menc'); } catch (_) {} }
  if (rawM) VL.rawM = rawM;
  if (!VL.raw) return;
  const q = ++VL.seq, x = VL.raw;
  const front = () => S.sheet === 'mlock' && S.lk && S.lk.step === 'home' && !S.lk.busy; if (raw && front()) setTimeout(() => { if (front()) renderSheet(); }, 0); // never while you're typing the code
  if (!vlOn() && !isSealed(x, VL.rawM)) { // the plain layout, as before
    VL.mine.clear(); VL.from = x;
    S.money = { bal: x.bal || null, pay: x.pay || null, subs: x.subs || {}, learn: x.learn || {}, goals: x.goals || {}, subNo: x.subNo || {}, buys: x.buys || {} };
    if (VL.rawM) { const m = {}; for (const k in VL.rawM) m[k] = VL.rawM[k].tx || {}; S.mtx = m; S.mtxLoaded = true; }
    return vlShown();
  }
  VL.keys.then(async () => {
    if (q !== VL.seq) return;
    if (vlOn() && !vlKey()) { S.money = null; S.mtx = {}; S.mtxLoaded = false; return vlShown(); }
    const seen = VL.seen, P = await vlRead(x, VL.rawM || {}, VL.KS); if (q !== VL.seq) return;
    if (seen.size > 20000) VL.seen = new Map();
    VL.bad = P.bad; mineOver(P); S.money = P.money; VL.from = x;
    if (VL.rawM) { S.mtx = P.months; S.mtxLoaded = true; }
    vlShown();
    if (VL.rawM && (P.old.size || !vlOn())) sweepSoon();
  }).catch(e => console.warn('Dingus lock', e));
}
function vlShown() { moneyCatchUp(); vlRedraw(); if (!VL.shown && S.mtxLoaded) { VL.shown = true; if (NATIVE) bankSync(); } }
// Your own change shows at once and stays until the saved copy has it too
function mineOver(P) {
  for (const [path, o] of VL.mine) {
    let at = VL.raw.e; const p = path.split('/');
    if (p[0] === 'tx') at = ((VL.rawM || {})[p[1]] || {}).e;
    const now = o.at ? o.at.reduce((a, k) => a == null ? a : a[k], at) : undefined;
    if (Date.now() - o.t > 8000 || (o.at && (o.blob === null ? now == null : now === o.blob))) { VL.mine.delete(path); continue; }
    if (p[0] === 'tx') { const T = P.months[p[1]] = P.months[p[1]] || {}; if (o.val) T[p.slice(2).join('/')] = o.val; else delete T[p.slice(2).join('/')]; }
    else if (p.length === 1) P.money[path] = o.val;
    else { const id = p.slice(1).join('/'); if (o.val == null) delete P.money[p[0]][id]; else P.money[p[0]][id] = o.val; }
  }
}

/* ---------- writing ---------- */
const mergeNow = (ref, p) => ref.merge ? ref.merge(p) : ref.get().then(s => ref.set(deep(s.exists ? s.data() : {}, p)));
async function sealReady() { // true: seal it, false: the plain layout. Never guesses on a device that has seen Money encrypted
  if (!VL.raw) await Promise.race([VL.first, sleep(12000)]);
  if (!VL.raw && lsGet('vasek.menc')) throw new Error('not loaded yet');
  if (!vlOn()) return false;
  await VL.keys; if (!vlKey()) throw new Error('needs the recovery code');
  return true;
}
async function vlSeal(cells, own) { // the same change, encrypted
  const K = vlKey(), e = {};
  for (const [path, val] of cells) {
    const p = path.split('/'), box = p[0], id = p.slice(box === 'tx' ? 2 : 1).join('/');
    const at = box === 'tx' ? [id] : p.length === 1 ? [box] : [box, box === 'learn' || box === 'subNo' ? await hashName(K, box, id) : id];
    const blob = val == null ? null : await vSeal(K, box === 'tx' ? path : at.join('/'), box === 'learn' || box === 'subNo' ? [id, val] : val);
    if (at.length === 1) e[at[0]] = blob; else (e[at[0]] = e[at[0]] || {})[at[1]] = blob;
    if (own[path]) Object.assign(own[path], { at, blob });
  }
  return { e };
}
function vlPut(ref, qk, part, cells) { // part: the plain change; cells: the same change as [path, whole entry]
  if (!ref) return;
  if (VL.raw && !vlOn()) return mergeTo(ref, qk, part);
  vlPutAll([[ref, qk, part, cells]]);
}
function vlPutAll(L) { // several documents at once ([[ref, queue, part, cells], …]): saved together or not at all
  const t = Date.now(), own = {}; L = L.map(([ref, qk, part, cells]) => [ref, qk, clone(part), clone(cells)]);
  if (vlOn()) for (const [, , , cells] of L) for (const [path, val] of cells) VL.mine.set(path, own[path] = { val, t });
  queueAll(L.map(x => x[1]), async () => {
    const on = await sealReady(), W = []; for (const [ref, , part, cells] of L) W.push([ref, on ? await vlSeal(cells, own) : part]);
    if (W.length === 1) await mergeNow(...W[0]); else await store.db.batch(W.map(([ref, d]) => [ref.path, 'merge', d]));
  });
}
function moneyPut(part) {
  const cells = [], m = M();
  for (const k in part) if (k === 'bal' || k === 'pay') cells.push([k, m[k] || null]); else for (const id in part[k] || {}) cells.push([k + '/' + id, (m[k] || {})[id] ?? null]);
  vlPut(LS.money, 'money', part, cells);
}
const txCells = (m, tx) => Object.entries(tx).map(([id, t]) => ['tx/' + m + '/' + id, t]);
const txPut = (m, tx) => vlPut(LS.months && LS.months.doc(m), 'mt' + m, { tx }, txCells(m, tx));
function vlStop() { // Money can't be saved here until this device has the code
  if (!vlMiss()) return false;
  toast(T2('Money needs your recovery code on this device first', 'Сначала введи код восстановления для «Денег» на этом устройстве'), () => lifeGo('money'), T2('Open', 'Открыть')); return true;
}

/* ---------- changing the whole layout: all or nothing, on what's saved online right now ---------- */
const canon = x => JSON.stringify(x, (k, v) => isObj(v) ? Object.fromEntries(Object.keys(v).sort().map(j => [j, v[j]])) : v);
const oops = code => Object.assign(new Error(code), { code });
async function sealAll(P, K) { // { money: e, months: { m: e } }
  const e = { subs: {}, goals: {}, learn: {}, subNo: {}, buys: {} }, months = {}, m = P.money, jobs = [];
  for (const k of ['bal', 'pay']) if (m[k]) jobs.push(vSeal(K, k, m[k]).then(b => { e[k] = b; }));
  for (const k of ['subs', 'goals', 'buys']) for (const [id, v] of kept(m[k])) jobs.push(vSeal(K, k + '/' + id, v).then(b => { e[k][id] = b; }));
  for (const k of ['learn', 'subNo']) for (const w in m[k]) if (m[k][w] != null) jobs.push(hashName(K, k, w).then(h => vSeal(K, k + '/' + h, [w, m[k][w]]).then(b => { e[k][h] = b; })));
  for (const mo in P.months) { months[mo] = {}; for (const [id, t] of kept(P.months[mo])) jobs.push(vSeal(K, 'tx/' + mo + '/' + id, t).then(b => { months[mo][id] = b; })); }
  await Promise.all(jobs); return { money: e, months };
}
const bare = (d, ...ks) => { const o = Object.assign({}, d); for (const k of ks) delete o[k]; return o; };
async function vlRewrite(how, K, L) { // on: seal it all · sweep: tidy up strays · code: a new key · off: readable again · wipe: start empty
  if (!store.db || !store.db.atomic || navigator.onLine === false) throw oops('unavailable');
  await Promise.all([...queues.values()]).catch(() => {});
  const list = await bkCol('money/months'); if (list.part) throw oops('unavailable');
  const base = 'data/users/' + store.uid + '/money', ids = list.docs.map(d => d[0]), KS = Object.assign({}, VL.KS); if (K) KS[K.kid] = K;
  const end = await store.db.atomic(async t => {
    const raw = await t.get(base) || {}, rawM = {}, cur = isObj(raw.lock) ? raw.lock : null; for (const m of ids) rawM[m] = await t.get(base + '/months/' + m) || {};
    const lockOn = !!(cur && cur.on);
    if (how === 'wipe') { t.set(base, bare(raw, 'lock', 'e', ...PLAINK)); for (const m of ids) t.set(base + '/months/' + m, bare(rawM[m], 'e', 'tx')); return null; }
    if (how === 'on' && (!cur || cur.kid !== L.kid)) throw oops('moved');
    if (how === 'on' && lockOn) return null; // the other device finished it a moment ago
    if ((how === 'code' || how === 'off') && !(lockOn && KS[cur.kid])) throw oops('moved');
    const P = await vlRead(raw, rawM, KS), to = how === 'off' || (how === 'sweep' && !lockOn) ? null : how === 'sweep' ? KS[cur.kid] : K;
    if (how === 'sweep' && ((lockOn && !to) || !(P.old.size || (!lockOn && isSealed(raw, rawM))))) return null;
    if (how !== 'sweep' && P.bad) throw oops('unreadable');
    const D = { money: bare(raw, 'e', ...PLAINK), months: {} };
    if (to) {
      const s = await sealAll(P, to); D.money.lock = how === 'sweep' ? cur : Object.assign({}, how === 'on' ? cur : L, { on: true, at: Date.now() });
      const gone = x => { const o = {}; for (const id in x || {}) if (x[id] == null) o[id] = null; return o; }, safely = how === 'sweep' && P.bad; // something here can't be opened: leave it as it is
      D.money.e = safely ? deep(deep(raw.e || {}, { subs: gone(raw.subs), goals: gone(raw.goals), buys: gone(raw.buys) }), s.money) : s.money;
      for (const m of ids) D.months[m] = Object.assign(bare(rawM[m], 'e', 'tx'), { e: safely ? Object.assign({}, rawM[m].e, gone(rawM[m].tx), s.months[m]) : s.months[m] });
    } else {
      if (how === 'off') delete D.money.lock;
      Object.assign(D.money, P.money); for (const m of ids) D.months[m] = Object.assign(bare(rawM[m], 'e', 'tx'), { tx: P.months[m] });
      if (P.bad) { D.money.e = raw.e || {}; for (const m of ids) if (rawM[m].e) D.months[m].e = rawM[m].e; }
    }
    const seen = VL.seen; VL.seen = new Map(); // open what was just made, from scratch, and compare it with what went in
    const back = await vlRead(D.money, D.months, KS); VL.seen = seen;
    if (canon([back.money, back.months]) !== canon([P.money, P.months])) throw oops('mismatch');
    t.set(base, D.money); for (const m of ids) if (how !== 'sweep' || P.old.has(m) || !lockOn) t.set(base + '/months/' + m, D.months[m]);
    return P;
  });
  if (end && how !== 'sweep') { // and once more from what the server has now
    const r = {}; for (const m of ids) { const s = await LS.months.doc(m).get(); r[m] = s.exists ? s.data() : {}; }
    const s = await LS.money.get(), now = await vlRead(s.exists ? s.data() : {}, r, KS); if (now.bad) throw oops('mismatch');
  }
  return true;
}
let SWT = 0, SWN = 0;
function sweepSoon() { // readable entries in an encrypted Money (or the other way round), sorted out by whichever device has the key
  if (SWT || SWN > 5 || (vlOn() && !vlKey())) return;
  SWT = setTimeout(async () => { try { await vlRewrite('sweep'); SWN = 0; } catch (e) { SWN++; console.warn('Dingus lock', e); } SWT = 0; }, 2000 + SWN * 30000);
}
const lkFail = e => ({ unavailable: T2('This needs the internet. Nothing was changed. Connect and try again.', 'Нужен интернет. Ничего не изменилось. Подключись и попробуй ещё раз.'),
  copy: T2('Couldn’t save a safety copy on this device first, so nothing was changed. Try again in a moment.', 'Не удалось сначала сохранить копию на этом устройстве, поэтому ничего не изменилось. Попробуй чуть позже.'),
  moved: T2('Something changed on your other device meanwhile. Close this and open it again.', 'Тем временем что-то изменилось на другом устройстве. Закрой и открой заново.'),
  unreadable: T2('Some entries were saved by your other device with a different code. Open Money there first, then try again. Nothing was changed.', 'Часть записей сохранена на другом устройстве с другим кодом. Сначала открой «Деньги» там, потом попробуй ещё раз. Ничего не изменилось.') }[e && e.code]
  || T2('That didn’t work, and nothing was changed. Try again.', 'Не получилось, и ничего не изменилось. Попробуй ещё раз.'));

/* ---------- the lock on this device ---------- */
const privSync = () => { if (natHas('setPrivate')) nat('setPrivate', { on: VL.pref === 'n' && VL.open }).catch(() => {}); }; // the phone covers Dingus in recent apps while amounts are showing
function mlSet(v) { VL.pref = v; try { if (v) localStorage.setItem('vasek.mlock', v); else localStorage.removeItem('vasek.mlock'); } catch (_) {} privSync(); try { remindSync(); } catch (_) {} }
const helloOK = async () => { try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch (_) { return false; } };
async function helloMake() { // Windows Hello, Touch ID and the like. It stays on this computer
  const c = await navigator.credentials.create({ publicKey: { challenge: rnd(32), rp: { name: 'Dingus' }, user: { id: rnd(16), name: 'Dingus Money', displayName: 'Dingus Money' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
  return b64(new Uint8Array(c.rawId));
}
async function helloAsk(id) {
  const c = await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64(id), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
  return !!(new Uint8Array(c.response.authenticatorData)[32] & 4); // "the person was checked", not just "a key was there"
}
const natAsk = () => nat('unlock', { title: T2('Open Money', 'Открыть «Деньги»'), text: T2('Amounts stay hidden until it’s you', 'Суммы скрыты, пока это не ты') });
async function mUnlock() {
  if (!mLocked()) return true;
  if (Date.now() - VL.ask < 90000) return false; // already asking
  VL.ask = Date.now(); let r = false;
  try {
    if (VL.pref === 'n') { const x = await natAsk(); r = !!(x && x.ok); if (x && x.why === 'none') { mlSet(''); r = true; toast(T2('Your phone has no screen lock any more, so Money isn’t locked either', 'На телефоне больше нет блокировки экрана, поэтому и «Деньги» не заблокированы')); } }
    else r = await helloAsk(VL.pref.slice(2));
  } catch (e) { r = false; }
  VL.ask = 0; if (r) mOpened(); return r;
}
function mOpened() { VL.open = true; privSync(); homeFresh(); render(); }
function mLockNow() {
  if (!VL.pref || !VL.open) return;
  VL.open = false; const k = S.sheet;
  if (['msetup', 'sub', 'goal', 'buy', 'mlock', 'search', 'wrev', 'stmt', 'postcard'].includes(k) || (k === 'spend' && S.lsh && S.lsh.id)) { closeSheet(); sheetGone(); }
  privSync(); homeFresh(); render();
}
setTimeout(privSync, 0);
document.addEventListener('visibilitychange', () => { if (document.hidden) VL.hid = Date.now(); else if (VL.hid && Date.now() - VL.hid > 60000) mLockNow(); });
// Things that show an amount ask first; adding new spending doesn't
const GATED = new Set(['m-edit', 'm-setup', 'sub-edit', 'sub-new', 'gl-edit', 'gl-new', 'buy-new', 'buy-edit', 'ss-add', 'lk-open', 'rx-open']);
function lockGate(act, b) {
  if (!GATED.has(act) || !mHid()) return false;
  if (vlMiss()) { if (act === 'lk-open') return false; lifeGo('money'); return true; }
  mUnlock().then(ok => { if (ok) { if (b.isConnected) b.click(); else { const c = document.createElement('button'); Object.assign(c.dataset, b.dataset); c.hidden = true; document.body.appendChild(c); c.click(); c.remove(); } } });
  return true;
}

/* ---------- on screen ---------- */
HP.lock = LP.lock;
HP.finger = 'M7 19c1.500-2.500 2-5 2-7a3 3 0 0 1 6 0c0 3-.6 5.600-1.800 8M4.500 15.500c.6-1.500.8-2.500.8-3.700a6.700 6.700 0 0 1 11.200-5M18.600 10c.3 3.500.1 6-.8 9M12 12c0 3-.6 5.500-2 8';
function safeSVG() { // the cat asleep on the safe
  const [, c, st, belly] = petBeast().fur, dark = petBeast().fur[0] === 'midnight', cl = dark ? '#E9E4FF' : '#3A1E16';
  return `<svg class="nap safe" viewBox="66 8 142 146" aria-hidden="true"><rect x="82" y="142" width="16" height="10" rx="3" fill="#1D4A3C"/><rect x="176" y="142" width="16" height="10" rx="3" fill="#1D4A3C"/><rect x="72" y="76" width="130" height="70" rx="12" fill="#2B6B57"/><rect x="82" y="85" width="110" height="52" rx="8" fill="#38866D"/>` +
    '<g stroke="#C9F7E2" stroke-width="3.500" stroke-linecap="round" fill="none"><circle cx="137" cy="111" r="13"/><path d="M137 94v7M137 121v7M120 111h7M147 111h7M125 99l5 5M144 118l5 5M149 99l-5 5M130 118l-5 5"/></g><circle cx="137" cy="111" r="4.500" fill="#4FE0A8"/><path d="M89 96v8M89 118v8" stroke="#1D4A3C" stroke-width="4" stroke-linecap="round"/>' +
    `<g transform="translate(0 -5)">${napCat(c, st, belly, cl)}</g></svg>`;
}
const mHead = () => vlMiss() ? T2('Needs your recovery code', 'Нужен код восстановления') : T2('Locked', 'Закрыто');
function lockPage() { // instead of the Money page
  const miss = vlMiss();
  return `<div class="card mlk">${safeSVG()}<h2 class="ch">${miss ? T2('Money is encrypted', '«Деньги» зашифрованы') : T2('Money is locked', '«Деньги» закрыты')}</h2>` +
    `<p>${miss ? T2('Type your recovery code once, and this device can open it from then on.', 'Введи код восстановления один раз, и дальше это устройство будет открывать их само.') : T2('Amounts stay hidden here, on Home and in search until it’s you.', 'Суммы скрыты здесь, на Главной и в поиске, пока это не ты.')}</p>` +
    (miss ? `<div class="mlk-b"><button class="btn pri" data-act="lk-type" data-v="miss">${T2('Type my recovery code', 'Ввести код')}</button><button class="lnk" data-act="lk-step" data-v="lost">${T2('I’ve lost the code', 'Я потерял код')}</button></div>`
      : `<div class="mlk-b"><button class="btn pri" data-act="lk-unlock">${hico('finger')}${T2('Open Money', 'Открыть «Деньги»')}</button><button class="btn" data-act="m-new">${T2('Log spending', 'Записать трату')}</button>${VL.pref !== 'n' && vlOn() ? `<button class="lnk" data-act="lk-type" data-v="open">${T2('Use my recovery code instead', 'Ввести код восстановления')}</button>` : ''}</div>`) + '</div>';
}
function lockCard() { // the offer on the Money page, until it's done or you say not now
  if (!store.db || !store.db.atomic || !S.money || vlOn()) return '';
  const wait = !!VL.L, mine = !!vlKey(); if (!wait && lsGet('vasek.mlno')) return '';
  return `<div class="card lkc"><span class="cap">${hico('lock')}</span><div class="rt"><h2 class="ch">${!wait ? T2('Keep Money private', 'Спрячь свои «Деньги»') : mine ? T2('One step left', 'Остался один шаг') : T2('Finish keeping Money private', 'Осталось спрятать «Деньги»')}</h2>` +
    `<p>${!wait ? T2('Your balance and spending are saved online in a form that can be read. Encrypt them, so only your devices can.', 'Баланс и траты хранятся в сети в читаемом виде. Зашифруй их, чтобы читать могли только твои устройства.') : mine ? T2('Open Money on your other device and type the recovery code there. Nothing is encrypted until then.', 'Открой «Деньги» на другом устройстве и введи там код восстановления. До этого ничего не шифруется.') : T2('Type the recovery code you made on your other device. That proves it works, and then Money gets encrypted.', 'Введи код, который ты сделал на другом устройстве. Так проверяется, что он работает, и «Деньги» шифруются.')}</p>` +
    `<div class="lkb"><button class="btn pri" data-act="${wait && !mine ? 'lk-type' : 'lk-open'}" data-v="first">${!wait ? T2('Set it up', 'Настроить') : mine ? T2('Show me', 'Показать') : T2('Type the code', 'Ввести код')}</button>${wait ? '' : `<button class="btn" data-act="lk-no">${T2('Not now', 'Не сейчас')}</button>`}</div></div></div>`;
}
const lockLink = () => store.db && store.db.atomic && S.money ? `<button class="lnk lkl" data-act="lk-open">${hico('lock')}${vlOn() ? T2('Encrypted · Privacy and lock', 'Зашифровано · Защита') : T2('Privacy and lock', 'Защита')}</button>` : '';
const lockSetHTML = () => !store.db || !store.db.atomic || !areaOn('money') ? '' : `<div class="fld"><span class="lb">${T2('Money: privacy and lock', '«Деньги»: защита')}</span><button class="btn" data-act="lk-open">${vlOn() ? T2('Encrypted. Change it', 'Зашифровано. Изменить') : T2('Encrypt or lock Money', 'Зашифровать или закрыть')}</button><p class="note-s">${T2('Scrambles your balance and spending before they’re saved online, and opens Money with your fingerprint.', 'Шифрует баланс и траты до сохранения в сети и открывает «Деньги» по отпечатку.')}</p></div>`;
function lockTog() { // the switch for this device
  const on = !!VL.pref; let t = '', s = '';
  if (NATIVE) {
    if (!natHas('unlock')) return `<p class="note-s stold">${T2('Opening Money with your fingerprint needs the newest phone app.', 'Чтобы открывать «Деньги» по отпечатку, нужна новая версия приложения.')} <button class="lnk" data-act="app-get">${T2('Get it', 'Скачать')}</button></p>`;
    t = T2('Open Money with my fingerprint', 'Открывать «Деньги» по отпечатку'); s = T2('Or your face, or the phone’s own PIN. Amounts are hidden on Home, in search and in notifications, and Dingus shows blank in recent apps. Your phone does the check: Dingus never sees your fingerprint or PIN.', 'Или по лицу, или PIN-кодом телефона. Суммы скрыты на Главной, в поиске и в уведомлениях, а в списке недавних приложений Dingus пустой. Проверяет сам телефон: Dingus не видит ни отпечаток, ни PIN.');
  } else {
    if (VL.hello === null) { VL.hello = false; helloOK().then(x => { VL.hello = x; if (x && S.sheet === 'mlock') renderSheet(); }); }
    if (!on && !VL.hello) return '';
    if (!on && !vlOn()) return `<p class="note-s">${T2('Once Money is encrypted, you can also lock it on this device with your fingerprint, face or PIN.', 'Когда «Деньги» будут зашифрованы, их можно закрыть на этом устройстве отпечатком, лицом или PIN-кодом.')}</p>`;
    t = T2('Lock Money on this device', 'Закрывать «Деньги» на этом устройстве'); s = T2('It opens with the fingerprint, face or PIN you sign in to this device with (Windows Hello). Your recovery code opens it too.', 'Открывается отпечатком, лицом или PIN-кодом, которым ты входишь в это устройство (Windows Hello). Код восстановления тоже подходит.');
  }
  return `<label class="tog lkt"><input type="checkbox" id="lk-on"${on ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${t}</b><small>${s}</small></span></label>`;
}
const LK_T = { first: ['Type your recovery code', 'Введи код восстановления', 'Check it and encrypt', 'Проверить и зашифровать'], one: ['Type your recovery code', 'Введи код восстановления', 'Check it and encrypt', 'Проверить и зашифровать'],
  new: ['Type the new code', 'Введи новый код', 'Use the new code', 'Перейти на новый код'], miss: ['Type your recovery code', 'Введи код восстановления', 'Open Money', 'Открыть «Деньги»'], open: ['Type your recovery code', 'Введи код восстановления', 'Open Money', 'Открыть «Деньги»'] };
function mlockHTML() {
  const L = S.lk || (S.lk = { step: 'home' }), H = (en, ru) => `<div class="sh-h"><h2 id="shTitle">${T2(en, ru)}</h2>${xBtn}</div>`, foot = b => `<div class="sh-f"><span class="sp"></span>${b}</div>`;
  if (L.step === 'code') return H('Your recovery code', 'Твой код восстановления') +
    `<p class="sub">${T2('Write it on paper or save it in a password manager. It’s the only way to open Money on a new device.', 'Запиши на бумаге или сохрани в менеджере паролей. Только он откроет «Деньги» на новом устройстве.')}</p>` +
    `<div class="lkcode" translate="no"><b>${codeShow(L.made.code.slice(0, 8))}</b><b>${codeShow(L.made.code.slice(8))}</b></div>` +
    `<p class="note-s">${T2('Dingus doesn’t keep it and can’t show it again. Don’t leave it only on this device: if the device is lost, the code goes with it.', 'Dingus его не хранит и не сможет показать снова. Не оставляй его только на этом устройстве: пропадёт оно, пропадёт и код.')}</p>` +
    foot(`<button class="btn" data-act="lk-copy">${T2('Copy', 'Копировать')}</button><button class="btn pri" data-act="lk-saved"${L.busy ? ' disabled' : ''}>${T2('I’ve saved it', 'Код записан')}</button>`);
  if (L.step === 'type') { const x = LK_T[L.why] || LK_T.first;
    return H(x[0], x[1]) + (L.why === 'one' ? `<p class="sub">${T2('Typing it back proves you have it. Read it from where you saved it.', 'Так видно, что код у тебя есть. Прочитай его оттуда, где записал.')}</p>` : L.why === 'new' ? `<p class="sub">${T2('Once it’s right, the old code stops working, and your other devices ask for the new one.', 'Когда он совпадёт, старый код перестанет работать, а другие устройства попросят новый.')}</p>` : '') +
      `<div class="fld"><label for="lk-in">${T2('16 letters and numbers', '16 букв и цифр')}</label><input id="lk-in" class="tin tsm lkin" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" placeholder="XXXX-XXXX-XXXX-XXXX" translate="no" value="${esc(L.t || '')}"${L.busy ? ' disabled' : ''}>` +
      `<p class="hint2">${T2('Capitals, spaces and dashes don’t matter.', 'Регистр, пробелы и дефисы не важны.')}</p>${L.err ? `<p class="lkerr" role="alert">${esc(L.err)}</p>` : ''}</div>` +
      foot((L.why === 'miss' ? `<button class="lnk" data-act="lk-step" data-v="lost">${T2('I’ve lost it', 'Я его потерял')}</button>` : '') + `<button class="btn pri" data-act="lk-go"${L.busy ? ' disabled' : ''}>${L.busy ? esc(L.busy) : T2(x[2], x[3])}</button>`); }
  if (L.step === 'lost') return H('Lost the code?', 'Потерял код?') +
    `<p class="sub"><b>${T2('If Money still opens on another device:', 'Если «Деньги» ещё открываются на другом устройстве:')}</b> ${T2('open it there, scroll down to Privacy and lock, and tap Make a new recovery code. Then type that one here.', 'открой их там, пролистай вниз до «Защита» и нажми «Сделать новый код». Потом введи его здесь.')}</p>` +
    `<p class="sub"><b>${T2('If no device opens it:', 'Если не открываются нигде:')}</b> ${T2('nobody can read the old entries, not even Dingus. You can start Money again, empty. A locked copy stays on this device in case the code turns up.', 'старые записи не прочитать никому, даже Dingus. Можно начать «Деньги» заново, с нуля. Закрытая копия останется на этом устройстве, вдруг код найдётся.')}</p>` +
    (L.err ? `<p class="lkerr" role="alert">${esc(L.err)}</p>` : '') +
    foot(`<button class="btn del" data-act="lk-wipe"${L.busy ? ' disabled' : ''}>${L.busy ? esc(L.busy) : L.sure ? T2('Tap again to start empty', 'Нажми ещё раз, чтобы начать с нуля') : T2('Start Money again', 'Начать заново')}</button><button class="btn pri" data-act="lk-type" data-v="miss">${T2('I have the code', 'Код у меня')}</button>`);
  if (L.step === 'off') return H('Turn encryption off?', 'Выключить шифрование?') +
    `<p class="sub">${T2('Your balance and spending go back to being saved online in a form that can be read, and the recovery code stops working. Nothing is lost.', 'Баланс и траты снова будут храниться в сети в читаемом виде, а код восстановления перестанет работать. Ничего не пропадёт.')}</p>` + (L.err ? `<p class="lkerr" role="alert">${esc(L.err)}</p>` : '') +
    foot(`<button class="btn" data-act="lk-step" data-v="home">${T2('Keep it on', 'Оставить')}</button><button class="btn del" data-act="lk-off"${L.busy ? ' disabled' : ''}>${L.busy ? esc(L.busy) : T2('Turn it off', 'Выключить')}</button>`);
  // the front page of the sheet
  if (vlOn()) return H('Privacy and lock', 'Защита') +
    `<div class="lkst"><span class="cap">${hico('lock')}</span><span class="rt"><b>${T2('Money is encrypted', '«Деньги» зашифрованы')}</b><small>${T2('Only your devices can read it, with the key they keep or your recovery code.', 'Прочитать их могут только твои устройства: своим ключом или твоим кодом.')}</small></span></div>` +
    (VL.bad ? `<p class="note-s stold">${T2('Some entries can’t be opened here: ' + VL.bad + '. They were saved with a different code. Open Money on your other device to sort it out.', 'Не открываются записей: ' + VL.bad + '. Они сохранены с другим кодом. Открой «Деньги» на другом устройстве, чтобы это исправить.')}</p>` : '') + lockTog() +
    `<div class="fld"><span class="lb">${T2('Recovery code', 'Код восстановления')}</span><button class="btn" data-act="lk-make">${T2('Make a new recovery code', 'Сделать новый код')}</button><p class="note-s">${T2('For when you’ve lost the old one or someone has seen it. The old one stops working.', 'Если старый потерялся или его кто-то увидел. Старый перестанет работать.')}</p></div>` +
    foot(`<button class="btn" data-act="lk-step" data-v="off">${T2('Turn encryption off', 'Выключить шифрование')}</button><button class="btn pri" data-act="close">${T2('Done', 'Готово')}</button>`);
  if (VL.L && vlKey()) return H('Now try the code', 'Теперь проверь код') +
    `<ol class="steps lks"><li>${T2('On your other device, open Dingus, then Life, then Money.', 'На другом устройстве открой Dingus, потом «Жизнь», потом «Деньги».')}</li><li>${T2('Tap <b>Type the code</b> and type it in.', 'Нажми <b>Ввести код</b> и введи его.')}</li></ol>` +
    `<p class="sub">${T2('That proves the code works. Then Money is encrypted on both, and the readable copy is removed. Until then nothing changes.', 'Так видно, что код работает. После этого «Деньги» шифруются на обоих, а читаемая копия удаляется. До этого ничего не меняется.')}</p>` + lockTog() +
    foot(`<button class="btn" data-act="lk-make">${T2('Start again', 'Начать заново')}</button><button class="btn" data-act="lk-type" data-v="one">${T2('I only use this device', 'Одно устройство')}</button>`);
  return H('Keep Money private', 'Защита «Денег»') +
    `<p class="sub">${T2('Encryption scrambles your balance and spending before they leave this device, so only your devices can read them.', 'Шифрование прячет баланс и траты ещё до отправки с этого устройства, и прочитать их могут только твои устройства.')}</p>` +
    `<ol class="steps lks"><li>${T2('Dingus makes a recovery code, and you write it down.', 'Dingus делает код восстановления, а ты его записываешь.')}</li><li>${T2('You type it on your other device, which proves it works.', 'Ты вводишь его на другом устройстве, и видно, что он работает.')}</li><li>${T2('Money is encrypted, and only then is the readable copy removed.', '«Деньги» шифруются, и только потом удаляется читаемая копия.')}</li></ol>` +
    `<p class="note-s">${T2('One real cost: if you lose both devices and the code, nobody can open Money again. You can turn encryption off at any time.', 'Есть одна цена: если потеряешь оба устройства и код, «Деньги» не откроет уже никто. Шифрование можно выключить в любой момент.')}</p>` +
    (L.err ? `<p class="lkerr" role="alert">${esc(L.err)}</p>` : '') + lockTog() + foot(`<button class="btn pri" data-act="lk-make"${L.busy ? ' disabled' : ''}>${T2('Make my recovery code', 'Сделать код')}</button>`);
}
const lockSheet = k => k === 'mlock' ? mlockHTML() : undefined;

/* ---------- clicks and typing ---------- */
const lkOpen = (step, more) => { S.lk = Object.assign({ step }, more); openSheet('mlock'); if (step === 'type') setTimeout(() => { const el = $('#lk-in'); if (el) el.focus(); }, 80); };
async function lkBusy(text, fn) { // one thing at a time, with the button saying what's happening
  const L = S.lk; if (!L || L.busy) return; L.busy = text; L.err = ''; const show = () => { if (S.sheet === 'mlock' && S.lk === L) renderSheet(); }; show();
  try { await fn(L); } catch (e) { console.warn('Dingus lock', e && e.code, e); L.err = lkFail(e); if (S.lk !== L) toast(L.err); }
  L.busy = ''; show();
}
async function lkGo() {
  const why = S.lk.why;
  return lkBusy(T2('Checking…', 'Проверяю…'), async L => {
    const lock = why === 'new' ? L.made.lock : VL.L, K = await lockTry(lock, L.t);
    if (!K) { L.err = codeRead(L.t).length === 16 ? T2('That isn’t the right code. Check each letter and number.', 'Код не подходит. Проверь каждую букву и цифру.') : T2('The code has 16 letters and numbers. This has ' + codeRead(L.t).length + '.', 'В коде 16 букв и цифр. Здесь: ' + codeRead(L.t).length + '.'); return; }
    if (why === 'open') { closeSheet(); return mOpened(); }
    if (why === 'miss') { await keyKeep(K); closeSheet(); vlTake(VL.raw); toast(T2('Done. This device can open Money now.', 'Готово. Это устройство теперь открывает «Деньги».')); return; }
    L.busy = T2('Saving a copy…', 'Сохраняю копию…'); renderSheet();
    if (navigator.onLine === false) throw oops('unavailable');
    await lkDB().then(db => db.close(), () => { throw oops('copy'); }); if (!await copyKeep('before')) throw oops('copy');
    L.busy = T2('Encrypting…', 'Шифрую…'); renderSheet();
    await vlRewrite(why === 'new' ? 'code' : 'on', K, lock);
    VL.KS[K.kid] = K; await keyKeep(K).catch(() => {}); vlTake(VL.raw); closeSheet(); toast(why === 'new' ? T2('The new code is in use. Your other devices will ask for it.', 'Новый код действует. Другие устройства попросят его.') : T2('Money is encrypted, and the readable copy is gone', '«Деньги» зашифрованы, читаемой копии больше нет'));
  });
}
function lockAct(act, v) {
  const L = S.lk;
  switch (act) {
    case 'lk-open': lkOpen('home'); break;
    case 'lk-no': try { localStorage.setItem('vasek.mlno', '1'); } catch (_) {} render(); toast(T2('It’s at the bottom of Money whenever you want it', 'Это всегда есть внизу раздела «Деньги»')); break;
    case 'lk-unlock': mUnlock(); break;
    case 'lk-type': lkOpen('type', { why: v, made: L && L.made }); break;
    case 'lk-step': lkOpen(v); break;
    case 'lk-make': if (!L) lkOpen('home'); lkBusy('…', async x => { if (navigator.onLine === false) throw oops('unavailable'); const db = await lkDB().catch(() => { throw oops('copy'); }); db.close(); x.made = await lockMake(); x.step = 'code'; }); break;
    case 'lk-copy': navigator.clipboard.writeText(codeShow(L.made.code)).then(() => toast(T2('Copied. Paste it into your password manager.', 'Скопировано. Вставь в менеджер паролей.'))).catch(() => toast('Couldn’t copy')); break;
    case 'lk-saved': if (vlOn()) { lkOpen('type', { why: 'new', made: L.made }); break; }
      lkBusy('…', async x => { await keyKeep(x.made.K); await LS.money.merge({ lock: x.made.lock }); VL.L = x.made.lock; x.made = null; x.step = 'home'; }); break; // the code itself is forgotten here
    case 'lk-go': lkGo(); break;
    case 'lk-off': lkBusy(T2('Turning off…', 'Выключаю…'), async () => { if (!await copyKeep('before')) throw oops('copy'); await vlRewrite('off'); if (VL.pref && VL.pref !== 'n') mlSet(''); closeSheet(); toast(T2('Encryption is off', 'Шифрование выключено')); }); break;
    case 'lk-wipe': if (!L.sure) { L.sure = true; renderSheet(); break; }
      lkBusy(T2('Starting again…', 'Начинаю заново…'), async () => { if (!await copyKeep('before')) throw oops('copy'); await vlRewrite('wipe'); closeSheet(); toast(T2('Money is empty and ready', '«Деньги» пустые и готовы к работе')); }); break;
    default: return false;
  }
  return true;
}
function lockInput(e) {
  const t = e.target; if (t.id === 'lk-in' && S.lk) { S.lk.t = t.value; return true; }
  if (t.id === 'imp-code') { S.impCode = t.value; return true; }
  return false;
}
function lockChange(e) {
  const t = e.target; if (t.id === 'lk-in' || t.id === 'imp-code') return true;
  if (t.id !== 'lk-on') return false;
  const want = t.checked; t.disabled = true;
  (async () => {
    try {
      if (!want) mlSet('');
      else if (NATIVE) { const x = await natAsk(); if (x && x.ok) { VL.open = true; mlSet('n'); } else if (x && x.why === 'none') toast(T2('Set a screen lock on your phone first, then try again', 'Сначала включи блокировку экрана на телефоне, потом попробуй снова')); }
      else { const id = await helloMake(); VL.open = true; mlSet('w:' + id); }
      if (want && VL.pref) toast(T2('Money locks itself on this device from now on', 'Теперь «Деньги» закрываются на этом устройстве сами'));
    } catch (_) { toast(T2('Nothing was changed', 'Ничего не изменилось')); }
    if (S.sheet === 'mlock') renderSheet(); render();
  })();
  return true;
}
const lockKeyDown = e => { if (e.key !== 'Enter' || (e.target && e.target.id) !== 'lk-in') return false; e.preventDefault(); lkGo(); return true; };

/* ---------- backups: Money stays sealed in the file, and opens with the code that was in use when it was made ---------- */
const fileLock = D => isObj(D) && isObj(D.money) && isObj(D.money.lock) && D.money.lock.on ? D.money.lock : null;
const hasMoney = D => isObj(D) && Object.keys(D).some(p => p === 'money' || p.startsWith('money/months/'));
const plainHere = () => !vlOn() && !!S.money && !!(S.money.bal || kept(S.money.subs).length || kept(S.money.goals).length || kept(S.money.buys).length || allTx().length);
function impNeed(d) { // 'code': the file has its own code · 'miss': this device hasn't opened Money yet
  const D = d && d.docs, F = fileLock(D); if (!hasMoney(D)) return '';
  if (F && !VL.KS[F.kid] && (plainHere() || (vlOn() && VL.L.kid !== F.kid))) return 'code';
  return vlMiss() && !(F && F.kid === VL.L.kid) ? 'miss' : '';
}
function impLockHTML(d) {
  const n = impNeed(d), F = fileLock(d && d.docs);
  if (n === 'code') return `<div class="fld"><label for="imp-code">${T2('Recovery code for Money in this backup', 'Код восстановления для «Денег» в этой копии')}</label><input id="imp-code" class="tin tsm lkin" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" placeholder="XXXX-XXXX-XXXX-XXXX" translate="no" value="${esc(S.impCode || '')}"><p class="hint2">${T2('Money was locked with a different code when this was saved. Leave it empty to bring back everything except Money.', 'Когда сохранялась эта копия, «Деньги» были закрыты другим кодом. Оставь пустым, чтобы вернуть всё, кроме «Денег».')}</p></div>`;
  if (n === 'miss') return `<p class="note-s stold">${T2('Money will be left out: this device needs your recovery code first. Open Money, type it, then import again.', '«Деньги» не вернутся: сначала этому устройству нужен код восстановления. Открой «Деньги», введи его и повтори импорт.')}</p>`;
  return F ? `<p class="note-s">${T2('Money in this backup is encrypted. It opens with your recovery code.', '«Деньги» в этой копии зашифрованы. Они откроются твоим кодом восстановления.')}</p>` : '';
}
async function impCodeOK(d) { // false: stay on the sheet, the code was wrong
  if (impNeed(d) !== 'code' || !codeRead(S.impCode)) return true;
  const K = await lockTry(fileLock(d.docs), S.impCode); if (!K) { toast(T2('That code doesn’t open this backup', 'Этот код не подходит к копии')); return false; }
  VL.KS[K.kid] = K; await keyKeep(K).catch(() => {}); S.impCode = ''; return true;
}
async function vlSift(raw, rawM) { // takes out what a damaged file can't open any more, so it never lands on the good copy here. Gives back how many
  let bad = 0; const jobs = [];
  const chk = (o, k, path) => { if (o[k] != null && (typeof o[k] !== 'string' || VL.KS[blobKid(o[k])] || o[k].split('.').length !== 3)) jobs.push(vOpen(VL.KS, path, String(o[k])).then(v => { if (v === undefined) { delete o[k]; bad++; } })); };
  const e = isObj(raw.e) ? raw.e = clone(raw.e) : {};
  for (const k in e) if (k === 'bal' || k === 'pay') chk(e, k, k); else for (const id in e[k]) chk(e[k], id, k + '/' + id);
  for (const m in rawM) if (isObj(rawM[m].e)) { rawM[m] = Object.assign({}, rawM[m], { e: clone(rawM[m].e) }); for (const id in rawM[m].e) chk(rawM[m].e, id, 'tx/' + m + '/' + id); }
  await Promise.all(jobs); return bad;
}
async function vlRestore(D) { // the money parts of a full backup, when either side is encrypted. false: Money was left out
  const F = fileLock(D), rawM = {}; for (const p in D) if (p.startsWith('money/months/')) rawM[p.slice(13)] = D[p];
  if (impNeed({ docs: D })) return false;
  if (F && (!vlOn() || VL.L.kid === F.kid)) { // the same key, or nothing here yet: put it back as it is
    S.impBad = (S.impBad || 0) + await vlSift(D.money, rawM);
    for (const m in rawM) await mergeNow(LS.months.doc(m), noNull(rawM[m]));
    await mergeNow(LS.money, noNull(vlOn() ? bare(D.money, 'lock') : D.money)); return true;
  }
  const P = await vlRead(D.money || {}, rawM, VL.KS); S.impBad = (S.impBad || 0) + P.bad;
  const part = {}; for (const k of PLAINK) if (P.money[k] && (k === 'bal' || k === 'pay' || Object.keys(P.money[k]).length)) part[k] = P.money[k];
  if (Object.keys(part).length) saveMoney(part);
  for (const m in P.months) if (Object.keys(P.months[m]).length) { S.mtx[m] = Object.assign({}, S.mtx[m], P.months[m]); txPut(m, P.months[m]); }
  await Promise.all([...queues.values()]); return true;
}
