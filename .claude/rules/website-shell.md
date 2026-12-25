---
paths:
  - "source/pwa_src/**"
  - "source/build_pwa.py"
  - "source/build.py"
---

# Website shell and offline

- `firebase-config.js` is public by design. No secret belongs in this folder.
- An update must be complete before it replaces the old copy. Don't swallow a failed download in `install`, and don't delete old copies before fonts and Firebase files have moved across.
- The page is asked for from the internet first; everything with `?v=` is exact, so a new version never gets an old file. The page, `app.js` and `shell.js` only change together: never save or show one without the others.
- Changing the Firebase version means changing all three imports in `shell.js`, and the stand-ins in `source/test/fakefb/` if new functions are used.
- `db.atomic` needs a connection. Every `get` comes before the first `set`.
- Test with `pwa_test.py`, `pwa_life.py`, `offline.py`, `flaky.py` and `handoff.py`.
