/* =====================================================================================================
   LOOK: the pieces behind DESIGN.md. "The day is a timetable."
   Home's timetable, the cat's moments (loading, empty, couldn't load) and titles that always fit.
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

/* ---------- Home's timetable: the day from now to lights out ----------
   Time on the left, then what it is. The lion marks now, the cat is asleep at lights out. Ticked tasks leave the list. */
const say = (en, ru) => RUON ? ru : en;
function runNow(cur, next) { // what to say beside the lion
  const n = nowMin();
  if (cur) return say(`${esc(cur.t)}, ${hm(cur.e - n)} left`, `${esc(cur.t)}, осталось ${hm(cur.e - n)}`);
  return next ? say(`Free for ${hm(next.s - n)}`, `Свободно ${hm(next.s - n)}`) : say('Nothing else at a set time', 'Больше ничего со временем');
}
function runHTML() {
  const td = todayStr(), n = nowMin(), open = itemsOn(td).filter(o => !o.done), line = (t, body, cls = '') => `<div class="rl${cls}"><span class="rl-t num">${t}</span>${body}</div>`;
  const T = open.filter(o => o.start).map(o => ({ s: V.toMin(o.start), e: V.toMin(o.start) + (o.dur || 30), t: o.t.title, h: rowHTML(o) }))
    .concat(extOn(td).filter(e => !e.all).map(e => ({ s: e.s, e: e.e, t: e.t, h: extRow(e) }))).sort((a, b) => a.s - b.s);
  const cur = T.filter(x => x.s <= n && x.e > n).pop(), next = T.find(x => x.s > n), any = open.filter(o => !o.start), lo = areaOn('sleep') ? sleepTimes() : null;
  const lion = line(V.fromMin(n), `<div class="rl-now"><span class="rl-lion" aria-hidden="true"></span><p><b>Now</b><span translate="no">${runNow(cur, next)}</span></p></div>`, ' isnow');
  let h = '', put = false;
  for (const x of T) { if (!put && x.s > n) { h += lion; put = true; } h += line(V.fromMin(x.s), x.h, x.e <= n ? ' past' : x === cur ? ' cur' : ''); }
  if (!put) h += lion;
  const max = 6;
  h += extOn(td).filter(e => e.all).map(e => line('', extRow(e))).join('') + any.slice(0, max).map((o, i) => line(i ? '' : 'Any time', rowHTML(o), ' any')).join('');
  if (any.length > max) h += line('', `<button class="lnk hmore" data-act="hm-openday">${any.length - max} more</button>`);
  if (lo) h += line(V.fromMin(lo.lo), `<button class="rl-now rl-bed" data-act="life-go" data-v="sleep">${petSVG(petInfo(), false, { k: 'sleepy' })}<p><b>Lights out</b><span>For ${hm(lo.need)} of sleep before ${esc(SLP().wake)}</span></p></button>`, ' bed');
  return `<div class="run">${h}</div>`;
}

/* ---------- a title is never cut off: it steps down in size until it fits ---------- */
function titleFit() {
  const h = document.getElementById('h1'); if (!h) return;
  const key = h.textContent + '|' + innerWidth + '|' + h.parentElement.clientWidth; if (h.dataset.fit === key) return; h.dataset.fit = key;
  h.style.removeProperty('--h1');
  const c = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(h), max = isWide() ? 44 : 34;
  c.font = `800 100px ${cs.fontFamily}`;
  const w = c.measureText(h.textContent).width / 100, room = h.parentElement.clientWidth - 4;
  if (w > 0 && room > 0) h.style.setProperty('--h1', Math.max(20, Math.min(max, Math.floor(room / w * 10) / 10)) + 'px');
}
const titleRefit = () => { const h = document.getElementById('h1'); if (h) { h.dataset.fit = ''; titleFit(); } };
// measured again when a font arrives: the Russian letters come in a file of their own, after the first title
if (document.fonts) { if (document.fonts.ready) document.fonts.ready.then(titleRefit); if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', titleRefit); }
window.addEventListener('resize', () => titleFit());
