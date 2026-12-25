/* The weekly postcard: 1500 x 1000, drawn on a canvas from the same drawings as the page. Nothing is fetched and nothing leaves the device.
   Postcard.draw(week) gives back a canvas. With hide: true the amount is never given to the canvas at all, so it can't be read back out of the picture. */
(function () {
  'use strict';
  const W = 1500, H = 1000, M = 42, PW = W - M * 2, PH = 596, SERIF = 'Piazzolla,Georgia,"Noto Serif","DejaVu Serif","Times New Roman",serif', SANS = '"Golos Text",system-ui,"Segoe UI",Roboto,"Noto Sans",sans-serif', INK = '#33211A', CARD = '#FFF3D6';
  const inner = id => { const e = document.getElementById(id); return e ? e.outerHTML : ''; }, sheet = id => (document.getElementById(id) || {}).textContent || '';
  const load = svg => new Promise((ok, no) => { const u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('The drawing could not be read')); }; i.src = u; });

  /* the page's own colours, worked out once, because a picture on its own can't see the page */
  function vars(v) {
    const m = window.Lighting.mix, o = { far: m(v.sky3, v.land, .34), mid: m(v.sky3, v.land, .68), fore: m(v.land, v.paper, .6), dx: `${v.sx * v.len}px`, dy: `${v.sy * v.len}px`, card: CARD, sx: v.sx, sy: v.sy, star: v.star, lamp: v.lamp };
    for (const k of ['sky1', 'sky2', 'sky3', 'sky4', 'land', 'paper', 'ink', 'acc', 'glow', 'shade']) o[k] = v[k];
    return Object.entries(o).map(([k, x]) => `--cp-${k}:${x}`).join(';');
  }
  const wrap = (w, h, v, body, ids) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="${vars(v)}"><style><![CDATA[${sheet('sn-css')}${sheet('mg-css')}.mg *{transition:none!important}.ld-sh{stroke:var(--cp-shade);stroke-opacity:.075;transform:translate(calc(var(--cp-dx)*5),calc(var(--cp-dy)*-1))}.ld-sh.soft{stroke-opacity:.05}.stars{fill:#fff;opacity:var(--cp-star)}]]></style><defs>${inner('sn-rim')}${inner('mg-rim')}</defs>${ids.map(inner).join('')}${body}</svg>`;
  function puppet(who, state, x, y, w) {
    const box = document.createElement('div'), m = window.Mascots.mount(box, who, state), s = m.svg; for (const g of s.querySelectorAll('.pose:not(.on),.p:not(.on)')) g.remove();
    const [, , a, b] = s.getAttribute('viewBox').split(' ').map(Number); s.setAttribute('x', x); s.setAttribute('y', y); s.setAttribute('width', w); s.setAttribute('height', w * b / a); s.setAttribute('overflow', 'visible');
    return new XMLSerializer().serializeToString(s);
  }
  function picture(k) {
    const L = window.Land, b = k.light.body, night = k.light.star > .5, x = PW * (b.f < .5 ? .2 : .668), y = 372 - 150 * b.up, g = (s, t) => `<g transform="translate(${t})">${s}</g>`, S = 1.18, hills = s => `<g transform="scale(${S}) translate(0 -68)">${s}</g>`;
    const cl = (id, x, y, w, vb) => `<svg x="${x}" y="${y}" width="${w}" height="${w * vb[3] / vb[2]}" viewBox="${vb.join(' ')}"><use href="#pc-cloud-${id}" x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}"/></svg>`, A = [-90, -46, 180, 70], B = [-66, -32, 132, 52], dull = k.wx === 'rain' || k.wx === 'storm' || k.wx === 'overcast', mix = window.Lighting.mix;
    const clouds = k.wx === 'clear' ? '' : `<g style="--cl:${dull ? mix(k.light.sky2, '#9AA6B0', .38) : mix('#ffffff', k.light.sky3, .34)};--cl2:${dull ? mix(k.light.sky2, '#B8C2C8', .6) : mix('#ffffff', k.light.sky3, .14)}">${cl('a', 720, 196, 270, A)}${cl('b', 240, 262, 190, B)}${dull ? cl('a', 960, 236, 330, A) + cl('b', 480, 226, 260, B) : ''}</g>`;
    let rain = ''; if (k.wx === 'rain' || k.wx === 'storm') for (let i = 0; i < 90; i++) { const a = (i * 197 + 31) % PW, c = (i * 83 + 9) % PH; rain += `<path d="M${a} ${c}l-6 26" stroke="#CFE6F2" stroke-width="2.500" stroke-linecap="round" opacity="${.35 + (i % 5) * .1}"/>`; }
    const pups = puppet('dingus', k.dingus, 470, 282, 268) + puppet('gerald', k.gerald, 716, 314, 196);
    return wrap(PW, PH, k.light, `<g transform="scale(1.18 1.12)">${L.sky()}</g><g class="stars" transform="scale(1.18 1)">${L.stars((a, c) => a > 830 || c > 150)}</g>` + (b.day && !night ? L.sun : L.moon).replace('<svg ', `<svg x="${x - 74}" y="${y - 74}" width="148" height="148" `) + clouds + hills(L.far()) + hills(L.mid()) + hills(L.near()) +
      (k.light.lamp > .1 ? `<radialGradient id="gl"><stop stop-color="#FFCD78" stop-opacity=".6"/><stop offset="1" stop-color="#FFB45A" stop-opacity="0"/></radialGradient><circle cx="958" cy="430" r="230" fill="url(#gl)" opacity="${k.light.lamp}"/>` : '') + pups + rain, ['pc-tree', 'pc-giraffe', 'pc-tent', 'pc-lantern', 'pc-cloud-a', 'pc-cloud-b']);
  }
  /* cut by hand: a straight line that wanders a little */
  function snip(x, a, b, c, d, seed) { let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, n = Math.round(Math.hypot(c - a, d - b) / 46); for (let i = 1; i <= n; i++) x.lineTo(a + (c - a) * i / n + (R() - .5) * 5, b + (d - b) * i / n + (R() - .5) * 5); }
  const outline = (x, l, t, r, b, seed) => { x.beginPath(); x.moveTo(l, t); snip(x, l, t, r, t, seed); snip(x, r, t, r, b, seed + 3); snip(x, r, b, l, b, seed + 7); snip(x, l, b, l, t, seed + 11); x.closePath(); };
  function fitText(x, s, font, size, max) { let z = size; do x.font = font.replace('$', z); while (x.measureText(s).width > max && (z -= 1) > 14); return z; }
  function round(x, s, cx, cy, r, from, dir = 1) { // words round a postmark
    x.save(); x.translate(cx, cy); x.textAlign = 'center'; const w = [...s].map(c => x.measureText(c).width + 2.5), all = w.reduce((a, b) => a + b, 0) / r; let a = from - dir * all / 2;
    [...s].forEach((c, i) => { a += dir * w[i] / r / 2; x.save(); x.rotate(a); x.fillText(c, 0, dir > 0 ? -r : r); x.restore(); a += dir * w[i] / r / 2; }); x.restore();
  }

  async function draw(k) {
    const T = (en, ru) => k.ru ? ru : en, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const [pic, stamp] = await Promise.all([load(picture(k)), load(wrap(192, 216, k.light, window.Screens.stampSVG('gym-pr'), ['st-gym-pr']))]);
    x.fillStyle = CARD; x.fillRect(0, 0, W, H);
    // the picture, sunk a little into its card
    x.save(); outline(x, M, M, W - M, M + PH, 41); x.clip(); x.drawImage(pic, M, M); x.restore();
    x.save(); outline(x, M, M, W - M, M + PH, 41); x.clip(); x.shadowColor = 'rgba(20,8,4,.6)'; x.shadowBlur = 16; x.shadowOffsetX = 3; x.shadowOffsetY = 6; x.lineWidth = 10; x.strokeStyle = CARD; outline(x, M - 5, M - 5, W - M + 5, M + PH + 5, 41); x.stroke(); x.restore();
    // title, on the top sheet of the sky
    x.textBaseline = 'alphabetic'; x.fillStyle = k.light.ink; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 5; x.shadowOffsetY = 3; const z = fitText(x, T('WEEKLY DISPATCH', 'ВЕСТИ НЕДЕЛИ'), `800 $px ${SERIF}`, 82, 880); x.fillText(T('WEEKLY DISPATCH', 'ВЕСТИ НЕДЕЛИ'), M + 40, M + 40 + z * .8); x.shadowColor = 'transparent';
    x.font = `600 27px ${SANS}`; x.fillText(`${k.name}, ${T('week', 'неделя')} ${k.week}, ${k.dates}`, M + 44, M + 40 + z * .8 + 46);
    // stamp and postmark
    x.save(); x.translate(W - M - 142, M + 150); x.rotate(.05); x.shadowColor = 'rgba(20,8,4,.5)'; x.shadowBlur = 9; x.shadowOffsetY = 5; x.shadowOffsetX = 2; x.drawImage(stamp, -96, -108); x.restore();
    x.save(); x.globalAlpha = .9; x.strokeStyle = x.fillStyle = CARD; x.lineWidth = 4; const px = W - M - 296, py = M + 214; x.beginPath(); x.arc(px, py, 76, 0, 7); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(px, py, 48, 0, 7); x.stroke(); x.font = `700 18px ${SANS}`; round(x, T('PAPER SAVANNA', 'САВАННА'), px, py, 56, 0); round(x, T('WEEK', 'НЕДЕЛЯ'), px, py, 68, 0, -1); x.textAlign = 'center'; x.font = `800 42px ${SERIF}`; x.fillText(String(k.week), px, py + 15);
    x.lineWidth = 4; for (let i = 0; i < 4; i++) { x.beginPath(); for (let j = 0; j <= 30; j++) x[j ? 'lineTo' : 'moveTo'](px + 84 + j * 6, py - 34 + i * 22 + 5 * Math.sin(j / 2.4)); x.stroke(); } x.restore();
    // the week, in a row. A hidden amount leaves no gap and no number
    const F = [[k.steps, T('steps', 'шагов')], [String(k.prs), T('gym records', 'рекорда в зале')], [k.focus, T('of focus', 'фокуса')], ...(k.hide ? [] : [[k.spent, T('spent', 'потрачено')]])], top = M + PH + 40, cw = (W - M * 2 - 40) / F.length;
    F.forEach(([v, l], i) => { const l0 = M + 20 + i * cw; x.textAlign = 'left'; x.fillStyle = INK; fitText(x, v, `850 $px ${SERIF}`, 74, cw - 54); x.fillText(v, l0 + 14, top + 72); x.fillStyle = '#6B5140'; x.font = `600 27px ${SANS}`; x.fillText(l, l0 + 16, top + 114); if (i) { x.strokeStyle = 'rgba(51,33,26,.4)'; x.lineWidth = 3; x.setLineDash([9, 8]); x.beginPath(); x.moveTo(l0 - 14, top + 6); x.lineTo(l0 - 14, top + 122); x.stroke(); x.setLineDash([]); } });
    x.strokeStyle = 'rgba(51,33,26,.4)'; x.lineWidth = 3; x.setLineDash([9, 8]); x.beginPath(); x.moveTo(M + 30, top + 158); x.lineTo(W - M - 30, top + 158); x.stroke(); x.setLineDash([]);
    // the song of the week, with a little record
    const ry = top + 226, rx = M + 80; for (const [r, f] of [[44, '#1B1A20'], [37, '#2A2832'], [31, '#1B1A20'], [25, '#2A2832'], [17, '#C9543C'], [4, CARD]]) { x.fillStyle = f; x.beginPath(); x.arc(rx, ry, r, 0, 7); x.fill(); }
    x.fillStyle = '#6B5140'; x.font = `600 25px ${SANS}`; x.fillText(T('Most played', 'Чаще всего играло'), rx + 66, ry - 12); x.fillStyle = INK; fitText(x, k.track, `800 $px ${SERIF}`, 40, 700); x.fillText(k.track, rx + 66, ry + 30);
    x.textAlign = 'right'; x.fillStyle = '#6B5140'; x.font = `700 25px ${SANS}`; x.fillText('Dingus', W - M - 34, ry + 28);
    const g = x.createPattern(window.Textures.draw(160, 23, 1), 'repeat'); x.fillStyle = g; x.save(); x.scale(1.5, 1.5); x.fillRect(0, 0, W, H); x.restore();
    return c;
  }
  window.Postcard = { draw, W, H };
})();
