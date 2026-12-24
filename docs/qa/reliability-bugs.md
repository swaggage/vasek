# Reliability bugs

**Part A (the website) was fixed on 24/12/2026**, all 26, each with a check in `source/test/reliable.py` (run it after touching saving,
listening, reminders or calendars). The descriptions stay as a record of what went wrong. **Part B (the phone app) is not fixed yet.**

Found on 24/12/2026 by reading the whole repo and trying the worst ones in a test browser. Line numbers are
for the branch this file arrived on, before the fixes.

- **Tried** means it was made to happen in a throwaway test. **Read** means it follows from the code but was not made to happen.
- Order: how likely it is, times how much it hurts. Fix part A in one pass; it updates by itself. Part B needs a new phone build.

## Part A: website

### Fix first

**A1. A finished focus session isn't saved if Dingus was closed when it ended.** Tried.
`source/src/app.js:180-186`, `source/src/app.js:901-914`
The listener sets `S.fphase` from the clock, so `fUpdate` never sees the change from work to break, and `logFocus` never runs.
A 25-minute session that ended while Dingus was closed left nothing in the history.
*Fix:* when a session arrives whose work time is over and whose id isn't in `focuslog.days`, log it with the day it ended.
*Test:* open with a session started two hours ago, expect one entry; open again, still one.

**A2. When the database refuses a change, nobody is told.** Tried (the wrapper alone).
`source/pwa_src/shell.js:19`, `source/pwa_src/shell.js:24`, `source/src/app.js:190-201`
`fire()` answers "done" at once and only logs a later refusal. So the retry and "Couldn't save that change" can never run on the
real website. Also affected: `source/src/backup.js:49-63` says everything is back even if parts were refused, and `source/src/plus2.js:69-70`
clears the payments waiting on the phone without knowing they were saved.
*Fix:* keep the instant answer for offline use, but send refusals to one handler that shows the message. For the backup and the
card payments, wait for the server's answer when online.
*Test:* make `setDoc` in `fakefb` refuse once; expect the message, and the payment still waiting.

**A3. One bad record or one mistake while drawing stops the whole app.** Tried (a habit with no name).
`source/src/app.js:1134`, `source/src/app.js:1296`, `source/src/app.js:2053-2056`, `source/pwa_src/shell.js:116`
Nothing catches an error in `render()` or `renderSheet()`. In `startApp()` the first draw comes before `connect()`, so an error
there means no data at all. If `app.js` fails to load, the start screen stays for good.
*Fix:* catch errors around the two draw functions and show a plain "This page couldn't be shown" card with Reload and Export; call
`connect()` even if the first draw fails; add `onerror` to the script tag; log `error` and `unhandledrejection`.
*Test:* a habit with no name, and a task whose `start` is a number. The other pages must still open.

**A4. If the phone doesn't take the reminders once, they aren't sent again.** Tried.
`source/src/sleep.js:425-426`; same pattern at `source/src/sleep.js:442-443`, `source/src/life.js:608-610`, `source/src/plus2.js:223-224`
The list is marked as sent before the phone answers, and a failure doesn't clear the mark. Reminders stay old until something changes.
*Fix:* set the mark in `.then()`, or clear it in `.catch()`, and try again on the next resume.
*Test:* make the first `setReminders` fail; expect a second one.

**A5. An offline start with settings missing can overwrite all settings.** Tried.
`source/src/app.js:163-167`, `source/src/app.js:225-227`
`saveSettings` writes the whole object even when the saved settings haven't arrived. Bottom bar, sleep times, language and the rest
went back to the defaults. Also, two devices changing settings while one is offline: the last to connect wins everything.
*Fix:* do nothing until `S.settingsLoaded`; write only the changed keys with a merge.
*Test:* hide the document, change one setting, expect the others untouched.

**A6. The focus history can be replaced by one session.** Tried.
`source/src/app.js:591-601`, `source/src/app.js:179`
`logFocus` writes the whole history from `S.flog`, which is empty until the first answer. A saved history came back holding only the new session.
*Fix:* merge just `days.<day>.<id>`, `tags.<id>` and `at.<id>`. *Test:* the same as A5.

**A7. Every alarm on the phone can be wiped by an offline start.** Tried with a stand-in. Unlikely, but serious.
`source/src/sleep.js:39-44`, `source/src/sleep.js:83-91`
"Not on this device" while offline is read as "no alarms", and `setAlarms` replaces the phone's list with nothing. It needs the
settings to be on the device and the sleep document not to be, so it should be rare. Money already guards against this at `source/src/life.js:75`.
*Fix:* ignore a snapshot that is `fromCache` and doesn't exist. *Test:* expect no `setAlarms` with an empty list.

### Fix next

**A8. A database listener that fails never comes back.** Read.
`source/src/app.js:167`, `source/src/app.js:173`, `source/src/app.js:178-179`, `source/src/app.js:186`, `source/src/life.js:75-86`, `source/src/food.js:145-146`, `source/src/sleep.js:47`, `source/src/plus.js:323`, `source/src/extra.js:310`, `source/src/home.js:56`
All of these ignore the error. Only tasks (`source/src/app.js:162`) say anything. The page keeps showing old data.
*Fix:* one shared helper that shows the "not up to date" note and subscribes again after a wait.

