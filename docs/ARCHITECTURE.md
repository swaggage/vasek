# Architecture

How Dingus fits together. Checked against the code on 24/12/2026. Field-level notes and house rules are in
[`source/README.md`](../source/README.md); stored data is in [`DATA_MODEL.md`](DATA_MODEL.md); risks are in
[`THREAT_MODEL.md`](THREAT_MODEL.md).

## In one picture

```
 Windows laptop (browser)                 Samsung phone (Android app, Capacitor 8)
        |                                   |  loads the same website in a WebView
        v                                   v
 https://swaggage.github.io/vasek/  <-------+        native plugin "VasekAlarm" (Java):
   index.html  page, styles, start screen            alarms, reminders, widgets, card
   shell.js    sign-in, database wrapper             payments, phone time, barcode
   app.js      the whole app                         scanner, fingerprint
   sw.js       offline copies
        |
        v
 Firebase: Google sign-in + Firestore (each person's own data, kept on the device too)
```

There is no server of our own and no framework: plain JavaScript that draws HTML strings.

## Parts

| Part | Where | Job |
| --- | --- | --- |
| App | `source/src/*.js`, `style.css`, `body.html` | Everything you see. Joined into one block in the order in `source/parts.py` |
| Shell | `source/pwa_src/shell.js` | Signs in, wraps Firestore as `window.claude.use('db')`, then adds `app.js` to the page |
| Demo mode | `source/demo_src/` | `demo.js`, loaded instead of `shell.js` for `?demo=<number>`: hides real storage, network and phone, makes 180 days in memory, then adds `app.js`. [How it works](../source/README.md#demo-mode) |
| Service worker | `source/pwa_src/sw.js` | Offline copies of the page, code, fonts and Firebase files |
| Phone app | `android-app/native/` | What a website can't do. Java, and Kotlin for steps. Called through `nat('name', …)` in `sleep.js`; the draft inbox, steps and location have plugins of their own |
| Alarm screen | `android-app/www/ring.html` | Bundled in the phone app, so it works without a connection |
| Test page | `source/build.py`, `source/test/` | One page with a stand-in database; browser tests in Python and Playwright |
| Phone build | `.github/workflows/android.yml` | Builds, signs and releases the APK. Started by hand, it tries it on an emulator |

Published files (`index.html`, `app.js`, `shell.js`, `sw.js`, the manifest and pictures at the repo root) are build output. Never edit them by hand.

## Starting up

1. `index.html` shows the start screen and loads `shell.js`, which imports Firebase 10.14.1 from `www.gstatic.com`.
2. Signed in: `start(user)` sets `window.VASEK_HOST` and `window.claude`, then adds `app.js?v=<version>`.
   Not signed in: a Google button. In the phone app sign-in happens in Chrome and comes back through a `vasek://signin` link
   that has to carry back the one-time number the app sent out.
3. `app.js` runs top to bottom. The last file, `sleep.js`, calls `startApp()`: it draws once, then `connect()` starts the
   database listeners, then the phone hooks and the weekly safety copy.
4. Each listener fills `S` (the one state object) and calls `scheduleRender()`, which redraws at most once a frame. They all go
   through `listen()`: if one is cut off, the page says it isn't up to date and that one tries again after 5 seconds, then less often.
   `notHere(s)` means "offline and never seen here", which is not the same as empty.

## Drawing and clicks

- `render()` rebuilds `#main` from `S.view` (`home`, `day`, `week`, `month`, `year`, `focus`, `life`); `renderSheet()` draws the pop-up.
- Clicks go through one listener that reads `data-act` and hands it to each part's `switch`. No handlers are attached to single buttons.
- If a page can't be drawn, `render()` shows "This page couldn't be shown" with Reload and Export, and the other pages keep working.
  The last few mistakes are kept on the device (`vasek.oops`) and go into an export. Records are put right as they are read (`tidyTask`).
- Anything a person typed goes through `esc()` before it becomes HTML.
- `ru.js` translates the finished page; newer parts use `T2('English', 'Русский')`.
- Function declarations are visible to every file and to tests. `const` and `let` are only visible inside the block.
- Repeating work uses `beat()`, and only `wakeSync()` keeps the screen on.

## Saving

`queue(key, fn)` in `app.js` runs writes for one thing in order. Only what changed is written, so two devices don't undo each other:
tasks and habits through `saveDiff`, settings through `saveSettings`, the life areas through `mergeTo` (`life.js`). Only something
new, a routine or the running focus session is written whole. Payments moved between months (`txMove`), and new
or deleted tasks in `putTasks`, go in one `db.batch`; tasks that only changed are saved one by one, because a batch is refused whole if one of them
was deleted elsewhere. A form saves only what was changed since it opened (`shWas()` in `sheet.js`). Firestore puts a write in the device's own copy at
once and sends it when there is a connection, so nothing waits. The other device hears about it through its listeners.

Tasks are listened to through `light()` in `shell.js`: the whole list once a week, in between the device's own copy plus two small listeners (still to do,
and changed lately). So every write to a task must set `updatedAt`, or the other device hears about it a week late.

The shell reports a write as done straight away. If the server refuses it later, the page gets a `dingus-refused` event and says so.
`db.settled()` waits for the server's answers, for the few places that must know: importing a backup, and payments logged on the phone.

## Offline and updates

- The version (`YYYYmmddHHMM`) is stamped by `build_pwa.py` into `sw.js`, `shell.js`, `app.js` and the page.
- The page is asked for from the internet first (4 seconds). A new page is only shown once its own `app.js` and `shell.js` are here too (6.5 seconds in all, and each must hold the page's version number, because GitHub ignores what's after the `?`). Until then the whole saved version opens. `sw.js`, `newest()`.
- Files with `?v=` are saved for good. Other files come from the saved copy first and refresh behind the scenes.
- An update is downloaded completely before it replaces the old one. If a file fails, the old version stays. Fonts and Firebase files move across to the new copy. `source/test/offline.py` checks this.
- If the page and code come from different versions, `freshen()` in `app.js` clears the saved copies and reloads once, only with a connection.

## Phone app

- It loads the live website, so web changes arrive by themselves. Changes under `android-app/` need a new APK.
- The website works out alarms and reminders and sends full lists (`setAlarms`, `setReminders`); Java keeps them in
  `AlarmStore` and schedules them with Android, so they ring with Dingus closed. Each list replaces the one before. Reminders go
  21 days ahead, at most 300. `natKeep()` sends a list again if the phone didn't take it, and nothing is sent before the data has loaded.
- What happens while Dingus is closed (alarm stopped, reminder ticked off, payment logged) waits on the phone and is collected by `nativeEvents()` and `bankSync()`.
- Alarms also ring after a restart, before the phone is unlocked. The website can't run then, so `PlainRing.java` draws a simple alarm screen.
- Android may close Dingus while an alarm rings. `AlarmService` therefore keeps an alarm clock (`A_STILL`) set 20 seconds ahead, which starts the ringing again if it died. Stop and Snooze go through `AlarmService.stop()`, which clears it.
- Steps are the one thing the phone app saves to Firestore by itself, once an hour, if the owner switches it on (`StepsWorker.kt`).
- An older phone app meets a newer website, so check `natHas('name')` before using a new call.

## Publishing

- **Website:** build, copy `source/pwa/` to the repo root, merge to `main`. GitHub Pages updates in about a minute.
- **Phone app:** any push to `main` that touches `android-app/**` builds and releases an APK, except its tests, `.md` files and `scripts/smoke.py`. Starting the workflow by hand tries the app on an emulator, and releases it only if that box is ticked.
