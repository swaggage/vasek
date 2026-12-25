# 180-day stress test

25/12/2026, `main` at `8e069f7` and Paper savanna at `6d00ea8`. All data is made up by `source/test/seed-180d/generate.py`; nothing real is in it.

**Result: no crash, no error, nothing wider than the screen and no leak in either look.** Three places are slow enough to fix.

## What was loaded

Two sets of 180 days ending on different dates, because no 180 days hold both 2027 clock changes: `spring` (01/12/2026 to 29/05/2027, holds 28/03/2027)
and `autumn` (08/06 to 04/12/2027, holds 31/10/2027). About 1,150 documents each: 898 tasks with one 150-task day, sleep, gym, food, money, phone time,
habits, 45 drafts, 100 shopping items, long names, Russian and emoji. Phone at 390 px with the processor slowed 4 times, laptop at 1366 px.

## What to fix

| | Seen on the slowed phone | Where | Smallest fix | Impact, effort |
| --- | --- | --- | --- | --- |
| P1 | Money takes 235 ms to draw and freezes for 405 ms on opening, the slowest screen. The full list of spending is rebuilt and sorted several times a draw, then searched again for every day shown | `life.js:196` `allTx`, `:325-335` `recentCard` | Keep the sorted list until `S.mtx` changes; add up the day totals in one pass | Medium, S |
| P2 | Opening with 180 days takes 2.2 s against 1.1 s for an empty account. Home is drawn 7 times while the lists arrive one after another, 120 to 200 ms each, and only the last one matters | `app.js:1284-1287` `scheduleRender` | For the first second, wait until nothing new has arrived for 100 ms before drawing again | Medium, M |
| P3 | Draft inbox with 45 drafts freezes for 242 ms: every draft is drawn at once | `drafts.js:149` `draftsHTML` | Draw the first 15 and a "Show more" button | Low, S |

Not worth fixing: week (2,493 parts, 137 ms) and the 150-task day (1,788 parts, 100 ms) stay smooth when scrolled. Every other screen draws in under 190 ms.

## Memory

Forced garbage collection before each reading. Phone / laptop:

| | Start | 20 switches | 40 switches |
| --- | --- | --- | --- |
| Memory in use, MB | 11.6 / 11.5 | 11.9 / 11.8 | 11.9 / 11.9 |
| Parts on the page | 1,116 / 1,121 | same | same |
| Listeners | 99 | 99 | 99 |

## Paper savanna against today's look

Best of two quiet runs each, one after the other on the same computer. `main` alone varies by about 15% between runs.

| Phone, slowed 4 times | Today | Paper savanna | Paper savanna, old look chosen (one run) |
| --- | --- | --- | --- |
| Opening, ms | 2,224 | 2,375 | 2,702 |
| Longest freeze, ms | 560 | 699 | 903 |
| Home / Sleep / Money draw, ms | 122 / 77 / 235 | 167 / 110 / 264 | 133 / 83 / 281 |
| 20 screen switches, s of work | 5.3 | 7.5 | 6.3 |
| Memory after 40, MB | 11.9 | 12.2 | 12.0 |

The laptop difference is under 0.02 s a switch. The extra work is in recalculating styles, not in the cut edges or shadows: switching those off changed
nothing. Changing `html[data-land]` alone costs about 60 ms on the slowed phone, because every colour on the page is worked out again.

## Run it again

```
cd source && python3 build.py
python3 test/seed-180d/stress.py --save /tmp/before.json                                   # this copy
python3 test/seed-180d/stress.py --source /path/to/other/source --against /tmp/before.json  # another copy, for example Paper savanna
```

Takes about 3 minutes; `--quick` does spring only in 90 seconds, `--shots` saves pictures. Run both on the same quiet computer. Without `--against` it
fails only for things that are wrong anywhere: page errors, a screen that didn't draw, something too wide, or memory that keeps growing.
