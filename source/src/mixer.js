/* =====================================================================================================
   FOCUS DESK: four quiet sounds you mix yourself (rain on a tent, pages, crickets, a desk lamp), on the Focus page
   Made on the spot, no audio files. Always off when Dingus opens. The sound engine is made by your tap on Play and not before, and is
   put to sleep with nothing connected to it whenever nothing plays, so being muted costs nothing.
   It has an engine of its own: putting the timer's one (audio() in app.js) to sleep would hold up the bell at the end of a session.
   It only reads the timer and never changes it. During a session it plays while you focus, also on other pages; a pause, a break,
   the end of the session or sleep sounds fade it out. With no session it plays while you're looking at the Focus page.
   ===================================================================================================== */
const DSKK = [['rain', 'Rain on tent', 'Дождь по палатке'], ['pages', 'Turning pages', 'Шелест страниц'], ['crickets', 'Night crickets', 'Ночные сверчки'], ['hum', 'Warm desk lamp hum', 'Гул настольной лампы']];
const DSK = { on: false, ctx: null, run: null, buf: {}, lv: { rain: .6, pages: .35, crickets: 0, hum: .2 } }, DSK0 = .0001, DSKR = 24000, DSKM = .3 /* about as loud as the sounds above it */; // run: what's playing now
try { const j = JSON.parse(localStorage.getItem('vasek.desk') || '{}'); for (const k in DSK.lv) if (isFinite(j[k]) && j[k] !== null) DSK.lv[k] = clamp01(+j[k]); } catch (_) {}
const dskR = (a, b) => a + Math.random() * (b - a);
function dskRamp(p, v, s) { const t = DSK.ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(Math.max(DSK0, p.value), t); p.exponentialRampToValueAtTime(Math.max(DSK0, v), t + s); } // never a jump, so never a click
const DSKF = { // each fills one long loop: [seconds, fill(samples, how many), filter, its frequency, loudness, slow breathing of the filter]
  rain: [7, (d, n) => { // the steady wash and single drops on the canvas. The end is folded into the start
    fillPink(d); for (let i = 0; i < n; i++) d[i] *= .11;
    for (let i = 0; i < 220; i++) { const p = Math.floor(Math.random() * n), f = dskR(650, 2400), a = dskR(.05, .3); for (let j = 0; j < DSKR * .03; j++) d[(p + j) % n] += a * Math.sin(2 * Math.PI * f * j / DSKR) * Math.exp(-j / DSKR * 190); }
    const m = Math.floor(DSKR * .3); for (let i = 0; i < m; i++) { const k = i / m; d[i] = d[i] * Math.sqrt(k) + d[n - m + i] * Math.sqrt(1 - k); } return n - m; }, 'lowpass', 3400, .6, [.13, .08]],
  pages: [31, (d, n) => { for (const at of [1.4, 8.3, 13.1, 21.6, 27.2]) { const L = Math.floor(DSKR * dskR(.5, .85)), s = Math.floor(at * DSKR), w0 = dskR(14, 20); let lp = 0; for (let j = 0; j < L; j++) { const k = j / L, w = Math.random() * 2 - 1; lp += (w - lp) * (.25 + .4 * k); d[s + j] += (w - lp) * Math.sin(Math.PI * k) ** 1.6 * (.5 + .5 * Math.abs(Math.sin(k * w0 + at))) * dskR(.45, .55); } } return n; }, 'bandpass', 2600, 1.1],
  crickets: [11, (d, n) => { for (const [f, off, gap, a] of [[4150, .2, 1.05, .22], [4620, .55, 1.45, .13], [3880, .9, 2.1, .08]]) for (let t = off; t < 10.6; t += gap * dskR(.93, 1.07)) for (let q = 0; q < 4; q++) { const s = Math.floor((t + q * .048) * DSKR), L = Math.floor(.034 * DSKR); for (let j = 0; j < L && s + j < n; j++) d[s + j] += a * Math.sin(Math.PI * j / L) ** 2 * Math.sin(2 * Math.PI * f * j / DSKR); } return n; }, 'highpass', 2400, .7],
  hum: [2, (d, n) => { for (let i = 0; i < n; i++) { const t = 2 * Math.PI * i / DSKR; d[i] = .34 * Math.sin(100 * t) + .16 * Math.sin(200 * t + .4) + .07 * Math.sin(300 * t) + .02 * Math.sin(50 * t); } return n; }, 'lowpass', 420, .4, [.22, .12]], // whole waves only, so the loop has no seam
};
function dskBuf(k) { // made the first time it's wanted, then kept
  if (DSK.buf[k]) return DSK.buf[k]; const [sec, fill] = DSKF[k], n = sec * DSKR, b = DSK.ctx.createBuffer(1, n, DSKR), end = fill(b.getChannelData(0), n) / DSKR; return (DSK.buf[k] = { b, end });
}
const dskVol = k => DSK.lv[k] ** 2 * DSKF[k][4];
function dskCh(k) { // start, change or stop one sound in what's playing
  const R = DSK.run, N = R && R.n[k]; if (!R) return;
  if (!DSK.lv[k]) { if (N) { delete R.n[k]; dskEnd(N, .3); } return; }
  if (N) return dskRamp(N.g.gain, dskVol(k), .1);
  const c = DSK.ctx, [, , type, f, , lfo] = DSKF[k], B = dskBuf(k), s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(), src = [s], all = [s, q, g];
  s.buffer = B.b; s.loop = true; s.loopEnd = B.end; q.type = type; q.frequency.value = f; g.gain.value = DSK0;
  if (lfo) { const l = c.createOscillator(), a = c.createGain(); l.frequency.value = lfo[0]; a.gain.value = f * lfo[1]; l.connect(a).connect(q.frequency); l.start(); src.push(l); all.push(l, a); }
  s.connect(q).connect(g).connect(R.out); s.start(0, k === 'pages' ? 0 : Math.random() * B.end); R.n[k] = { g, src, all }; dskRamp(g.gain, dskVol(k), .5);
}
function dskEnd(N, s, done) { // fades one sound and lets go of it. The sound engine itself times the stop and says when it's over, so nothing is cut off and no timer is needed
  let left = N.src.length; dskRamp(N.g.gain, DSK0, s);
  for (const x of N.src) { x.onended = () => { if (--left) return; N.all.forEach(y => y.disconnect()); if (done) done(); }; x.stop(DSK.ctx.currentTime + s + .05); }
}
function dskPlay() {
  if (!DSK.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; DSK.ctx = new A({ latencyHint: 'playback' }); }
  const c = DSK.ctx; if (c.state !== 'running') c.resume().catch(() => {});
  const out = c.createGain(), lim = c.createDynamicsCompressor(); out.gain.value = DSK0; lim.threshold.value = -14; lim.ratio.value = 6; out.connect(lim).connect(c.destination);
  DSK.run = { out, lim, n: {} }; for (const k in DSK.lv) dskCh(k); dskRamp(out.gain, DSKM, .4);
}
function dskStop(s = .35) {
  const R = DSK.run; if (!R) return; DSK.run = null; dskRamp(R.out.gain, DSK0, s); const L = Object.values(R.n); let left = L.length;
  for (const N of L) dskEnd(N, s, () => { if (--left) return; R.out.disconnect(); R.lim.disconnect(); if (!DSK.run) DSK.ctx.suspend().catch(() => {}); });
}
function dskWant() {
  if (!DSK.on || S.ssnd || !Object.values(DSK.lv).some(v => v)) return false;
  const f = S.focus, st = fstate(f); return f && st.phase !== 'done' ? st.phase === 'work' && !f.pausedAt : S.view === 'focus' && !document.hidden;
}
function dskSync() { const w = dskWant(); if (w && !DSK.run) dskPlay(); else if (!w && DSK.run) dskStop(); } // called with soundSync(): after each tap on the timer, each page change, and by the timer's own beat
document.addEventListener('visibilitychange', () => dskSync());
addEventListener('pagehide', () => { DSK.on = false; dskStop(.15); }); // leaving Dingus. If the browser brings the page back, it's off, like a fresh start
addEventListener('pageshow', e => { if (e.persisted && S.view === 'focus') scheduleRender(); });

