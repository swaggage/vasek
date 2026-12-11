/* =====================================================================================================
   DELIGHT (December 2026): the Day Arc, your energy forecast, and the small moments of motion.
   - Energy through the day comes from two body rhythms: sleep pressure, which builds the longer you're awake, and
     the body clock, which pushes back hardest in the late morning and the early evening (Borbély's two-process
     model). Together they give a pattern most people share: slow for about 90 minutes after getting up (sleep
     inertia), a peak in the late morning, a dip in the early afternoon, a second peak in the early evening, then
     the melatonin window about an hour before your usual lights out, when falling asleep is easiest. Sleep debt
     lowers the peaks and deepens the dip. (Rise Science's energy schedule works the same way.)
   - The Day Arc draws that as a landscape: the sun travels from your get-up time to lights out, over hills that
     are your energy. The sky colour follows the time of day, like the start-up screen. Ideas from Lumy (Apple
     Design Award 2025: a sun arc with a calm sky palette).
   - Motion: tab changes slide in the direction you move (View Transitions, Chrome 111+), ticks burst, the
     start-up sun flies into the Day Arc, the bottom bar's highlight springs between tabs. All of it stops when
     the phone is set to reduce motion.
   ===================================================================================================== */
const reduceMo = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const gss = (x, mu, s) => Math.exp(-((x - mu) ** 2) / (2 * s * s));
const SKYC = { dawn: '#FF9A4D', day: '#FFC23D', dusk: '#FF6F8E', night: '#8F9BFF' };
const skyOf = m => { const h = (((m % 1440) + 1440) % 1440) / 60; return h >= 5 && h < 10 ? 'dawn' : h >= 10 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'dusk' : 'night'; };
const BOLT = 'M13 2.5L5 13.5h6.2L10 21.5l8.5-11.5h-6.3z';

/* ---------- the energy model ---------- */
function energyDay() {
  const t = sleepTimes(), td = todayStr(), ln = ((S.sleep && S.sleep.nights) || {})[td];
  let W = t.w, real = false;
  if (ln && ln.wake && V.ymd(new Date(ln.wake)) === td) { const d = new Date(ln.wake); W = d.getHours() * 60 + d.getMinutes(); real = true; }
  if (!real) { const n = nowMin(); if (n >= W - 120 && n < W) { W = n; real = true; } } // up early: the day starts now
  let LO = t.lo; while (LO <= W + 240) LO += 1440;
  let debt = null; try { const sm = sleepMore(sleepStats(14)); if (sm && sm.debt != null) debt = sm.debt; } catch (_) {}
  const f = debt == null ? 1 : Math.max(.6, 1 - debt / 900);
  const P = [
    ['wake', W, W + 90, 'Waking up', 'Sleep inertia: everyone is slower for about 90 minutes. Daylight, water and moving help.'],
    ['rise', W + 90, W + 150, 'Warming up', 'Energy is climbing. Good for planning the day and easy starts.'],
    ['peak', W + 150, W + 330, 'Morning peak', 'Your sharpest hours. Do the hardest thing on your list now.'],
    ['steady', W + 330, W + 420, 'Steady', 'Still good for focused work. A good time for lunch.'],
    ['dip', W + 420, W + 540, 'Afternoon dip', 'A natural slump, not laziness. Keep it for easy tasks or a walk. If you nap, 20 minutes at most.'],
    ['up', W + 540, W + 600, 'Picking up', 'Your second wind is on its way.'],
    ['peak2', W + 600, W + 720, 'Evening peak', 'A second high. Good for the gym, practice or seeing people.'],
    ['eve', W + 720, LO - 60, 'Evening', 'Energy eases off. Lighter tasks, and getting ready for tomorrow.'],
    ['mel', LO - 60, LO, 'Melatonin window', 'Your body is making melatonin fastest now, so this is the easiest hour to fall asleep. Lights low, screens away, and be in bed by ' + mClock(LO) + '.'],
  ].map(([k, a, b, name, tip]) => ({ k, a: Math.max(W, Math.min(a, LO)), b: Math.max(W, Math.min(b, LO)), name, tip })).filter(p => p.b > p.a);
  return { W, LO, real, debt, f, P, need: t.need };
}
function energyAt(E, m) {
  const x = m - E.W;
  const v = 0.42 - 0.30 * Math.exp(-Math.max(0, x) / 40) + 0.40 * E.f * gss(x, 240, 85) - 0.20 * (2 - E.f) * gss(x, 480, 55)
    + 0.30 * E.f * gss(x, 660, 70) - 0.40 / (1 + Math.exp(-(m - (E.LO - 60)) / 25));
  return Math.max(0.04, Math.min(1, v));
}
function arcNow(E) { let n = nowMin(); if (n < E.W - 180 && n + 1440 <= E.LO + 300) n += 1440; return n; }
function energyNow(E) {
  const n = arcNow(E);
  if (n < E.W) return { k: 'pre', n, name: 'Before your day', tip: 'Your day starts at ' + V.fromMin(E.W) + '. Sleep is the best thing you can do now.', b: E.W };
  if (n >= E.LO) return { k: 'late', n, name: 'Past lights out', tip: 'Your body is ready for sleep. Phone down, lights off.', b: null };
  return Object.assign({ n }, E.P.find(p => n >= p.a && n < p.b) || E.P[E.P.length - 1]);
}
const mClock = m => V.fromMin(((m % 1440) + 1440) % 1440);

