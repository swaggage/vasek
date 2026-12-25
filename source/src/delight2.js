/* =====================================================================================================
   DELIGHT, round two (December 2026)
   - Sounds: small, musical, made on the fly (no sound files). Off until you switch them on in Settings, and quiet
     whenever the phone is on silent or vibrate. "A sound gives an action weight" ((Not Boring) Software).
   - Hold to tick a habit: hold a habit and a ring charges round it; at full it fires with a big burst and a
     "ka-thunk" ((Not Boring) Habits, Apple Design Award 2022). A quick tap still ticks, as before.
   - Rolling numbers: when a number changes (tasks left, money, focus minutes, days left, the focus timer), its
     digits roll like an odometer instead of jumping (NumberFlow).
   ===================================================================================================== */

/* ---------- sounds ---------- */
const RINGER = { m: 'normal', at: 0 };
function ringerOk() { // the phone's ring mode, checked at most every 15 seconds
  if (typeof NATIVE === 'undefined' || !NATIVE) return true;
  if (Date.now() - RINGER.at > 15000) { RINGER.at = Date.now(); nat('ringer').then(r => { RINGER.m = (r && r.mode) || 'normal'; }).catch(() => { RINGER.m = 'normal'; }); }
  return RINGER.m === 'normal';
}
const sfxOn = () => !!S.settings.sounds && ringerOk();
function sfx(kind) {
  if (!sfxOn()) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime + 0.01, out = c.createGain(); out.gain.value = 0.55; out.connect(c.destination);
  const tone = (f, at, len, type = 'sine', amp = 0.2) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, at);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(amp, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(out); o.start(at); o.stop(at + len + 0.05);
  };
  if (kind === 'tick') { tone(1318.5, t, 0.12, 'triangle', 0.16); tone(1975.5, t + 0.055, 0.2, 'sine', 0.13); }
  else if (kind === 'thunk') {
    const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.2);
    g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.32);
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, t + 0.05 + i * 0.035, 0.6, 'triangle', 0.1));
  }
  else if (kind === 'done') [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => tone(f, t + i * 0.09, 1.1, 'sine', 0.15));
}
let CHG = null;
function sfxCharge(on) { // a soft rising tone while you hold
  try {
    if (CHG) { const c = CHG.c, now = c.currentTime; CHG.g.gain.cancelScheduledValues(now); CHG.g.gain.setValueAtTime(CHG.g.gain.value, now); CHG.g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08); CHG.o.stop(now + 0.1); CHG = null; }
    if (!on || !sfxOn()) return;
    const c = audio(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'triangle';
    o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(990, t + 0.65);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.1);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 1.2); CHG = { c, o, g };
  } catch (_) { CHG = null; }
}
const soundSetHTML = () => `<div class="fld"><span class="lb">Sounds</span><label class="tog"><input type="checkbox" id="s-sounds"${S.settings.sounds ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Sounds when you tick things off</b><small>A small sound for ticks, holding a habit and finishing your day. Quiet when your phone is on silent or vibrate.</small></span></label></div>`;
function delightChange(e) {
  const t = e.target;
  if (delight3Change(e)) return true;
  if (t.id === 's-sounds') { S.settings.sounds = t.checked; saveSettings(); if (t.checked) { RINGER.at = 0; setTimeout(() => sfx('tick'), 60); } return true; }
  return false;
}

