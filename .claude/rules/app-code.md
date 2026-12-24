---
paths:
  - "source/src/**/*.js"
  - "source/src/body.html"
---

# App code

- Match the file you are in: compact plain JavaScript, no framework, no new packages.
- Anything typed or fetched goes through `esc()` before it becomes HTML.
- Buttons use `data-act="name"` and a `case` in that file's click handler. Remove both together.
- Every new text needs Russian: `T2('English', 'Русский')` or an entry in `ru.js`. Run `source/test/russian.py`.
- Dates and times: `dateBox()` and `timeBox()`, never `type="date"` or `type="time"`. Show DD/MM/YYYY and 24-hour.
- Repeating work uses `beat(fn, ms)`, never `setInterval`. Only `wakeSync()` keeps the screen on.
- After changing `S`, call `scheduleRender()`, not `render()`, unless it must show at once.
- Save through the part's own function (`putTask`, `saveSettings`, `saveMe`, `saveShop`, `saveGym`, `saveSleep`), not the database directly.
- Take `copyKeep('before')` before changing old data in bulk.
- New files go in `source/parts.py`. `sleep.js` stays last.
