# Audit after pull request 25

24/12/2026. Covers the version live on 24/12/2026 15:29 (commit `2b0417d`, pull request 26) and the fixes on this branch.

**In short:** nine bugs fixed, four of which could lose Money entries (4, 5, 7 and 8 below). The eight new screens hold up on the phone and laptop in both languages. Nothing keeps running when Dingus is left alone. Four privacy points are listed for a decision and were not changed.

Everything here was checked in a test browser (Chromium) with a stand-in for the phone app and for Firebase. It was **not** checked on a real phone, with a real Revolut file, or against the real database. No phone build was started and nothing in `android-app/` or `.github/` changed.

## 1. Fixed on this branch

| # | What went wrong | How bad | How to see it on the old version | Fix |
| --- | --- | --- | --- | --- |
| 1 | On the Sunday the clocks change, every event from a calendar link showed one hour out: 10:00 became 09:00 in March and 11:00 in October. Today, the evening check, "leave by", the suggested alarm, exam runway clashes and the scarf all used the wrong time | High: a late alarm before an exam | Add a calendar link with an event on Sunday 28/03/2027, 10:00 to 12:00. Open Calendar on that day: it says 09:00 | `cal.js`: times are read off the clock, not counted from midnight |
| 2 | An all-day event on that Sunday in March spilled into Monday | Medium | Same, with an all-day event on 28/03/2027. Open Monday 29/03 | `cal.js`: whole days are counted as days |
| 3 | Leaving before midnight: "Leave by -1:-30", and the reminder came an hour early (22:20, not 23:20) | Medium | Something at 03:30 tomorrow, travel time 4 h. Open the evening check after 18:00 | `core.js`, `app.js` |
| 4 | A damaged backup file replaced good Money entries with ones nothing can open, and said "Everything is back" | High: lost data | Lock Money, export, change one letter inside an entry of `money/months/…` in the file, import it on the same device. That payment is gone | `lock.js`: entries that don't open are left out, the good copy stays, and it says how many were left out |
| 5 | One stray `"` in a statement made the payments after it vanish without a word | High: lost data | A CSV with `Joe"s Cafe` as one description. The next lines aren't in the list | `statement.js` |
| 6 | A statement cut off halfway was half read, as if complete | Medium | Cut a CSV inside a quoted name and import it | `statement.js`: the file is refused |
| 7 | Payments dated 31 February or month 13 were saved where no screen shows them | Medium | A CSV line dated `2026-02-31` | `statement.js`: counted as unreadable |
| 8 | A statement without a heading row lost its first payment | Medium | Delete the first line of a CSV and import it | `statement.js` |
| 9 | A long name with no spaces (a web address) ran off the Countdowns card, the Swap sheet, the workout screen and the Travel time sheet. In Russian, a long night ("10 ч 42 мин") ran out of its column in the sleep log, and "After a short night" was half English and cut off | Low | Name a countdown with an 80-letter web address using `_` in place of `/` | `style.css`, `ru.js` |

## 2. For a decision: privacy and security, not changed

*Later the same day: P1 and P2 were fixed. P3 and P4 are still open.*

| # | Finding | How bad | How to see it | Suggested fix |
| --- | --- | --- | --- | --- |
| P1 | With the fingerprint lock on but encryption **off**, Settings, Export saves Money in readable form without asking to unlock. With encryption on, the file is sealed | Medium: someone holding the unlocked phone | Phone: turn encryption off but keep the lock, let Money lock, then Settings, Export. The balance is in the file | Ask to unlock before exporting. Small |
| P2 | The sign-in link that brings the account back from Chrome (`vasek://signin#…`) isn't tied to the request that started it. A link made by someone else would sign the phone in to **their** account, and what you typed next would go there | Medium, needs you to tap a hostile link | From reading `shell.js`, `takeSignin()`: it takes any well-formed link, also when already signed in | A one-time code sent out and checked on return. Small, website only |
| P3 | A backup holds calendar links in readable form. Anyone with such a link can read that calendar | Low | Export and search the file for `ext` | Say so beside Export, or leave them out |
| P4 | The page sends no Content-Security-Policy, so nothing would limit a script that got in. None got in during this audit | Low | No such line in `index.html` | Add one. Needs care with Firebase and Google fonts |

