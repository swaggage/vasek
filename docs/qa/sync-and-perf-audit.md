# Sync, database and speed audit

25/12/2026, read against `main` at `8e069f7`. The audit itself changed nothing in the app. Line numbers are for that commit, with function names so they
can still be found once Paper savanna moves some lines. Files without a folder are in `source/src/`.

**How it was checked.** Two real browsers (a laptop and a phone) ran the built website with the real Firebase 10.14.1 code against Google's
Firestore emulator, went offline, edited, and came back: `source/test/sync-lab/two_devices.py`. Of 30 checks, 10 kept everything and 20 lost
something. "Seen" below means it was seen lost there. **Fixes 1 to 4 were made on 25/12/2026** (marked done), so that S1, the alarm part of S5, C1 and C2 no longer happen,
and **fixes 5 to 10 the same day**, so that S2 to S5 don't either. Now 26 of 37 checks keep everything; the 11 that don't are S6 to S11 and S13, none of them in the top 10. `mock.js` and `fakefb/` can't show these: they never answer from an old copy or refuse a write.

## Top 10 fixes, in order

Impact is what goes wrong for the owner. Effort: S is under 10 lines, M is under 60, L is more. All are website changes, so none needs a phone build.

| # | Fix | Where | Impact | Effort |
| --- | --- | --- | --- | --- |
| 1, done | **Money acts on an old copy when it opens.** It can wipe a payday just typed on the other device, log a bill at its old price, or bring back a deleted bill. Run `moneyCatchUp` only once neither Money snapshot is `fromCache` (offline, bills then wait for the connection) | `lock.js:140` `vlShown`, `life.js:253-274` | High, automatic | S |
| 2, done | **A half-arrived update can leave Dingus unable to open.** Don't save the new page into the old version's copy, don't answer a new file's address with an old file, and give up on a hanging file after 8 s | `pwa_src/sw.js:30`, `:37`, `:38` | High | S |
| 3, done | **Switching an alarm off and on puts back its old time.** Save only `{ on }` | `sleep.js:582` in `sleepChange`, `:107` `saveAlarm` | High: wrong wake-up time | S |
| 4, done | **Back, Escape and × throw away a half-written task.** Call `shClose()`, which already offers "Go back", instead of `closeSheet()` | `sleep.js:482`, `app.js:1911`, `:1872` | High, easy to do by accident | S |
| 5, done | **The alarm's wake-up time overwrites a morning check-in** made on the other device. Wait for a snapshot that isn't `fromCache`; write only `wake`, `snz`, `src` | `sleep.js:51`, `:152-162` `logWake`, `:163-181` `nativeEvents` | Medium, automatic | S |
| 6, done | **"Move all" moves nothing** if one of the tasks was deleted elsewhere. On `not_found`, retry the tasks one by one | `app.js:309-315` `putTasks` | Medium | S |
| 7, done | **Saving a form puts back details another device changed.** Save only what differs from the form as it opened (`SHF0`) | `app.js:1531-1548` `saveForm`; same in `life.js:366`, `:427` | Medium | M |
| 8, done | **A workout is saved as one block**, so sets ticked on two devices, or Discard on the other device, lose the live one. On discard check `u`; save sets by exercise and set | `life.js:600-606` `saveLive`, `:1082`, `:723-731` `gSave` | Medium | M |
| 9, done | **Keyboard focus escapes and gets lost in pop-ups** | `app.js:1412`, `:1417`, `:1425`; details in [keyboard-a11y-checklist.md](keyboard-a11y-checklist.md) | Medium on the laptop | M |
| 10, done | **Every task ever made is read again** after 30 minutes closed. Listen to open and recent tasks only, fetch older ones when asked | `app.js:221` | Low now, breaks the free limit in about 3 years | L |

How 5 to 10 were done, where it differs from the table:

- **6.** Each task is saved by itself, so there's nothing to retry. Only new and deleted tasks still go together.
- **7.** The same for spending, bills, plans, countdowns and alarms: a form sends only what was changed in it (`shWas()` in `sheet.js`).
- **8.** A workout in progress is saved set by set in `gym.live.st`. Discard leaves `gym.gone`, and a device with newer sets brings the workout back.
- **10.** The whole list is asked for once a week. In between, it comes from the device's own copy, kept right by two small listeners (`light()` in
  `shell.js`), so history, search and energy still see every task. One thing waits for the weekly list: a finished task deleted on the other device.

