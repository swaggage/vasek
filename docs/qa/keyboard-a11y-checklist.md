# Keyboard and accessibility: fix list

25/12/2026, `main` at `8e069f7`, for the open points U1 to U6 of [security-and-guidelines-audit.md](security-and-guidelines-audit.md). Files are in
`source/src/`. Website only, so no phone build. **All six steps were done on 25/12/2026**, checked by `source/test/keys.py`.

**Recommendation: do steps 1 to 5 with the sheet as it is. Don't move to the browser's own `<dialog>` yet.** It would give U1 and U2 for free, but costs
more than it saves here (see the end).

## In this order

- [x] **1. Done 25/12/2026. Stop losing a half-written task (U5), S.** Three places call `closeSheet()` where `sheet.js:55` `shClose()` already checks for changes and
  offers "Go back": `app.js:1911` (Escape), `app.js:1872` (× and Cancel), and `sleep.js:482` (the phone's **Back** button, not in the earlier audit).
  Spending, balance, bills, shopping items, workout plans, goals, countdowns and alarms offer it too, since steps 2 to 6.
- [x] **2. Done, without `inert`:** it would restyle the whole page each time, so Tab is held by a small key listener in `sheet.js` instead. **Keep Tab inside the sheet, and give focus back (U1, U2), S.** `app.js:1412` `openSheet`: remember `document.activeElement`, set `inert` on
  `#app` (`body.html:2`) and focus the sheet (`tabindex="-1"`). `app.js:1417` `closeSheet`: take `inert` off and focus
  what was remembered, if it's still there. Leave `#toast` and `#remind` outside `inert`: they hold Undo and Stop.
- [x] **3. Done (`focusAt`, `focusTo` in `sheet.js`). Keep focus when a sheet redraws (U3), M.** `app.js:1425` `renderSheet` replaces everything on each tap, so a keyboard user starts again from the
  top. Before it, note the focused element's `id`, or its `data-act` and `data-v`; after it, focus the match. `app.js:1270-1273` `render` does this for
  text boxes only; use the same helper there.
- [x] **4. Done. Names for sheets and boxes (U6), S.**
  - `#sheet` says it's named by `#shTitle`, but these headings lack that id: `life.js:364, 397, 422, 553, 563, 716, 746, 762, 776, 783, 784, 835, 866, 867, 980`.
  - `app.js:1611` `#t-out` has no name at all. These have only their grey example text, which vanishes on typing: `app.js:1770` `#imp-text`,
    `life.js:763` `#ex-q`, `food.js:305` `#fq-p` `#fq-c` `#fq-f`, `food.js:308` `#fa-q`, `plus2.js:50` `#gl-add`, `sleep.js:596` `#bd-todo`. Add `aria-label`.
- [x] **5. Done. Focus hidden behind sticky bars (WCAG 2.4.11), S.** No `scroll-padding` anywhere. `style.css:173` `.sheet`: add `scroll-padding-bottom` the
  height of `.sh-f` (`:213`). For `main`, `scroll-padding-top` for `.glh` and `.grest` (`:1046`, `:1049`), bottom for `.sp-f` (`:1022`).
- [x] **6. Done (month names). Small targets (WCAG 2.5.8, 24 × 24), S.** Year squares are 12 × 12 px on a phone (`app.js:1177-1179`, `style.css:728`); the same day opens from
  Month, which the rule accepts as an equivalent, so they can stay. Month names in Year are 22 px high (`style.css:725`): add `min-height:24px`. Titles of
  short blocks on the day timeline are 19 px (`app.js:544`): the same task opens from the list view, so they can stay too.

## If it ever moves to `<dialog>`

Effort L: `body.html:45`, `app.js:1412-1429` and `:1819`, all of `sheet.js`, and `style.css:171-181`, `:278`, `:741`. Tried in Chromium 159 with a small page:

- **Escape can't be stopped by `cancel` alone.** `preventDefault()` held twice, then the third Escape closed it with `cancelable: false`. An unsaved
  form needs `closedby="none"`, with Escape handled in `keydown`.
- `closedby` works in Chrome and Edge 134, Firefox 141 and Safari 27.3 (14/12/2026). Without it, the attribute is ignored and the `cancel` handler is the fallback.
- **Buttons outside the dialog can't be pressed**, even in a `popover` above it. Undo in `#toast` and the reminder's buttons (`body.html:46-47`) must
  move inside the dialog while it's open. This is the main cost.
- `returnValue` keeps its old value on the next opening: set `dialog.returnValue = ''` before `showModal()`.
- An unsaved-changes line belongs inside the form's footer, always in place with `visibility:hidden` so no button moves, and linked with
  `aria-describedby`.
- `sheetBye()` clones `#scrim` for its slide-out, and pulling down moves `#sheet`: both need rewriting for `::backdrop`.
- U3 stays either way.