Held up: HTML and script in every name, on all eight features in both languages, stayed plain text. No passwords or private keys are in the repository (the Firebase key there is meant to be public; the database rules protect the data). Links that open the app only pick a screen. A wrong code never opened Money, entries moved to another place didn't open, and the same amount never looks the same twice.

## 3. The eight new screens

`source/test/newscreens.py` opens 13 views of the eight features at 390 × 844 and 1366 × 768, in English and Russian, with five sets of data: an ordinary day, unlucky names and sums, web addresses with no break, HTML in every name, and nothing at all. It looks for text that is cut off, overlaps, or leaves its card, for "NaN" and "undefined", and for English left in the Russian version. Then it presses the buttons on them (100 presses in each of three set-ups) and checks that nothing broken was saved.

Break-ui report:

| Screen | What broke | State |
| --- | --- | --- |
| Evening check | "Leave by -1:-30"; an hour out on clock-change days; a long place name ran off Travel time | Fixed |
| Night sky | Nothing. In Russian, the sleep log further down the page ran out of its column | Fixed |
| Swap exercise | Long exercise and workout names ran off the sheet | Fixed |
| Can I afford it? | Nothing, up to £10,872,090 | |
| Price rises | Nothing | |
| Exam runway | A long exam name ran off the card; clashes were an hour out on clock-change days | Fixed |
| Lion's trail | Nothing, from an exam tomorrow to one five years away | |
| Cat's scarf | Calendar stitches an hour out on clock-change days | Fixed |

An empty Money page appeared in one picture. In 468 more under heavy load, three pages came out empty; in each, everything was in place and it was drawn when the next picture was taken 300 ms later. That is the test browser's drawing lagging behind its camera, not a fault found in Dingus, but it's worth a word if an empty page ever shows on the phone.

## 4. Clock changes, Revolut files, Money and price rises

| Test | What it covers | Result after the fixes |
| --- | --- | --- |
| `dst.py` | 28/03/2027 and 31/10/2027: alarms, evening check, repeating tasks and reminders, calendar links, exam runway, bills, scarf, night sky | Passes. Alarms, repeats and the runway plan were right all along |
| `revolut.py` | Refunds, other currencies, duplicates, pending rows, missing and odd headings, damaged files, messages in Russian | Passes |
| `lockround.py` | Every kind of Money entry sealed, saved, brought back into an empty, readable, locked and differently locked Money; damaged and tampered files; no sum on 27 screens while locked | Passes |
| `risebounds.py` | 50p, 5% and 10% for foreign money, and every price from £1 to £150 a penny either side | Passes. The limits were right, nothing changed there |

Worth knowing: importing a locked backup into a readable Money, with its code, locks Money with that code. Nothing is lost, but the screen doesn't say so.

## 5. Left alone: battery and processor

`source/test/quiet.py` now leaves nine screens (Home, Day, Focus, Sleep, Money, Review, Pet, a workout, a countdown) alone for over a minute at five times of day, as the phone app and on a laptop, then measures.

| Time | Animations still running | Frames drawn by code, a second | Small timers, a second | Page restyles, a second | Processor time, a second |
| --- | --- | --- | --- | --- | --- |
| 00:00 | 0 | 0 | 2.2 to 2.3 | 0 to 1 | 1.7 to 5.6 ms |
| 06:00 | 0 | 0 | 2.2 to 2.4 | 0 to 1 | 1.7 to 4.0 ms |
| 12:00 | 0 | 0 | 2.2 to 2.3 | 0 to 1 | 1.9 to 4.9 ms |
| 18:00 | 0 | 0 | 2.2 to 2.3 | 0 to 1 | 1.5 to 5.5 ms |
| 22:00 | 0 | 0 | 2.2 to 2.4 | 0 to 1 | 1.7 to 5.5 ms |

**No leftover loop was found.** Off screen, nothing is drawn; in a minute the phone app runs one or two last timers and the laptop about five, for its task reminders. The times are from the test computer, so they compare screens with each other and say nothing exact about the phone's battery. The bedside clock was left out: it stays on by design, with its own switch.

## 6. Motion

