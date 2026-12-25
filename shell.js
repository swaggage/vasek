/* Dingus stand-alone shell: Google sign-in, then hands the planner a store with the same shape it uses inside Claude
   (db / user / downloads), backed by your own Firebase project. */
import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, onSnapshot, setDoc, updateDoc, deleteDoc, getDoc, runTransaction, writeBatch, waitForPendingWrites, FieldPath, deleteField, query, where } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const APP_VERSION = '202612251408';
const fb = initializeApp(firebaseConfig);
const auth = getAuth(fb);
let fs;
try { fs = initializeFirestore(fb, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); } // works offline
catch (_) { fs = initializeFirestore(fb, {}); }

const CODES = { 'not-found': 'not_found',  'permission-denied': 'invalid_argument', 'invalid-argument': 'invalid_argument', 'resource-exhausted': 'resource_exhausted', 'unavailable': 'unavailable', 'unauthenticated': 'revoked' };
const err = e => ({ code: CODES[e && e.code] || 'unavailable', message: String((e && e.message) || e) });
const wrapDoc = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata });
// Writes land in the local copy at once and sync in the background (so nothing waits while offline). If the server refuses one later,
// the page hears about it through "dingus-refused". db.settled() waits until nothing is on its way.
const flying = new Set();
const fire = (p, path, many) => {
  const q = p.then(() => null, e => {
    const x = Object.assign(err(e), { path }); if (x.code === 'not_found' && !many) return null; // a change to something your other device has deleted: it stays deleted
    console.warn('Dingus sync', e); window.dispatchEvent(new CustomEvent('dingus-refused', { detail: x })); return x;
  });
  flying.add(q); q.then(() => flying.delete(q));
  return Promise.resolve();
};
// A change is a list of [path, value], where path is a list of names and no value means "take it out". Only those places are touched.
const val = v => v === undefined ? deleteField() : v;
const nest = L => { const o = {}; for (const [p, v] of L) { let at = o; p.slice(0, -1).forEach(k => { at = Object.prototype.hasOwnProperty.call(at, k) ? at[k] : (at[k] = {}); }); at[p[p.length - 1]] = val(v); } return o; };
const paths = L => ({ mergeFields: L.map(([p]) => new FieldPath(...p)) });
const pairs = L => L.flatMap(([p, v]) => [new FieldPath(...p), val(v)]);
function dref(r) {
  return {
    id: r.id, path: r.path,
    get: async () => wrapDoc(await getDoc(r)),
    set: d => fire(setDoc(r, d), r.path), delete: () => fire(deleteDoc(r), r.path), merge: d => fire(setDoc(r, d, { merge: true }), r.path),
    put: L => fire(setDoc(r, nest(L), paths(L)), r.path), // makes the document if it isn't there
    change: L => fire(updateDoc(r, ...pairs(L)), r.path), // does nothing if it isn't
    onSnapshot: (next, bad) => onSnapshot(r, { includeMetadataChanges: true }, s => next(wrapDoc(s)), e => bad && bad(err(e))),
    collection: c => cref(collection(r, c)),
  };
}
/* Tasks pile up, and the database counts every one it hands over: after half an hour closed, a plain listener is handed all of them again.
   So the whole list is asked for once a week. In between, the list comes from this device's own copy, which two small listeners keep right:
   what's still to do, and what has changed since that week's list (with a week to spare, for changes made offline). Nothing is missing from
   the list, so history, search and energy are the same. The one thing that waits for the weekly list: a finished task deleted on your other
   device stays in the history here until then. */
