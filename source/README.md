# Dingus: source code

Dingus (called Vasek until December 2026) is a personal all-in-one planner: tasks and calendar, habits, focus timer, money, shopping, gym and sleep with alarms.
It runs as a website (GitHub Pages, https://swaggage.github.io/vasek/) and as an Android app that loads the same website.

New here? Start with `CLAUDE.md`, then `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md` and `docs/THREAT_MODEL.md` in the repo root.

## Where things are

| Folder | What it is |
| --- | --- |
| `source/src/` | The app itself. `core.js` (dates and the text parser, English and Russian), `app.js` (tasks, calendar, focus, settings), `life.js` (money, shopping, gym, older sleep parts), `savanna.js` and `savanna.css` (the Paper savanna look), `home.js` (Home, search, insights, weekly review, companion), `plus.js` (bottom bar, Review, tags, countdowns, planning warning, weekly habits, morning summary), `plus2.js` (money, shopping and gym upgrades, widget, card payments), `cal.js` (Google Calendar / uni timetable from .ics links), `sleep2.js` (sleep day, debt, log, alarm melody), `ru.js` (Russian menus, pop-ups and notifications), `dial.js` (the Day Dial on Home and Sleep, sunrise and sunset, the bedside clock), `lock.js` (Money: encryption, recovery code, fingerprint lock), `bills.js` (subscriptions typed as tasks, and bills in the calendar), `statement.js` (importing a bank statement), `ready.js` (morning readiness, the lion’s mane), `evening.js` (the evening check: tomorrow’s alarm, when to leave, paying back sleep), `nightsky.js` (the night sky on Sleep), `scarf.js` (Saint Gerald’s scarf in Review), `postcard.js` (the weekly postcard), `mixer.js` (the Focus desk’s four sounds), `xray.js` (the button on Home that pulls the landscape’s layers apart), `datebox.js` (every date and time box), `runway.js` (study time for an exam, and the lion’s trail), `body.js` (the gym recovery map), `swap.js` (swapping an exercise in a workout), `river.js` (the money river), `afford.js` (Can I afford it?: planned buys), `pricerise.js` (bills that went up), `scan.js` (food barcodes), `outfit.js` (weather rules and what to wear, no screen), `weather.js` (the weather card), `drafts-core.js` (what may become a draft: cleaning, refusing codes, finding the date), `drafts.js` (the draft inbox), `steps.js` (steps), `vendor/chrono.js` (the date reader, see `vendor/README.md`), `delight.js` (the energy forecast, tick bursts, the day-complete moment, tab slides, the bottom bar's sliding highlight, haptics), `delight2.js` (sounds, hold-to-tick, rolling numbers, wavy progress and the shape loader, the sky tint, liquid glass), `delight3.js` (Day list and pinch, colours and emoji, range charts, Day Arc widget data), `phoneplus.js` (extras on the phone: honest focus, the short-video counter, what's playing in Spotify), `spotify.js` (Spotify’s web service: signing in, asking, the optional saved copy), `music.js` (the Music card and its screen), `sheet.js` (panels that slide away and can be pulled down), `sleep.js` (sleep, alarms, reminders; it starts the app, so it is joined last), `style.css`, `body.html` Also `remind.js` (tasks, events and habits kept apart, reminders, overdue review, reminder check), `backup.js` (full backup and the copies kept on the device), `stop.js` (how alarms stop) |
| `source/pwa_src/` | Extra files for the website: service worker, sign-in shell, icons, install screenshots |
| `source/demo_src/` | Demo mode, built into a file of its own, `demo.js`, that is only fetched for `?demo=`: `isolate.js` (the wall), `seed.js` (the made-up life), `start.js` (opening it, and the bar). See Demo mode below |
| `source/assets/` | Lion and focus images |
| `source/build_pwa.py` | Builds the website into `source/pwa/`. Copy everything in `source/pwa/` to the repo root to publish it |
| `source/parts.py` | The order the app’s files are joined in, used by both builds. Add a new file here |
| `source/build.py` | Builds one test page, `source/dist/index.html`, used by the tests |
| `source/test/` | Browser tests (Python + Playwright) with a fake Firebase in `test/fakefb/`, plus tests that need only Node: `parse.test.js` for the parser, `drafts.test.js`, `outfit.test.js` and `gmail.test.js` |
| `android-app/` | The Android app (Capacitor 8, Android 8 or newer): code in `native/`, the alarm screen in `www/ring.html`, resources in `res/`, scripts in `scripts/`, tests that need only Java in `test/` and `tests/`. The step counter's files are Kotlin (`.kt`), the rest is Java |
| `docs/gmail-drafts/` | A Google Apps Script the owner can set up by hand, and its guide. Not connected to anything here |
| `.github/workflows/android.yml` | Builds the phone app when its own files in `android-app/` change (not tests, notes or `smoke.py`) and publishes it as the latest release (vasek.apk). Started by hand, it tests it on an Android emulator and saves the report to the `app-check` branch |

## Build, test, publish

```
cd source
python3 build.py && python3 build_pwa.py
node test/parse.test.js
TZ=Europe/London node test/drafts.test.js && node test/outfit.test.js && node test/gmail.test.js && node test/hobby.test.js && node test/demo.test.js
for p in real signin phone laptop; do python3 test/demo.py $p; done   # demo mode
for p in inbox looks share native weather days steps; do python3 test/drafts.py $p; done
(cd .. && javac -d /tmp/mr android-app/native/MailRules.java android-app/tests/MailRulesTest.java && java -cp /tmp/mr com.vasek.app.MailRulesTest)
for t in run views compact audit focus2 v3 routines p2b life pwa_test pwa_life home sleep handoff russian plus quiet remind backup stop phone dial lock bills statement ready body river scan motion worst evening swap afford pricerise runway scarf datebox savanna offline dst oddfiles risebounds lockround newscreens phoneplus phonedays phonegaps reliable hobby music keep keys flaky craft; do python3 test/$t.py; done
python3 test/sync-lab/two_devices.py   # two devices and the real database code; needs a small set-up, written at the top of the file
python3 ../android-app/test/run.py   # the phone app's own arithmetic
cp -a pwa/. ../          # then commit and push: GitHub Pages updates in about a minute
```

The JavaScript files are joined inside one block, in the order in `parts.py`. `test/kit.py` is what the newer tests share.
Function declarations become global (tests can call them); `const` and `let` do not.

From the audit after pull request 25 (`docs/qa/post-pr25-audit.md`): `dst.py` (the clocks going forward and back), `oddfiles.py` (awkward
statement files), `risebounds.py` (a penny either side of every price-rise limit), `lockround.py` (Money sealed, saved, damaged and put
back; no sum on screen while locked) and `newscreens.py` (the eight features of pull requests 18 to 25, with every button pressed).
A day is 23 or 25 hours long when the clocks change: make a moment with `atMin(day, minutes)`, never by adding 86,400,000.
`reliable.py` checks every website fix from `docs/qa/reliability-bugs.md`; give it part names to run only some: `saving focus damaged phone bank
cals gym small_ website`.
`keys.py` is the keyboard: names of every pop-up, Tab staying inside, focus kept across redraws, "Go back" for every form, on both sizes and in both languages.
`run`, `views`, `compact`, `audit`, `focus2`, `v3`, `routines`, `p2b`, `life`, `pwa_test`, `pwa_life`, `home`, `handoff`, `russian` and
`plus` only print what they see: they end well even if something is wrong, so read what they say.

## Data (Firestore, under `data/users/<uid>/`)

The database rules live in the Firebase console (Databases and storage, Firestore, Rules), not here. Checked on 24/12/2026: only
the signed-in owner can read or write `data/users/<uid>/**`, and everything else is refused. So new data must stay under that path.

`planner` (settings, tasks, habits), `me` (days: energy, tags; weeks: goals; cd: countdowns), `money` (balance, next payment,
subscriptions, goals; spending in `money/months/<yyyy-mm>`), `shop` (items, hist, cards, usual), `gym` (plans, custom exercises;
workouts in `gym/months/<yyyy-mm>`), `inbox` (and `inbox/items`), `steps/days`, `sleep` (alarms, nights), `focuslog`, `ext` (other calendars and their events), `food` (and `food/months`), `phone/months`, `hobby` (and `hobby/months`).

- `gym.live` is the workout in progress as it started; `live.st[key][set]` holds each set changed since, so two devices can tick at once. `gym.gone`
  `{ id, u }` is the workout that was discarded last, and how new that copy was. Use `saveLive()`, never write them directly.
- `planner/tasks`: `kind: 'event'` is an event (it can't be ticked off or overdue); `nq: 'ring' | 'wake'` is the answer for a reminder
  that falls in your sleep hours. `planner/habits`: `days: [1..7]` for a habit on chosen days.
- `settings`: `remDay` ('09:00', or 'off') is when things with no time remind you; `hkeep` marks habits already sorted out;
  `sleep.stop`, `sleep.stopWe`, `sleep.chal`, `sleep.chalLvl` are how alarms stop. An alarm's own `stop` wins over them.
  `sleep.town` is the town for sunrise and sunset (only its name is kept; the list is `TOWNS` in `dial.js`).
- Money can be encrypted (`lock.js`, off until the owner sets it up). Then `money` and its months hold `lock` and `e` instead of
  the readable fields: every entry sealed by itself with AES-256-GCM, under a random key that lives in the browser store
  `dingus-lock` on each device. The 16-character recovery code opens a wrapped copy of that key; the code itself is saved nowhere.
  - Never write to `LS.money` or `LS.months` directly: use `saveMoney`, `putTx`, `dropTx` (or `moneyPut`, `txPut`). `S.money` and
    `S.mtx` are always the opened version, filled by `vlTake`. A new field in `money` must be added to `PLAINK`, `vlRead`, `sealAll` and `moneyPut`.
  - `vlRewrite` changes the whole layout in one Firestore transaction (`db.atomic` in `shell.js`): sealing it, a new code, turning it
    off, starting empty, and sealing readable entries that turn up later. It opens and compares what it made before saving.
  - `mHid()` is true while Money is locked or this device has no key. `gbp()` then shows £•••, so use it for anything from Money;
    `gbpX()` is for other prices. Notifications leave amounts out when the lock is on (`mlPriv()`).
- Try-outs (`lab.js`) are three features that stay off until `settings.lab.exp`, `.tp` or `.srs` is true. While off they must show, ask for and save nothing
  (`test/lab.py off`). How each works, and what hasn't been tried for real: `docs/experiments-transit-fsrs.md`.
  - Experiments (`exper.js`) are `me.exp`; the sums are in `exper-core.js`. Don't show a result early, and don't judge more than one number.
  - Live transit (`transit.js`, rules in `transit-core.js`): linked stops are in `settings.lab.stops`, but **keys stay in `localStorage` (`vasek.tp`)** and must never reach the account, a backup, a message or a log. An address can hold a key, so never show or log one.
  - Questions for an exam (`recall.js`) are `recall/decks/<countdown id>`, timed by `fsrs.js` (FSRS-6, checked against `ts-fsrs` 5.4.2).
  - Tests: `for t in fsrs exper transit weather-edge gmail-dry; do node test/$t.test.js; done` and `for p in off exp tp srs bad; do python3 test/lab.py $p; done`
- A bill is one entry in `money.subs`; the calendar draws it from there (`billsOn(day)`), so nothing has to be kept in step.
  Optional fields: `warn` (days before, -1 off), `cur` and `cp` (price in euros or dollars; `p` is always pence).
  `billLike(text)` decides whether typed text is a bill: 2 asks straight away, 1 only offers it.
- A bank statement (`statement.js`) is read on the device and never saved. An entry it added has `rv` (a fingerprint of the line, so
  the same line is never added twice), `im` (which import) and `sp` (the bill date it paid); one that was already there gets `rv` and
  `rm` (the import that matched it). Undo works from `im` and `rm`, so keep these when an entry is rebuilt. A fingerprint is a hash of
  the date, amount and name: it must never be used as an entry's id, because ids stay readable when Money is encrypted.
- Morning readiness (`ready.js`) is worked out from `sleep.nights` each time and never saved. Only the answers to its offers are:
  `me.days[day].rd` = `{ gym, focus, task }`, 1 for yes and -1 for no. It never changes anything without a yes.
- The evening check (`evening.js`) works tomorrow out each time from the calendar, the alarms and the sleep log. It keeps only what
  you told it: `settings.trips` = `{ prep, m }` (minutes to get ready; travel minutes by `p:place`, `c:calendar` or `t:title`),
  `sleep.pay` = `{ d, n, m }` (lights out `m` minutes earlier for `n` evenings from `d`; `sleepTimes()` applies it, so everything
  that shows lights out agrees), `me.days[day].ev` for a no, and `me.days[day].lv` for a reminder to leave. An earlier alarm for one
  day skips the repeating one once and adds a one-off. A new top-level field in `sleep` must be read in `sleepConnect`.
- A countdown with hours on it (`runway.js`) is a runway: `me.cd[id]` also has `h` and `max` (minutes), `len` and `from`. Its study sessions
  are ordinary tasks with `rw` = the countdown's id, so everything that lists tasks shows them; only the "left over" lists skip them,
  because the countdown card looks after missed ones. Done and planned hours are always counted from those tasks. `rwPlace` finds the
  time. Nothing is moved without a tap.
- Dates and times are always DD/MM/YYYY and 24-hour. The browser's own date box follows the browser's language, so use `dateBox()` and
  `timeBox()` (`datebox.js`), never `type="date"` or `type="time"` by hand. The value is still read by id as `2027-02-08` and `07:30`.
- Saint Gerald's scarf (`scarf.js`; Saint Gerald is the cat, Dingus is the lion) draws the last 14 days from what's already saved. `focuslog.at` = `{ session id: when it started }`,
  kept for 35 days, is only for it: `focuslog.days` holds just the minutes.
- The weekly postcard (`postcard.js`) is drawn from what's already loaded and stores nothing. While "Hide money" is on, which it is each time it opens,
  the amount is never given to the canvas. The song comes only from the owner's own history (`hbMusic()`), never from `spotify.js`. It uses a font only if its letters
  have already arrived (`wpcFont`), because asking a canvas for others would go out to the internet. The phone app can't save pictures (`saveFile` takes text), so there it says so.
- The Focus desk (`mixer.js`) has its own sound engine, made by the tap on Play and put to sleep whenever nothing plays. Don't join it to `audio()`: putting that one to
  sleep would hold up the timer's bell. It reads the timer and never changes it. The mix is in `localStorage` (`vasek.desk`), and it's always off when Dingus opens.
- The night sky (`nightsky.js`) draws the last 28 nights from `sleep.nights` and stores nothing.
- The recovery map (`body.js`) is worked out from saved workouts and never stored. A new exercise in `EXL` needs a line in `EXM`
  (what it's for, what helps); without one it counts for its whole group.
- Swapping an exercise (`swap.js`) keeps its place and the number of sets left; ticked sets stay with the old one. Similar means it
  shares a main muscle in `EXM`, and `bodyState()` puts the freshest first. Only "from now on" touches `gym.plans`.
- The money river (`river.js`) draws the picture, the list and the totals from one array, `riverData().L`. Keep it that way, so they
  can't disagree. Everyday spending is never put into those figures, because it would be a guess.
- A planned buy (`afford.js`) is `money.buys[id]` = `{ n, p, d, at }`. `safe()` takes it off like a bill when its day is before money
  comes in, and the river draws it dashed. The payment that settles it has `pb: 1`, so it doesn't count against today's amount too.
- Price rises (`pricerise.js`) are found each time from logged, captured and imported payments. The limits are in `RISE`: at least 50p
  and 5% more, within a few days of a due date. A no is `np` (the price it was about) on the bill. "Update" also removes the payment Dingus
  had added for that date at the old price, so it isn't counted twice.
- A barcode (`scan.js`) is looked up in `food.codes` first, then in Open Food Facts, then copied from the pack by the owner. `codes`
  keeps every barcode that was used, so it works offline and corrected numbers (`own`) win. A food's `bc` is its barcode, `ml: true`
  means its numbers are per 100 ml. Open Food Facts allows 15 product lookups a minute; version 2 of its API is being retired, so
  `scFetch` asks version 3.6 when 2 has no answer and `offNums` reads both shapes.
- Weather (`weather.js`, rules in `outfit.js`) comes from Open-Meteo, free for personal use, and its name has to stay on the card
  (CC BY 4.0). Never more than 10 kinds of number in one request; `ukmo_seamless` inside the UK, their own mix elsewhere, always in the
  place's own time. An answer counts as fresh for 45 minutes and is shown, with its age, for up to a day when offline. Coordinates are
  rounded to about 1 km. UK rain times are given by the hour only: the 15-minute numbers there are worked out from the hourly ones.
  The place is the Day Dial's town, or one of `settings.wx.saved`. "Where I am" is asked for only on a tap. In the phone app it comes from
  `PlacePlugin.java`: Android's rough location only, rounded to about a kilometre before the page sees it. While the weather is on screen it's
  looked up again after 45 minutes, without ever showing Android's question. If that fails, it's the Day Dial's town until it works. It's kept on the device (`vasek.wx`), never synced.
- The draft inbox (`drafts.js`) is `inbox/items/<key>` = `{ t, x, f, u, s, d, st, du, k, at }`: title, short text, sender, link, source,
  date, start, minutes, kind, when. `<key>` is a hash of the sender and words, so the same thing never comes twice, and `inbox.gone`
  remembers dismissed ones. Rules that must stay:
  - Everything in it came from outside. It's only ever drawn as text (`esc()`), a link is shown but never opened, and nothing reaches
    the calendar without a tap on Confirm.
  - Anything about codes, passwords, sign-in links or PINs is refused before it's saved. The list is `DENY` in `drafts-core.js`, with a copy in
    `MailRules.java` and another in the Gmail script. Change all three; `test/deny-vectors.json` is what all three are tested with.
  - Drafts are left out of backups on purpose. "Delete all drafts" really deletes them, with a few seconds to undo.
- Music, hobbies and the laptop (`hobby-core.js`, `hobby.js`, `laptop.js`, `spotify.js`; guide: `docs/integrations-wave2.md`) are all off until
  switched on in `settings.hob` (or, for ActivityWatch and Spotify's web service, in this browser). `hobby` = `{ s: { source: { at, from, to, u } },
  life }` and `hobby/months/<yyyy-mm>` = one packed text for each source: read and write them with `HB.unpack` and `HB.join`. They're drawn by
  `hbCard`, `mscCard` and `awCard` (Review), `hobbyInsights` (Patterns), `awFocusHTML` (Focus) and `hobbySetHTML` (Settings).
  Never count what `spotify.js` brings in, and never put it in the account, a backup or `hbMusic()`: Spotify's rules forbid it.
- The Music card (`music.js`; asking and signing in are in `spotify.js`) shows only when `dingus.sp.on` is true in that browser or phone. The lists
  live only while the page is open. One copy of the last ones is kept in `localStorage` (`dingus.sp.last`, tied to the account, `HB.spSnap` checks it on
  the way back) only if `keep` is on. The owner decided on 25/12/2026 that it's off by default, because Spotify's terms allow only short-lived copies:
  once Premium ends the card shows the owner's own history file. Don't add a history of answers.
  It asks only when a screen with music is drawn within a minute of a touch: recent songs every 5 minutes at most, top tracks every 6 hours. Never add a timer.
  `swIssue()` says what's in the way. Covers stay whole with nothing on top, and every Spotify song keeps its link.
- Phone time (`extra.js`) is `phone/months/<yyyy-mm>.d[day]`. `phoneTime` on the phone names only today's apps, so `phonePast()` asks `focusApps` for each
  of the 6 days before, once, and saves the list as `a` (`{ n, m }`, name and minutes) with `af: 1` (it covers the whole day). That call only answers while Honest focus is on, so without
  it a past day offers a button that switches it on. An answer much smaller than the saved list is ignored: Android had started to forget. `test/phonedays.py`.
- Steps are `steps/days/<yyyy-mm-dd>` = `{ date, count, source, updatedAt }`. Only the last 7 days are read, with no timer. Only a
  phone app with the step counter writes them. See "Steps" below.
- Backups: version 2 holds every document under `docs`. A new document or collection must be added to `BK` in `backup.js`.
- Take `copyKeep('before')` before anything that changes old data in bulk.

## The phone app

- Loads the website, so most changes need no reinstall. Changes to `android-app/` (alarms, widget, card payments, calendar
  downloads, alarm sound) need a new APK: https://github.com/swaggage/vasek/releases/latest/download/vasek.apk
- Native plugin `VasekAlarm` (Java): alarms, ring screen, reminders, keep-awake, fetchText (calendar .ics), widget, card
  payments from bank notifications (opt-in, encrypted in `BankStore.java`), the gym rest alert, saving files to Downloads, the
  fingerprint question (`unlock`), a blank recent-apps view (`setPrivate`) and the barcode scanner (`scanCode`, in `FoodScan.java`:
  Google's own scanner, so there's no camera permission and none should be added).
- `BankListener.java` is the only notification listener, and there must never be a second. It passes Outlook and Gmail to `MailCapture.java`
  when the owner has switched them on. `MailRules.java` decides (no summaries, ongoing or hidden notifications, no codes) and keeps the
  sender, the subject, up to 240 letters of preview and a key; `DraftStore.java` holds them encrypted until the page takes them.
  Plugin `DingusDrafts` also hands over text shared to Dingus (`ShareIn.java`) and offers the "Add to Dingus" tile.
- Extras on the phone (`Extras.java`, `phoneplus.js`), new in build 26 and all off until switched on. Try them with `android-app/test/BUILD-26.md`.
  The switches and counts live on the phone, never in the account. The arithmetic is in `FocusUse`, `ShortScroll` and `SpotifyNow`,
  which must stay free of Android imports so that `android-app/test/run.py` can test them.
  - `ScrollCounter` must never read text or the screen: `canRetrieveWindowContent` stays false. The test checks this.
  - A focus session keeps `began` and `end` (its real start and end) and `gaps` (its pauses), because `startedAt` moves on resume.
- The shortcuts behind a long press on the icon are chosen in Settings and kept on the phone (`IconShortcuts.java`, `IconPicks.java`). All are
  dynamic: don't add a `shortcuts.xml` again, because some launchers show only two of each kind when they're mixed.
- An older phone app loads the new website too, and never answers a call it doesn't know. `natHas('name')` says whether this
  phone app has it; `nat()` checks by itself and fails straight away.
- The APK is signed with a key made from a phrase kept in a private draft release (tag `vasek-signing-key`), so updates install
  over the old app and keep its data.

## Steps

- Android counts by itself with its low-power step sensor once an app may read steps (Android 14 with SDK extension 20). Older phones only
  show steps that another app, such as Samsung Health, saves to Health Connect. Dingus runs no service for it.
- `Steps.kt` asks Health Connect for daily totals: `aggregate()` with `StepsRecord.COUNT_TOTAL`, never filtered by which app counted, because
  since June 2026 the phone's own steps carry a made-up app name. The change list is asked first, so an hour without steps costs almost nothing.
- Two switches, both off to begin with (on the Steps page and in Settings). **Count my steps**: the last 7 days are read when Dingus opens or comes
  back, and once an hour by `StepsWorker` (WorkManager). **Update while Dingus is closed**: after that hourly look, `StepsCloud.java` also saves changed
  days to `steps/days/<date>`, the same document the page writes, so sending twice changes nothing.
- The second one needs a sign-in without the page. The page hands over its Firebase refresh token (`VASEK_HOST.signin()`), and `StepsAccount.java` keeps it
  sealed with a Keystore key. It's thrown away when the switch goes off, on signing out, and when Google says it no longer works.
- `StepsPrivacyActivity` says what happens to your steps. Android 16 takes the permission away from an app without it. If what Dingus does with
  steps changes, change `res/values*/steps.xml` too. `android-app/test/run.py` checks that the manifest entries are there.
- Libraries, in `patch_android.py`: `connect-client` 1.1.0, `work-runtime` 2.10.5, coroutines 1.10.2 and Kotlin 2.3.0, whose supported
  range ends at exactly the Android Gradle plugin Capacitor uses (8.13.0). Health Connect needs Android 8, so `minSdk` is 26.
- Why not `connect-client` 1.2.0-alpha06: it is a test version. What it adds (Android 7, and signature fixes for the separate Health Connect app
  on Android 13 and older) does nothing on Android 14 and newer, where Health Connect is part of the phone. Look again when 1.2.0 is stable.

## Staying quiet when unused

- Repeating work goes through `beat(fn, ms)` in `app.js`, never plain `setInterval`: it stops while Dingus is off screen, unless
  sleep sounds, a focus session or a gym rest timer needs it.
- Only `wakeSync()` keeps the screen on, with one request at a time. Usage apps count screen-on time, so be sparing.
- New endless CSS animations go in the `.calm` rule at the end of `style.css`, so they hold still after a minute without a touch.
- `test/quiet.py` checks all of this, and leaves nine screens alone at 00:00, 06:00, 12:00, 18:00 and 22:00 (`quiet.py hours` for just that).

## How things move

- Curves are tokens at the top of `style.css`: `--eo` (arriving and leaving), `--eio` (moving across), `--ed` (sheets), `--eb` (a playful bounce,
  small moments only). In JavaScript: `EASE`. Anything done many times a day stays under 300 ms; never `ease-in`.
- Move with `transform`, `scale` and `opacity`, never `width`, `left` or `font-size`. Never put a transition on a variable that children inherit.
- A `:hover` rule goes inside `@media (hover:hover) and (pointer:fine)`. "Reduce motion" keeps fades and stops movement.
- `closeSheet()` empties the sheet at once; what slides away is a copy. For anything private, call `sheetGone()` right after it.
- `test/motion.py` checks all of this. `test/worst.py` puts very long names, huge sums, nothing at all and five things at once on every screen;
  add a new screen to its `SCREENS`. `fitText()` shrinks numbers and page titles until they fit (`FIT` in `delight3.js`). The full audit is `docs/research/round2-upgrade-ideas.md`.

## The two looks

- Paper savanna is `savanna.css` (all of it under `html[data-look=savanna]`) and `savanna.js`. `style.css` is the look before, and is what
  both stand on. `settings.look` is `savanna` or `today`; `applyLook()` puts it on the page and keeps a copy in `localStorage`
  (`vasek.look`), so the start-up screen has it before the data arrives. `svOn()` says which is on.
- To style something new, use the variables in `style.css` (`--bg`, `--s1`, `--ink`, `--acc`...). Both looks then fit. Add to `savanna.css` only
  if the shape should differ. Colours change with the page through `data-land` (`day`, `night`, `canyon`), set by `svDress()`.
- `svScene()` draws the landscape on Home, Sleep and Money as one SVG, and draws nothing if anything goes wrong, so the page still opens.
  It is drawn again only when the page is. Nothing in it moves by itself: the layers rise the first time you see each landscape after opening the app (`SVSEEN`), and not with "Reduce motion".
- The layers button (`xray.js`) works on copies of the picture's own groups (`.pp`), made when it's pressed and removed afterwards, so nothing 3D exists while it's off.
  `svHome()` keeps the button's corner free of flags.
- Shadows are wide faint lines, not filters, because a large filter is slow on a phone.
- The money pictures only show numbers from `safe()`. They never work one out.
- `test/savanna.py` checks both looks, every page at 360, 390 and 1366 px in both languages, that text is easy to read, and that nothing keeps moving.

## Demo mode

Settings, Try demo (without signing out), or Try demo on the sign-in screen. It's the real app on made-up data, on a page of its own:

- The address gets `?demo=<number>`. `index.html` then loads `demo.js` **instead of** `shell.js`, so Firebase and the sign-in never start. A normal
  start never asks for `demo.js`; the offline part doesn't keep it either, so the demo needs a connection.
- `isolate.js` goes first. On that page `localStorage` and `sessionStorage` are lists in memory, IndexedDB, caches, the service worker and
  the phone app aren't there, and nothing can be sent anywhere (`fetch` is answered from made-up data, and a page rule blocks the rest). If any part of the wall can't go up, the real app opens instead.
- `seed.js` makes 180 days ending today from the number, in the language you're using. It covers what `test/seed-180d/generate.py` covers, but tidy
  and with invented names. A new part of Dingus goes into both: `test/demo.test.js` fails when it's only in the first.
- Refresh brings the same life back. Shuffle is another number. Exit opens the plain address. Look, colours and language chosen in the demo are kept in the address only.
- The app's side is `src/demo.js`. `inDemo()` is for things that would lead out of the page, such as Spotify's sign-in. A new way out needs the same guard.
- `test/demo.py` compares this browser's storage and the stand-in database before, during and after, to the letter.

## House rules for changes

- The owner is a UK student with no coding experience: explain in plain English, never ask them to run commands or edit code,
  give exact taps and clicks.
- UK formats: 24-hour time, DD/MM dates, weeks start on Monday.
- No guilt-red styling for overdue things. Don't add features nobody asked for.
- Turned down earlier: voice add, forgiving streaks, focus intentions, an inbox, a mood/energy check-in, meal planning,
  shared costs, flashcards.
