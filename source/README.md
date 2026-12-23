# Dingus: source code

Dingus (called Vasek until December 2026) is a personal all-in-one planner: tasks and calendar, habits, focus timer, money, shopping, gym and sleep with alarms.
It runs as a website (GitHub Pages, https://swaggage.github.io/vasek/) and as an Android app that loads the same website.

## Where things are

| Folder | What it is |
| --- | --- |
| `source/DESIGN.md` | The design rules: what each colour, shape and heading means, and how loading, empty, error and permission states look. Read it before changing how anything looks. |
| `source/src/` | The app itself. `core.js` (dates and the text parser, English and Russian), `app.js` (tasks, calendar, focus, settings), `life.js` (money, shopping, gym, older sleep parts), `home.js` (Home, search, insights, weekly review, companion), `plus.js` (bottom bar, Review, tags, countdowns, planning warning, weekly habits, morning summary), `plus2.js` (money, shopping and gym upgrades, widget, card payments), `cal.js` (Google Calendar / uni timetable from .ics links), `sleep2.js` (sleep day, debt, log, alarm melody), `ru.js` (Russian menus, pop-ups and notifications), `delight.js` (the Day Arc and energy forecast, tick bursts, the day-complete moment, tab slides, the bottom bar's sliding highlight, haptics), `delight2.js` (sounds, hold-to-tick, rolling numbers, wavy progress and the shape loader, the sky tint, liquid glass), `delight3.js` (Day list and pinch, colours and emoji, range charts, Day Arc widget data), `look.js` (the companion's loading, empty and couldn't-load messages, titles that always fit, Home's timetable (the day in order, the lion at now, the cat at lights out)), `sleep.js` (sleep, alarms, reminders; it starts the app, so it is joined last), `style.css`, `look.css` (the December 2026 look; joined after `style.css`, so it has the last word), `body.html` |
| `source/pwa_src/` | Extra files for the website: service worker, sign-in shell, icons, install screenshots |
| `source/assets/` | Lion and focus images |
| `source/build_pwa.py` | Builds the website into `source/pwa/`. Copy everything in `source/pwa/` to the repo root to publish it |
| `source/build.py` | Builds one test page, `source/dist/index.html`, used by the tests |
| `source/test/` | Browser tests (Python + Playwright) with a fake Firebase in `test/fakefb/`, plus `parse.test.js` for the parser |
| `android-app/` | The Android app (Capacitor 8): Java in `native/`, the alarm screen in `www/ring.html`, resources in `res/`, scripts in `scripts/` |
| `.github/workflows/android.yml` | Builds the phone app on every change to `android-app/`, publishes it as the latest release (vasek.apk), then tests it on an Android emulator and saves the report to the `app-check` branch |

## Build, test, publish

```
cd source
python3 build.py && python3 build_pwa.py
node test/parse.test.js
for t in run views compact audit focus2 v3 routines p2b life pwa_test pwa_life home sleep handoff russian plus; do python3 test/$t.py; done
cp -a pwa/. ../          # then commit and push: GitHub Pages updates in about a minute
```

`p2` in `test/` has failed since before December 2026 (it looks for a habits button that moved), so it is left out of the list above.

The JavaScript files are joined in the order listed in `build.py`, inside one block: `app` first, `ru` before the later files, `look` near the end and `sleep` last.
Function declarations become global (tests can call them); `const` and `let` do not.

## Data (Firestore, under `data/users/<uid>/`)

`planner` (settings, tasks, habits), `me` (days: energy, tags; weeks: goals; cd: countdowns), `money` (balance, next payment,
subscriptions, goals; spending in `money/months/<yyyy-mm>`), `shop` (items, hist, cards, usual), `gym` (plans, custom exercises;
workouts in `gym/months/<yyyy-mm>`), `sleep` (alarms, nights), `focuslog`, `ext` (other calendars and their events).

## The phone app

- Loads the website, so most changes need no reinstall. Changes to `android-app/` (alarms, widget, card payments, calendar
  downloads, alarm sound) need a new APK: https://github.com/swaggage/vasek/releases/latest/download/vasek.apk
- Native plugin `VasekAlarm` (Java): alarms, ring screen, reminders, keep-awake, fetchText (calendar .ics), widget, card
  payments from bank notifications (opt-in).
- The APK is signed with a key made from a phrase kept in a private draft release (tag `vasek-signing-key`), so updates install
  over the old app and keep its data.

## House rules for changes

- The owner is a UK student with no coding experience: explain in plain English, never ask them to run commands or edit code,
  give exact taps and clicks.
- UK formats: 24-hour time, DD/MM dates, weeks start on Monday.
- No guilt-red styling for overdue things. Don't add features nobody asked for.
- Turned down earlier: voice add, forgiving streaks, focus intentions, an inbox, a mood/energy check-in, meal planning,
  shared costs, flashcards.