const WEEK = 7 * 864e5;
const wrapAll = (s, fromCache) => ({ docs: s.docs.map(wrapDoc), size: s.size, empty: s.empty, metadata: { fromCache, hasPendingWrites: s.metadata.hasPendingWrites }, docChanges: () => [] });
function light(c) {
  const key = 'vasek.full.' + c.path, get = () => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (_) { return {}; } }, put = x => { try { localStorage.setItem(key, JSON.stringify(x)); } catch (_) {} };
  return { path: c.path, onSnapshot: (next, bad) => {
    let off = [], over = false, last = null; const stop = () => { over = true; off.forEach(f => f()); off = []; }, fail = e => { if (over) return; stop(); if (bad) bad(err(e)); }, had = get();
    const all = () => { // the whole list, as before
      off.push(onSnapshot(c, { includeMetadataChanges: true }, s => { if (over) return; if (!s.metadata.fromCache) put({ at: had.now || (had.now = Date.now()), n: s.size }); next(wrapAll(s, s.metadata.fromCache)); }, fail));
    };
    const age = Date.now() - had.at; if (!(age >= 0 && age < WEEK)) { all(); return stop; }
    const live = [false, false], say = () => { if (over || !last) return; const on = live[0] && live[1]; if (on) put({ at: had.at, n: last.size }); next(wrapAll(last, !on)); };
    off.push(onSnapshot(c, { includeMetadataChanges: true, source: 'cache' }, s => {
      if (over) return; const first = !last; last = s;
      if (first && s.size < had.n) { off.forEach(f => f()); off = []; put({}); return all(); } // this device has lost some of its copy
      say(); if (first) [where('done', '==', false), where('updatedAt', '>=', had.at - WEEK)].forEach((w, i) => off.push(onSnapshot(query(c, w), { includeMetadataChanges: true }, q => {
        if (!over && live[i] !== !q.metadata.fromCache) { live[i] = !live[i]; setTimeout(say, 0); }
      }, fail)));
    }, fail));
    return stop;
  } };
}
function cref(c) {
  return {
    path: c.path,
    doc: id => dref(id ? doc(c, id) : doc(c)),
    since: (k, v) => cref(query(c, where(k, '>=', v))), // only the newer ones, to listen to
    light: () => light(c),
    onSnapshot: (next, bad) => onSnapshot(c, { includeMetadataChanges: true }, s => next({ docs: s.docs.map(wrapDoc), size: s.size, empty: s.empty, metadata: s.metadata, docChanges: () => [] }), e => bad && bad(err(e))),
  };
}
const db = {
  doc: p => dref(doc(fs, p)), collection: p => cref(collection(fs, p)),
  // Several changes that arrive together or not at all, offline too: [path, 'set' | 'merge' | 'delete' | 'change', data]
  batch: ops => {
    const b = writeBatch(fs);
    for (const [p, how, d] of ops) { const r = doc(fs, p); if (how === 'delete') b.delete(r); else if (how === 'change') b.update(r, ...pairs(d)); else if (how === 'merge') b.set(r, d, { merge: true }); else b.set(r, d); }
    return fire(b.commit(), ops[0][0], true);
  },
  // Waits for the server's answer to everything on its way, also what an earlier visit left waiting. { ok: false } when it takes longer than ms (offline).
  // Refusals are heard through "dingus-refused"
  settled: (ms = 15000) => Promise.race([Promise.all([waitForPendingWrites(fs).then(() => null, () => null), ...flying]).then(() => ({ ok: true })), new Promise(res => setTimeout(() => res({ ok: false }), ms))]),
  // All or nothing, on what's saved online right now (so it needs a connection). fn gets { get(path), set(path, data) }: every get before the first set.
  atomic: fn => runTransaction(fs, t => fn({ get: async p => { const s = await t.get(doc(fs, p)); return s.exists() ? s.data() : null; }, set: (p, d) => { t.set(doc(fs, p), d); } })),
};
const downloads = {
  save: async ({ filename, data }) => {
    const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { status: 'saved' };
  },
};

