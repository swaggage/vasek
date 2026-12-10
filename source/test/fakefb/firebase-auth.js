// Stand-in for Firebase sign-in in tests. Like the real one, it picks up an account saved under firebase:authUser:... (the phone-app hand-over).
const mk = u => u && Object.assign(u, { toJSON: () => ({ uid: u.uid, email: u.email, stsTokenManager: { refreshToken: 'r-tok', accessToken: 'a-tok', expirationTime: 1 }, apiKey: 'k', appName: '[DEFAULT]' }) });
function load() {
  const k = Object.keys(localStorage).find(x => x.startsWith('firebase:authUser:'));
  if (k) { const j = JSON.parse(localStorage.getItem(k)); localStorage.setItem('fakeUser', JSON.stringify({ uid: j.uid, email: j.email })); localStorage.removeItem(k); }
  return mk(JSON.parse(localStorage.getItem('fakeUser') || 'null'));
}
let user = load(); const subs = [];
export const getAuth = () => ({});
export class GoogleAuthProvider { setCustomParameters() {} }
const tell = () => subs.forEach(f => f(user));
export const signInWithPopup = async () => { user = mk({ uid: 'gUID42', email: 'me@example.com' }); localStorage.setItem('fakeUser', JSON.stringify({ uid: user.uid, email: user.email })); setTimeout(tell, 10); return { user }; };
export const signInWithRedirect = signInWithPopup;
export const getRedirectResult = async () => null;
export const onAuthStateChanged = (a, cb) => { subs.push(cb); setTimeout(() => cb(user), 30); return () => {}; };
export const signOut = async () => { user = null; localStorage.removeItem('fakeUser'); tell(); };
