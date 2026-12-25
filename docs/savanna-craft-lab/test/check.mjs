/* Opens the showcase the way a person would, straight from the folder, and fails on anything wrong.
     node docs/savanna-craft-lab/test/check.mjs            everything (about three minutes)
     node docs/savanna-craft-lab/test/check.mjs idle drag  only those parts: look contrast idle drag card sound calm hands
     add phone or laptop to do only that size of look or idle, so two can run side by side
   Needs Node's Playwright with its Chromium. Nothing goes online: any request that isn't a local file is a failure. */
import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), dir = path.dirname(here), url = 'file://' + dir + '/index.html';
let pw; for (const p of [here + '/', execFileSync('npm', ['root', '-g']).toString().trim() + '/']) try { pw = createRequire(p)('playwright'); break; } catch { /* look in the next place */ }
if (!pw) { console.error('Playwright for Node is not installed'); process.exit(2); }
const args = process.argv.slice(2), only = args.filter(a => !/^(phone|laptop)$/.test(a)), sizes = ['phone', 'laptop'].filter(k => !args.includes(k === 'phone' ? 'laptop' : 'phone') || args.includes(k)), want = k => !only.length || only.includes(k); let done = 0; const bad = [];
const ok = (c, what) => { done++; if (!c) { bad.push(what); console.log('  FAIL', what); } return c; }, say = s => console.log(s);
const TABS = ['home', 'sleep', 'money', 'gym', 'trail', 'post'], SIZES = { phone: [390, 844], laptop: [1280, 860] }, b = await pw.chromium.launch(); say('Chromium ' + b.version());
async function open(size, q = '', o = {}) {
  const [w, h] = SIZES[size], c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: size === 'phone', reducedMotion: o.calm ? 'reduce' : 'no-preference', acceptDownloads: true, locale: 'en-US' }), p = await c.newPage(); p.errs = []; p.net = [];
  p.on('console', m => ['error', 'warning'].includes(m.type()) && p.errs.push(m.text())); p.on('pageerror', e => p.errs.push(String(e))); p.on('request', r => /^(file|blob|data):/.test(r.url()) || p.net.push(r.url()));
  await p.addInitScript(() => { window.__raf = 0; const r = window.requestAnimationFrame; window.requestAnimationFrame = f => r(t => { window.__raf++; f(t); }); window.__buzz = []; navigator.vibrate = v => { window.__buzz.push(v); return true; }; const A = window.AudioContext; window.__ctx = []; window.AudioContext = class extends A { constructor(...a) { super(...a); window.__ctx.push(this); } }; });
  await p.goto(url + q); await p.waitForTimeout(350); return p;
}
const still = p => p.waitForFunction(() => !document.getAnimations({ subtree: true }).some(a => a.playState === 'running'), null, { timeout: 6000 }).then(() => true, () => false);

