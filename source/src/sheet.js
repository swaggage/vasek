/* =====================================================================================================
   Sheets (the panels that come up from the bottom): they slide away when closed, and can be pulled down.
   The real sheet empties at once, as before, so nothing waits for the animation: what slides away is a copy that
   can't be touched. Opening another sheet in the middle of it just works.
   ===================================================================================================== */
let SHDRAG = null;
function sheetGone() { document.querySelectorAll('.scrim.bye').forEach(e => e.remove()); } // for anything private: no copy left on the way out
function sheetHi() { sheetGone(); shReset(); }
function shReset() { SHDRAG = null; const s = $('#sheet'), c = $('#scrim'); s.style.transform = s.style.animation = c.style.background = c.style.animation = ''; }
function sheetBye() { // called just before the sheet is hidden and emptied
  const c = $('#scrim'), s = $('#sheet'); if (c.hidden || !s.firstChild || !c.animate) return shReset();
  const at = getComputedStyle(s), from = at.transform === 'none' ? 'translateY(0)' : at.transform, op = at.opacity, top = s.scrollTop, bg = getComputedStyle(c).backgroundColor;
  sheetGone();
  const c2 = c.cloneNode(false), s2 = s.cloneNode(false);
  s2.append(...s.childNodes); s2.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
  for (const e of [c2, s2]) for (const a of ['id', 'role', 'aria-modal', 'aria-labelledby']) e.removeAttribute(a);
  c2.className = 'scrim bye'; c2.setAttribute('aria-hidden', 'true'); c2.inert = true; c2.style.background = bg; s2.style.transform = s2.style.animation = '';
  c2.append(s2); c.after(c2); s2.scrollTop = top; shReset();
  const o = { duration: 200, easing: EASE.out, fill: 'forwards' };
  if (reduceMo() || isWide()) s2.animate([{ opacity: op, transform: reduceMo() ? 'none' : from }, { opacity: 0, transform: reduceMo() ? 'none' : 'scale(.97)' }], Object.assign(o, { duration: 140 }));
  else s2.animate([{ transform: from }, { transform: 'translateY(100%)' }], o);
  const end = c2.animate([{ backgroundColor: bg }, { backgroundColor: 'transparent' }], o);
  end.finished.then(() => c2.remove(), () => c2.remove());
}
/* ---------- pull a sheet down to close it (phone) ----------
   Only from the top of the sheet, so scrolling inside it still scrolls. A quick flick or a long pull closes it, and
   anything less springs back. A task you're changing isn't thrown away: the message offers it back. */
const SHKEEP = 'input,select,textarea,[contenteditable],.dl-fig.grab,[data-drag],.rz';
function shDown(e) {
  if (!S.sheet || isWide() || e.touches.length > 1) { if (SHDRAG && SHDRAG.on) shLet(true); SHDRAG = null; return; }
  const t = e.touches[0], box = e.target.closest && e.target.closest('#sheet'); if (!box || e.target.closest(SHKEEP)) return;
  for (let p = e.target; p && p !== box; p = p.parentElement) if (p.scrollTop > 0) return; // a list inside it is scrolled
  SHDRAG = { x: t.clientX, y: t.clientY, on: false, dy: 0, tr: [] };
}
function shMove(e) {
  const G = SHDRAG; if (!G) return;
  const t = e.touches[0], s = $('#sheet'), dx = t.clientX - G.x, dy = t.clientY - G.y;
  if (!G.on) {
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) || dy < -4 || s.scrollTop > 0) { SHDRAG = null; return; }
    if (dy < 6) return;
    if (!e.cancelable) { SHDRAG = null; return; }
    G.on = true; G.y = t.clientY; G.h = s.offsetHeight; s.style.animation = 'none'; $('#scrim').style.animation = 'none';
    if (document.activeElement && s.contains(document.activeElement)) document.activeElement.blur();
  }
  e.preventDefault();
  const d = t.clientY - G.y; G.dy = d < 0 ? d * 0.12 : d; // pushing up only gives a little
  G.tr.push([e.timeStamp, t.clientY]); while (G.tr.length > 2 && e.timeStamp - G.tr[0][0] > 90) G.tr.shift();
  s.style.transform = `translateY(${G.dy}px)`;
  $('#scrim').style.background = `rgba(10,3,6,${(0.62 * (1 - Math.max(0, Math.min(1, G.dy / G.h)))).toFixed(3)})`;
}
function shLet(cancel, at) {
  const G = SHDRAG; SHDRAG = null; if (!G || !G.on) return;
  S.noClick = Date.now() + 350;
  const a = G.tr[0], z = G.tr[G.tr.length - 1], v = a && z && z[0] > a[0] && !(at - z[0] > 100) ? (z[1] - a[1]) / (z[0] - a[0]) : 0; // px per ms over the last moment; a finger that stopped first wasn't flicking
  if (!cancel && ((v > 0.11 && G.dy > 24) || (G.dy > G.h * 0.35 && v > -0.05))) { haptic('light'); return shClose(); }
  const s = $('#sheet'), c = $('#scrim'), from = s.style.transform, bg = c.style.background;
  s.style.transform = c.style.background = ''; if (reduceMo() || !s.animate) return;
  s.animate([{ transform: from }, { transform: 'translateY(0)' }], { duration: 260, easing: EASE.drawer }); c.animate([{ background: bg }, {}], { duration: 200 });
}
function shClose() { // every way out that isn't Save: the cross, Back, Escape and pulling down
  if (S.sheet !== 'form' || !F) return closeSheet();
  const keep = F, was = JSON.stringify(F), step = ($('#f-sub') || {}).value || ''; closeSheet();
  if (SHF0 !== was || step.trim()) shBack(() => { F = keep; openSheet('form'); SHF0 = null; const n = $('#f-sub'); if (n) n.value = step; });
}
function shBack(fn) { toast(T2('Closed without saving', 'Закрыто без сохранения'), fn, T2('Go back', 'Вернуться')); }
let SHF0 = null; // the task form as it was when it opened, to know if anything was changed
document.addEventListener('touchstart', shDown, { passive: true });
document.addEventListener('touchmove', shMove, { passive: false });
document.addEventListener('touchend', e => shLet(false, e.timeStamp)); document.addEventListener('touchcancel', () => shLet(true));