**A9. The first reminder list can be incomplete.** Read.
`source/src/sleep.js:404-405`
It waits for tasks only. Habits, bills, calendars and settings may not have arrived, so the phone can briefly hold a list without
them. If Dingus is closed in those seconds, it stays that way. *Fix:* wait for all of them, with a time limit.

**A10. Two devices editing the same task offline: one edit is lost.** Tried (the write replaces every field).
`source/src/app.js:218`, `source/src/app.js:233`, `source/src/app.js:245`
*Fix:* send only the changed fields. Ticks (`doneDates.<day>`) matter most, because both devices tick the same habit.

**A11. A workout open on both devices: one side's sets are lost.** Read.
`source/src/life.js:81-83`, `source/src/life.js:596-601`
A change to the same workout from the other device is ignored, then overwritten. *Fix:* take the newer one, using a time saved with it.

**A12. A failed calendar update waits three hours.** Read.
`source/src/cal.js:154`, `source/src/cal.js:164-166`
A failure is stamped like a success. *Fix:* keep `at` for successes and try again after a few minutes.

**A13. The browser may clear unsent changes in the first days.** Read.
`source/src/backup.js:109-110`
Protected storage is only asked for after the first weekly copy. *Fix:* ask once, soon after sign-in.

**A14. The laptop has no way back after notifications were refused.** Read.
`source/src/app.js:1811-1815`
Only "Notifications weren't allowed" shows, and the browser won't ask again. *Fix:* say where the setting is (the icon beside the address).

**A15. Two documents only ever grow.** Read.
`source/src/app.js:596-600` (`tags` are never cleared), `source/src/cal.js:162-163` (every calendar in one document)
Firestore stops at 1 MiB a document and then refuses each save, which A2 hides. *Fix:* drop tags with their days; one document per calendar.

### Small

A21 was tried; the rest were read.

| # | Where | What happens |
| --- | --- | --- |
| A16 | `source/src/app.js:509` | A habit tick is saved 0.2 s later from an old copy, so a change in between is lost |
| A17 | `source/src/app.js:594` | A session over midnight counts for the day it ended |
| A18 | `source/src/life.js:379-380` | Moving a payment to another month is two saves; if one is lost it disappears or doubles |
| A19 | `source/src/life.js:524` | Tidying the shopping list rewrites it all and can undo the other device's change |
| A20 | `source/src/home.js:284-288`, `source/src/runway.js:52` | "Move all" and spreading study time are many separate saves, so they can finish half way |
| A21 | `source/src/cal.js:102` | A repeating event whose end is given as a day, without a time, loses its last day |
| A22 | `source/src/cal.js:67` | London times are read as the device's own time, which is wrong when travelling |
| A23 | `source/src/app.js:1485-1494` | On the laptop, "10 minutes before" is missed for something just after midnight |
| A24 | `source/src/remind.js:140`, `source/src/remind.js:158-159` | Reminders are planned 7 days ahead, at most 100. After a week without opening Dingus they stop |
| A25 | `source/src/plus.js:253-262` | The morning summary is written when it is planned, so it can be days old |
| A26 | `source/src/sleep.js:491` | Opening from an alarm before sleep data has loaded can record the time you opened Dingus as the time you woke |

## Part B: phone app (needs a new phone build, so only when you say so)

**B1. After a restart, alarms don't ring until the phone is unlocked.** Read.
`android-app/AndroidManifest.xml:110`, `android-app/native/AlarmReceiver.java:23-28`, `android-app/native/AlarmStore.java:66`
The app only hears "restarted" after the first unlock, and its alarms are in storage that is closed until then. A phone that
restarts by itself overnight may stay silent. *Fix:* keep a copy of the alarms in device-protected storage and listen for `LOCKED_BOOT_COMPLETED`.

**B2. £1250.00 on a bank notification is read as £125.** Tried (the same pattern, outside the app).
`android-app/native/BankListener.java:38`
Amounts of £1,000 or more without a comma lose digits. "£1,250.00" is read correctly.
*Fix:* `(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?`.

**B3. A one-time alarm missed while the phone was off rings a day late.** Read.
`android-app/native/AlarmStore.java:163-188`, `android-app/native/AlarmStore.java:250-275`
Nothing says it was missed. A snooze that ran out while the phone was off is dropped too, and a waiting "Are you up?" check
(`android-app/native/AlarmStore.java:616-617`) isn't set again. *Fix:* save the exact day of a one-time alarm; after a restart, ring
if it is under an hour late, otherwise show "You missed your 07:00 alarm".

**B4. A second alarm replaces one that is ringing.** Read.
`android-app/native/AlarmService.java:98-111`
The first is never recorded as stopped or missed, and the lock that keeps the phone awake isn't renewed for the second.
*Fix:* record the first, then take a new lock.

**B5. If card payments can't be read once, the next one replaces them all.** Read.
`android-app/native/BankStore.java:54-56`
Any error counts as "empty". *Fix:* start again only when the key is really gone; otherwise leave the list alone.

## Noticed, not a reliability bug

- Security gaps are in [`../THREAT_MODEL.md`](../THREAT_MODEL.md).
