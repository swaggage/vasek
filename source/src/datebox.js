/* =====================================================================================================
   DATE AND TIME BOXES: always DD/MM/YYYY and 24-hour, whatever language the browser or the phone is set to
   A browser draws its own date box in its own language, so an English (US) browser shows 01/11/2027 and AM/PM. Each box here is two
   on top of each other: the browser's box, which holds the value (2027-01-11, 07:30) and keeps the id, and a text box that shows it.
     laptop: you type in the text box, or pick a day from Dingus's own calendar (Monday first). The browser's box is only storage.
     phone: the browser's box is on top and see-through, so a tap still opens the phone's own calendar or clock.
   New date or time box: dateBox(id, value, { min, max, label, cls }) or timeBox(...). Read it as before, by its id, in the input and
   change listeners. Never put type="date" or type="time" in the page by hand.
   ===================================================================================================== */
const DTYPE = !!(window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches);
const dtShow = (k, v) => !v ? '' : k === 'date' ? v.split('-').reverse().join('/') : v.slice(0, 5);
function dtBox(k, id, v, o) {
  const cls = o.cls ?? 'tin tsm', hint = k === 'date' ? T2('dd/mm/yyyy', 'дд/мм/гггг') : T2('hh:mm', 'чч:мм'), lab = o.label ? ` aria-label="${esc(o.label)}"` : '', off = ' tabindex="-1" aria-hidden="true"';
  return `<span class="dtb dt-${k}${DTYPE ? ' dt-k' : ''}${cls ? ' b-' + cls.split(' ')[0] : ''}"><input type="text" class="dtx num ${cls}" size="${k === 'date' ? 10 : 5}" value="${dtShow(k, v || '')}" placeholder="${hint}" autocomplete="off" inputmode="numeric" maxlength="16" translate="no"${lab}${DTYPE ? '' : ' readonly' + off}>` +
    `<input type="${k}" class="dtr ${cls}"${id ? ` id="${id}"` : ''} value="${esc(v || '')}"${o.min ? ` min="${o.min}"` : ''}${o.max ? ` max="${o.max}"` : ''}${o.data || ''}${DTYPE ? off : lab}>` +
    (k === 'date' ? DTYPE ? `<button type="button" class="dt-i" data-dt="cal" aria-label="${T2('Pick a day', 'Выбрать день')}">${I.cal}</button>` : `<span class="dt-i" aria-hidden="true">${I.cal}</span>` : '') + '</span>';
}
const dateBox = (id, v, o = {}) => dtBox('date', id, v, o), timeBox = (id, v, o = {}) => dtBox('time', id, v, o);
function dtParse(k, s, min, max) { // what was typed as 2027-01-11 or 07:30; '' when it's empty, null when it makes no sense
  s = s.trim().toLowerCase(); if (!s) return ''; let m;
  if (k === 'time') {
    m = /^(\d{1,2})(?:[:. ]?(\d\d))?\s*(am|pm)?$/.exec(s); if (!m) return null; let h = +m[1]; const n = +(m[2] || 0);
    if (m[3]) { if (h < 1 || h > 12) return null; h = h % 12 + (m[3] === 'pm' ? 12 : 0); } return h < 24 && n < 60 ? V.pad(h) + ':' + V.pad(n) : null;
  }
  let y, mo, d; const real = (a, b, c) => b >= 1 && b <= 12 && c >= 1 && c <= V.dim(a, b), iso = (a, b, c) => a + '-' + V.pad(b) + '-' + V.pad(c);
  if ((m = /^(\d{4})-(\d\d?)-(\d\d?)$/.exec(s))) [, y, mo, d] = m.map(Number);
  else if ((m = /^(\d\d)(\d\d)(\d{4})$/.exec(s) || /^(\d\d?)[/. -]+(\d\d?)(?:[/. -]+(\d{4}|\d\d))?[/. -]*$/.exec(s))) { d = +m[1]; mo = +m[2]; if (m[3]) y = +m[3] + (m[3].length < 3 ? 2000 : 0); } else return null;
  if (y) return y > 1999 && y < 2100 && real(y, mo, d) ? iso(y, mo, d) : null;
  const Y = +todayStr().slice(0, 4), L = [Y, Y + 1, Y - 1].filter(a => real(a, mo, d)).map(a => iso(a, mo, d)); // no year typed: the first that the box allows
  return L.find(x => (!min || x >= min) && (!max || x <= max)) || L[0] || null;
}
const dtDone = (k, s) => k === 'time' ? /^\d{1,2}[:.]\d\d$|^\d{4}$/.test(s) : /^\d\d?[/.]\d\d?[/.]\d{4}$|^\d{8}$|^\d{4}-\d\d-\d\d$/.test(s);
const dtParts = t => { const b = t.closest('.dtb'), r = b.querySelector('.dtr'); return { b, x: b.querySelector('.dtx'), r, k: r.type === 'time' ? 'time' : 'date' }; };
function dtBad(p, v) { const why = v === null ? (p.k === 'date' ? T2('Type the date like 25/12/2026', 'Напиши дату так: 25.12.2026') : T2('Type the time like 18:30', 'Напиши время так: 18:30')) : v && p.r.min && v < p.r.min ? T2('Pick a day from ', 'Выбери день с ') + dtShow('date', p.r.min) + T2(' on', '') : v && p.r.max && v > p.r.max ? T2('Pick a day up to ', 'Выбери день не позже ') + dtShow('date', p.r.max) : ''; return why; }
function dtSay(p, v, change) { // hands the value on the way the browser's own box would; the page may be drawn again, so the cursor goes back
  const same = p.r.value === v, sel = p.r.id ? '#' + CSS.escape(p.r.id) : p.r.dataset.hrem ? `[data-hrem="${CSS.escape(p.r.dataset.hrem)}"][data-i="${p.r.dataset.i}"]` : '', had = document.activeElement === p.x;
  if (!same) { p.r.value = v; p.r.dispatchEvent(new Event('input', { bubbles: true })); p.b.dataset.ch = '1'; }
  if (!change || !p.b.dataset.ch) return; delete p.b.dataset.ch; p.r.dispatchEvent(new Event('change', { bubbles: true }));
  if (had && !p.x.isConnected && sel) { const n = document.querySelector(sel), x = n && n.closest('.dtb') && dtParts(n).x; if (x) { x.dataset.keep = '1'; x.focus({ preventScroll: true }); x.setSelectionRange(x.value.length, x.value.length); } }
}
let DTDOWN = false, DTLATE = null;
function dtLeave(p) { // leaving the box: 7 becomes 07:00, 28/12 gets its year, and nonsense is pointed out
  const v = dtParse(p.k, p.x.value, p.r.min, p.r.max), why = p.x.value === dtShow(p.k, p.r.value) ? '' : dtBad(p, v); p.x.setAttribute('aria-invalid', !!why); if (why) { toast(why); return; }
  if (v === null) return; p.x.value = dtShow(p.k, v); dtSay(p, v, false);
  if (!p.b.dataset.ch) return; const go = () => { if (p.r.isConnected) dtSay(p, v, true); }; if (DTDOWN) DTLATE = go; else go(); // a button is being pressed: let it finish before anything is drawn again
}
function dtPop(p, ym) {
  dtShut(); const min = p.r.min, max = p.r.max, v = p.r.value; ym = ym || (v || (min > todayStr() ? min : todayStr())).slice(0, 7);
  const h = calHTML(ym, v, 'x').replace(/data-act="calnav"/g, 'data-dt="nav" type="button"').replace(/data-act="x" data-d="([\d-]+)"/g, (_, d) => `data-dt="day" type="button" data-d="${d}"${(min && d < min) || (max && d > max) ? ' disabled' : ''}`);
  const c = document.createElement('span'); c.className = 'dt-pop'; c.innerHTML = h; p.b.appendChild(c); c.firstElementChild.scrollIntoView({ block: 'nearest' });
}
const dtShut = () => { const o = document.querySelector('.dt-pop'); if (o) o.remove(); return !!o; };
document.addEventListener('input', e => {
  const t = e.target; if (!t.classList) return;
  if (t.classList.contains('dtr')) { const p = dtParts(t); if (document.activeElement !== p.x) { p.x.value = dtShow(p.k, t.value); p.x.removeAttribute('aria-invalid'); } return; }
  if (!t.classList.contains('dtx')) return; e.stopPropagation(); dtShut(); t.removeAttribute('aria-invalid');
  const p = dtParts(t), sep = p.k === 'time' ? ':' : '/', end = t.selectionStart === t.value.length;
  if (end && !/^delete/.test(e.inputType || '')) { let s = t.value.replace(/([:/.-])[:/.-]+$/, '$1'); if (/^\d\d$/.test(s) || (p.k === 'date' && /^\d\d?\/\d\d$/.test(s))) s += sep; if (s !== t.value) t.value = s; }
  if (t.value.trim() && !dtDone(p.k, t.value)) return;
  const v = dtParse(p.k, t.value); if (v === null || (v === '' ? p.r.dataset.hrem : dtBad(p, v))) return; if (v) { t.value = dtShow(p.k, v); } dtSay(p, v, true);
}, true);
document.addEventListener('change', e => {
  const t = e.target; if (!t.classList) return;
  if (t.classList.contains('dtx')) e.stopPropagation(); else if (t.classList.contains('dtr')) dtParts(t).x.value = dtShow(dtParts(t).k, t.value);
}, true);
document.addEventListener('focusin', e => {
  const t = e.target; if (!DTYPE || !t.classList) return;
  if (t.classList.contains('dtr')) dtParts(t).x.focus(); else if (t.classList.contains('dtx')) { if (t.dataset.keep) delete t.dataset.keep; else t.select(); }
  const o = document.querySelector('.dt-pop'); if (o && !o.parentNode.contains(t)) dtShut();
});
document.addEventListener('focusout', e => { const t = e.target; if (DTYPE && t.classList && t.classList.contains('dtx') && t.isConnected) dtLeave(dtParts(t)); });
document.addEventListener('pointerdown', e => { DTDOWN = true; const o = document.querySelector('.dt-pop'); if (o && !o.parentNode.contains(e.target)) dtShut(); }, true);
['pointerup', 'pointercancel'].forEach(k => document.addEventListener(k, () => setTimeout(() => { DTDOWN = false; const f = DTLATE; DTLATE = null; if (f) f(); }, 0), true));
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-dt]'), s = !b && e.target.closest && e.target.closest('[data-act$="-save"]');
  if (DTYPE && e.target.matches && e.target.matches('.dtx[aria-invalid=true]')) { e.target.select(); return; } // so the next try replaces it
  if (s) { const x = s.closest('#sheet') && s.closest('#sheet').querySelector('.dtx[aria-invalid=true]'); if (x) { e.preventDefault(); e.stopPropagation(); const p = dtParts(x); toast(dtBad(p, dtParse(p.k, x.value, p.r.min, p.r.max)) || dtBad(p, null)); x.focus(); x.select(); } return; } // nothing is saved with a date that wasn't understood
  if (!b) return; e.preventDefault(); e.stopPropagation(); const p = dtParts(b), a = b.dataset.dt;
  if (a === 'cal') { if (!dtShut()) dtPop(p); } else if (a === 'nav') dtPop(p, b.dataset.ym); else { dtShut(); p.x.removeAttribute('aria-invalid'); p.x.value = dtShow('date', b.dataset.d); p.x.dataset.keep = '1'; p.x.focus(); dtSay(p, b.dataset.d, true); }
}, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && dtShut()) { e.preventDefault(); e.stopPropagation(); return; }
  const t = e.target; if (!t.classList || !t.classList.contains('dtx') || t.readOnly) return; const p = dtParts(t);
  if (e.key === 'Enter') { dtLeave(p); return; } const n = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!n) return; e.preventDefault();
  const v = dtParse(p.k, t.value, p.r.min, p.r.max) || p.r.value; let w = p.k === 'time' ? V.fromMin((V.toMin(v || '12:00') + n * 5 + 1440) % 1440) : v ? V.addDays(v, n) : p.r.min || todayStr(); // up and down: a day, or five minutes
  if (p.r.min && w < p.r.min) w = p.r.min; if (p.r.max && w > p.r.max) w = p.r.max; t.value = dtShow(p.k, w); t.removeAttribute('aria-invalid'); dtSay(p, w, true);
}, true);
