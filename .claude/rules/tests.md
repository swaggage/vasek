---
paths:
  - "source/test/**"
---

# Tests

- New tests use `source/test/kit.py`: `open_app(browser, size, seed, now)`, `ok(name, good, info)`, `finish()`. End with an error code when something fails.
- `kit.py` tests read `source/dist/index.html`; `pwa_test`, `pwa_life` and `offline` read `source/pwa/`. Rebuild first.
- The page clock is under your control: move it with `tick(page, ms)`, not real waiting.
- `peek(name)` opens a page where `page.evaluate` can also reach `const` and `let`.
- The stand-in databases (`mock.js`, `fakefb/`) never refuse a write and never say `fromCache`. To test offline or refused writes, change that in the test.
- Watch a new test fail before you fix the bug. Don't loosen a check to make it pass.
- Use made-up names and amounts only.
- Add a new test to the list in `source/README.md`.