Review-animations, emil-design-eng and choreograph, on the eight features. **Verdict: approve.** There is no `transition: all`, nothing grows from zero size, no `ease-in`, and hover effects are kept to devices with a mouse. Only one feature adds an entrance of its own.

| Before | After (suggested, not done) | Why |
| --- | --- | --- |
| Night sky: 28 stars, each 28 ms after the last (`style.css`, `.nsg .nss`) | Shrinking gaps, all in within about 600 ms | The last star lands after about 1.2 s, and equal gaps look mechanical. It blocks nothing |

| Element | Role | Starts | Lasts | Motion | Relationship |
| --- | --- | --- | --- | --- | --- |
| Card | Lead | on scroll | with the scroll | fade and rise | none |
| Stars | Support | 0 to 756 ms | 450 ms | fade, 6 px down | overlap |
| Hills, cats, times | Still | | | | |

The trail, the scarf, the price rise, "Can I afford it?" and the evening card have no entrance of their own, and that is right for things opened every day. How the stars feel can't be judged from code: watch the last third of them on the phone.

## 7. Trying to break the tests

26 bugs were planted one at a time (each fix undone, each price limit moved by a hair, the seal loosened, masking removed, the idle rule deleted) and the matching test run.

- 23 of the first 24 were caught straight away. **One got past `lockround.py`:** it only looked for sums that had been typed in, not ones worked out from them, such as what's left today. It now flags any sum in pounds. The planted bug itself showed only a yes or no, which `afford.py` catches. Two more, planted to test the new check, were caught.
- The new tests also pass with the computer's own clock set to London instead of UTC, and `newscreens.py` passed three times in a row.
- **15 of the 38 older tests can't fail.** `run`, `views`, `compact`, `audit`, `focus2`, `v3`, `routines`, `p2b`, `life`, `pwa_test`, `pwa_life`, `home`, `handoff`, `russian` and `plus` print what they see and end well whatever happens. For this audit their full output was compared between the live version and this branch: only random names, IDs and build times differ. They should be given real checks.
- 30 kinds of broken saved data were tried. With 26 of them every screen still opened, some with a gap in a chart. Four stop Home from drawing: a habit with no name, a countdown with an unreadable date, a calendar event that isn't a list, and travel times saved as nothing. Dingus never saves these itself, so only a damaged backup could bring them in. Not fixed.

## 8. Size

| File | Live | This branch | Change | Compressed, live to branch |
| --- | --- | --- | --- | --- |
| `app.js` | 1,143,173 | 1,144,956 | +1,783 | 382,224 to 382,959 |
| `index.html` | 287,596 | 287,840 | +244 | 70,313 to 70,417 |
| `shell.js` | 8,777 | 8,777 | 0 | 3,709 to 3,718 |
| `sw.js` | 2,369 | 2,369 | 0 | 1,124 to 1,130 |
| Test page (`dist/index.html`) | 1,441,533 | 1,443,560 | +2,027 | not published |

Bytes; compressed with `gzip -9`.

## 9. Noticed, not touching

*Later the same day all but these were fixed: the statement payment at a different shop, the foreign price, and the scarf on a laptop.*

- The night before the clocks go forward, Sleep and the evening check still say lights out at 23:30 gives 8h. It gives 7h. In October it gives 9h. To see it: Sleep on 27/03/2027 in the evening.
- Russian: "6 days" on the Home tile, "£16 a day" in This week, "a month" beside a subscription and "a day until" on the Money tile are still in English. The tests skip numbers, which hid it.
- Home says "1 tasks left today".
- "Was it this?" on a planned buy allows £1 either way, so for a £1 buy it can suggest a payment of up to £2.
- A statement payment at a different shop, for the same sum within a day, is taken as already logged. It's listed, but not added.
- After "Update it" on a bill in foreign money, the foreign price stays the old one.
- Importing a backup from before 24/12/2026 doesn't bring back "not a subscription" answers.
- In Planned buy, the date buttons sit almost against the date box. On a laptop, the scarf fills only the left half of its card.

## 10. Run it again

```
cd source
python3 build.py && python3 build_pwa.py
for t in dst revolut risebounds lockround newscreens; do python3 test/$t.py; done
python3 test/quiet.py hours         # only the five times of day
python3 test/newscreens.py shots    # also saves the pictures in shots/new_*.png
```
