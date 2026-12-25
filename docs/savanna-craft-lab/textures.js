/* Paper grain, made once and then kept as a small picture.
   Textures.grain() draws one 160 px tile (tooth and fibres) and puts it in --cp-grain. After that it is an ordinary repeating
   background: no filter, no turbulence, nothing to work out again when the page scrolls. */
(function () {
  'use strict';
  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  let cached = '';

  /* smooth noise that repeats every n cells, so the tile has no seam */
  function noise(n, seed) {
    const R = rnd(seed), g = Array.from({ length: n * n }, R), ease = t => t * t * (3 - 2 * t);
    return (u, v) => {
      const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j), at = (p, q) => g[((q + n) % n) * n + (p + n) % n];
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  }

  function draw(size, seed, strength) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'), im = x.createImageData(size, size), A = noise(9, seed), B = noise(38, seed + 5), D = noise(size >> 1, seed + 9);
    const h = (i, j) => { const u = ((i + size) % size) / size, v = ((j + size) % size) / size; return A(u, v) * .14 + B(u, v) * .18 + D(u, v) * .5; };
    // lit from the top left: a slope facing the light is a little white, one facing away a little dark
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const s = (h(i + 1, j + 1) - h(i - 1, j - 1)) * strength, k = (j * size + i) * 4, w = s > 0 ? 255 : 0;
      im.data[k] = w; im.data[k + 1] = w; im.data[k + 2] = w ? 244 : 0; im.data[k + 3] = Math.min(22, Math.round(Math.abs(s) * (w ? 30 : 38)) & ~1);
    }
    x.putImageData(im, 0, 0);
    const R = rnd(seed + 31); x.lineCap = 'round';
    for (let i = 0; i < size * .34; i++) { // fibres; each is drawn on all four sides so it carries on over the edge
      const px = R() * size, py = R() * size, a = R() * Math.PI, l = 4 + R() * 13, b = (R() - .5) * 9;
      x.strokeStyle = R() > .45 ? `rgba(255,250,232,${(.05 + R() * .09).toFixed(3)})` : `rgba(10,6,2,${(.05 + R() * .08).toFixed(3)})`; x.lineWidth = .5 + R() * .6;
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + Math.cos(a) * l * .5 - Math.sin(a) * b, py + oy + Math.sin(a) * l * .5 + Math.cos(a) * b, px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l); x.stroke(); }
    }
    return c;
  }

  function grain(root = document.documentElement, o = {}) {
    if (!cached) cached = draw(o.size || 160, o.seed || 11, o.strength || 1).toDataURL('image/png');
    root.style.setProperty('--cp-grain', `url("${cached}")`);
    for (const im of document.querySelectorAll('#cp-grain image')) im.setAttribute('href', cached); // the same tile for SVG shapes: fill="url(#cp-grain)"
    return cached;
  }
  window.Textures = { grain, draw };
})();
