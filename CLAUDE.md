# Dingus

A private all-in-one life app (tasks, calendar, habits, focus, sleep and alarms, gym, food, money, shopping) for one person, used
on a Samsung phone and a Windows laptop. It was called Vasek: keep "vasek" in the web address, download link and internals.

## Read first

- [`source/README.md`](source/README.md): folders, data fields, quiet and motion rules. Read before changing anything.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): how the parts fit, start-up, offline, publishing.
- [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md): Firestore paths, rules, Money encryption.
- [`docs/THREAT_MODEL.md`](docs/THREAT_MODEL.md): what is protected and the known gaps.
- [`docs/qa/reliability-bugs.md`](docs/qa/reliability-bugs.md): known bugs, and which are fixed. Check here before hunting.
- `.claude/rules/`: extra rules that load for the folder you are in.

## The owner

- Doesn't code. Use plain English, never ask them to run commands, and give exact taps and clicks.
- UK dates (DD/MM/YYYY), 24-hour time, £, weeks start on Monday.
- Always say whether a change updates by itself or needs a new phone build.
- Don't suggest: voice add, inbox, mood check-in, forgiving streaks, focus intentions, flashcards, linking a bank.
- Ask before adding anything that costs money, needs a heavy package, or changes the look.

## Don't

- **Don't start a phone build** unless the owner says so. A push to `main` that touches `android-app/**` builds and releases one,
  except its tests, `.md` files and `scripts/smoke.py`.
- Don't edit the files at the repo root (`app.js`, `shell.js`, `sw.js`, `index.html`, pictures). They are build output.
- Don't write to `LS.money` or `LS.months` directly.
- Don't ask for the Money recovery code or a real bank statement.
- Don't put personal data, keys or codes in this repo. It is public.
- Don't store anything outside `data/users/<uid>/`; the database refuses it.

## Where to change things

| To change | Go to |
| --- | --- |
| Tasks, calendar, focus, settings, start-up | `source/src/app.js` |
| Dates and understanding typed text | `source/src/core.js` |
| Money, shopping, gym | `life.js`, `plus2.js`, `lock.js`, `bills.js`, `statement.js` in `source/src/` |
| Home, search, companion | `source/src/home.js` |
| Sleep, alarms, reminders | `sleep.js`, `sleep2.js`, `stop.js`, `remind.js`, `dial.js` in `source/src/` |
| Food and barcodes | `source/src/food.js`, `source/src/scan.js` |
| Russian | `source/src/ru.js`, or `T2('English', 'Русский')` next to the text |
| Look | `source/src/savanna.css` and `savanna.js` (Paper savanna), `source/src/style.css` (shared, and the look before) |
| Sign-in and database wrapper | `source/pwa_src/shell.js` |
| Demo mode (`?demo=`) | `source/demo_src/`, `source/src/demo.js`; a new kind of data goes into `demo_src/seed.js` too |
| Offline | `source/pwa_src/sw.js` |
| Phone app | `android-app/native/` |

A new file in `source/src/` must be added to `source/parts.py`. `sleep.js` stays last, because it starts the app.

## Build and test

```
cd source
python3 build.py && python3 build_pwa.py    # test page, then website
node test/parse.test.js                     # understanding typed text
python3 test/home.py                        # one browser test; the full list is in source/README.md
```

- Tests need Python Playwright, matching the installed browser. If `import playwright` fails in a cloud session:
  `python3 -m venv /tmp/pwenv && /tmp/pwenv/bin/pip install playwright==<version of the installed Node playwright>`, then run with
  `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers /tmp/pwenv/bin/python test/home.py`.
- Always rebuild before testing: tests read `source/dist/` and `source/pwa/`, not `source/src/`.
- Run the tests for what changed once. Don't repeat a passing run when nothing changed.
- `quiet`, `motion`, `pwa_test`, `pwa_life` and `offline` measure timing, so run them one at a time. Others can run side by side.
- Some older tests only print what they saw and always finish "successfully", so read their output.
- `p2` is out of date (it looks for a button that moved) and isn't in the list. Ignore it.
- Check every visible change at phone and laptop size, in English and Russian, for overlapping text. `source/test/worst.py` helps.

## Publish

```
cd source && cp -a pwa/. ../
```

Commit the built files with the change, then merge to `main`. The website updates by itself in about a minute, on the phone too.
Work on a branch and open a pull request. Merge only when the owner has said yes.

## Easy to get wrong

- Files are joined into one block. Functions are visible everywhere; `const` and `let` aren't visible outside it, so tests reach only functions.
- A snapshot can say "nothing here" only because the device is offline. Check `notHere(snap)` before treating it as empty.
- A refused write is only heard about later, as a `dingus-refused` event. Use `store.db.settled()` where you must know.
- Listen through `listen()`, never `onSnapshot` directly. Change several things at once with `putTasks` or `txMove`, not one by one.
- `putTask` and `putHabit` save the difference from the copy in `S`, so pass a changed `clone()`, never the object from `S` itself.
- Every write to a task sets `updatedAt`: the other device only listens for open and recently changed tasks (`light()` in `shell.js`).
- In merged documents a deletion is `null`. Read lists through `kept()`.
- New documents go into `BK` in `backup.js`. A new top-level field in `sleep` must be read in `sleepConnect`.
- An older phone app loads the newest website. Check `natHas('name')` first.
- `setAlarms` and `setReminders` replace the whole list on the phone. Never send one before the data has loaded.
