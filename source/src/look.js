/* =====================================================================================================
   LOOK: the pieces behind DESIGN.md. "The lion runs the day, the cat keeps the house."
   The cat's moments (loading, empty, couldn't load), titles that always fit, and the lion as the Day Arc's sun.
   ===================================================================================================== */
{ const l = document.querySelector('.logo'); if (l && l.src) document.documentElement.style.setProperty('--lion', `url("${l.src}")`); }

/* The companion says what's going on. Text is already escaped by the caller; `act` is the one button that moves things on. */
function catNote(title, text, act = '', cls = '') {
  return `<div class="catn${cls ? ' ' + cls : ''}">${petSVG(petInfo(), false, { k: '' })}<div class="cat-t"><h3>${title}</h3>${text ? `<p>${text}</p>` : ''}${act}</div></div>`;
}
const RETRY = '<button class="btn pri" data-act="retry">Try again</button>';

/* ---------- each area's connection: loading, or couldn't load ---------- */
S.lerr = {};
function areaBad(k) { return () => { S.lerr[k] = 1; scheduleRender(); }; } // given to every onSnapshot as its error handler
const AREAREADY = { money: () => S.money && S.mtxLoaded, shop: () => S.shop, gym: () => S.gym, food: () => S.food, sleep: () => S.sleepLoaded };
const AREALOAD = { money: 'Loading your money…', shop: 'Loading your shopping list…', gym: 'Loading your workouts…', food: 'Loading your food diary…', sleep: 'Loading your sleep…' };
function areaState(k) { // what to show instead of (full) or above (strip) an area's page
  const ready = !AREAREADY[k] || AREAREADY[k]();
  if (S.lerr[k]) return ready ? { strip: `<div class="wstrip" role="alert"><span>This page has stopped updating. What you see may be out of date.</span><button class="btn" data-act="retry">Try again</button></div>` }
    : { full: catNote('Couldn’t load this page', 'Nothing is lost: it’s all saved in your account. Check your connection, then try again.', RETRY, 'bad') };
  if (ready) return null;
  if (S.status === 'nodb' || S.status === 'error') return { full: '' }; // the line at the top already says what's wrong
  return { full: `<div class="catn load" role="status">${LOADER}<p>${AREALOAD[k]}</p></div>` };
}
document.addEventListener('click', e => { if (e.target.closest('[data-act=retry]')) location.reload(); });

/* ---------- the companion at the foot of the laptop's side rail ---------- */
let RCAT = '';
function railCat() {
  const el = document.getElementById('rcat'); if (!el) return;
  const show = isWide() && S.settingsLoaded && S.loaded; el.hidden = !show; if (!show) return;
  const P = petInfo(), M = petMood(), k = [petName(), P.s, P.lvl, P.today >= 100, M.k, JSON.stringify((S.settings.comp || {}).wear || 0)].join('|');
  if (k === RCAT) return; RCAT = k;
  el.innerHTML = petSVG(P) + `<span><b translate="no">${esc(petName())}</b><small>Level ${P.lvl}</small></span>`;
}

/* ---------- a title is never cut off: it steps down in size until it fits ---------- */
function titleFit() {
  const h = document.getElementById('h1'); if (!h) return;
  const key = h.textContent + '|' + innerWidth + '|' + h.parentElement.clientWidth; if (h.dataset.fit === key) return; h.dataset.fit = key;
  h.style.removeProperty('--h1');
  const c = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(h), max = isWide() ? 40 : 25;
  c.font = `800 100px ${cs.fontFamily}`;
  const w = c.measureText(h.textContent).width / 100, room = h.parentElement.clientWidth - 4;
  if (w > 0 && room > 0) h.style.setProperty('--h1', Math.max(15, Math.min(max, Math.floor(room / w * 10) / 10)) + 'px');
}
const titleRefit = () => { const h = document.getElementById('h1'); if (h) { h.dataset.fit = ''; titleFit(); } };
// measured again when a font arrives: the Russian letters come in a file of their own, after the first title
if (document.fonts) { if (document.fonts.ready) document.fonts.ready.then(titleRefit); if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', titleRefit); }
window.addEventListener('resize', () => titleFit());