function dskHTML() {
  const pc = v => Math.round(v * 100);
  return `<div class="fsnd dsk" role="group" aria-label="${T2('Focus desk', 'Звуки у стола')}"><div class="dsk-h"><b>${T2('Focus desk', 'Звуки у стола')}</b><button class="btn${DSK.on ? '' : ' pri'}" data-act="dsk-on"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z${DSK.on ? 'M16 9.500l5 5M21 9.500l-5 5' : 'M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11'}"/></svg>${DSK.on ? T2('Mute', 'Без звука') : T2('Play', 'Включить')}</button></div>` +
    DSKK.map(([k, en, ru]) => `<label class="dsk-r"><span>${T2(en, ru)}</span><input type="range" data-dsk="${k}" min="0" max="100" step="1" value="${pc(DSK.lv[k])}" style="--v:${pc(DSK.lv[k])}%"></label>`).join('') +
    `<p class="note-s">${T2('Mix it how you like, alone or on top of a sound above. It fades out when you pause.', 'Смешивай как хочешь: отдельно или вместе со звуком выше. На паузе всё плавно стихает.')}</p></div>`;
}
function dskAct() {
  DSK.on = !DSK.on; if (DSK.on && S.ssnd) lifeAct('sl-stop');
  if (DSK.on && !Object.values(DSK.lv).some(v => v)) DSK.lv.rain = .6; // everything was at nought: Play should play something
  dskSync(); render();
}
function dskInput(t) {
  const k = t.dataset && t.dataset.dsk; if (!k) return false;
  DSK.lv[k] = clamp01(t.value / 100); t.style.setProperty('--v', t.value + '%'); try { localStorage.setItem('vasek.desk', JSON.stringify(DSK.lv)); } catch (_) {} // loudness belongs to this phone or laptop, so it isn't synced
  dskSync(); dskCh(k); return true;
}
