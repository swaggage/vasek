---
paths:
  - "android-app/**"
  - ".github/workflows/android.yml"
---

# Phone app

- **Stop:** merging a change here to `main` builds and releases a new phone app, which the owner must install. Get a clear yes first.
- Batch phone fixes into one build. What is waiting is in `docs/qa/reliability-bugs.md` and `android-app/test/PHONE-GAPS.md`.
- The app loads the live website, and an older app meets a newer website. Add new calls to the plugin and check `natHas('name')` on the web side. Never change what an existing call means.
- `setAlarms` and `setReminders` replace the whole saved list.
- Alarms must ring with Dingus closed, after a restart and without a connection. Test on the emulator with `android-app/scripts/smoke.py`.
- Bank payments are only stored through `BankStore`, encrypted. If that fails, store nothing. Read only the listed bank and wallet apps.
- The step counter is Kotlin. `minSdk` is 26. Library versions and why are under "Steps" in `source/README.md`.
- Before the first unlock after a restart only `AlarmStore`'s early storage can be read. Never put task names, sign-ins or payments there.
- No new permission without asking the owner. The barcode scanner needs no camera permission; keep it that way.
- Never print or commit the signing phrase or key.
