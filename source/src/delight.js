/* =====================================================================================================
   DELIGHT (December 2026): your energy forecast, and the small moments of motion. dial.js draws the forecast.
   - Energy through the day comes from two body rhythms: sleep pressure, which builds the longer you're awake, and
     the body clock, which pushes back hardest in the late morning and the early evening (Borbély's two-process
     model). Together they give a pattern most people share: slow for about 90 minutes after getting up (sleep
     inertia), a peak in the late morning, a dip in the early afternoon, a second peak in the early evening, then
     the melatonin window about an hour before your usual lights out, when falling asleep is easiest. Sleep debt
     lowers the peaks and deepens the dip. (Rise Science's energy schedule works the same way.)
   - Motion: tab changes slide in the direction you move (View Transitions, Chrome 111+), ticks burst, the
     start-up sun flies into the Day Dial, the bottom bar's highlight springs between tabs. All of it stops when
     the phone is set to reduce motion.
   ===================================================================================================== */
const EASE = { out: 'cubic-bezier(.23,1,.32,1)', drawer: 'cubic-bezier(.32,.72,0,1)' }; // the same curves as --eo and --ed in style.css
const reduceMo = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const gss = (x, mu, s) => Math.exp(-((x - mu) ** 2) / (2 * s * s));
const SKYC = { dawn: '#FF9A4D', day: '#FFC23D', dusk: '#FF6F8E', night: '#8F9BFF' };
const skyOf = m => { const h = (((m % 1440) + 1440) % 1440) / 60; return h >= 5 && h < 10 ? 'dawn' : h >= 10 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'dusk' : 'night'; };
const BOLT = 'M13 2.5L5 13.5h6.2L10 21.5l8.5-11.5h-6.3z';

/* ---------- the energy model ---------- */
function energyDay(t = sleepTimes()) {
  const td = todayStr(), ln = ((S.sleep && S.sleep.nights) || {})[td];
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

/* ---------- under the dial (dial.js draws it) ---------- */
// From 4 hours before, the evening's melatonin window shows under the dial (Rise): when falling asleep comes easiest
function melChip(E, now) {
  const mel = E.P.find(p => p.k === 'mel'); if (!mel || now.k === 'mel' || now.n < mel.a - 240 || now.n >= mel.b) return '';
  return `<span class="arc-melc">${I.moon}<span>Melatonin window ${mClock(mel.a)}–${mClock(mel.b)}</span></span>`;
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

// an everyday tick gets one soft ring; the shower of dots is kept for a held habit, a reached goal and finishing the day
function burst(x, y, c, big) {
  if (reduceMo()) return;
  const L = document.createElement('div'); L.className = 'burst' + (big ? ' big' : ''); L.style.cssText = `left:${x}px;top:${y}px;--c:${c || 'var(--acc)'}`;
  const n = big ? 26 : 0; L.innerHTML = '<b></b>' + (big ? '<b class="b2"></b>' : '') + '<i></i>'.repeat(n); document.body.appendChild(L);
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

/* ---------- the start-up sun flies into the Day Dial ---------- */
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
    ind.animate([{ transform: `translateX(${TABI}px)` }, { transform: `translateX(${mid}px) scaleX(1.18)`, offset: .45 }, { transform: `translateX(${x}px)` }],
      { duration: 220, easing: EASE.out });
  }
  ind.style.transform = `translateX(${x}px)`; TABI = x;
}

function delightAct(act, b, v) {
  switch (act) {
    case 'energy': openSheet('energy'); break;
    default: return dialAct(act, v) || delight3Act(act, b, v);
  }
  return true;
}
function delightSheet(k) {
  if (k === 'energy') return energyHTML();
  if (k === 'town') return townHTML();
  return foodSheet(k);
}
