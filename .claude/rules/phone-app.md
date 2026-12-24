---
paths:
  - "android-app/**"
  - ".github/workflows/android.yml"
---

# Phone app

- **Stop:** merging a change here to `main` builds and releases a new phone app, which the owner must install. Get a clear yes first.
- Batch phone fixes into one build. The waiting list is in `docs/qa/reliability-bugs.md`.
- The app loads the live website, and an older app meets a newer website. Add new calls to the plugin and check `natHas('name')` on the web side. Never change what an existing call means.
- `setAlarms` and `setReminders` replace the whole saved list.
- Alarms must ring with Dingus closed, after a restart and without a connection. Test on the emulator with `android-app/scripts/smoke.py`.
- Bank payments are only stored through `BankStore`, encrypted. If that fails, store nothing. Read only the listed bank and wallet apps.
- No new permission without asking the owner. The barcode scanner needs no camera permission; keep it that way.
- Never print or commit the signing phrase or key.
