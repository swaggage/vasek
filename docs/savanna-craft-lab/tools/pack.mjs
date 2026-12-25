/* Copies the three drawings into sprites.js, so the page also works when it is opened straight from a folder, where a browser won't
   let a page read files next to it. Only needed after editing an .svg:   node docs/savanna-craft-lab/tools/pack.mjs   (--check only compares) */
import fs from 'node:fs';
const dir = new URL('..', import.meta.url), read = f => fs.readFileSync(new URL(f, dir), 'utf8');
const body = f => read(f).replace(/<!--[\s\S]*?-->\n?/g, '').replace(/^\s*<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
const text = `/* Made by tools/pack.mjs from savanna-defs.svg, scenes-and-icons.svg and mascots.svg. Edit those, not this. */
(function () {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('id', 'cp-sprites'); s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  s.innerHTML = ${JSON.stringify(['savanna-defs.svg', 'scenes-and-icons.svg', 'mascots.svg'].map(body).join('\n')).replace(/<\//g, '<\\/')};
  document.body.prepend(s);
})();
`;
if (process.argv.includes('--check')) { const same = read('sprites.js') === text; console.log(same ? 'sprites.js matches the drawings' : 'sprites.js is out of date: run tools/pack.mjs'); process.exit(same ? 0 : 1); }
fs.writeFileSync(new URL('sprites.js', dir), text); console.log('sprites.js', text.length);
