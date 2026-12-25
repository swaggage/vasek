/* The savanna itself: hills cut with straight snips, each a sheet that throws a shadow on the one behind.
   The shadow is five wide faint lines moved to where the light sends them, so a hill as wide as the screen never needs a blur filter.
   Drawn on a 1200 x 600 board. The middle 420 is what a phone sees. The same shapes go on the page, in the app screens and on the postcard. */
(function () {
  'use strict';
  const n = v => String(+v.toFixed(1)), rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647, bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  const F = {
    far: x => 352 - Math.min(118, 150 * bell(x, 596, 118)) - Math.min(58, 190 * bell(x, 968, 86)) - 34 * bell(x, 250, 130) + 6 * Math.sin(x / 37) + 3 * Math.sin(x / 13),
    mid: x => 398 + 15 * Math.sin(x / 92 + 1.3) + 7 * Math.sin(x / 31),
    near: x => 462 + 17 * Math.sin(x / 150 + 2.4) + 4 * Math.sin(x / 41)
  };
  const STEP = { far: 19, mid: 25, near: 31 }, SEED = { far: 5, mid: 11, near: 17 }, EDGE = {};
  for (const k in F) { const R = rnd(SEED[k]); let d = ''; for (let x = -40; ; x += STEP[k] * (.6 + R() * .8)) { const e = Math.min(x, 1240); d += (d ? 'L' : 'M') + n(e) + ' ' + n(F[k](e)); if (e === 1240) break; } EDGE[k] = d; }
  const SNOW = (() => { let d = '', b = ''; for (let x = 520; x <= 672; x += 12) d += (d ? 'L' : 'M') + n(x) + ' ' + n(F.far(x) + (x === 520 || x === 664 ? 12 : 0)); const y = [262, 252, 276, 258, 284, 262, 292, 266, 280, 256, 270, 254]; for (let i = 0; i < y.length; i++) b += `L${n(662 - i * 12.4)} ${y[i]}`; return d + b + 'Z'; })();
  const fill = k => EDGE[k] + 'L1240 700L-40 700Z';
  /* one hill: shadow, face, grain, lit edge */
  const hill = (k, color, inside = '') => `<g class="ld-sh" fill="none" stroke-linejoin="round">${[30, 23, 16, 10, 5].map(w => `<path d="${EDGE[k]}" stroke-width="${w}"/>`).join('')}</g><path d="${fill(k)}" fill="${color}"/>${inside}<path d="${EDGE[k]}" fill="none" stroke="var(--cp-glow)" stroke-opacity=".5" stroke-width="1.8"/>`;
  const use = (id, x, y, s, vb) => { const [a, b, w, h] = vb; return `<use href="#pc-${id}" x="${n(x + a * s)}" y="${n(y + b * s)}" width="${n(w * s)}" height="${n(h * s)}"/>`; };
  const VB = { tree: [-60, -84, 120, 92], giraffe: [-30, -92, 62, 96], tent: [-84, -80, 168, 96], lantern: [-18, -96, 48, 104], grass: [-40, -44, 80, 50] };
  const put = (id, x, k, s, dy = 5) => use(id, x, F[k](x) + dy, s, VB[id]);
  const tone = (c, body) => `<g class="ld-lean" style="--tr:${c};--tk:color-mix(in oklab,${c} 72%,var(--cp-shade))">${body}</g>`;
  const board = (cls, body, vb = '0 0 1200 600') => `<svg class="${cls}" viewBox="${vb}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${body}</svg>`;

  /* the sky is paper too: six bands, each a sheet behind the next */
  const BANDS = [[-30, 'var(--cp-sky1)'], [206, 'color-mix(in oklab,var(--cp-sky1),var(--cp-sky2))'], [252, 'var(--cp-sky2)'], [294, 'color-mix(in oklab,var(--cp-sky2),var(--cp-sky3))'], [328, 'var(--cp-sky3)'], [360, 'var(--cp-sky4)']];
  const bandEdge = (y, i) => { let d = ''; for (let x = -40; x <= 1240; x += 40) d += (d ? 'L' : 'M') + x + ' ' + n(y - 34 * Math.sin((x + 40) / 1280 * Math.PI) + 7 * Math.sin(x / 71 + i * 1.9) + 4 * Math.sin(x / 29 + i)); return d; };
  const EDGES = BANDS.map(([y], i) => bandEdge(y, i));
  const sky = () => BANDS.map(([y, c], i) => (i ? `<g class="ld-sh soft" fill="none">${[18, 11, 5].map(w => `<path d="${EDGES[i]}" stroke-width="${w}"/>`).join('')}</g>` : '') + `<path d="${EDGES[i]}L1240 700L-40 700Z" fill="${c}"/>` + (i ? `<path d="${EDGES[i]}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.3"/>` : '')).join('');
  const STARS = (() => { const R = rnd(77); return Array.from({ length: 78 }, () => [R() * 1200, R() ** 1.3 * 292, R()]); })();
  /* kx and ky spread the stars over a board of another shape without squashing them */
  const stars = (keep = () => true, kx = 1, ky = 1) => STARS.filter(([x, y]) => keep(x, y)).map(([x, y, k]) => [x * kx, y * ky, k]).map(([x, y, k]) => k > .86 ? `<path d="M${n(x)} ${n(y - 7)}L${n(x + 1.7)} ${n(y - 1.7)}L${n(x + 7)} ${n(y)}L${n(x + 1.7)} ${n(y + 1.7)}L${n(x)} ${n(y + 7)}L${n(x - 1.7)} ${n(y + 1.7)}L${n(x - 7)} ${n(y)}L${n(x - 1.7)} ${n(y - 1.7)}Z"/>` : `<circle cx="${n(x)}" cy="${n(y)}" r="${n(.8 + k * 1.1)}"/>`).join('');
  const far = () => hill('far', 'var(--cp-far)', `<path d="${SNOW}" fill="var(--cp-card)" opacity=".72"/><path d="M596 236L640 246L700 352L560 352Z" fill="var(--cp-shade)" opacity=".07"/>`);
  const mid = () => tone('color-mix(in oklab,var(--cp-mid) 74%,var(--cp-land))', put('tree', 424, 'mid', .72) + put('tree', 246, 'mid', .9) + put('tree', 1046, 'mid', .84) + put('giraffe', 486, 'mid', .62) + put('giraffe', 330, 'mid', .74) + put('tree', 782, 'mid', .6)) + hill('mid', 'var(--cp-mid)');
  const near = () => tone('var(--cp-fore)', put('tree', 112, 'near', 1.9, 10) + put('tree', 1010, 'near', 1.55, 10)) + hill('near', 'var(--cp-land)') + `<g>${put('tent', 768, 'near', .86, 12)}${put('lantern', 838, 'near', .86, 12)}</g>`;
  const RAYS = (() => { let d = ''; for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, r = i % 2 ? 41 : 49; d += (i ? 'L' : 'M') + n(60 + r * Math.cos(a)) + ' ' + n(60 + r * Math.sin(a)); } return d + 'Z'; })();
  const sun = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="58" fill="var(--cp-glow)" opacity=".2"/><path d="${RAYS}" fill="var(--cp-shade)" opacity=".16" transform="translate(0 3)"/><path d="${RAYS}" fill="color-mix(in oklab,var(--cp-glow) 62%,#FFB24A)"/><circle cx="60" cy="62" r="34" fill="var(--cp-shade)" opacity=".13"/><circle cx="60" cy="60" r="34" fill="color-mix(in oklab,var(--cp-glow) 78%,#fff)"/><path d="M30 46A34 34 0 0 1 74 29" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/></svg>`;
  const moon = `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="#FFF0C4" opacity=".1"/><circle cx="60" cy="60" r="47" fill="#FFF0C4" opacity=".1"/><circle cx="60" cy="63" r="37" fill="#02041C" opacity=".3"/><circle cx="60" cy="60" r="37" fill="#FFF0C4"/><path d="M60 23A37 37 0 0 1 60 97A48 48 0 0 0 60 23Z" fill="#E3CB8E" opacity=".55"/><g fill="#EBD69C"><circle cx="47" cy="50" r="7.500"/><circle cx="70" cy="70" r="9.500"/><circle cx="73" cy="46" r="4"/><circle cx="50" cy="76" r="3.600"/></g><path d="M41.500 47A7.500 7.500 0 0 1 50 43.500M62 66A9.500 9.500 0 0 1 72 61" fill="none" stroke="#B99B58" stroke-width="1.400" opacity=".7"/></svg>`;
  window.Land = { F, EDGE, EDGES, BANDS, SNOW, STARS, fill, hill, sky, stars, far, mid, near, put, use, VB, tone, board, sun, moon };
})();