/* ---------- hold to tick a habit ---------- */
let HOLD = null;
const HOLDMS = 650;
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('.hb[data-act=habit]');
  if (!b || b.classList.contains('on') || b.disabled || (e.button && e.button !== 0)) return;
  const c = b.querySelector('.cap') || b;
  HOLD = { b, c, x: e.clientX, y: e.clientY, t0: performance.now(), fired: 0, raf: 0 };
  b.classList.add('charging'); sfxCharge(true);
  const step = () => {
    if (!HOLD || HOLD.b !== b || HOLD.fired) return;
    const p = Math.min(1, (performance.now() - HOLD.t0) / HOLDMS); c.style.setProperty('--ch', p.toFixed(3));
    if (p >= 1) holdFire(); else HOLD.raf = requestAnimationFrame(step);
  };
  HOLD.raf = requestAnimationFrame(step);
}, true);
document.addEventListener('pointermove', e => { if (HOLD && !HOLD.fired && Math.hypot(e.clientX - HOLD.x, e.clientY - HOLD.y) > 10) holdEnd(); }, true);
document.addEventListener('pointerup', () => holdEnd(), true);
document.addEventListener('pointercancel', () => holdEnd(), true);
document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('.hb')) e.preventDefault(); }, true);
function holdEnd() {
  if (!HOLD) return;
  cancelAnimationFrame(HOLD.raf); HOLD.b.classList.remove('charging'); HOLD.c.style.removeProperty('--ch'); sfxCharge(false);
  if (!HOLD.fired) HOLD = null;
}
function holdFire() {
  const b = HOLD.b; HOLD.fired = Date.now(); sfxCharge(false); b.classList.remove('charging');
  const at = (b.querySelector('.cap') || b).getBoundingClientRect(), c = getComputedStyle(b).getPropertyValue('--tc').trim();
  burst(at.left + at.width / 2, at.top + at.height / 2, c, true); haptic('done'); sfx('thunk'); S.petHop = Date.now();
  window.BIGTICK = true; b.click(); // the app's own habit tick
}
// The finger lifting after a charged tick would tick the habit again: swallow that one click
window.addEventListener('click', e => {
  if (HOLD && HOLD.fired && e.isTrusted) { if (Date.now() - HOLD.fired < 2500) { e.stopImmediatePropagation(); e.preventDefault(); } HOLD = null; }
}, true);

/* ---------- rolling numbers ---------- */
const ROLLV = new Map();
const ROLLSEL = '.gl>b.num, .ht-n, .mh-n, .cdr>b.num, .hst>b.num';
const hasDigit = s => /\d/.test(s);
const numOf = s => { const x = parseFloat(String(s).replace(/[^\d.-]/g, '')); return isNaN(x) ? 0 : x; };
function rollAnim(el, a, b, dur = 300, ago = 0) {
  if (reduceMo() || !el.isConnected || !hasDigit(a) || !hasDigit(b)) { el.textContent = b; return; }
  const n = Math.max(a.length, b.length), A = a.padStart(n, ' '), B = b.padStart(n, ' '), up = numOf(b) >= numOf(a);
  let h = '', k = 0;
  for (let i = 0; i < n; i++) {
    const x = A[i], y = B[i];
    if (x === y) { h += y === ' ' ? '' : esc(y); continue; }
    const top = up ? x : y, bot = up ? y : x;
    h += `<span class="rd"><span class="rd-w">${y === ' ' ? '' : esc(y)}</span><span class="rd-c${up ? '' : ' dn'}" style="animation-duration:${dur}ms;animation-delay:${(k++) * 20 - ago}ms"><span>${top === ' ' ? '&nbsp;' : esc(top)}</span><span>${bot === ' ' ? '&nbsp;' : esc(bot)}</span></span></span>`;
  }
  el.dataset.rv = b; el.innerHTML = h;
  setTimeout(() => { if (el.isConnected && el.dataset.rv === b) el.textContent = b; }, Math.max(0, dur + k * 20 + 60 - ago));
}
function rollTo(el, v, dur) { // for numbers that update in place (the focus timer)
  if (!el) return;
  const old = el.dataset.rv != null ? el.dataset.rv : el.textContent;
  if (old === v) return;
  if (old === '' || !hasDigit(old)) { el.dataset.rv = v; el.textContent = v; return; }
  rollAnim(el, old, v, dur);
}
const ROLLA = new Map(); // rolls still running, so a redraw in the middle carries on instead of cutting them off
function rollAfter() { // after a redraw: any number that changed since it was last drawn rolls to its new value
  const now = Date.now();
  document.querySelectorAll('#main ' + ROLLSEL.split(', ').join(', #main ')).forEach(el => {
    const dv = el.closest('[data-v]'), lab = (el.parentElement ? el.parentElement.textContent : '').replace(el.textContent, '').trim().slice(0, 40);
    const key = (dv ? dv.dataset.v : '') + '|' + lab + '|' + el.className, v = el.textContent, old = ROLLV.get(key);
    ROLLV.set(key, v);
    if (old != null && old !== v) { ROLLA.set(key, { a: old, b: v, t0: now }); rollAnim(el, old, v); return; }
    const r = ROLLA.get(key);
    if (r && r.b === v && now - r.t0 < 420) rollAnim(el, r.a, v, 300, now - r.t0); else if (r) ROLLA.delete(key);
  });
}