**The drag stutter from the craft lab (pull request 43) isn't in Dingus.** There, dragging the sun changed colours on the whole page, so everything was
worked out again on every step. The app's sky and landscape can't be dragged. Dragging on the Day Dial touches about 30 elements a step. Measured with
the computer slowed down, over 60 steps: at 4 times slower no late frames; at 6 times slower on a phone screen, Paper savanna took 28 ms a step, because
the dial's place on the page was measured again each time. It's now measured once a drag: 20 ms, and none of the frames was later than 34 ms.
Not measured on the real phone.

Not in the list because it's already fixed: Phone time never reached the account, since Firestore refuses a list inside a list (S12, `extra.js:346`
and `:374`). Pull request 41 fixes it, and its commit `b297991` was rechecked here: it saves.

## 1. What two devices lose

| | What happens | Where | Smallest fix |
| --- | --- | --- | --- |
| S1 | See 1 above. Seen, also with Money encrypted, and it needs no offline: the saved copy always answers first | `life.js:253-274` | as above |
| S2 | See 5. Bedtime becomes empty and the check-in is marked not done. Seen | `sleep.js:152-181` | as above |
| S3 | See 6. A batch with one `updateDoc` on a missing document is refused whole. Seen: 0 of 5 moved | `app.js:309-315` | as above |
| S4 | See 7. Seen for tasks. Spending, bills, alarms, plans and countdowns save the same way | `app.js:1531-1548` | as above |
| S5 | See 3 and 8. Seen | `sleep.js:107`, `:582`; `life.js:600`, `:1082` | as above |
| S6 | Lists saved whole, so the later device wins: steps of a task, steps of a routine, weekly goals. Seen | `app.js:1893`, `:351`; `home.js:738` | Maps keyed by id with an order number. `arrayUnion()` doesn't fit: it can't edit or tick an item |
| S7 | Counters read, then written: water and Home's quick counts. Two glasses become one. Seen | `food.js:463-465`, `home.js:62` | `increment()` in the `shell.js` wrapper |
| S8 | A change to a task deleted elsewhere disappears with no message. Seen | `pwa_src/shell.js:20` | Pass `not_found` on and say so |
| S9 | A focus session replaced by the other device's is never logged. Seen | `app.js:248`, `:359` | Log the old session before replacing it |
| S10 | The same draft, or the same statement, confirmed on both devices is saved twice. Seen | `drafts.js:93`, `statement.js:144` | An id made from the draft or the statement row, not `newId()` |
| S11 | Importing a backup with an empty list erases what's there: Firestore treats `{}` in a merge as "replace". Seen | `app.js:1679`, `life.js:1167-1172`, `backup.js:57` | Drop empty objects before saving, as `noNull` drops nulls |
| S13 | Going back to English reloads the page before the choice is saved, so about every other time it's Russian again. Found 25/12/2026, not new. Seen | `ru.js` `setLang` | Wait for `queues.get('planner')` before `location.reload()` |

Kept, so leave them alone: different details of one task, repeating tasks ticked on different days, habits, settings, focus sessions finished on both
devices, separate workouts, spending, shopping, closing the app before the connection is back.

## 2. The Firestore checklist

| Asked | Found |
| --- | --- |
| `setDoc` without merge | `app.js:351` routines and `:359` focus (S6, S9). `app.js:1671` and `backup.js:53` import, on purpose. `cal.js:170` and `steps.js:56` rewrite a copy of outside data, harmless. New documents only: `drafts.js` `draftPut` |
| `updateDoc` on nested objects without dot paths | None. `shell.js:33` and `:40` always sends `FieldPath` pairs, which are safer than dots |
| Arrays that should use `arrayUnion()` | No list here is a plain add-only list, see S6. Neither `arrayUnion` nor `increment` is used anywhere |
| `persistentMultipleTabManager()` | Present, `shell.js:12`. If the browser refuses storage it falls back to no offline copy without telling anyone, `shell.js:13` |
| Re-reads after 30 minutes offline | All 22 listeners. About 1,000 documents an opening with 180 days of data, 898 of them tasks. See 3 |
| Documents near 1 MiB | None. Largest at 180 days: outside calendar 66 kB, recall deck 53 kB, a hobby month 30 kB. The files that grow for ever (`me`, `sleep`, `focuslog`) are 17 to 26 kB |
| Indexed values over 1,500 bytes | `ext/ev` `u` (66 kB) and hobby months (22 kB). Harmless: Firestore only shortens them in the index, and nothing searches by them |
| 40,000 index entries a document | Highest is about 3,700. `focuslog` reaches about 19,000 after 3 years, then it's trimmed. `sleep` and `me` are never trimmed: about 8 years |
| Rules size | Under 1 kB of 256 kB |

An index exemption for `focuslog`, `sleep`, `me`, `ext` and `hobby` would remove the last two worries. It is set in the Firebase console, not in this repo.

## 3. Reads and writes