/* ---------- every screen, both sizes, both languages ---------- */
const TEXT = () => { // letters on top of other letters, or cut off at the side
  const out = [], T = [], W = innerWidth, k = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) && !e.closest('.sr,script,style,.sm,.tabs');
  while (k.nextNode()) { const n = k.currentNode, e = n.parentElement; if (!n.nodeValue.trim() || !e || e.closest('script,style') || !seen(e)) continue; const pg = e.closest('.page'), pr = pg && getComputedStyle(pg).overflowY !== 'visible' ? pg.getBoundingClientRect() : null, r = document.createRange(); r.selectNodeContents(n); for (const x of r.getClientRects()) { if (x.width < 2 || x.height < 2 || (pr && (x.bottom > pr.bottom || x.top < pr.top))) continue; const c = x.height * .24; T.push({ n, e, t: n.nodeValue.trim().slice(0, 26), l: x.left + 1, r: x.right - 1, a: x.top + c, b: x.bottom - c, right: pr ? pr.right : W }); } }
  for (const x of T) if (x.l < -1 || x.r > x.right + 1) out.push('off the edge: ' + x.t);
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const p = T[i], q = T[j]; if (p.n !== q.n && Math.min(p.r, q.r) - Math.max(p.l, q.l) > 1.5 && Math.min(p.b, q.b) - Math.max(p.a, q.a) > 1.5) out.push(`"${p.t}" on "${q.t}"`); }
  return [...new Set(out)];
};
const CUT = () => [...document.querySelectorAll('button,h1,h2,h3,b,span,p,output')].filter(e => e.checkVisibility({ contentVisibilityAuto: true }) && !e.closest('.sr') && !e.matches('.sr') && getComputedStyle(e).overflow !== 'visible' && e.scrollWidth > e.clientWidth + 1).map(e => 'cut: ' + e.textContent.trim().slice(0, 30));
const TAPS = () => [...document.querySelectorAll('button,input,[role=slider]')].filter(e => e.checkVisibility({ contentVisibilityAuto: true })).map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.width < 43.5 || r.height < 43.5)).map(([e, r]) => `${(e.getAttribute('aria-label') || e.textContent || e.id).trim().slice(0, 24)} ${Math.round(r.width)}x${Math.round(r.height)}`);
const NAMES = () => [...document.querySelectorAll('button,input,[role=slider],canvas')].filter(e => !(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.textContent.trim() || (e.labels && e.labels.length))).map(e => e.outerHTML.slice(0, 90));
if (want('look')) {
  say('\nEvery screen, 390 and 1280 wide, English and Russian');
  for (const f of fs.readdirSync(dir)) if (/\.(js|css|svg|html)$/.test(f)) { const x = (fs.readFileSync(path.join(dir, f), 'utf8').match(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'`)]*/gi) || []).filter(u => !u.includes('www.w3.org')); ok(!x.length, `${f} mentions an outside address: ${x[0]}`); }
  for (const size of sizes) for (const lang of ['en', 'ru']) {
    const p = await open(size, `?wide=${+(size === 'laptop')}#${lang}`), n = `${size} ${lang}`;
    for (const t of TABS) {
      await p.evaluate(k => { const x = document.querySelector(`.tabs [data-tab=${k}]`); x.click(); }, t); await p.waitForTimeout(500); await still(p);
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.page').scrollWidth <= document.querySelector('.page').clientWidth), `${n} ${t}: scrolls sideways`);
      for (const x of await p.evaluate(TEXT)) ok(false, `${n} ${t}: ${x}`); for (const x of await p.evaluate(CUT)) ok(false, `${n} ${t}: ${x}`); for (const x of await p.evaluate(NAMES)) ok(false, `${n} ${t}: no name on ${x}`);
      if (size === 'phone') for (const x of await p.evaluate(TAPS)) ok(false, `${n} ${t}: small target ${x}`);
    }
    // the drawers below, opened by scrolling to each
    for (const i of [0, 1, 2, 3, 4, 5]) { await p.evaluate(k => document.querySelectorAll('#parts section')[k].scrollIntoView(), i); await p.waitForTimeout(150); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${n} drawer ${i}: scrolls sideways`); for (const x of await p.evaluate(TEXT)) ok(false, `${n} drawer ${i}: ${x}`); }
    ok(!p.errs.length, `${n}: console ${p.errs.slice(0, 2)}`); ok(!p.net.length, `${n}: went online ${p.net[0]}`); say(`  ${n}: ${p.errs.length} console errors, ${p.net.length} requests that weren't local files`); await p.context().close();
  }
}

/* ---------- contrast: the colours the browser worked out, then the pixels it painted ---------- */
if (want('contrast')) {
  const p = await open('laptop');
  const T = await p.evaluate(() => {
    const L = window.Lighting, d = document.createElement('div'); d.className = 'cp-lit'; d.dataset.own = 1; d.innerHTML = '<i></i>'; document.body.append(d); const i = d.firstChild, c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const px = v => { i.style.color = v; c.clearRect(0, 0, 1, 1); c.fillStyle = getComputedStyle(i).color; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); }, lum = a => a.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, k) => s + v * [.2126, .7152, .0722][k], 0), con = (a, b) => { const x = lum(px(a)), y = lum(px(b)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }, V = k => `var(--cp-${k})`;
    const pairs = { 'words on sky': ['ink', 'sky1'], 'words on sheet': ['ink', 'paper'], 'words on front': ['ink', 'paper2'], 'words on button': ['ink', 'paper3'], 'quiet on sheet': ['mut', 'paper'], 'quiet on front': ['mut', 'paper2'], 'quiet on ground': ['mut', 'ground'], 'main button': ['shade', 'acc'], 'accent on front': ['acc', 'paper2'], 'green on front': ['sage', 'paper2'] };
    const rows = {}; for (const k in L.PRESETS) { L.apply(d, L.preset(k)); rows[k] = Object.values(pairs).map(([a, b]) => con(V(a), V(b))); }
    let low = [99]; for (const w in L.WEATHER) for (let m = 0; m < 1440; m += 10) { L.apply(d, L.at(m, w)); for (const k in pairs) { const v = con(V(pairs[k][0]), V(pairs[k][1])); if (v < low[0]) low = [v, k, L.clock(m), w]; } } d.remove(); return { names: Object.keys(pairs), rows, low };
  });
  say('\nContrast in the seven lights (4.5 is the least allowed)\n  ' + ''.padEnd(13) + T.names.map(n => n.padStart(16)).join(''));
  for (const k in T.rows) { say('  ' + k.padEnd(13) + T.rows[k].map(v => v.toFixed(1).padStart(16)).join('')); T.rows[k].forEach((v, i) => ok(v >= 4.5, `${k}: ${T.names[i]} is ${v.toFixed(2)}`)); }
  say(`  every 10 minutes in all seven weathers: lowest is ${T.low[0].toFixed(2)} (${T.low.slice(1).join(', ')})`); ok(T.low[0] >= 4.5, `lowest contrast ${T.low}`); await p.context().close();
  // painted: photograph the page without its letters and compare each word with what is really behind it, grain included
  const lum = a => a.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, k) => s + v * [.2126, .7152, .0722][k], 0);
  let words = 0, worst = [99]; const HOUR = { dawn: 375, morning: 540, midday: 780, golden: 1080, dusk: 1200, night: 1350, 'bedside-dim': 150 };
  for (const k in HOUR) for (const [t, lang, wx] of [['home', 'en', 'clear'], ['money', 'ru', 'rain'], ['trail', 'en', 'fog'], ['gym', 'ru', 'windy-cold'], ['sleep', 'en', 'clear']]) {
    const q = await open('phone', `?t=${HOUR[k]}&tab=${t}&wx=${wx}#${lang}`);
    for (const part of ['#stage', '#preview .frame']) {
      await q.evaluate(s => document.querySelector(s).scrollIntoView(), part); await q.waitForTimeout(250); await still(q);
      const W = await q.evaluate(s => { const o = [], c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), k = document.createTreeWalker(document.querySelector(s), NodeFilter.SHOW_TEXT); while (k.nextNode()) { const n = k.currentNode, e = n.parentElement; if (!n.nodeValue.trim() || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('.sr,svg,.lab,.sm') && !e.closest('#xray .sm') || e.closest('[aria-pressed=true] .wax')) continue; const r = document.createRange(); r.selectNodeContents(n); const x = r.getClientRects()[0]; if (!x || x.width < 4 || x.bottom > innerHeight || x.top < 0) continue; const h = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2); if (h && !e.contains(h) && !h.contains(e)) continue; const g = getComputedStyle(e); c.fillStyle = g.color; c.fillRect(0, 0, 1, 1); o.push([n.nodeValue.trim().slice(0, 24), [...c.getImageData(0, 0, 1, 1).data].slice(0, 3), parseFloat(g.fontSize), +g.fontWeight, x.left, x.top, x.width, x.height]); } return o; }, part);
      const st = await q.addStyleTag({ content: '*{color:transparent!important;text-decoration-color:transparent!important;transition:none!important}' }), shot = (await q.screenshot()).toString('base64');
      const R = await q.evaluate(async ([u, W]) => { const im = new Image(); im.src = 'data:image/png;base64,' + u; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return W.map(w => { const o = []; for (let i = 1; i < 12; i++) for (let j = 1; j < 5; j++) o.push([...x.getImageData(Math.min(im.width - 1, Math.max(0, w[4] + w[6] * i / 12)), Math.min(im.height - 1, Math.max(0, w[5] + w[7] * j / 5)), 1, 1).data].slice(0, 3)); return o; }); }, [shot, W]);
      W.forEach((w, i) => { const a = lum(w[1]), v = R[i].map(q => { const y = lum(q); return (Math.max(a, y) + .05) / (Math.min(a, y) + .05); }).sort((x, y) => x - y)[3], need = w[2] >= 24 || (w[2] >= 18.66 && w[3] >= 700) ? 3 : 4.5; words++; if (v / need < worst[0]) worst = [v / need, v.toFixed(2), need, w[0], k, t]; ok(v >= need, `${k} ${t} ${wx}: "${w[0]}" painted at ${v.toFixed(2)}, needs ${need}`); }); await st.evaluate(e => e.remove());
    }
    await q.context().close();
  }
  say(`  painted: ${words} pieces of text in 35 views. Closest to its limit: "${worst[3]}" at ${worst[1]} (needs ${worst[2]}; ${worst[4]}, ${worst[5]})`);
}

