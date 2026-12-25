
/* =====================================================================================================
   FULL BACKUP
   Export writes every document Dingus keeps for you, exactly as saved ("docs"), next to the older layout ("tasks",
   "life", ...) that versions from before 24/12/2026 can read. Import puts all of it back: nothing you added since is deleted.
   Copies: once a week, and before anything that changes old data in bulk, a full copy is kept on this device, in a
   browser store called "dingus-copies". It's encrypted with a key that never leaves the device. Settings, Your data.
   ===================================================================================================== */
const BK = { docs: ['planner', 'focuslog', 'me', 'money', 'shop', 'gym', 'sleep', 'ext', 'food', 'hobby'], cols: ['planner/tasks', 'planner/habits', 'planner/routines', 'money/months', 'gym/months', 'food/months', 'phone/months', 'steps/days', 'ext/ev', 'hobby/months', 'recall/decks'] };
const bkOk = p => BK.docs.includes(p) || BK.cols.some(c => p.startsWith(c + '/') && okId(p.slice(c.length + 1)) === p.slice(c.length + 1));
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const bkRef = p => store.db.doc('data/users/' + store.uid + '/' + p);
function bkCol(c) { // everything in one collection: from your account if it answers, else this device's own copy
  return new Promise((res, rej) => {
    let un = null, last = null, done = false;
    const end = (docs, part) => { if (done) return; done = true; clearTimeout(t); setTimeout(() => { try { if (un) un(); } catch (_) {} }, 0); res({ docs, part }); };
    const t = setTimeout(() => last ? end(last, true) : rej(new Error('timeout')), 6000);
    un = store.db.collection('data/users/' + store.uid + '/' + c).onSnapshot(s => { last = s.docs.map(d => [d.id, d.data()]); if (!s.metadata.fromCache) end(last, false); }, e => { if (!done) { done = true; clearTimeout(t); rej(e); } });
  });
}
async function bkGather() { // { docs, part }: part is true when some of it came from this device's copy because you're offline
  if (!store.db || !store.uid) throw new Error('not connected');
  await Promise.all([...queues.values()]).catch(() => {});
  const docs = {}; let part = false;
  await Promise.all(BK.docs.map(async p => { const s = await bkRef(p).get().catch(e => { if (navigator.onLine === false) { part = true; return { exists: false }; } throw e; }), x = s.exists ? s.data() : null; if (x) docs[p] = x; }));
  await Promise.all(BK.cols.map(async c => { const r = await bkCol(c); part = part || r.part; for (const [id, x] of r.docs) if (x) docs[c + '/' + id] = x; }));
  if (docs.gym && docs.gym.live) { docs.gym = Object.assign({}, docs.gym); delete docs.gym.live; delete docs.gym.gone; } // a workout in progress isn't part of a backup
  return { docs, part };
}
async function exportAll() {
  let g = null;
  if (mLocked() && !vlOn() && !await mUnlock()) return toast(T2('Money is locked, so nothing was exported. Unlock it and try again.', '«Деньги» закрыты, поэтому копия не сохранена. Открой их и попробуй ещё раз.')); // the file would hold your spending in plain sight. Encrypted Money goes into it encrypted
  if (store.db) { toast('Collecting everything…'); try { g = await bkGather(); } catch (e) { console.warn('Dingus backup', e); return toast('Couldn’t read everything just now. Check your connection and try again.'); } }
  const all = m => [...m.values()].map(x => clone(x));
  const data = { app: 'vasek', version: 2, exportedAt: new Date().toISOString(), settings: S.settings, tasks: all(S.tasks).concat(all(S.evs)), habits: all(S.habits), routines: all(S.routines), focusLog: (S.flog && S.flog.days) || {}, focusTags: (S.flog && S.flog.tags) || {}, life: lifeExport(), me: S.me, docs: g ? g.docs : undefined, problems: lsJSON('vasek.oops') || undefined };
  if (g && g.part) toast('You’re offline, so this is the copy on this device');
  saveFile('vasek-backup-' + todayStr() + '.json', JSON.stringify(data, null, 2), 'Your backup');
}
const bkCount = (d, k) => d.docs ? Object.keys(d.docs).filter(p => p.startsWith('planner/' + k + '/')).length : (d[k] || []).length;
function bkAreas(d) { // what a full backup holds, in words
  const D = d.docs || {}, any = p => !!D[p] || Object.keys(D).some(k => k.startsWith(p + '/')), out = [];
  for (const [p, l] of [['focuslog', 'focus'], ['sleep', 'sleep'], ['money', 'money'], ['gym', 'gym'], ['shop', 'shopping'], ['food', 'food'], ['phone', 'phone time'], ['hobby', 'music and hobbies'], ['me', 'reviews and countdowns']]) if (any(p)) out.push(trS(l));
  return out;
}
const noNull = x => { if (!isObj(x)) return x; const o = {}; for (const k in x) if (x[k] !== null && x[k] !== undefined) o[k] = noNull(x[k]); return o; };
async function bkRestore(d) {
  const own = vlOn() || fileLock(d.docs), D = {}, P = Object.keys(d.docs).filter(p => bkOk(p) && isObj(d.docs[p])).filter(p => !own || !(p === 'money' || p.startsWith('money/')) || !(D[p] = d.docs[p])); let n = 0, left = false; const ref0 = REFN;
  await copyKeep('before'); // if there's no room for a safety copy, go ahead anyway: importing only ever adds
  toast('Importing…');
  for (const p of P) {
    const x = p === 'money' ? bare(d.docs[p], 'lock') : p.startsWith('phone/months/') ? Object.assign({}, d.docs[p], { d: phPack(d.docs[p].d) }) : d.docs[p], ref = bkRef(p);
    try {
      if (/^planner\/(tasks|habits|routines)\//.test(p)) await ref.set(p.startsWith('planner/tasks/') ? Object.assign({}, x, { updatedAt: Date.now() }) : x); // changed now, so your other device looks at it again (light() in shell.js)
      else {
        const cur = await ref.get(), y = p === 'planner' ? { schema: 1, settings: Object.assign({}, x.settings) } : x;
        if (p === 'planner' && y.settings) delete y.settings.habitsPrompted;
        if (cur.exists) await (ref.merge ? ref.merge(noNull(hbMend(p, y, cur.data()))) : ref.set(deep(cur.data(), noNull(hbMend(p, y, cur.data()))))); else await ref.set(y); // something's there already: add to it, never empty it
      }
    } catch (e) { console.warn('Dingus restore', p, e); S.impBad = (S.impBad || 0) + 1; }
    if (++n % 40 === 0) toast('Importing… ' + n + ' of ' + P.length);
  }
  if (hasMoney(D)) try { left = !await vlRestore(D); } catch (e) { console.warn('Dingus restore', 'money', e); S.impBad = (S.impBad || 0) + 1; } // encrypted here or in the file: lock.js knows how
  const sent = await store.db.settled(20000); S.impBad = (S.impBad || 0) + REFN - ref0; // a refusal only comes back after the change has shown here
  const bad = S.impBad; S.impBad = 0; S.imp = null; EXI = null; scheduleRender();
  toast(left && !bad ? T2('Everything except Money is back', 'Вернулось всё, кроме «Денег»') : bad ? T2(bad + ' parts couldn’t be put back. Try the import again.', 'Не удалось вернуть частей: ' + bad + '. Попробуй ещё раз.') : T2('Everything is back: ' + plural(bkCount(d, 'tasks'), 'task') + ', ' + plural(bkCount(d, 'habits'), 'habit') + ' and the rest', 'Всё вернулось: ' + plural(bkCount(d, 'tasks'), 'task') + ', ' + plural(bkCount(d, 'habits'), 'habit') + ' и остальное') + (sent.ok ? '' : T2('. It’s saved on this device and goes online when you’re connected.', '. Сохранено на этом устройстве, в сеть уйдёт при подключении.')));
}
const lsJSON = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };

/* ---------- copies kept on this device ---------- */
function cpDB() {
  return new Promise((res, rej) => {
    if (!window.indexedDB || !window.crypto || !crypto.subtle) return rej(new Error('no store'));
    const r = indexedDB.open('dingus-copies', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('key'); r.result.createObjectStore('copy', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
  });
}
function cpReq(db, st, mode, f) { return new Promise((res, rej) => { const tx = db.transaction(st, mode), q = f(tx.objectStore(st)); tx.oncomplete = () => res(q && q.result); tx.onerror = tx.onabort = () => rej(tx.error); }); }
async function cpKey(db) { // made here, marked "can't be read out", and only ever used by this browser or phone app
  let k = await cpReq(db, 'key', 'readonly', s => s.get('k'));
  if (!k) { k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await cpReq(db, 'key', 'readwrite', s => s.put(k, 'k')); }
  return k;
}
const cpPipe = async (buf, T) => new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(T)).arrayBuffer());
async function copyKeep(why) { // 'week' or 'before' (a big change); returns the copy's id, or false if it couldn't be saved
  try {
    const g = await bkGather(); if (g.part && why === 'week') return false; // offline: wait for a full one
    const db = await cpDB(), key = await cpKey(db), z = !!window.CompressionStream;
    let raw = new TextEncoder().encode(JSON.stringify({ app: 'vasek', version: 2, exportedAt: new Date().toISOString(), docs: g.docs }));
    if (z) raw = await cpPipe(raw, new CompressionStream('gzip'));
    const iv = crypto.getRandomValues(new Uint8Array(12)), data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, raw), id = Date.now();
    await cpReq(db, 'copy', 'readwrite', s => s.put({ id, why, z, iv, data, n: Object.keys(g.docs).filter(p => p.startsWith('planner/tasks/')).length }));
    const L = await cpReq(db, 'copy', 'readonly', s => s.getAll());
    for (const w of ['week', 'before']) for (const x of L.filter(x => x.why === w).sort((a, b) => b.id - a.id).slice(4)) await cpReq(db, 'copy', 'readwrite', s => s.delete(x.id));
    db.close(); if (why === 'week') try { localStorage.setItem('vasek.copyAt', String(id)); } catch (_) {}
    copyLoad(); return id;
  } catch (e) { console.warn('Dingus copy', e); return false; }
}
async function copyLoad() { try { const db = await cpDB(), L = await cpReq(db, 'copy', 'readonly', s => s.getAll()); db.close(); S.copies = L.map(({ id, why, n }) => ({ id, why, n })).sort((a, b) => b.id - a.id); } catch (_) { S.copies = null; } if (S.sheet === 'settings') renderSheet(); }
async function copyOpen(id) {
  try {
    const db = await cpDB(), key = await cpKey(db), x = await cpReq(db, 'copy', 'readonly', s => s.get(id)); db.close();
    let raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: x.iv }, key, x.data));
    if (x.z) raw = await cpPipe(raw, new DecompressionStream('gzip'));
    readBackup(new TextDecoder().decode(raw));
  } catch (e) { console.warn('Dingus copy', e); toast('That copy couldn’t be opened'); }
}
let CPT = 0;
function copyWeekly() { // when Dingus has been open for a moment and everything has loaded
  clearTimeout(CPT);
  CPT = setTimeout(() => {
    const last = +lsGet('vasek.copyAt') || 0; if (!S.confirmed || !S.sleepLoaded || Date.now() - last < 7 * 864e5) return;
    copyKeep('week').then(id => { if (id && !last) try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (_) {} });
  }, 20000);
}
function copiesHTML() {
  if (!store.db) return '';
  if (S.copies === undefined) { S.copies = null; copyLoad(); }
  const L = S.copies || [];
  return `<div class="copies"><p class="note-s">${T2('Dingus also keeps a copy on this ' + (NATIVE || isTouch ? 'phone' : 'computer') + ' every week, and before big changes. It’s encrypted and can only be opened here.', 'Каждую неделю и перед большими изменениями Dingus сохраняет копию на этом устройстве. Она зашифрована и открывается только здесь.')}</p>` +
    L.slice(0, 8).map(x => `<div class="cprow"><span><b class="num">${esc(V.fmtDay(V.ymd(new Date(x.id))))} ${hhmm(x.id)}</b><small>${x.why === 'week' ? 'Weekly copy' : 'Before a change'} · ${plural(x.n, 'task')}</small></span><button class="btn sm" data-act="cp-open" data-v="${x.id}">Put back</button></div>`).join('') +
    '<button class="lnk" data-act="cp-now">Save a copy now</button></div>';
}
function copyAct(act, v) {
  if (act === 'cp-open') copyOpen(+v);
  else if (act === 'cp-now') copyKeep('week').then(id => toast(id ? 'Copy saved on this device' : 'Couldn’t save a copy just now'));
  else return false;
  return true;
}
