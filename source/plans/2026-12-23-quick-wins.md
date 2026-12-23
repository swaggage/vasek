# Quick wins, then the Day Dial

Approved 23/12/2026: roadmap items 1 to 6, then item 11. Spec: the Phase 1 report (link kept in the project notes).

**Rules for every step:** new data sits beside the old (nothing renamed or removed); a full copy is saved before any
change to stored data; the site must keep working in phone apps from before this build (a missing phone feature falls
back); English and Russian; 390×844 and 1366×768 with nothing overlapping; `test/quiet.py` still passes.

| # | Where | New names | Proved by |
|---|---|---|---|
| 1 Tasks, events, habits | `remind.js` (new), small hooks in `app.js`, `home.js`, `cal.js`, `sleep.js`, `plus.js`, `core.js` (`parse` also returns `dated`, `dow`) | task doc `kind:'event'`, `nq:'ring'\|'wake'`; habit doc `days:[1..7]`; settings `remDay` `'09:00'`; `S.evs`, `taskRems(now)`, `hDue(x,d)`, `hfixList()` | `test/remind.py` |
| 2 How it stops | `stop.js` (new), `sleep.js` `alarmSync`; `AlarmStore.java`, `RingActivity.java`, `ring.html` | alarm `stop:'tap'\|'hold'\|'swipe'\|'chal'` (none = your default); settings `sleep.stop`, `sleep.stopWe`, `sleep.chal`, `sleep.chalLvl`; `alarmStop(a, weekend)` | `test/stop.py`, the emulator check |
| 3 Backup | `backup.js` (new), `app.js` | file `version: 2` adds `docs:{path:data}`; encrypted copies in the browser store `dingus-copies` | `test/backup.py` |
| 4 Reminder check | `remind.js` | `remCheck()`, Home card, Settings block, test reminder | `test/remind.py` |
| 5 Log it | `plus2.js`; `BankListener.java`, `BankStore.java` (new) | phone methods `getBankLog`, `clearBankLog`; payment id `cp<capture id>` so it can only be logged once | `test/bank.py`, the emulator check |
| 6 Rest alert | `life.js`; `AlarmStore.java` | phone method `restAlert {at, title, text}` | `test/rest.py`, the emulator check |
| 11 Day Dial | `dial.js` (new), `delight.js`, `sleep.js` | `sunTimes(date, lat, lon)`, `dialSVG()`; replaces the energy arc | `test/dial.py` |

**Likely to bite:** a time typed in Habit mode ("meditate 07:00" is a reminder time, not a date); 12 untimed tasks on one
day (one combined reminder, not 12); a reminder before get-up time; a snoozed alarm whose settings changed since; a backup
made before this change (version 1) still has to import; the phone and laptop both open while old copies are converted.