const box = () => document.getElementById('auth');
// Inside the Dingus phone app, Google won't sign in (it blocks sign-in inside apps), so sign-in happens in Chrome,
// which then hands the account back to the app through a vasek://signin link.
const NATIVE = !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform());
const HANDOFF = !NATIVE && new URLSearchParams(location.search).has('appsignin');
const SELF = location.origin + location.pathname;
const AUTH_KEY = 'firebase:authUser:' + firebaseConfig.apiKey + ':[DEFAULT]';
const escH = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#fff" opacity=".85" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#fff" opacity=".7" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#fff" opacity=".55" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1z"/></svg>';
// A sign-in link only counts if this app asked for it: the app makes a one-time number, Chrome sends it back with the account. Any
// other app or web page can open a vasek:// link too, and without this one could sign Dingus in to somebody else's account.
const ASK_KEY = 'vasek.signask', ASK_FOR = 60 * 60000;
const asked = () => { try { const j = JSON.parse(localStorage.getItem(ASK_KEY) || 'null'); return j && j.n && Date.now() - j.at < ASK_FOR ? j : null; } catch (_) { return null; } };
function askNumber() { // tapping the button twice keeps the number, so whichever Chrome page you finish in works
  const j = asked() || { n: [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('') };
  localStorage.setItem(ASK_KEY, JSON.stringify({ n: j.n, at: Date.now() })); return j.n;
}
function takeSignin(url) {
  if (!url || !/^vasek:\/\/signin/i.test(url) || url.indexOf('#') < 0) return;
  try {
    const a = asked(), m = url.slice(0, url.indexOf('#')).match(/[?&]n=([0-9a-f]{32})(?:&|$)/);
    if (m && m[1] === localStorage.getItem('vasek.signdone')) return; // the same link again: Android can hand it over twice
    if (!a || !m || m[1] !== a.n) throw new Error('not asked for');
    const j = JSON.parse(decodeURIComponent(url.slice(url.indexOf('#') + 1)));
    if (!j || !j.uid || !j.stsTokenManager || !j.stsTokenManager.refreshToken) throw new Error('incomplete');
    localStorage.setItem(AUTH_KEY, JSON.stringify(j)); localStorage.removeItem(ASK_KEY); localStorage.setItem('vasek.signdone', a.n);
    const b = box(); if (b) b.innerHTML = '<p class="authp">Signing you in…</p>';
    setTimeout(() => location.replace(SELF), 150);
  } catch (e) { if (!started) showSignIn('That sign-in didn’t come through. Tap the button to try again.'); }
}
function showHandoff(u) { // in Chrome: signed in, now send the account to the app
  const b = box(); if (!b) return;
  const n = new URLSearchParams(location.search).get('n') || '', link = 'vasek://signin' + (/^[0-9a-f]{32}$/.test(n) ? '?n=' + n : '') + '#' + encodeURIComponent(JSON.stringify(u.toJSON()));
  b.innerHTML = `<a class="gbtn" href="${escH(link)}">Open the Dingus app</a><p class="authp">Signed in as ${escH(u.email)}. Tap the button to finish signing in on the app.</p>` +
    '<button class="lnkb" id="gother" type="button">Use a different Google account</button>';
  document.getElementById('gother').onclick = () => signOut(auth).then(() => showSignIn('Sign in with the account you want to use in the app.'));
}
if (NATIVE) {
  try {
    Capacitor.addListener('App', 'appUrlOpen', e => takeSignin(e && e.url));
    Capacitor.nativePromise('App', 'getLaunchUrl').then(r => r && takeSignin(r.url)).catch(() => {});
  } catch (_) {}
}
function showSignIn(msg) {
  const b = box(); if (!b) return; if (!HANDOFF) setTimeout(() => { if (!started && !document.getElementById('gdemo')) demoButton(b); });
  if (NATIVE) {
    b.innerHTML = '<button class="gbtn" id="gsign" type="button">' + GICON + 'Sign in with Google</button>' +
      `<p class="authp">${msg || 'Sign-in opens in Chrome. When it’s done, tap “Open the Dingus app” to come back.'}</p>`;
    document.getElementById('gsign').onclick = () => Capacitor.nativePromise('VasekAlarm', 'openUrl', { url: SELF + '?appsignin=1&n=' + askNumber() })
      .then(() => showSignIn('Finish signing in in Chrome, then tap “Open the Dingus app”.')).catch(() => showSignIn('Couldn’t open Chrome. Check Chrome is installed, then try again.'));
    return;
  }
  b.innerHTML = '<button class="gbtn" id="gsign" type="button">' + GICON + 'Sign in with Google</button>' +
    `<p class="authp">${msg || (HANDOFF ? 'Sign in here, then you’ll go back to the Dingus app.' : 'Sign in to sync your planner between your phone and laptop.')}</p>`;
  document.getElementById('gsign').onclick = async () => {
    const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    try { await signInWithPopup(auth, p); }
    catch (e) {
      if (/popup-blocked|operation-not-supported|popup-closed-by-user|cancelled-popup/.test(e.code || '')) {
        if (/popup-closed|cancelled/.test(e.code)) return showSignIn('Sign-in was closed. Tap the button to try again.');
        return signInWithRedirect(auth, p);
      }
      showSignIn(e.code === 'auth/unauthorized-domain' ? 'This web address isn’t allowed to sign in yet (Firebase → Authentication → Settings → Authorised domains).' : 'Sign-in didn’t work (' + (e.code || 'error') + '). Check your connection and try again.');
    }
  };
}
function loadApp() {
  const s = document.createElement('script'); s.src = 'app.js?v=' + APP_VERSION;
  s.onerror = () => { // without this the start screen would stay for good
    s.remove(); const b = box(); if (!b) return;
    b.innerHTML = '<button class="gbtn" id="gagain" type="button">Try again</button><p class="authp">Dingus didn’t finish loading. Check your connection.<br><span lang="ru">Dingus не загрузился. Проверь подключение.</span></p>';
    document.getElementById('gagain').onclick = () => location.reload();
  };
  document.body.appendChild(s);
}
/* Demo mode: the same page with ?demo=<number> on it, where demo.js runs instead of this file. It's fetched here first, so without a
   connection you stay where you are. The sign-in isn't touched. */
async function tryDemo() {
  const r = await fetch('demo.js?v=' + APP_VERSION); if (!r.ok) throw new Error('demo ' + r.status); await r.text();
  location.assign(SELF + '?demo=' + (1 + Math.floor(Math.random() * 999998)));
}
const inRu = () => { let l = ''; try { l = localStorage.getItem('vasek.lang') || ''; } catch (_) {} return (l || navigator.language || '').startsWith('ru'); };
function demoButton(b) { // on the sign-in screen
  const ru = inRu(), x = document.createElement('button'); x.className = 'lnkb'; x.id = 'gdemo'; x.type = 'button'; x.textContent = ru ? 'Демо-режим' : 'Try demo'; if (ru) x.lang = 'ru'; b.appendChild(x);
  x.onclick = () => tryDemo().catch(() => showSignIn(ru ? 'Не удалось загрузить демо. Проверь подключение.' : 'The demo couldn’t be loaded. Check your connection and try again.'));
}
let started = false;
function start(user) {
  if (started) return; started = true;
  const b = box(); if (b) b.innerHTML = '';
  window.VASEK_HOST = {
    version: APP_VERSION, demo: tryDemo,
    email: user.email || '', syncText: 'Saved to your own Firebase database. Your phone and laptop show the same tasks, and it works offline.',
    signOut: () => signOut(auth).then(() => location.reload()),
    signin: () => ({ uid: user.uid, refresh: user.refreshToken, key: firebaseConfig.apiKey, project: firebaseConfig.projectId }), // for steps while Dingus is closed (steps.js), only if that's switched on
  };
  const user$ = { id: async () => user.uid, isOwner: async () => true, canEdit: async () => true, can: async () => true };
  window.claude = { use: n => Promise.resolve(n === 'db' ? db : n === 'user' ? user$ : n === 'downloads' ? downloads : null) };
  loadApp();
}
if (!NATIVE) getRedirectResult(auth).catch(() => {});
onAuthStateChanged(auth, u => {
  if (HANDOFF) return u ? showHandoff(u) : showSignIn();
  if (u) start(u); else if (!started) showSignIn();
});
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => reg.update()).catch(() => {}));
