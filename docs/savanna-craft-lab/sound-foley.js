/* Paper sounds, made on the spot: no audio files. OFF until Foley.on() is called from a tap or a key press.
   Small sounds are short buffers with a little chance in them, so no two are the same. The four background sounds are longer loops played
   by the audio thread, so JavaScript does nothing while they run. With nothing to play the audio engine is suspended. */
(function () {
  'use strict';
  let ctx = null, out = null, on = false, muted = false, live = 0, sleepT = 0;
  const AMB = ['rain', 'pages', 'crickets', 'hum'], level = { rain: 0, pages: 0, crickets: 0, hum: 0 }, node = {}, LOW = .0001;
  const r = (a, b) => a + Math.random() * (b - a);
  const ramp = (g, v, s, t = ctx.currentTime) => { g.cancelScheduledValues(t); g.setValueAtTime(Math.max(LOW, g.value), t); g.exponentialRampToValueAtTime(Math.max(LOW, v), t + s); };

  /* must be called inside a real tap, click or key press */
  function start() {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
      ctx = new A({ latencyHint: 'interactive' }); out = ctx.createGain(); out.gain.value = LOW;
      const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; out.connect(lim).connect(ctx.destination);
    }
    ctx.resume(); const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(); // phones only unlock sound if something plays inside the tap
    return true;
  }
  function rest(ms = 700) { clearTimeout(sleepT); if (!ctx) return; sleepT = setTimeout(() => { sleepT = 0; if (!live && !AMB.some(k => node[k])) ctx.suspend(); }, ms); }

  const hush = ms => { clearTimeout(sleepT); sleepT = setTimeout(() => ctx.suspend(), ms); };

  /* ---------- buffers ---------- */
  const buf = (sec, fill) => { const n = Math.floor(sec * ctx.sampleRate), b = ctx.createBuffer(1, n, ctx.sampleRate); fill(b.getChannelData(0), n, ctx.sampleRate); return b; };
  function pink(d, n) { let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = .99765 * a + w * .099046; b = .963 * b + w * .2965164; c = .57 * c + w * 1.0526913; d[i] = (a + b + c + w * .1848) * .2; } }
  function seam(d, n, m) { for (let i = 0; i < m; i++) { const k = i / m; d[i] = d[i] * Math.sqrt(k) + d[n - m + i] * Math.sqrt(1 - k); } return n - m; } // the end is folded into the start, so the loop has no click
  /* a wooden bar: three ringing parts, the high ones die first, plus the tap of the stick */
  const bar = f => buf(1.7, (d, n, sr) => { const P = [[1, 1, 3.1], [3.93, .32, 8], [9.4, .1, 19]]; let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr; let v = 0; for (const [m, a, k] of P) v += a * Math.exp(-t * k) * Math.sin(2 * Math.PI * f * m * t); lp += ((Math.random() * 2 - 1) - lp) * .25; d[i] = v * .5 * Math.min(1, t * 900) + lp * .5 * Math.exp(-t * 130); } });

  function shot(b, o = {}) {
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), t = ctx.currentTime + (o.at || 0), len = b.duration / (o.rate || 1), top = o.gain || .5;
    s.buffer = b; s.playbackRate.value = o.rate || 1; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f0 || 8000, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + len); f.Q.value = o.q || .7;
    g.gain.setValueAtTime(LOW, t); g.gain.exponentialRampToValueAtTime(top, t + (o.in || .004)); g.gain.setValueAtTime(top, t + Math.max(o.in || .004, len - (o.out || .06))); g.gain.exponentialRampToValueAtTime(LOW, t + len);
    s.connect(f).connect(g).connect(out); live++; s.onended = () => { live--; g.disconnect(); if (!live) rest(); }; s.start(t); s.stop(t + len);
  }
  const noise = s => buf(s, pink);
  const PLAY = {
    slide() { shot(noise(r(.13, .19)), { type: 'bandpass', f0: r(1700, 2500), f1: r(3600, 5200), q: .8, gain: r(.3, .42), in: .03, out: .08 }); },
    stamp() { // the thump of the block, then the paper giving a little
      const f = r(88, 112); shot(buf(.22, (d, n, sr) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += 2 * Math.PI * (f + 90 * Math.exp(-t * 60)) / sr; d[i] = Math.sin(p) * Math.exp(-t * 24); } }), { gain: .85, out: .05 });
      shot(noise(.07), { type: 'bandpass', f0: r(900, 1500), q: .9, gain: .4, in: .002, out: .05 });
    },
    chime() { const k = r(.985, 1.015); [523.25, 659.25, 783.99].forEach((f, i) => shot(bar(f * k * r(.998, 1.002)), { at: i * r(.1, .13), gain: .34 - i * .05, f0: r(4200, 5600), out: .3 })); },
    tick() { shot(bar(r(880, 1040)), { gain: .16, f0: 3600, rate: 1.4, out: .3 }); },
    crack() { for (let i = 0; i < 5; i++) shot(buf(.03, (d, n, sr) => { for (let j = 0; j < n; j++) d[j] = (Math.random() * 2 - 1) * Math.exp(-j / sr * 260); }), { at: i * r(.012, .034), type: 'bandpass', f0: r(1800, 4600), q: 2.4, gain: r(.35, .8), in: .001, out: .012 }); shot(noise(.12), { f0: 700, gain: .3, in: .003 }); }
  };
  /* ---------- the four backgrounds ---------- */
  const LOOP = {
    rain: () => [buf(6, (d, n, sr) => { pink(d, n); for (let i = 0; i < 190; i++) { let p = Math.floor(Math.random() * n), f = r(700, 2600), a = r(.05, .32); for (let j = 0; j < sr * .03; j++) d[(p + j) % n] += a * Math.sin(2 * Math.PI * f * j / sr) * Math.exp(-j / sr * 190); } }), 'lowpass', 3400, .55, [.13, .08]],
    pages: () => [buf(13, (d, n, sr) => { for (const at of [1.1, 5.2, 9.4]) { const L = Math.floor(sr * r(.55, .8)), s = Math.floor(at * sr); let lp = 0; for (let j = 0; j < L; j++) { const k = j / L, env = Math.sin(Math.PI * k) ** 1.6 * (.5 + .5 * Math.abs(Math.sin(k * 17 + at))); const w = Math.random() * 2 - 1; lp += (w - lp) * (.25 + .4 * k); d[s + j] += (w - lp) * env * .5; } } }), 'bandpass', 2600, .9, null],
    crickets: () => [buf(8, (d, n, sr) => { for (const [f, off, gap, a] of [[4150, .2, 1.05, .22], [4620, .55, 1.45, .13], [3880, .9, 2.1, .08]]) for (let t = off; t < 7.6; t += gap * r(.93, 1.07)) for (let q = 0; q < 4; q++) { const s = Math.floor((t + q * .048) * sr), L = Math.floor(.034 * sr); for (let j = 0; j < L && s + j < n; j++) d[s + j] += a * Math.sin(Math.PI * j / L) ** 2 * Math.sin(2 * Math.PI * f * j / sr); } }), 'highpass', 2400, .8, null],
    hum: () => [buf(4, (d, n, sr) => { for (let i = 0; i < n; i++) { const t = i / sr; d[i] = .34 * Math.sin(2 * Math.PI * 100 * t) + .16 * Math.sin(2 * Math.PI * 200 * t + .4) + .07 * Math.sin(2 * Math.PI * 300 * t) + .02 * Math.sin(2 * Math.PI * 50 * t); } }), 'lowpass', 420, .5, [.22, .12]]
  };
  function amb(k) { // start, change or stop one background
    const v = on ? level[k] : 0, N = node[k];
    if (!v) { if (N) { delete node[k]; ramp(N.g.gain, LOW, .35); N.s.stop(ctx.currentTime + .4); if (N.l) N.l.stop(ctx.currentTime + .4); rest(900); } return; }
    if (N) return ramp(N.g.gain, v * v * N.top, .12);
    const [b, type, f, top, lfo] = LOOP[k](), s = ctx.createBufferSource(), g = ctx.createGain(), q = ctx.createBiquadFilter();
    s.buffer = b; s.loop = true; if (k === 'rain') { const d = b.getChannelData(0); s.loopEnd = seam(d, d.length, Math.floor(ctx.sampleRate * .3)) / ctx.sampleRate; }
    q.type = type; q.frequency.value = f; g.gain.value = LOW; let l = null;
    if (lfo) { l = ctx.createOscillator(); const a = ctx.createGain(); l.frequency.value = lfo[0]; a.gain.value = f * lfo[1]; l.connect(a).connect(q.frequency); l.start(); } // slow breathing, on the audio thread
    s.connect(q).connect(g).connect(out); s.start(); node[k] = { s, g, l, top: top * (k === 'crickets' ? .9 : 1) }; clearTimeout(sleepT); ctx.resume(); ramp(g.gain, v * v * node[k].top, .5);
  }
  const outTo = s => { if (ctx) ramp(out.gain, on && !muted ? .8 : LOW, s); };
  const api = {
    get isOn() { return on; }, get muted() { return muted; }, level, get state() { return ctx ? ctx.state : 'none'; },
    on() { if (!start()) return false; on = true; outTo(.08); AMB.forEach(amb); if (!AMB.some(k => level[k])) rest(); return true; },
    off() { if (!on) return; on = false; outTo(.25); AMB.forEach(amb); rest(600); },
    /* one switch for everything: the sliders keep their places, the sound fades, then the engine stops */
    mute(m) { muted = !!m; if (!ctx || !on) return; clearTimeout(sleepT); if (!muted) ctx.resume(); outTo(.2); if (muted) hush(300); else if (!AMB.some(k => node[k])) rest(); },
    set(k, v) { if (!(k in level)) return; level[k] = Math.max(0, Math.min(1, +v || 0)); if (on) { clearTimeout(sleepT); ctx.resume(); amb(k); if (muted) hush(500); } },
    play(k) { if (!on || muted || document.hidden || !PLAY[k]) return; clearTimeout(sleepT); ctx.resume(); try { PLAY[k](); } catch { /* a sound is never worth an error */ } }
  };
  /* leaving the page: fade, then stop the engine. Coming back: carry on where it was */
  const leave = () => { if (ctx && on) { ramp(out.gain, LOW, .25); hush(300); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else if (on && !muted && AMB.some(k => node[k])) { clearTimeout(sleepT); ctx.resume(); outTo(.5); } else if (!muted) outTo(.05); });
  addEventListener('pagehide', leave);
  window.Foley = api;
})();