/* ---------- left alone ---------- */
if (want('idle')) {
  say('\nLeft alone for 4 seconds, stage and app on screen');
  for (const size of sizes) for (const [m, t, wx] of [[0, 'sleep', 'clear'], [360, 'home', 'fog'], [720, 'money', 'partly-cloudy'], [1080, 'trail', 'windy-cold'], [1320, 'gym', 'storm']]) for (const part of ['#stage', '#preview']) {
    const p = await open(size, `?t=${m}&tab=${t}&wx=${wx}`), c = await p.context().newCDPSession(p); await p.evaluate(s => document.querySelector(s).scrollIntoView(), part); await p.waitForTimeout(700); await still(p); await p.waitForTimeout(1200);
    await c.send('Performance.enable'); const get = async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])), ev = []; c.on('Tracing.dataCollected', e => ev.push(...e.value));
    const r0 = await p.evaluate(() => window.__raf), a = await get(); await c.send('Tracing.start', { categories: 'devtools.timeline', transferMode: 'ReportEvents' }); await new Promise(r => setTimeout(r, 4000)); const end = new Promise(r => c.once('Tracing.tracingComplete', r)); await c.send('Tracing.end'); await end; const z = await get(), r1 = await p.evaluate(() => [window.__raf, document.getAnimations({ subtree: true }).filter(x => x.playState === 'running').length]);
    const n = k => ev.filter(e => e.name === k).length, line = `${window2(m)} ${size.padEnd(6)} ${part.padEnd(8)} rAF ${r1[0] - r0}, animations ${r1[1]}, paints ${n('Paint')}, style ${z.RecalcStyleCount - a.RecalcStyleCount}, layout ${z.LayoutCount - a.LayoutCount}, script ${((z.ScriptDuration - a.ScriptDuration) * 1000).toFixed(1)} ms, busy ${((z.TaskDuration - a.TaskDuration) * 1000).toFixed(1)} ms`;
    say('  ' + line); ok(r1[0] === r0 && !r1[1] && n('Paint') === 0 && z.ScriptDuration - a.ScriptDuration < .004, 'not idle: ' + line); await p.context().close();
  }
}
function window2(m) { return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }

