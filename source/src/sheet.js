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
  const kind = S.sheet === 'expick' && S.lplan ? 'plan' : S.sheet, f = SHFORM[kind], keep = f && f[0](), as = SHF; if (!keep) return closeSheet();
  const now = JSON.stringify(keep), step = (kind === 'form' && $('#f-sub') || {}).value || ''; closeSheet();
  if (as && as.of === keep && (as.was !== now || step.trim())) shBack(() => { f[1](keep); SHF = as; openSheet(kind); const n = $('#f-sub'); if (n) n.value = step; });
}
function shBack(fn) { toast(T2('Closed without saving', 'Закрыто без сохранения'), fn, T2('Go back', 'Вернуться')); }
// The forms, and where each keeps what you've typed. SHF is the open one: what it's about, and how it was when it opened
const SHOF = k => [() => S[k], x => { S[k] = x; }], SHFORM = { form: [() => F, x => { F = x; }], spend: SHOF('lsh'), msetup: SHOF('lsh'), sub: SHOF('lsh'), item: SHOF('lsh'), plan: SHOF('lplan'), goal: SHOF('pgl'), cd: SHOF('pcd'), alarm: SHOF('aed') };
let SHF = null;
function shKeep(kind) { const x = SHFORM[kind] && SHFORM[kind][0](); if (x) SHF = { of: x, was: JSON.stringify(x) }; }
const shWas = () => { const f = SHFORM[S.sheet], x = f && f[0](); return x && SHF && SHF.of === x ? JSON.parse(SHF.was) : null; };
/* ---------- the keyboard ----------
   While a sheet is open Tab stays in it (and in the message or reminder above it), and closing it goes back to the button that
   opened it. A redraw makes every button anew, so the one you were on is found again by its name. */
let SHFROM = null;
const whichOne = (e, box) => { const L = [e.tagName]; for (let a = e; a && a !== box && L.length < 5; a = a.parentElement) L.push(a.dataset); return JSON.stringify(L); }; // a row's tick only says which task it's for on the row itself
function focusAt(box) {
  const e = document.activeElement; if (!e || e === box || !box.contains(e) || e.classList.contains('dtx')) return null; // dates and times look after themselves (datebox.js)
  const a = e.dataset.act || '', same = a ? [...box.querySelectorAll(`[data-act="${a}"]`)] : [];
  return { id: e.id, a, d: whichOne(e, box), i: same.indexOf(e), s: e.selectionStart ?? null, z: e.selectionEnd ?? null, typed: /^(INPUT|TEXTAREA)$/.test(e.tagName) && !/^(checkbox|radio|button)$/.test(e.type) };
}
function focusTo(box, K) {
  const same = K.a ? [...box.querySelectorAll(`[data-act="${K.a}"]`)] : [], n = (K.id && box.querySelector('#' + CSS.escape(K.id))) || same.find(e => whichOne(e, box) === K.d) || same[K.i];
  if (!n || n.disabled) return false; n.focus({ preventScroll: true }); if (K.s != null) try { n.setSelectionRange(K.s, K.z); } catch (_) {} // not every kind of box has a place in it
  return document.activeElement === n;
}
function shEnter(kind) {
  const x = SHFORM[kind] && SHFORM[kind][0](); if (x && !(SHF && SHF.of === x)) shKeep(kind); // coming back to the same one (from the exercise list, or "Go back") isn't a new start
  if ($('#scrim').hidden) SHFROM = focusAt(document.body); $('#scrim').hidden = false; $('#sheet').focus({ preventScroll: true });
}
function shLeave() { const K = SHFROM; SHFROM = null; if (K && !K.typed) focusTo($('#app'), K); else if (document.activeElement) document.activeElement.blur(); } // never back into a box: that would bring up the phone's keyboard
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || !S.sheet) return;
  const L = ['#sheet', '#toast', '#remind'].flatMap(q => $(q).hidden ? [] : [...$(q).querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex="0"]')]).filter(x => !x.disabled && x.tabIndex >= 0 && x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
  const at = L.indexOf(document.activeElement), last = L.length - 1; if (last < 0) return e.preventDefault();
  if (at < 0 || (e.shiftKey ? at === 0 : at === last)) { e.preventDefault(); L[e.shiftKey ? (at < 0 || at === 0 ? last : at - 1) : 0].focus(); }
});
document.addEventListener('touchstart', shDown, { passive: true });
document.addEventListener('touchmove', shMove, { passive: false });
document.addEventListener('touchend', e => shLet(false, e.timeStamp)); document.addEventListener('touchcancel', () => shLet(true));