/* ---------- Android 16's wavy progress (Material 3 Expressive) ----------
   The focus ring is a wavy line whose wave travels while the timer runs; progress bars (companion energy, savings
   goals) are wavy too. Short waits get the shape-morphing loader instead of "Loading…" text on its own. */
const WAVE = { r: 92, amp: 2.6, n: 16, pts: 300 };
function wavePath(ph, amp = WAVE.amp) { // a circle with a wave on it, starting at the top and going clockwise (flat when amp is 0)
  let d = '';
  for (let i = 0; i <= WAVE.pts; i++) {
    const t = i / WAVE.pts, a = -Math.PI / 2 + t * Math.PI * 2, r = WAVE.r + amp * Math.sin(WAVE.n * a + ph);
    d += (i ? 'L' : 'M') + (110 + r * Math.cos(a)).toFixed(2) + ' ' + (110 + r * Math.sin(a)).toFixed(2);
  }
  return d;
}
const blobPath = (f, R = 10, N = 72) => { let d = ''; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, r = R * f(a); d += (i ? 'L' : 'M') + (12 + r * Math.cos(a)).toFixed(2) + ' ' + (12 + r * Math.sin(a)).toFixed(2); } return d + 'Z'; };
const SHAPES = [a => 1 + 0.07 * Math.cos(12 * a), a => 1 + 0.16 * Math.cos(4 * a), a => 0.93 + 0.1 * Math.cos(5 * a), a => 1 / Math.sqrt((Math.cos(a) / 1.12) ** 2 + (Math.sin(a) / 0.78) ** 2),
  a => 1 + 0.11 * Math.cos(8 * a), a => 0.95 + 0.07 * Math.cos(9 * a), a => 1];
(function waveCSS() {
  const st = document.createElement('style'); st.id = 'wavecss';
  st.textContent = '@keyframes fwave{' + [0, 1, 2, 3, 4].map(k => `${k * 25}%{d:path("${wavePath(-k * Math.PI / 2)}")}`).join('') + '}' +
    '@keyframes blob{' + SHAPES.concat([SHAPES[0]]).map((f, i, L) => `${(i / (L.length - 1) * 100).toFixed(1)}%{d:path("${blobPath(f)}")}`).join('') + '}';
  document.head.appendChild(st);
})();
// Waits are led by the companion: a little cat face that hops and blinks (in its own fur colour once known)
const LOADER = '<svg class="ldr cat" viewBox="0 0 24 24" aria-hidden="true"><g class="lc"><path d="M4.6 10.5L5.6 3l5 4.6zM19.4 10.5L18.4 3l-5 4.6z"/><ellipse cx="12" cy="14" rx="9" ry="7.6"/>' +
  '<g class="le"><ellipse cx="8.8" cy="13.4" rx="1.25" ry="1.5"/><ellipse cx="15.2" cy="13.4" rx="1.25" ry="1.5"/></g><path class="ln" d="M11 16.2h2l-1 1.1z"/></g></svg>';

/* ---------- the sky's colour across the whole app ----------
   Like Tide Guide (Apple Design Award 2026, Visuals): the top of every screen takes the colour of the sky outside,
   blending through dawn, day, dusk and night as the hours pass. */
const SKYSTOPS = [[0, '#6C78F0'], [300, '#7D8BFF'], [390, '#FF9A4D'], [600, '#FFC23D'], [960, '#FFC23D'], [1110, '#FF6F8E'], [1260, '#7D8BFF'], [1440, '#6C78F0']];
function skyNow(m = nowMin()) {
  const i = SKYSTOPS.findIndex(s => s[0] > m), [m0, c0] = SKYSTOPS[Math.max(0, i - 1)], [m1, c1] = SKYSTOPS[i < 0 ? SKYSTOPS.length - 1 : i], t = m1 > m0 ? (m - m0) / (m1 - m0) : 0;
  const h = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)), a = h(c0), b = h(c1);
  return '#' + a.map((v, k) => Math.round(v + (b[k] - v) * t).toString(16).padStart(2, '0')).join('');
}
function skySync() { document.documentElement.style.setProperty('--skyc', skyNow()); }
skySync(); beat(skySync, 60000);