Measured with the real code and 180 made-up days, `source/test/sync-lab/traffic.py`:

| | Listener calls | Documents handed over | Writes |
| --- | --- | --- | --- |
| First opening on a new device | 22 | 999 | 0 |
| Opening again | 44 | 1,998 (each list twice: saved copy, then server) | 0 |
| 30 seconds of nothing | 18 | 1,123 | 0, so no sync loop |
| One task ticked | 2 | 1,796 (all tasks, twice) | 1 |
| Water, habit, night | 2 each | 2 to 12 | 1 |

- **Billing.** Firestore charges a listener closed for over 30 minutes as a new query ([pricing](https://cloud.google.com/firestore/pricing)), so
  an opening costs about 1,000 reads of the free 50,000 a day. At about 5,500 tasks in 3 years that's nine openings a day. Fix 10.
- **Everything twice.** `includeMetadataChanges: true` on every listener, `shell.js:41` and `:50`, hands over the whole list again when a write is
  confirmed. Not billed: 17 ms for tasks on this computer. Keep it on the lists that show "saved", drop it on the rest. Low impact, S.
- **Weekly backup** reads every document once, `backup.js:16-30`. About 1,100 reads a week, fine.

**After fix 10** (25/12/2026, same data): opening again asks the server for about 448 task documents instead of 898: 224 still to do, and as many changed
lately. The two overlap, and the number follows how much is open and recent, not how long Dingus has been used. Once a week all tasks are read, as before.

## 4. Bundle, loading and leaks

- `app.js` is 1.5 MB, 505 kB over the network; `index.html` 303 kB, 73 kB over the network; `shell.js` 13 kB.
- **`app.js` starts downloading only after sign-in answers**, `shell.js:143`. A `<link rel="preload" as="script">` in the page head would
  overlap the two on a first visit. Later visits use the saved copy. Low impact, S.
- **No leaks found.** 40 screen switches leave memory flat (11.6 to 11.9 MB) and listeners at 99. Two repeating timers, both stop in the background
  (`app.js:814`). Observers: `delight2.js:206`, `ru.js:1510`, one each.
- Slow spots are in [stress-180d-report.md](stress-180d-report.md).

## 5. Two layers of saved copies

**Website (service worker).** Tested by `source/test/flaky.py`, which breaks the connection at chosen moments during an update.

| | What happens | Where | Fix |
| --- | --- | --- | --- |
| C1 | The new page is saved into the old version's copy at once. If its scripts then don't arrive, the next offline opening finds a new page and no matching scripts, and **Dingus doesn't open**. Seen. If only GitHub's copy of a script is behind, a new page runs old code until the next good opening. Seen | `sw.js:30` `c.put('./')`, `:37` `ignoreSearch` | Remove the `put`: installing the new version already saves a full matching set (`:9`). Remove `ignoreSearch` for `app.js` and `shell.js` |
| C2 | A script that starts and never finishes is waited for without end, though a whole old version is saved. Seen: still blank after 15 s | `sw.js:37-38` | Put `timeout(…, 8000)` around it, as the page has, then show the saved version |
| C3 | `firebase-config.js` is asked for without a version | `shell.js:3` | Leave it: its content has never changed, and it's fetched again on every opening |

It mends itself at the next good opening in every case tried. `freshen()` (`app.js:2164`) catches most mixes, but not offline.

- `sw.js` is **not** saved by itself, and `index.html` always asks the network first, so there's no self-caching loop.
- No unversioned CSS: all of it is inside `index.html`. Scripts carry `?v=`.
- GitHub's fixed `max-age=600` is bypassed: the worker asks with `no-cache` and installs with `reload`.

**Phone app (WebView).** Read only, nothing built.

- `android-app/capacitor.config.json` sets `server.url` to the live website, so **the app holds no website files to go stale** and a new build doesn't
  change the website version. The known "old page after an update" problem is about files packed inside the app, which here is only `offline.html`.
- `MainActivity.java` never calls `clearCache` or `setCacheMode`. Leave it so. `LOAD_NO_CACHE` or `clearCache(true)` at each start would download half
  a megabyte every time and still wouldn't clear the service worker's copy, which is the one that matters.
- The real mismatch is an **old app with a new website**, covered by `natHas()`. Every new native call needs that check.

## 6. Run it again

```
cd source && python3 build.py && python3 build_pwa.py
python3 test/sync-lab/two_devices.py     # setup is at the top of the file; prints "take the mark off" when a fix lands
python3 test/sync-lab/traffic.py
python3 test/flaky.py                    # on its own: it measures time
python3 test/smoke-critical-paths.py     # tasks, sleep, gym, money, drafts, Russian, clock changes
```