/* ---------- the Day Arc ---------- */
const AG = { X0: 16, X1: 304, BY: 118, AT: 20, H: 140, W: 320 };
function arcGeo(E, m) {
  const p = Math.max(0, Math.min(1, (m - E.W) / (E.LO - E.W)));
  return { p, x: AG.X0 + (AG.X1 - AG.X0) * p, y: AG.BY - (AG.BY - AG.AT) * Math.sin(Math.PI * p) };
}
const hillY = (E, m, hh) => AG.BY - energyAt(E, m) * hh;
function arcSVG(E, opt = {}) {
  const now = energyNow(E), g = arcGeo(E, now.n), hh = opt.big ? 64 : 58, uid = opt.big ? 'b' : 'h';
  const span = E.LO - E.W, step = Math.max(5, Math.round(span / 96));
  let arc = '', top = '';
  for (let i = 0; i <= 64; i++) { const q = arcGeo(E, E.W + span * i / 64); arc += (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }
  for (let m = E.W; m <= E.LO + 0.1; m += step) top += (m === E.W ? 'M' : 'L') + arcGeo(E, m).x.toFixed(1) + ' ' + hillY(E, m, hh).toFixed(1);
  top += 'L' + AG.X1 + ' ' + hillY(E, E.LO, hh).toFixed(1);
  const fill = top + `L${AG.X1} ${AG.BY}L${AG.X0} ${AG.BY}Z`;
  const ny = hillY(E, Math.max(E.W, Math.min(E.LO, now.n)), hh);
  let h = `<svg class="arc-svg" viewBox="0 0 ${AG.W} ${AG.H}" aria-hidden="true" preserveAspectRatio="xMidYMid meet"><defs>` +
    `<linearGradient id="ag-f${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky)" stop-opacity=".55"/><stop offset="1" stop-color="var(--sky)" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="ag-l${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky)" stop-opacity=".2"/><stop offset="1" stop-color="var(--sky)" stop-opacity="0"/></linearGradient>` +
    `<clipPath id="ag-c${uid}"><rect class="arc-clip" x="0" y="0" width="${g.x.toFixed(1)}" height="${AG.H}"/></clipPath></defs>`;
  h += `<path class="arc-sky" d="${arc}" pathLength="100"/>`;
  h += `<path d="${fill}" fill="url(#ag-l${uid})"/><path d="${fill}" fill="url(#ag-f${uid})" clip-path="url(#ag-c${uid})"/><path class="arc-hill" d="${top}" pathLength="100"/>`;
  if (opt.big) for (const p of E.P.filter(p => p.k === 'peak' || p.k === 'dip' || p.k === 'peak2')) {
    const mid = (p.a + p.b) / 2, x = arcGeo(E, mid).x, y = hillY(E, mid, hh);
    h += `<text class="arc-lb" x="${x.toFixed(1)}" y="${(p.k === 'dip' ? y - 7 : AG.BY - 9).toFixed(1)}" text-anchor="middle">${p.k === 'dip' ? 'Dip' : 'Peak'}</text>`;
  }
  // the melatonin window (Rise): a soft lavender band in the last hour before lights out, the easiest time to fall asleep
  const mel = E.P.find(p => p.k === 'mel');
  if (mel) { const xa = arcGeo(E, mel.a).x, xb = arcGeo(E, mel.b).x;
    h += `<rect class="arc-mel" x="${xa.toFixed(1)}" y="${AG.AT + 8}" width="${Math.max(2, xb - xa).toFixed(1)}" height="${(AG.BY - AG.AT - 8).toFixed(1)}" rx="5"/>`;
    if (opt.big) h += `<text class="arc-lb mel" x="${((xa + xb) / 2).toFixed(1)}" y="${AG.AT + 20}" text-anchor="middle">Melatonin</text>`; }
  h += `<line class="arc-base" x1="${AG.X0}" y1="${AG.BY + .5}" x2="${AG.X1}" y2="${AG.BY + .5}"/>`;
  // tasks and calendar events with a time today, as little marks on the ground
  const td = todayStr(), marks = itemsOn(td).filter(o => o.start).map(o => ({ m: V.toMin(o.start), c: look(o.t).c, done: o.done }))
    .concat((typeof extOn === 'function' ? extOn(td) : []).filter(e => !e.all).map(e => ({ m: e.s, c: 'var(--mut)', done: false })));
  for (const k of marks) { let m = k.m; if (m < E.W - 60 && m + 1440 <= E.LO) m += 1440; if (m < E.W || m > E.LO) continue;
    h += `<rect class="arc-mk${k.done ? ' dn' : ''}" x="${(arcGeo(E, m).x - 1.5).toFixed(1)}" y="${AG.BY + 4}" width="3" height="7" rx="1.5" fill="${k.c}"/>`; }
  if (now.k !== 'pre' && now.k !== 'late') h += `<line class="arc-now" x1="${g.x.toFixed(1)}" y1="${(g.y + 13).toFixed(1)}" x2="${g.x.toFixed(1)}" y2="${AG.BY}"/><circle class="arc-dot" cx="${g.x.toFixed(1)}" cy="${ny.toFixed(1)}" r="3.6"/>`;
  h += `<text class="arc-t" x="${AG.X0}" y="${AG.H - 3}">${mClock(E.W)}</text><text class="arc-t" x="${AG.X1}" y="${AG.H - 3}" text-anchor="end">${mClock(E.LO)}</text>`;
  if (opt.big) for (let m = Math.ceil((E.W + 1) / 180) * 180; m < E.LO; m += 180) if (arcGeo(E, m).x - AG.X0 > 50 && AG.X1 - arcGeo(E, m).x > 50) h += `<text class="arc-t mid" x="${arcGeo(E, m).x.toFixed(1)}" y="${AG.H - 3}" text-anchor="middle">${mClock(m)}</text>`;
  return h + '</svg>' + `<i class="aorb${skyOf(now.n) === 'night' ? ' moon' : ''}"${opt.id ? ' id="arcOrb"' : ''} style="left:${(g.x / AG.W * 100).toFixed(2)}%;top:${(g.y / AG.H * 100).toFixed(2)}%"></i>`;
}
var ARCT0 = 0, ARCSTART = 0; // var: the start-up screen (in app.js) can call arcBootSync before this line runs
function arcBootSync() { // the start-up screen got longer: keep the arc's drawing for when it leaves
  ARCSTART = (window.BOOTEND || Date.now()) - 150;
  const c = document.querySelector('.harc.drawin'); if (c) c.style.setProperty('--ad', Math.round(ARCSTART - Date.now()) + 'ms');
}
function arcCard(cls = 'hc harc') {
  const E = energyDay(), now = energyNow(E), sky = skyOf(now.n), home = cls.startsWith('hc');
  // the first time the arc appears it draws itself (after the start-up screen, if that's still showing)
  let anim = '', st = '--sky:' + SKYC[sky];
  if (home) {
    const t = Date.now(); if (!ARCT0) ARCT0 = t;
    if (!ARCSTART) ARCSTART = document.getElementById('boot') ? (window.BOOTEND || t + 2300) - 150 : t + 80;
    const left = ARCSTART - t;
    if (!reduceMo() && left > -1400) { anim = ' drawin'; st += ';--ad:' + Math.round(left) + 'ms'; }
  }
  const until = now.b != null ? `<span class="arc-u">until ${mClock(now.b)}</span>` : '';
  return `<button class="${cls}${anim}" style="${st}" data-act="energy" data-sky="${sky}" data-ph="${now.k}" aria-label="Your energy today: ${esc(now.name)}">` +
    (home ? '' : '<span class="ch">Your energy today<span class="cn">Details</span></span>') + `<span class="arc-h"><span class="arc-ph">${esc(now.name)}</span>${until}</span>` +
    `<span class="arc-fig">${arcSVG(E, { id: home })}</span><span class="arc-tip">${esc(now.tip)}</span>${melChip(E, now)}</button>`;
}
// From 4 hours before, the evening's melatonin window shows under the arc (Rise): when falling asleep comes easiest
function melChip(E, now) {
  const mel = E.P.find(p => p.k === 'mel'); if (!mel || now.k === 'mel' || now.n < mel.a - 240 || now.n >= mel.b) return '';
  return `<span class="arc-melc">${I.moon}<span>Melatonin window ${mClock(mel.a)}–${mClock(mel.b)}</span></span>`;
}
// Every minute the sun moves along without redrawing the whole page
function arcTick() {
  const o = document.getElementById('arcOrb'); if (!o || document.hidden) return;
  const card = o.closest('.harc'), E = energyDay(), now = energyNow(E);
  if (!card) return;
  if (card.dataset.ph !== now.k) { if (!S.sheet && !S.dragging && !S.adding) render(); return; }
  const g = arcGeo(E, now.n); o.style.left = (g.x / AG.W * 100).toFixed(2) + '%'; o.style.top = (g.y / AG.H * 100).toFixed(2) + '%';
  const c = card.querySelector('.arc-clip'); if (c) c.setAttribute('width', g.x.toFixed(1));
  const ln = card.querySelector('.arc-now'), dt = card.querySelector('.arc-dot');
  if (ln) { ln.setAttribute('x1', g.x.toFixed(1)); ln.setAttribute('x2', g.x.toFixed(1)); ln.setAttribute('y1', (g.y + 13).toFixed(1)); }
  if (dt) { dt.setAttribute('cx', g.x.toFixed(1)); dt.setAttribute('cy', hillY(E, Math.max(E.W, Math.min(E.LO, now.n)), 58).toFixed(1)); }
}
// arcTick runs from tick() in app.js, on the minute

/* ---------- the energy sheet ---------- */
function energyHTML() {
  const E = energyDay(), now = energyNow(E), sky = skyOf(now.n);
  let h = `<div class="sh-h"><h2 id="shTitle">Your energy today</h2>${xBtn}</div>`;
  h += `<p class="sub">A forecast from when you ${E.real ? 'got up today' : 'usually get up'} (${mClock(E.W)}) and your lights-out time (${mClock(E.LO)}). Most people share this pattern; yours moves with your sleep.</p>`;
  h += `<div class="arc-big" data-sky="${sky}" style="--sky:${SKYC[sky]}"><span class="arc-fig">${arcSVG(E, { big: true })}</span></div>`;
  h += '<ol class="eph">' + E.P.map(p => `<li class="${p.k === now.k ? 'cur' : now.n >= p.b ? 'past' : ''}"><span class="num">${mClock(p.a)}–${mClock(p.b)}</span><b>${esc(p.name)}</b><small>${esc(p.tip)}</small></li>`).join('') + '</ol>';
  const dm = E.debt == null ? null : Math.round(E.debt / 15) * 15;
  h += `<div class="hm-r eds">${I.moon}<div><b>${dm == null ? 'Log a few nights to make this yours' : dm < 30 ? 'No sleep debt this week' : 'Sleep debt: ' + hm(dm) + ' this week'}</b><small>${dm == null ? 'With 3 or more nights logged, sleep debt shapes the curve: less sleep means lower peaks and a deeper dip.' : dm < 30 ? 'Your peaks are at full strength.' : 'Your peaks are lower and the dip is deeper today. An earlier night or two pays it back.'}</small></div></div>`;
  h += '<p class="note-s">Why it looks like this: two things set your energy. Sleep pressure builds the longer you’re awake, and your body clock pushes back against it, strongest in the late morning and early evening. The dip is when the push briefly eases.</p>';
  return h + `<div class="sh-f"><button class="btn" data-act="sl-set">Change sleep times</button><span class="sp"></span></div>`;
}
// Plan your day: point at the morning peak while it's still ahead
function energyPlanRow() {
  const E = energyDay(), pk = E.P.find(p => p.k === 'peak'), n = arcNow(E); if (!pk || n >= pk.b - 30) return '';
  const open = itemsOn(todayStr()).filter(o => !o.done), hard = open.find(o => o.t.priority === 'high') || open.slice().sort((a, b) => (b.dur || 0) - (a.dur || 0))[0];
  return hrow(`<svg class="i" viewBox="0 0 24 24"><path d="${BOLT}"/></svg>`, 'Morning peak ' + mClock(pk.a) + '–' + mClock(pk.b),
    hard ? 'Your sharpest hours. A good slot for ' + `<span translate="no">${esc(hard.t.title)}</span>` + '.' : 'Your sharpest hours. Save them for your hardest task.');
}

/* ---------- small moments ---------- */
const HAPT = { purr: [5, 35, 5, 35, 5, 35, 5, 35, 5, 35, 5, 35, 5], tick: 12, light: 6, done: [10, 50, 16], celebrate: [14, 70, 14, 70, 34] };
const vib = k => { try { if (navigator.vibrate) navigator.vibrate(HAPT[k] || 10); } catch (_) {} };
function haptic(k = 'tick') { if (typeof NATIVE !== 'undefined' && NATIVE) nat('haptic', { kind: k }).catch(() => vib(k)); else vib(k); }

function burst(x, y, c, big) {
  if (reduceMo()) return;
  const L = document.createElement('div'); L.className = 'burst' + (big ? ' big' : ''); L.style.cssText = `left:${x}px;top:${y}px;--c:${c || 'var(--acc)'}`;
  const n = big ? 26 : 14; L.innerHTML = '<b></b>' + (big ? '<b class="b2"></b>' : '') + '<i></i>'.repeat(n); document.body.appendChild(L);
  [...L.querySelectorAll('i')].forEach((d, i) => {
    const a = i / n * Math.PI * 2 + Math.random() * .35, r = (big ? 40 : 24) + Math.random() * (big ? 46 : 26), s = (big ? .8 : .55) + Math.random() * .8, dx = Math.cos(a) * r, dy = Math.sin(a) * r;
    if (i % 3 === 1) d.className = 'alt';
    d.animate([{ transform: `translate(-50%,-50%) scale(${s})`, opacity: 1 }, { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(0)`, opacity: .2 }],
      { duration: 480 + Math.random() * 260, easing: 'cubic-bezier(.12,.75,.3,1)', fill: 'forwards' });
  });
  setTimeout(() => L.remove(), big ? 1100 : 900);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-act=tick],[data-act=habit]'); if (!b) return;
  if (window.BIGTICK) { window.BIGTICK = false; return; } // a charged hold already celebrated this one
  const task = b.dataset.act === 'tick', r = task ? b.closest('[data-id]') : b;
  if (!r || (task ? r.classList.contains('done') : b.classList.contains('on')) || b.disabled) return;
  const at = (task ? b : b.querySelector('.cap') || b).getBoundingClientRect(), c = getComputedStyle(r).getPropertyValue('--tc').trim();
  burst(at.left + at.width / 2, at.top + at.height / 2, c); haptic('tick'); sfx('tick'); S.petHop = Date.now(); setTimeout(() => { if (S.view === 'home' || (S.view === 'life' && S.life === 'pet')) scheduleRender(); }, 820);
  if (task) setTimeout(dayDoneCheck, 650);
}, true);

// Everything ticked for today: a small sunrise, once a day
function dayDoneCheck() {
  const td = todayStr(), it = itemsOn(td); if (it.length < 2 || it.some(o => !o.done)) return;
  try { if (localStorage.getItem('vasek.dd') === td) return; localStorage.setItem('vasek.dd', td); } catch (_) {}
  dayDone(it.length);
}
function dayDone(n) {
  haptic('celebrate'); sfx('done');
  const el = document.createElement('div'); el.className = 'ddone'; el.setAttribute('role', 'status');
  el.innerHTML = `<div class="dd-c"><div class="dd-sun">${Array.from({ length: 12 }, (_, i) => '<i style="--k:' + i + '"></i>').join('')}<b></b></div><strong>Day complete</strong><span>${plural(n, 'task')} done. Enjoy the rest of your day.</span></div>`;
  document.body.appendChild(el);
  const bye = () => { el.classList.add('out'); setTimeout(() => el.remove(), 400); };
  el.addEventListener('click', bye); setTimeout(bye, reduceMo() ? 2200 : 3000);
}

/* ---------- the start-up sun flies into the Day Arc ---------- */
function bootFly(el) {
  try {
    const o = el.querySelector('.orb'), t = document.getElementById('arcOrb');
    if (!o || !t || reduceMo() || S.view !== 'home') return;
    const a = o.getBoundingClientRect(), b = t.getBoundingClientRect();
    if (!b.width || b.top < 0 || b.bottom > innerHeight) return;
    const cs = getComputedStyle(o), f = document.createElement('i'); f.className = 'flyorb';
    Object.assign(f.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', background: cs.backgroundImage, boxShadow: cs.boxShadow });
    document.body.appendChild(f); o.style.visibility = 'hidden'; t.style.opacity = '0';
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2), s = b.width / a.width;
    f.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx * .45}px,${dy * .45 - 70}px) scale(${(1 + s) / 2 * 1.15})`, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(${s})` }],
      { duration: 760, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' }).onfinish = () => {
      f.remove(); const tt = document.getElementById('arcOrb'); if (tt) { tt.style.opacity = ''; tt.classList.add('land'); }
    };
  } catch (_) {}
}

/* ---------- tab changes slide in the direction you move ---------- */
function vtTab(v) {
  const order = ['home'].concat(navTabs()), a = order.indexOf(curTab()), b = order.indexOf(v), de = document.documentElement;
  if (!document.startViewTransition || reduceMo() || a < 0 || b < 0 || a === b || S.sheet || isWide()) return tabGo(v);
  de.dataset.vt = b > a ? 'fwd' : 'back'; haptic('light');
  try { document.startViewTransition(() => tabGo(v)).finished.finally(() => { delete de.dataset.vt; }); }
  catch (_) { delete de.dataset.vt; tabGo(v); }
}
// The bottom bar's highlight slides (and stretches a little) to the tab you're on
let TABI = null;
function tabInd() {
  const tb = document.querySelector('.tabs'); if (!tb || isWide()) return;
  let ind = tb.querySelector('.tind'); if (!ind) { ind = document.createElement('span'); ind.className = 'tind'; ind.setAttribute('aria-hidden', 'true'); tb.prepend(ind); TABI = null; }
  const b = tb.querySelector('[data-act=tab][aria-current=page]'), ic = b && b.querySelector('svg.i,.ticon');
  if (!ic) { ind.style.opacity = '0'; TABI = null; return; }
  const r0 = tb.getBoundingClientRect(), r = ic.getBoundingClientRect(); if (!r.width) return;
  const svg = ic.tagName.toLowerCase() === 'svg', w = svg ? r.width : tb.classList.contains('t6') ? 44 : 52, hgt = svg ? r.height : r.height + 4;
  const x = Math.round(r.left - r0.left + r.width / 2 - w / 2);
  Object.assign(ind.style, { width: w + 'px', height: hgt + 'px', top: Math.round(r.top - r0.top + r.height / 2 - hgt / 2) + 'px', borderRadius: hgt / 2 + 'px' });
  ind.style.opacity = '1';
  if (TABI != null && TABI !== x && !reduceMo() && ind.animate) {
    const mid = (TABI + x) / 2;
    ind.animate([{ transform: `translateX(${TABI}px)` }, { transform: `translateX(${mid}px) scaleX(1.55)`, offset: .45 }, { transform: `translateX(${x}px)` }],
      { duration: 460, easing: 'linear(0,.009,.035 2.1%,.141 4.4%,.723 12.9%,.938 16.7%,1.017 19.4%,1.061,1.085 24.7%,1.088,1.078 30.4%,1.022 38.1%,.998 43.4%,.991 48%,1)' });
  }
  ind.style.transform = `translateX(${x}px)`; TABI = x;
}

function delightAct(act, b, v) {
  switch (act) {
    case 'energy': openSheet('energy'); break;
    default: return delight3Act(act, b, v);
  }
  return true;
}
function delightSheet(k) {
  if (k === 'energy') return energyHTML();
  return foodSheet(k);
}