/* ---------- dragging the sun ---------- */
if (want('drag')) {
  say('\nDragging across the whole day and back, with the processor slowed down to stand in for a phone');
  for (const [size, slow] of [['laptop', 1], ['phone', 1], ['phone', 4], ['phone', 6]]) {
    const p = await open(size, '?t=300&wx=partly-cloudy'), c = await p.context().newCDPSession(p); await still(p); await c.send('Emulation.setCPUThrottlingRate', { rate: slow });
    const has = await p.evaluate(() => { window.__loaf = []; window.__gap = []; const y = PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'); if (y) new PerformanceObserver(l => window.__loaf.push(...l.getEntries().map(e => e.duration))).observe({ type: 'long-animation-frame' }); let t = 0; const f = n => { if (t) window.__gap.push(n - t); t = n; if (window.__go !== 0) requestAnimationFrame(f); }; requestAnimationFrame(f); return y; });
    const r = await (await p.$('#fore')).boundingBox(), y = r.y + 60; await p.mouse.move(r.x + 40, y); await p.mouse.down(); for (let i = 0; i <= 120; i++) { const k = i <= 60 ? i / 60 : 2 - i / 60; await p.mouse.move(r.x + 30 + (r.width - 60) * k, y); await p.waitForTimeout(8); }
    const at = await p.evaluate(() => window.Show.min); await p.mouse.up(); await p.waitForTimeout(300); const { g, l } = await p.evaluate(() => { window.__go = 0; return { g: window.__gap, l: window.__loaf }; }), s = g.slice(2).sort((a, z) => a - z), long = l.filter(v => v > 50);
    say(`  ${size.padEnd(6)} ${slow}x slower: ${s.length} frames, middle ${s[s.length >> 1].toFixed(1)} ms, slowest 5% over ${s[Math.floor(s.length * .95)].toFixed(1)} ms, ${has ? `${long.length} long frames (over 50 ms)${long.length ? ', worst ' + Math.max(...long).toFixed(0) + ' ms' : ''}` : 'this Chromium has no long-animation-frame'}`);
    ok(at < 200, `${size}: the drag didn't reach the far side (${at})`); if (slow === 1) ok(!long.length, `${size}: ${long.length} long frames at full speed`); await p.context().close();
  }
}

/* ---------- the postcard ---------- */
if (want('card')) {
  say('\nPostcard'); const p = await open('laptop', '?t=1080&tab=post'); await p.waitForTimeout(700);
  const look = hide => p.evaluate(async h => { const F = CanvasRenderingContext2D.prototype.fillText, seen = []; CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { seen.push(String(s)); return F.call(this, s, ...a); }; window.Screens.state.hide = h; await window.Screens.card(); CanvasRenderingContext2D.prototype.fillText = F; const c = document.querySelector('#card'), copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height; const g = copy.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, set = new Set(); let clear = 0, sum = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 255) clear++; set.add((d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3); if (i % 404 === 0) sum = (sum * 31 + d[i] + d[i + 1] * 3) >>> 0; } return { pounds: seen.some(s => /£|62[.,]40/.test(s)), label: c.getAttribute('aria-label'), colours: set.size, clear, sum }; }, hide);
  const a = await look(false), z = await look(true); say(`  shown: ${a.colours} colours, ${a.clear} empty pixels, amount on it: ${a.pounds}. Hidden: ${z.colours} colours, amount on it: ${z.pounds}`);
  ok(a.colours > 400 && !a.clear, 'the picture is blank'); ok(a.pounds && !z.pounds && /£/.test(a.label) && !/£/.test(z.label) && a.sum !== z.sum, 'hiding money does not hide it both ways');
  for (const hide of [false, true]) { await p.evaluate(h => { window.Screens.state.hide = h; }, hide); const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-do=save]')]), f = await d.path(), h = fs.readFileSync(f), w = h.readUInt32BE(16); say(`  downloaded ${d.suggestedFilename()}: ${w} x ${h.readUInt32BE(20)}, ${(h.length / 1024).toFixed(0)} KB`); ok(h.subarray(1, 4).toString() === 'PNG' && w === 1500 && h.length > 2e5, 'the download is not a full PNG'); if (process.env.SHOTS) fs.copyFileSync(f, path.join(process.env.SHOTS, `postcard-${hide ? 'hidden' : 'shown'}.png`)); }
  for (const wx of ['rain', 'fog']) { await p.evaluate(w => document.querySelector(`[data-wx=${w}].chip`).click(), wx); await p.waitForTimeout(700); } ok(!p.errs.length, 'postcard: ' + p.errs[0]); ok(!p.net.length, 'postcard went online'); await p.context().close();
}

/* ---------- sound and buzz ---------- */
if (want('sound')) {
  say('\nSound and buzz'); const p = await open('laptop', '?tab=gym'); await p.click('.pg'); await p.click('[data-light=dusk]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !window.__ctx.length && !window.__buzz.length && !window.Foley.isOn), 'something made a sound or buzzed before it was switched on');
  await p.click('#haptics'); await p.click('.pg'); ok(await p.evaluate(() => window.__buzz.length >= 2), 'buzz does nothing when on'); await p.click('#haptics'); const n = await p.evaluate(() => window.__buzz.length); await p.click('.pk'); ok(await p.evaluate(k => window.__buzz.length === k, n), 'buzz carries on when off');
  await p.click('#sound'); await p.waitForTimeout(250); ok(await p.evaluate(() => window.Foley.state) === 'running', 'sound did not start'); await p.waitForTimeout(1600); ok(await p.evaluate(() => window.Foley.state) === 'suspended', 'the engine keeps running with nothing to play');
  // measure what really comes out of each background and each small sound
  const L = await p.evaluate(async () => { const c = window.__ctx[0], an = c.createAnalyser(); an.fftSize = 2048; const C = AudioNode.prototype.connect, out = {}, F = window.Foley, wait = m => new Promise(r => setTimeout(r, m)), d = new Float32Array(2048), rms = async ms => { let m = 0; const e = performance.now() + ms; while (performance.now() < e) { an.getFloatTimeDomainData(d); m = Math.max(m, Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length)); await wait(25); } return +m.toFixed(4); };
    AudioNode.prototype.connect = function (t, ...a) { if (t instanceof GainNode && t.gain.value > .5 && t.gain.value < 1) C.call(this, an); return C.call(this, t, ...a); };
    for (const k in F.level) { F.set(k, .8); out[k] = await rms(k === 'pages' ? 2600 : 1300); F.set(k, 0); await wait(600); } for (const k of ['slide', 'stamp', 'chime', 'tick', 'crack']) { F.play(k); out[k] = await rms(450); await wait(1500); } AudioNode.prototype.connect = C; return out; });
  say('  loudest moment: ' + Object.entries(L).map(([k, v]) => `${k} ${v}`).join(', ')); for (const k in L) ok(L[k] > .002 && L[k] < 1, `${k} is silent or too loud: ${L[k]}`);
  await p.evaluate(() => { window.Foley.set('rain', .5); }); await p.waitForTimeout(300); const mute = () => p.evaluate(() => document.querySelector('[data-mute]').click()), st = () => p.evaluate(() => window.Foley.state);
  ok(await st() === 'running', 'the rain does not play'); await mute(); await p.waitForTimeout(700); ok(await st() === 'suspended', 'mute leaves the engine running'); await mute(); await p.waitForTimeout(300); ok(await st() === 'running', 'unmuting does not bring the rain back');
  await p.click('#sound'); await p.waitForTimeout(1100); ok(await st() === 'suspended', 'still running after switching off'); ok(!p.errs.length, 'sound: ' + p.errs[0]); await p.context().close();
}

/* ---------- calm motion ---------- */
if (want('calm')) {
  say('\nCalm motion'); const p = await open('phone', '?t=720&tab=gym', { calm: true });
  ok(await p.evaluate(() => document.documentElement.classList.contains('cp-calm')), 'the device setting is not followed'); const moves = () => p.evaluate(() => document.getAnimations({ subtree: true }).filter(a => a.playState === 'running').flatMap(a => a.effect.getKeyframes().map(k => [a.effect.target && a.effect.target.className, k.transform])).filter(([, t]) => t && t !== 'none' && !/^translate\([-\d.]+px, ?[-\d.]+px\)$/.test(t)).length);
  await p.click('.pg'); ok(await moves() === 0, 'a tap on Saint Gerald still moves him'); await p.evaluate(() => document.querySelector('[data-do=heavier]').click()); ok(await moves() === 0, 'the record still throws things about');
  await p.evaluate(() => document.querySelector('[data-light=night]').click()); ok(await p.evaluate(() => window.Show.min) === 1350, 'the light glides instead of arriving'); await p.evaluate(() => scrollTo(0, 0)); const r = await (await p.$('#fore')).boundingBox(); await p.mouse.move(r.x + 100, r.y + 50); await p.mouse.down(); await p.mouse.move(r.x + 200, r.y + 50, { steps: 4 }); await p.mouse.up(); ok(Math.abs(await p.evaluate(() => window.Show.min) - 738) < 12, 'dragging stopped working'); ok(!p.errs.length, 'calm: ' + p.errs[0]); await p.context().close(); say('  taps fade, the light arrives at once, dragging still follows the finger');
}

/* ---------- hands: every control does its job and tidies up ---------- */
if (want('hands')) {
  say('\nControls'); const p = await open('laptop', '?t=540&tab=home&wide=1'), ev = f => p.evaluate(f), click = s => p.evaluate(q => document.querySelector(q).click(), s), clean = async w => { await p.waitForTimeout(1900); ok(await ev(() => !document.querySelector('.cp-loose')), `${w}: loose pieces left behind`); };
  await p.focus('#knob'); await p.keyboard.press('Home'); await p.waitForTimeout(100); ok(await ev(() => { const q = document.querySelector('#stage .words').getBoundingClientRect(), S = [...document.querySelectorAll('#stage .stars>*')].map(e => e.getBoundingClientRect()).filter(r => r.width); return S.length > 20 && !S.some(r => r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top); }), 'a star behind the letters');
  for (const [k, m] of [['ArrowRight', 15], ['ArrowLeft', 0], ['PageUp', 60], ['End', 1439], ['ArrowRight', 14], ['Home', 0]]) { await p.keyboard.press(k); ok(await ev(() => window.Show.min) === m, `${k} on the sun`); } ok(/00:00/.test(await p.getAttribute('#knob', 'aria-valuetext')), 'the sun says no time');
  await p.mouse.click(700, 250); ok(await ev(() => !!document.querySelector('.cp-loose svg')), 'no shooting star at midnight'); await clean('shooting star');
  const o = await (await p.$('#orb')).boundingBox(); await p.mouse.move(o.x + 56, o.y + 56); await p.mouse.down(); await p.mouse.move(o.x + 256, o.y + 60, { steps: 6 }); await p.mouse.up(); ok(Math.abs(await ev(() => window.Show.min) - 158) < 6, 'dragging the moon itself');
  for (const w of ['partly-cloudy', 'overcast', 'rain', 'storm', 'fog', 'windy-cold', 'clear']) { await click(`.chip[data-wx=${w}]`); ok(await p.getAttribute('#stage', 'data-wx') === w, 'weather ' + w); } await click('.chip[data-light=morning]'); await p.waitForTimeout(1500); ok(await ev(() => window.Show.min) === 540, 'the morning button');
  for (const [w, n] of [['gerald', 6], ['cat', 5]]) { const L = await ev(`[...document.querySelectorAll('.chip[data-${w}]')].map(e => e.dataset.${w}).slice(1)`); ok(L.length === n, `${w} has ${L.length} poses`); for (const s of L) { await click(`.chip[data-${w}=${s}]`); await p.waitForTimeout(260); ok(await ev(`(() => { const m = document.querySelector('#stage [data-pup=${w}] svg'); return m.dataset.state === '${s}' && [...m.querySelectorAll('.pose')].filter(e => getComputedStyle(e).display !== 'none').length === 1; })()`), `${w} ${s}`); } }
  await click('#xray'); await p.waitForTimeout(1100); ok(await ev(() => new Set([...document.querySelectorAll('.st')].map(e => Math.round(e.getBoundingClientRect().left / 20))).size === 5), 'the layers do not come apart'); await click('#xray');
  const go = async t => { await click(`.tabs [data-tab=${t}]`); await p.waitForTimeout(600); };
  for (const i of [1, 2, 3]) await click(`[data-do=ritual][data-i="${i}"]`); ok(await p.textContent('#rn') === '4' && await ev(() => !!document.querySelector('.page .cp-loose')), 'four rituals'); await clean('rituals');
  await go('sleep'); await click('[data-do=star][data-i="2"]'); ok(/6 h 28 min/.test(await p.textContent('#nsay')), 'the star says nothing');
  await go('money'); ok(!/1,250/.test(await p.textContent('.page')), 'the sealed amount is in the page'); await click('[data-do=crack]'); ok(/1,250/.test(await p.textContent('.note')), 'the vault stays shut'); await click('[data-do=vault]'); await p.waitForTimeout(1200); ok(!/1,250/.test(await p.textContent('.page')), 'the amount stays after sealing'); await clean('vault');
  const s0 = await p.textContent('#rday'); await p.evaluate(() => { const i = document.querySelector('#rin'); i.value = 24; i.dispatchEvent(new Event('input', { bubbles: true })); }); ok(await p.textContent('#rday') !== s0, 'the raft does not move');
  await go('gym'); await click('[data-do=heavier]'); ok(await p.textContent('#kg') === '102.5' && await ev(() => document.querySelectorAll('.page .cp-loose i').length > 20), 'no scraps on a record'); await clean('record');
  await click('[data-do=focus]'); await p.waitForTimeout(10600); ok(/Done/.test(await p.textContent('#tms')), 'the ten seconds never end'); await clean('focus');
  await go('trail'); await p.focus('#walker'); await p.keyboard.press('ArrowRight'); ok(/17 days/.test(await p.textContent('#tleft')), 'the lion does not walk'); for (let i = 0; i < 3; i++) { await click(`[data-do=mail][data-v=${i ? 'no' : 'yes'}]`); await p.waitForTimeout(1500); } ok(await ev(() => !!document.querySelector('#mail .dio')), 'the basket never empties'); await click('[data-do=spin]'); await click('[data-do=list][data-v=top]'); ok(/14 plays/.test(await p.textContent('#mus')), 'top tracks');
  await go('post'); await click('[data-do=stamp][data-i="1"]'); ok(/4 of 8/.test(await p.textContent('#pn')), 'the stamp does not stick'); await clean('stamp'); for (const k of ['seal', 'switch', 'lock']) await click(`[data-demo=${k}]`); await clean('verbs');
  ok(await still(p), 'something is still moving at the end'); ok(!p.errs.length, 'controls: ' + p.errs[0]); await p.context().close(); say('  done');
}

try { execFileSync(process.execPath, [path.join(dir, 'tools/pack.mjs'), '--check'], { stdio: 'inherit' }); } catch { ok(false, 'sprites.js is out of date'); }
await b.close(); say(`\n${done} checks, ${bad.length} failed`); process.exit(bad.length ? 1 : 0);