/* ---------- liquid glass on the bottom bar and the + menu ----------
   The page now scrolls under the bar, and the bar bends what passes beneath it at its rounded edges, like a lens
   (SVG displacement inside backdrop-filter, which Chrome and the Android app's browser support). Elsewhere it
   falls back to plain frosted glass. */
const LGOK = (() => { try { return CSS.supports('backdrop-filter', 'url(#a)') && /Chrome\//.test(navigator.userAgent); } catch (_) { return false; } })();
function lensMap(w, h, rad, bezel) { // red = sideways shift, green = up/down shift; 128 means none
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), im = g.createImageData(w, h), D = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // distance to the rounded-rectangle edge, and the direction pointing in from it
    const qx = Math.max(rad - x, 0, x - (w - 1 - rad)), qy = Math.max(rad - y, 0, y - (h - 1 - rad));
    let dist, nx = 0, ny = 0;
    if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); dist = rad - l; nx = (x < w / 2 ? 1 : -1) * qx / l; ny = (y < h / 2 ? 1 : -1) * qy / l; }
    else { const dl = x, dr = w - 1 - x, dt = y, db = h - 1 - y, m = Math.min(dl, dr, dt, db); dist = m; if (m === dl) nx = 1; else if (m === dr) nx = -1; else if (m === dt) ny = 1; else ny = -1; }
    const k = Math.max(0, 1 - dist / bezel), s = k * k * (3 - 2 * k), o = (y * w + x) * 4; // smooth: strongest at the very edge
    D[o] = 128 + nx * s * 127; D[o + 1] = 128 + ny * s * 127; D[o + 2] = 128; D[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c.toDataURL();
}
let LGSVG = null;
function lgFilter(id, el) {
  const r = el.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height); if (w < 20 || h < 20) return;
  const key = w + 'x' + h; if (el.dataset.lg === key) return; el.dataset.lg = key;
  if (!LGSVG) { LGSVG = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); LGSVG.setAttribute('width', '0'); LGSVG.setAttribute('height', '0'); LGSVG.setAttribute('aria-hidden', 'true'); LGSVG.style.position = 'absolute'; document.body.appendChild(LGSVG); }
  let f = LGSVG.querySelector('#' + id); if (f) f.remove();
  const rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20, h / 2);
  LGSVG.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
    `<feImage href="${lensMap(w, h, rad, Math.min(22, h / 2.4))}" x="0" y="0" width="${w}" height="${h}" result="map" preserveAspectRatio="none"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="map" scale="34" xChannelSelector="R" yChannelSelector="G"/></filter>`);
}
// Only the page's own box uses it. As a variable on the whole document, every change had the browser work out every element again
let UNDER = null;
function underSet(v) {
  if (!UNDER) { UNDER = document.createElement('style'); document.head.appendChild(UNDER); } const c = `.home,.lv,.week,.month,.year,.focusv,.day{--under:${v}px}`; if (UNDER.textContent !== c) UNDER.textContent = c;
}
function underSync() { // how much of the screen the bar (and the quick-add row) cover, so pages can scroll clear of them
  const app = document.getElementById('app'), tb = document.querySelector('.tabs'), qa = document.querySelector('.qa');
  if (!app || !tb || isWide()) { underSet(0); return; }
  const tops = [tb, qa].map(e => e && e.getBoundingClientRect()).filter(r => r && r.height > 0).map(r => r.top);
  const under = Math.max(0, Math.round(app.getBoundingClientRect().bottom - Math.min(...tops)));
  underSet(under);
  if (LGOK) { lgFilter('lg-tabs', tb); const qt = document.getElementById('qtypes'); if (qt && !qt.hidden) lgFilter('lg-qt', qt); }
}
if (LGOK) document.documentElement.classList.add('lg');
try { const ro = new ResizeObserver(() => underSync()); ['.tabs', '.qa', '#qtypes', '#app'].forEach(s => { const e = document.querySelector(s); if (e) ro.observe(e); }); } catch (_) {}
window.addEventListener('resize', underSync); setTimeout(underSync, 300);
