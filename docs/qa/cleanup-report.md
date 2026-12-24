# Cleanup report

Checked on 24/12/2026. "Applied" is in this pull request. "Left alone" needs a decision or belongs in a later pass. Nothing you see in Dingus changed.

## Applied

**Dead code.** Found by parsing every file and looking for names used nowhere: not in the app, the page, the tests or the phone app.

| Removed | File |
| --- | --- |
| `fillWhite`, `doneByDay`, `mseg`, `RING`, the `mview` button case, a doubled `hdOpen` | `source/src/app.js` |
| `buyAgain`, an old `sleepHTML`, the `sl-tomorrow` case | `source/src/life.js` |
| `alarmWarnHTML`, `diaryHTML`, `scheduleCard` (replaced earlier by newer versions) | `source/src/sleep.js` |
| `mealName` | `source/src/food.js` |
| `rwList` | `source/src/runway.js` |
| An empty `homeTick`, the `add-close` case | `source/src/home.js` |
| The `sp-uclear` case | `source/src/plus2.js` |
| `confirmNoCopy` (always "yes") and `copySheet` (always nothing) | `source/src/backup.js`, `source/src/remind.js` |
| Styles for `.tabs-d` and `.mseg`, and an unused `--done` | `source/src/style.css` |

**Offline.** Three ways to end up unable to open Dingus offline. Each was made to fail in `source/test/offline.py` first.

| Problem | Now |
| --- | --- |
| If one file of an update didn't download, the update still took over and deleted the working copy | The update is dropped, the old copy stays, and it tries again later (`source/pwa_src/sw.js:8-10`) |
| Every update threw away the saved fonts and Firebase files | They move to the new copy first (`source/pwa_src/sw.js:12-21`) |
| When the page and code didn't match, Dingus deleted its saved copies even with no connection | It only does that online (`source/src/app.js:2034`) |

These start working once the website is rebuilt and published. This pull request doesn't include rebuilt files.

## Duplicated styles

`style.css` has 2,433 rules. 185 selectors appear more than once in the same place, 221 settings are overruled by a later rule, and 86
are repeated word for word. No animation is defined twice.

The cause is redesigns laid on top of each other. For example, `.ttl h1` is set in several places and only the last one counts. **Left alone:**
the order decides what wins, so merging by hand can change the look. A safe way to do it later:

1. Save the computed style of every element on the `worst.py` screens, phone and laptop.
2. Merge one group of rules.
3. Compare. Keep it only if nothing differs.

## Crash handling

There is none: one error while drawing stops the page, and one at start-up means no data loads. See A3 in
[`reliability-bugs.md`](reliability-bugs.md). **Left alone,** because a proper fix shows something new on screen.

## Database use

- About 17 listeners start with the app, each on a whole document or collection. After the first load only changes are sent.
- Loading *every* month of money, gym, food and phone time at start is the largest cost and grows each year. Later: load the last
  two months and fetch older ones when Review or a chart needs them.
- Writes are small. Phone time saves at most about once a minute while Home is open, and only when the numbers changed.
- One person's use should be far below the free daily limits (an estimate from the code, not a measurement).
- Weak spots are in the bug list: whole-document saves (A5, A6, A10), many separate saves (A20), documents that only grow (A15).

## Offline copies

Good: the page is always the newest when online, versions never mix up files, and Firestore keeps its own copy. Fixed: the three
problems above. Left alone: Firebase files are only saved from the second visit on, so a brand-new device can't start offline straight
after its first visit; and a future Firebase update would leave the old version's files behind.

## Notification permission and battery

| Situation | Way back | Verdict |
| --- | --- | --- |
| Phone, never asked | Android's question | Works |
| Phone, refused for good | The same button opens Dingus's notification settings (`android-app/native/VasekAlarmPlugin.java:140-149`) | Works |
| Phone, full-screen, exact alarms or usage access off | Each has its own button (`android-app/native/VasekAlarmPlugin.java:156-192`) | Works |
| Phone, battery saving on | Android's own question; the hint can be hidden for 30 days (`source/src/remind.js:270-271`) | Works |
| Coming back from settings | Checked again on return (`source/src/sleep.js:506`) | Works |
| Phone, a sync to the alarm part fails | Nothing tries again | Bug A4 |
| Laptop, refused | A short message, no way back | Bug A14 |

Judged from the code, not tried on the Samsung. The checks and their wording are written out in three places (`source/src/sleep.js:275`, `source/src/sleep.js:283`,
`source/src/remind.js:258`). **Left alone:** one shared list would be tidier, but the wording differs slightly, so it would change what you see.

## Left alone, worth a decision

- `vasek-app.zip` at the repo root (1.9 MB) isn't made or used by the publish steps any more.
- Old test scripts not in the README list: `p2`, `p3`, `dbg`, `crawl`, `boot`, `round12`, `round13`, `delight`, `delight2`, `ru_shots`. `preview` makes the install pictures, so keep it.
- Values that are written but never read: `S.reviewDue`, `S.fdLoaded`, `S.restWarned`, `S.extLoaded`. Harmless.
- Old branches on GitHub: `ci-test`, `claude/project-thread-wkmrva`, `claude/project-thread-xkkai6`.

## Checks

- The whole test suite was run before the changes and again after them. All 40 scripts pass, including the new `offline.py`.
- `offline.py` fails 6 of its 11 checks on the old code. Taking out any one of the three offline changes makes it fail again.
- 28 screens were photographed before and after, on the phone and laptop in English and on the phone in Russian. They match exactly,
  apart from the breathing cat on Focus, which differs between any two photos.
- The dead-code search was run again afterwards and found nothing new.
- Not tested: the Samsung itself, real Firebase, and the phone app's Java, which wasn't changed.

