/* =====================================================================================================
   LAYERS: a small button on Home's landscape pulls the paper apart, so you can see the sheets it's made of
   Paper savanna only. The sheets are copies of what the picture is made of, put in front of it when you press the button and thrown
   away when you press it again: with it off there is nothing extra on the page. Kept only while you stay on Home, and never saved.
   "Reduce motion" gets the same sheets laid out in steps, with a fade and no turning.
   ===================================================================================================== */
const XRY = { on: false, el: null };
const XRYN = [['Sky', 'Небо'], ['Far', 'Дальние'], ['Middle', 'Средние'], ['Near', 'Ближние'], ['Your energy', 'Твоя энергия'], ['Ground', 'Земля']];
const xrySay = () => T2('Pull the layers apart', 'Разобрать на слои'); // the name stays, and aria-pressed says whether it's on
const xryBtn = h => `<div class="xry-w"><button class="xry-b" data-act="xray" style="bottom:${h - 52}px" aria-pressed="${XRY.on}" aria-label="${xrySay()}" title="${xrySay()}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.500l8.500 4.500-8.500 4.500L3.500 8zM4 12.300l8 4.200 8-4.200M4 16.300l8 4.200 8-4.200"/></svg></button></div>`; // beside the picture, not in it: the picture is read out as one image
function xryMount() { // the same picture again, one sheet for each layer, lying flat
  const box = $('#main .sv-scene.s-home'), svg = box && box.querySelector(':scope>svg'); if (!svg) return null;
  const kids = [...svg.children], defs = kids.filter(e => e.tagName === 'defs'), hills = kids.filter(e => e.classList.contains('pp')), sky = kids.filter(e => !defs.includes(e) && !hills.includes(e));
  const el = document.createElement('span'), cam = document.createElement('span'); el.className = 'xry'; cam.className = 'xry-c'; el.setAttribute('aria-hidden', 'true'); box.classList.remove('intro');
  [[...defs, ...sky], ...hills.map(e => [e])].forEach((L, i, all) => {
    const s = document.createElement('span'), pic = svg.cloneNode(false), lab = document.createElement('b'); s.className = 'xry-s'; s.style.setProperty('--i', i); s.style.setProperty('--of', all.length - 1);
    pic.append(...L.map(e => e.cloneNode(true))); s.append(pic); const over = i === 4 && box.querySelector(':scope>.sv-over'); if (over) s.append(over.cloneNode(true)); // the flags stand on the hill of your energy
    lab.textContent = T2(...XRYN[i]); s.append(lab); cam.append(s);
  });
  el.append(cam); box.append(el); return el;
}
function xryToggle() {
  XRY.on = !XRY.on; haptic('light'); const b = $('#main .xry-b'); if (b) b.setAttribute('aria-pressed', XRY.on);
  if (XRY.on) { const el = XRY.el && XRY.el.isConnected ? XRY.el : XRY.el = xryMount(); if (!el) { XRY.on = false; return; } el.offsetWidth; el.classList.add('on'); return; } // pressed again on the way back: it turns round where it is
  const el = XRY.el; if (!el) return; el.classList.remove('on'); setTimeout(() => { if (XRY.on && XRY.el === el) return; el.remove(); if (XRY.el === el) XRY.el = null; }, 640);
}
function xryDrawn() { // Home was drawn again: put it back as it was. Any other page, or the look before, ends it
  XRY.el = null; if (!XRY.on) return; const el = svOn() ? xryMount() : null; if (!el) { XRY.on = false; return; } el.classList.add('on', 'still'); XRY.el = el;
}
