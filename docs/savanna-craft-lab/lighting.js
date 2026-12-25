/* The light of the whole day, from fourteen base values.
   Lighting.at(minutes, weather) works out the values for any minute; Lighting.apply(el, values) puts them on an element with the class cp-lit.
   Everything else (second sheets, hills, shadows, rims) is mixed from them in savanna-material.css. There is no timer in here. */
(function () {
  'use strict';
  /* sky from top to horizon, the land, a sheet of paper, words, the main button, the light itself, and what a shadow is made of */
  const PRESETS = {
    dawn:          { sky1: '#2F3B69', sky2: '#8A5C80', sky3: '#E8937A', sky4: '#FFD9A4', land: '#5A4A62', paper: '#3B2F4C', ink: '#FBF0E0', acc: '#FFB98A', glow: '#FFD3A0', shade: '#24102E', star: .16, lamp: .35 },
    morning:       { sky1: '#1B566C', sky2: '#4C9A9C', sky3: '#A9D3AE', sky4: '#FBE7B2', land: '#2F6B52', paper: '#1D4139', ink: '#F8F0DC', acc: '#FFB25E', glow: '#FFE9B8', shade: '#05221C', star: 0, lamp: 0 },
    midday:        { sky1: '#155577', sky2: '#4595BC', sky3: '#A4D6DC', sky4: '#F6EFC8', land: '#437A48', paper: '#1C4544', ink: '#FBF5E4', acc: '#FFBE5C', glow: '#FFF6D6', shade: '#052326', star: 0, lamp: 0 },
    golden:        { sky1: '#5A2F58', sky2: '#B9574F', sky3: '#F2914C', sky4: '#FFD57F', land: '#7A4528', paper: '#4A2A20', ink: '#FFF0D6', acc: '#FFBE55', glow: '#FFC861', shade: '#2C0E02', star: 0, lamp: .2 },
    dusk:          { sky1: '#232C5E', sky2: '#64477C', sky3: '#BE6474', sky4: '#F2A271', land: '#443A60', paper: '#2D2A50', ink: '#F6ECE4', acc: '#FFB27A', glow: '#FFBE92', shade: '#110A2E', star: .4, lamp: .85 },
    night:         { sky1: '#0A1030', sky2: '#17234F', sky3: '#2D3D72', sky4: '#51609A', land: '#1D2E54', paper: '#1C2650', ink: '#F4EFE2', acc: '#FFD98A', glow: '#FFE2A6', shade: '#02041C', star: 1, lamp: 1 },
    'bedside-dim': { sky1: '#0C0908', sky2: '#17100D', sky3: '#2A1A11', sky4: '#442B17', land: '#24180F', paper: '#241810', ink: '#E9C79A', acc: '#E79F52', glow: '#E99A45', shade: '#040100', star: .5, lamp: 1 }
  };
  const HOURS = { dawn: 375, morning: 540, midday: 780, golden: 1080, dusk: 1200, night: 1350, 'bedside-dim': 150 };
  const KEYS = [[0, 'night'], [70, 'night'], [120, 'bedside-dim'], [235, 'bedside-dim'], [360, 'dawn'], [395, 'dawn'], [500, 'morning'], [640, 'morning'], [750, 'midday'], [890, 'midday'], [1055, 'golden'], [1115, 'golden'], [1195, 'dusk'], [1215, 'dusk'], [1310, 'night'], [1440, 'night']];
  /* dark: how much lighter or darker the sky and land get. sat: how much colour stays. mist: how far the horizon goes grey */
  const WEATHER = {
    clear: { dark: 0, sat: 1, mist: 0 }, 'partly-cloudy': { dark: .02, sat: .94, mist: .04 }, overcast: { dark: .1, sat: .5, mist: .22 }, rain: { dark: .16, sat: .55, mist: .2 },
    storm: { dark: .28, sat: .5, mist: .1 }, fog: { dark: .05, sat: .42, mist: .55 }, 'windy-cold': { dark: .02, sat: .6, mist: .18 }
  };
  const COL = ['sky1', 'sky2', 'sky3', 'sky4', 'land', 'paper', 'ink', 'acc', 'glow', 'shade'], OUT = ['sky1', 'sky2', 'sky3', 'sky4', 'land'];

  /* ---------- colour: hex to OKLab and back ---------- */
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, gam = v => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)));
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function lab(h) {
    const [r, g, b] = rgb(h).map(lin), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  }
  function hex([L, a, b]) {
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => gam(v).toString(16).padStart(2, '0')).join('');
  }
  const LAB = {}; for (const k in PRESETS) { LAB[k] = {}; for (const c of COL) LAB[k][c] = lab(PRESETS[k][c]); }
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const lum = h => { const [r, g, b] = rgb(h).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

  /* ---------- where the light comes from ---------- */
  const DAY = [330, 1200], NIGHT = [1200, 1770]; // the sun is up 05:30 to 20:00, the moon does the rest
  function body(min) {
    const day = min >= DAY[0] && min < DAY[1], m = !day && min < DAY[0] ? min + 1440 : min, [a, b] = day ? DAY : NIGHT, f = (m - a) / (b - a);
    return { day, f, x: .06 + .88 * f, up: Math.sin(Math.PI * f) };
  }
  function cast(min) { // sx runs from 1 (light on the left, shadow to the right) to -1; it turns round slowly while sun and moon change places
    const b = body(min), edge = .09, side = f => Math.cos(Math.PI * f); let sx = side(b.f);
    if (b.f < edge) sx = side(edge) * (b.f / edge); else if (b.f > 1 - edge) sx = -side(edge) * ((1 - b.f) / edge);
    return { sx: +sx.toFixed(3), sy: +(.62 + .38 * b.up).toFixed(3), len: +((b.day ? 1 : .85) * (1 + .9 * (1 - b.up))).toFixed(3) };
  }

  function at(min, weather = 'clear') {
    min = ((min % 1440) + 1440) % 1440;
    let i = 0; while (KEYS[i + 1][0] < min) i++;
    const [a, p] = KEYS[i], [b, q] = KEYS[i + 1]; let t = (min - a) / (b - a); t = t * t * (3 - 2 * t);
    return dress(c => mix(LAB[p][c], LAB[q][c], t), n => PRESETS[p][n] + (PRESETS[q][n] - PRESETS[p][n]) * t, { ...cast(min), body: body(min), preset: t < .5 ? p : q }, weather);
  }
  function preset(name, weather = 'clear') { return dress(c => LAB[name][c], n => PRESETS[name][n], { ...cast(HOURS[name]), body: body(HOURS[name]), preset: name }, weather); }
  function dress(col, num, more, weather) {
    const w = WEATHER[weather] || WEATHER.clear, out = { ...more, weather, star: +(num('star') * (1 - w.dark * 2) * (weather === 'clear' || weather === 'windy-cold' ? 1 : .35)).toFixed(3), lamp: +Math.min(1, num('lamp') + w.dark * 1.6).toFixed(3) };
    for (const c of COL) {
      let v = col(c);
      if (OUT.includes(c)) { v = [v[0] * (1 - w.dark), v[1] * w.sat, v[2] * w.sat]; if (w.mist && (c === 'sky3' || c === 'sky4' || c === 'land')) v = mix(v, [col('sky3')[0] * .96, .002, -.008], w.mist * (c === 'land' ? .5 : 1)); }
      out[c] = hex(v);
    }
    return out;
  }

  const modern = !!(window.CSS && CSS.supports('color', 'oklch(from red l c h / .5)') && CSS.supports('color', 'color-mix(in oklab,red 50%,blue)'));
  function apply(el, v) {
    const s = el.style; for (const c of COL) s.setProperty('--cp-' + c, v[c]);
    s.setProperty('--cp-sx', v.sx); s.setProperty('--cp-sy', v.sy); s.setProperty('--cp-len', v.len); s.setProperty('--cp-star', v.star); s.setProperty('--cp-lamp', v.lamp);
    if (el.dataset.light !== v.preset) el.dataset.light = v.preset;
    if (!modern) older(s, v);
  }
  /* a phone whose WebView can't mix colours in CSS gets the same mixes, worked out here */
  function older(s, v) {
    const up = (h, d) => { const [L, a, b] = lab(h); return hex([L + d, a, b]); }, m = (a, b, t) => hex(mix(lab(a), lab(b), t)), rgba = (h, a) => `rgba(${rgb(h)},${a})`;
    const D = { paper2: up(v.paper, .07), paper3: up(v.paper, .135), ground: up(v.paper, -.075), mut: m(v.ink, v.paper, .11), acct: m(v.acc, v.ink, .4), line: rgba(v.ink, .17), contact: rgba(v.shade, .55), cast: rgba(v.shade, .36), rim: rgba(v.glow, .34), far: m(v.sky3, v.land, .34), mid: m(v.sky3, v.land, .68), fore: m(v.land, v.paper, .6) };
    for (const k in D) s.setProperty('--cp-' + k, D[k]);
  }
  window.Lighting = { PRESETS, HOURS, WEATHER, at, preset, apply, contrast, body, mix: (a, b, t) => hex(mix(lab(a), lab(b), t)), modern, clock: m => { m = Math.round(((m % 1440) + 1440) % 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); } };
})();
