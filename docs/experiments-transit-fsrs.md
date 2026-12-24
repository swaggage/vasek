# Two-week experiments, live transit and questions for an exam

Three try-outs, all off until switched on in Settings, under **Try-outs**. While one is off it shows nothing, asks the internet for
nothing and saves nothing. Switching it off again hides it and keeps what it saved. They're website code, so they update by
themselves and need no new phone build.

## 1. Two-week experiments

**Try it:** Settings, Try-outs, Two-week experiments, then Open experiments. "Show a made-up month" shows 30 example nights straight
away. It's worked out on the spot, marked as made up, and never saved.

1. Pick one change: no late caffeine, lights out earlier, music off before bed, or no screens in bed.
2. For 14 days Home asks one question a day ("No caffeine after 14:00?"). "Lights out earlier" needs no answers, because the sleep log shows it.
3. After day 14, Review, Patterns compares those nights with the 14 before.

What keeps it honest (`source/src/exper-core.js`):

- The result is time asleep, chosen before it starts. Other rows are shown but never judged.
- No peeking: nothing is shown before day 14.
- Under 5 logged nights on either side it says "Not enough nights to say" and gives no number.
- Otherwise it gives a 95% Welch interval, widened when a night resembles the one before it. If that includes zero, the answer is "No clear difference". Under 10 minutes it's "too small to matter".
- Before starting, it says how big a change two weeks could spot, from how much the last 14 nights varied.
- It always says that two weeks is a small sample, that before-and-after can't prove a cause, and what else differed (weekends, day tags).

Data: `me.exp[id] = { k, from, len, t, ans, end, at }`.

## 2. Live buses and trains

**Try it:** Settings, Try-outs, Live buses and trains, then Keys and an example. "Show an example" needs no key.
To use it, paste a key, open Travel time in the evening check, and press "Link a stop or station".

From 2½ hours before something at a linked place, Home shows which bus or train to get and moves "Leave by" with it. The evening before,
live times don't exist yet, so the evening check keeps the travel time you set and says when live times start.

| Service | What it gives | Changes "Leave by"? | Key |
| --- | --- | --- | --- |
| Reading Buses open data | Predictions for one stop | Yes | Free, from reading-opendata.r2p.com |
| Rail Data Marketplace, Live Departure Board | Departures, platforms, cancellations | Yes | Free, from raildata.org.uk |
| DfT Bus Open Data Service (BODS) | Where buses are now | **No** | Free, from data.bus-data.dft.gov.uk |

**BODS has no stop predictions.** It publishes timetables, fares and vehicle positions. So it only says whether buses on your line have
been seen moving in the last 10 minutes.

- **Keys** are typed in by you and kept in that browser only (`localStorage`, `vasek.tp`). They're never in your account, a backup or this repository. Paste them once on each device. Anyone who can use the device could read them.
- **When something goes wrong** (no key, no internet, key refused, too many requests, nonsense, or times over 10 minutes old) it says so and falls back to your own travel time.
- **It asks** once a minute at most and only while Home is open, then waits 10 minutes after "too many requests" and an hour after a refused key.
- **Not tried for real.** All three addresses were checked on 24/12/2026 and they answer, but only to refuse a missing or wrong key. What's inside a real answer comes from other people's published code, and the tests use made-up answers (`source/test/fixtures/transit.json`).
- **In a laptop browser** Reading Buses and the rail service allow a website to ask (checked on 24/12/2026). BODS doesn't, so it only works in the phone app, which asks through the phone itself.

Data: `settings.lab.stops[place or calendar] = { src, stop, line, to, op, walk, ride }`.

## 3. Questions for an exam

**Try it:** Settings, Try-outs, Questions for an exam. Then on Home, in a countdown that has study hours, press Add questions.

One question per line, with ` = ` before the answer if there is one. Say how well each came back, and it returns shortly before you'd
forget it, never later than the day before the exam. New ones are spread over the first half of the days left. The share that
"should come back on the day" is an estimate from average learners, not a measurement of you.

- The timing is FSRS-6 with its standard weights, written as one small file with no dependencies (`source/src/fsrs.js`).
- `ts-fsrs` 6 needs Node 24 or later and brings in a second package. Node here is 22, so the small version was written and checked against answers from `ts-fsrs` 5.4.2 (`source/test/fixtures/fsrs-vectors.json`).
- FSRS and `ts-fsrs` are by Open Spaced Repetition, MIT licence: https://github.com/open-spaced-repetition/ts-fsrs

Data: `recall/decks/<countdown> = { cards }`, included in backups.

## 4. Old roadmap items 14 and 17

**14. Laptop items reach a closed phone app.** Something added on the laptop would remind you on the phone even when Dingus hasn't been
opened there. The test set for it: an item added on the laptop reminds a closed phone app.

- Instant delivery needs a server (Firebase functions), and that needs a Firebase plan with a payment card on it.
- **Recommendation: keep skipping the instant version.** A free, slower one is worth another look when a phone build is planned anyway: the phone checks every so often in the background. Android decides when, so it could be late by 15 minutes or much more, and it isn't right for anything urgent.

**17. Enable Banking, an automatic Revolut link.** Transactions would arrive from the bank instead of from notifications and statements.
The test set for it: the UK account links in a free trial.

- UK support is unconfirmed, it needs a server to hold a secret, access has to be renewed about every 180 days, and bank data would pass through a third company.
- **Recommendation: skip it for good.** Card notifications and statement import already cover it with nothing leaving your own account.

## 5. Weather and Gmail script fixes

The new edge-case tests found faults in the code from pull request 29. They're fixed here:

- Weather with no rain figures said "No rain expected". It now says it doesn't know.
- A rainy weather code was ignored when the figures were missing.
- After "too many requests" it asked again every 5 minutes. It now waits an hour.
- The Gmail script could add the same emails twice if Google Calendar failed half-way.
- A damaged list of seen emails stopped the Gmail script for good.

The Gmail script also has `tryOut()`, a trial run that saves nothing and prints only counts and dates.

## Merging

This branch was made on top of pull request 29 (`feat/weather-steps-inbox`), so **merge 29 first**. Merging this one alone would also bring
29's phone files into `main`, which starts a phone build. Files at the repo root aren't rebuilt here. At merge:
`python3 build.py && python3 build_pwa.py && cp -a pwa/. ../` from `source/`.

## Tests

```
cd source
for t in fsrs exper transit weather-edge gmail-dry; do node test/$t.test.js; done
for p in off exp tp srs; do python3 test/lab.py $p; done
```
