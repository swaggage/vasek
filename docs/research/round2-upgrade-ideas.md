# Dingus round 2: upgrade ideas and polish audit

24/12/2026. Research only: no app code was changed. Checked against commit `2f8bf94` (the version with the food barcode scanner).

## The short version

1. **Best new idea: an exam and deadline runway.** Give Dingus a deadline and the hours it needs, and it spreads the study into your real free time.
2. **Best quick win for Sleep: an evening check that knows tomorrow.** An early lecture suggests an earlier alarm, a leave-by time and a gentle way to pay back lost sleep.
3. **Fix first: the background sky colour.** It fades so slowly that the screen redraws non-stop for much of the day. Deleting one line fixes it, and should help battery.
4. **Biggest feel upgrade: motion on sheets and buttons.** Panels vanish instantly, can't be swiped down, and most buttons don't react to a press.
5. **Nothing needs buying or installing.** Every idea is free, and no new code library is needed.

Reply with numbers to build: **1–7** for upgrades, **P1–P12** for polish, **T1–T10** for text and layout fixes, **V1–V3** for visuals.

---

## 1. New upgrades, ranked

Effort: S is about one small update, M is a normal feature, L is several updates. Impact and effort are my judgement.

| # | Upgrade | Areas it joins | Impact | Effort | How it reaches you |
|---|---|---|---|---|---|
| 1 | Exam and deadline runway | Calendar, Focus, Sleep | High | M–L | By itself |
| 2 | Evening check that knows tomorrow | Sleep, Calendar | High | M | By itself |
| 3 | Can I afford it? | Money, Shopping | High | M | By itself |
| 4 | Honest focus | Focus, Phone time | High | M | New phone build |
| 5 | Price-rise spotter | Money | Medium | S | By itself |
| 6 | Swap this exercise | Gym, recovery map | Medium | S–M | By itself |
| 7 | Two-week experiments | Review, Sleep, Food, Gym | Medium | M | By itself |

**1. Exam and deadline runway.** You say "Micro exam, 14/01, 20 hours". Dingus fills free gaps between lectures, prefers your morning peak, and spreads missed hours over the days left. It warns early if the hours no longer fit.
- *Why:* Dingus counts down to a date, but doesn't help you get there. Shovel, a student planner, is built around comparing study time available with each deadline [1]. One planner user complained that a ranked list "still leaves every task mentally active for me" [2].
- *Already there to build on:* free gaps, countdowns, the energy curve and the focus timer.

**2. Evening check that knows tomorrow.** One card at wind-down with up to three suggestions: move the alarm for an early start, "leave by 09:25" from a travel time you set once per place, and "20 minutes earlier for six nights" when you owe sleep. Nothing changes until you tap.
- *Why:* Dingus knows your timetable, alarm and sleep debt but doesn't join them up. RISE sells sleep debt and energy timing, but its store page gives no actual payback plan [3].
- *Note:* the alarm and payback parts were loose ideas in round 1 that never got a number. The leave-by time and single card are new.

**3. Can I afford it?** Add a planned buy ("trainers, £80, by Friday") and safe-to-spend drops now, with a dashed stream on the money river. The shopping list also says whether the priced items fit.
- *Why:* Monzo customers asked to "bring back left-to-spend" [4]. Your list already adds up prices, but never compares them with your money.
- *Not bank linking:* it only uses numbers already in Dingus.

**4. Honest focus.** After a session: "50 minutes, 6 of them in Instagram." No blocking and no telling off. Review can then show which hours are really quiet.
- *Why:* recent Forest reviews complain that it is "not blocking other Apps during the session" and has "a lot of friction and popups" [5]. Reporting avoids both problems.
- *Already there to build on:* the phone build reads app-use events for Phone time. It needs a small addition to report one time window.

**5. Price-rise spotter.** "Spotify went from £11.99 to £12.99", found in payments you captured or imported, with a tap to update the bill.
- *Why:* Emma and Rocket Money both sell this [6][7]. Dingus already spots new subscriptions, but not changed prices. Rocket Money ignores small changes, which is a sensible way to avoid false alarms.

**6. Swap this exercise.** The bench is taken or your shoulders are still sore, so one tap offers similar exercises. Fresher muscles on your recovery map come first. Choose "just today" or "from now on".
- *Why:* a user of an open-source gym app asked for exactly this on 11/12/2026, and it was built two days later [8]. Hevy's 2026 guide doesn't mention it [9].

**7. Two-week experiments.** Pick one change, such as no caffeine after 14:00. Dingus compares days with and without it and says plainly if there isn't enough data.
- *Why:* Bearable offers this with a subscription listed at $34.99 [10][11]. You already log sleep, food, gym and tags.
- *Limit:* it shows a link, not proof, and the wording should say so.

**Considered and left out:** meal planning, shared costs, automatic bank links, sleep stages, and everything on your never-again list. "Use this food soon" was dropped because I found no solid evidence for it.

### What is left on the old roadmap

| Item | Status | My view |
|---|---|---|
| 14. Laptop items reach a closed phone app | Not built | Leave it. Instant delivery needs a paid Google plan; the free version would be slow |
| 15. Barcode scanner | Built and shipped | Nothing left to build. Only needs trying on your phone |
| 16. Watch sleep stages | Dropped | No Galaxy Watch |
| 17. Automatic Revolut link | Not built | Leave it. UK support is unconfirmed and it needs a server |

---

## 2. New visuals

**V1. The cat's scarf: 14 real days in one picture** (high impact, M). Each day is a knitted row, 24 hours wide. Sleep, lectures, focus and gym are different stitches, so late nights and broken routines show as a crooked pattern. Tap a row to open that day. The cat already knits during focus. Goes in Review.

**V2. The lion's trail** (high impact, M, best built with idea 1). A savanna path runs from today to the exam. Hill height is the study planned that day, finished days turn green, and the lion stands where you really are. A steep hill warns you before a bad week.

**V3. Night sky** (medium impact, M). Every night is a star. Height shows bedtime, size shows hours slept, and colour shows the next morning's readiness. A steady routine forms a neat line. Goes in Sleep.

All three update by themselves and can be drawn without a 3D or chart library.

---

## 3. Motion and polish list

Role: Emil's `review-animations`, limited to the Day Dial, sheets, check-offs, pop-ups and tabs. File names below are inside `source/src/`.

### In plain English, in order

| # | Fix | Effort |
|---|---|---|
| P1 | Stop the non-stop background redraw | S |
| P2 | Sheets slide away instead of vanishing | S–M |
| P3 | Swipe a sheet down to close it | M |
| P4 | Buttons shrink slightly when pressed | S |
| P5 | Messages at the bottom slide in and out | S |
| P6 | Ticked habits leave straight away, not slowly | S |
| P7 | Faster tab changes | S |
| P8 | Calmer everyday ticks; save the big burst for finishing the day | S |
| P9 | Smoother sun and moon on the Day Dial | S |
| P10 | Smoother bars, shrinking titles and number rolls | M |
| P11 | No stuck highlights after tapping on the phone | S |
| P12 | Gentler "reduce motion" mode, and one shared set of speeds | S |

All of these update by themselves.

### P1, measured

I ran the real app in a test browser at phone size, sitting idle.

| Time of day | Style work per second | Main-thread work per second |
|---|---|---|
| 18:00, as shipped | 304.7 ms | 406.8 ms |
| 18:00, that one line removed | 0.0 ms | 2.6 ms |
| 12:00, as shipped | 0.0 ms | 2.7 ms |

The sky colour holds still from 10:00 to 16:00, so it costs nothing then. Outside those hours it runs whenever Dingus is on screen. These figures come from a test computer, not your phone, so the size of the battery saving is unknown. The existing quiet test, `source/test/quiet.py`, doesn't catch it.

### Exact findings

| Before | After | Why |
|---|---|---|
| **P1** `style.css:1902` `html{transition:--skyc 60s linear}`, refreshed each minute by `delight2.js:163` | Delete the transition | An inherited variable animating on the root restyles the whole page every frame. The colour is mixed in at only 15% |
| **P2** `app.js:1282-1289` hides the sheet and empties it at once; `style.css:169-170` enters from 34px with `ease-out` | Transition `translateY(100%)` to `0`, 300ms `cubic-bezier(.32,.72,0,1)`; leave in 200ms; fade the backdrop; empty it afterwards | It arrives from one place and leaves to nowhere. Exits need to exist, and be quicker than entrances |
| **P3** No drag handler found for sheets | Drag with pointer capture; close on distance or speed above 0.11; resist upward pulls | Sheets look draggable on a phone |
| **P4** Only two `:active` rules: `style.css:2352`, `:2402` | `:active{transform:scale(.97)}`, 160ms ease-out, on `.btn .chip .ht .tick .hb .pill .ib` | Tap highlight is switched off, so a press gives no answer |
| **P5** `app.js:1638-1644`, `style.css:233` toggles `hidden` | 400ms `ease` transition with `@starting-style` | It pops in and out |
| **P6** `style.css:329`, `:437` `leave .42s ease-in`; wait of 420ms at `app.js:495` | 200ms `cubic-bezier(.23,1,.32,1)`, and shorten the wait to match | `ease-in` starts slowly, so the tap feels late |
| **P7** `style.css:1768-1769` out 200ms, in 360ms; `delight.js:150-152` highlight 460ms with `scaleX(1.55)` | About 130ms out and 200ms in; highlight about 220ms with less stretch | Used tens of times a day, so it should stay under 300ms |
| **P8** `style.css:111-113`, `:289` 450ms keyframe pop from .8 to 1.15; burst at `delight.js:75-86` on every tick | Transition of 250ms or less; keep the burst for hold-to-tick and day complete | Keyframes restart when interrupted, and constant celebration wears off |
| **P9** `style.css:1664` `transition:left 1.2s,top 1.2s` | Move with `transform` | `left` and `top` force layout |
| **P9** `style.css:1716` `orb-in` starts at `scale:0` | Start at `.9` with opacity 0 | Things shouldn't appear from nothing |
| **P10** `style.css:876` `.fg-bar` and `:1046` `.gr-bar` animate `width` | `transform:scaleX()` from the left | `width` forces layout |
| **P10** `style.css:1925-1930`, `:2043-2045` animate `font-size` and `max-height` while scrolling | Scale and fade | Layout work on every scroll frame |
| **P10** `delight2.js:96` digits roll for 620ms | About 300ms | Numbers should be readable quickly |
| **P10** `delight2.js:66` sets `--ch` and `extra.js` sets `--rv` on a parent every frame | Set `transform` on the moving part | A parent variable restyles every child |
| **P11** No `(hover:hover)` check in `style.css`; `:hover` appears on 31 lines, including the dial at `:1685` | Wrap in `@media (hover:hover) and (pointer:fine)` | Touch screens leave hover stuck on |
| **P12** `style.css:19` removes all motion with `!important` | Keep opacity and colour fades, remove movement | Reduced motion means gentler, not none |
| **P12** More than 20 different hand-written curves | Three shared ones: out, in-out, drawer | One feel across the app |

### Verdict: Block

- **Feel-breaking:** P2, P3, P4, P5, P6, P7.
- **Missed simplifications:** P8, P12 shared curves.
- **Performance:** P1, P9, P10.
- **Interruptibility:** P2, P3, P8.
- **Origin and cohesion:** the Day Dial's `scale:0`, and sheets that leave to nowhere.
- **Accessibility:** P11, P12.

"Block" is the skill's word for "don't call this polished yet". Nothing is unsafe.

**Leave these alone:** laptop tabs that skip the slide, Escape closing at once, background animations that pause when idle, the hold-to-tick timing, and the longer day-complete moment. The dial's opening sweep only plays at start-up, so 1.3 seconds is fine.

---

## 4. Long text, empty screens and small phones

Role: Emil's `break-ui`. I filled a scratch copy with extreme, empty and one-item data, then opened 21 screens at two phone sizes and one laptop size, in English and Russian. There were no crashes, no `undefined` or `NaN`, and no page that scrolled sideways.

### What broke

| # | Severity | Field | Worst-case value | What happens | Fix |
|---|---|---|---|---|---|
| T1 | Ugly, everyday | Home and Week titles | "Good afternoon", "This week" | Cut to "Good afterno…" and "This w…" at 390px, even with no data | `style.css:803-804`: shrink to fit, as `fitText` does |
| T2 | Broken | Task title | A long web address | Runs under the tick and off the row | `style.css:101`: `overflow-wrap:anywhere` |
| T3 | Broken | Life, Payments coming up | A long one-word name | Covers the £ amount | `life.js:335` (`subRow`): let the name shrink and wrap |
| T4 | Broken | Shopping item | Note, shop, price and quantity together | Name is squeezed, "× 144" overlaps the note, price runs off | `style.css:1007-1011`, `:1591-1592`, `life.js:547`: put the note on its own line |
| T5 | Broken | Day view on a phone | Four or more things at once | Titles disappear and ticks overlap the next item | `style.css:66`, `:836-838`: show two or three columns, then "+2 more" |
| T6 | Broken | Event place | A long address | Runs off the card in the day list | `style.css:103`: allow wrapping |
| T7 | Broken, extreme | Money totals | £489,169.09 | Cut off on Home tiles and the Money page | `delight3.js:244`: add `.mh-n` and `.ht-n` to `fitText` |
| T8 | Ugly | Companion in Russian | "Маленький" | Growth-stage names are cut | `style.css:1274`: smaller text or two lines |
| T9 | Ugly | Russian mode | Focus header and companion line | Some English remains | `app.js:1095`, `home.js:257`: add the translations |
| T10 | Fragile | Small tap areas | Chips and switches | 32 to 38px tall; 44px is a safer minimum | `style.css:160`, `:990`: enlarge the tap area, not the look |

T1, T8 and T9 happen in normal use. T7 needs very large amounts.

### Decisions for you

- **T5:** I'd show "+2 more" rather than shrink further.
- **Task names have no length limit.** I'd leave them unlimited and let them wrap.

### What held up

Empty Home, Sleep, Money, Gym, Food, Shopping and Review screens all say what to do next. Emoji, special characters, plurals and laptop layouts also held up. An automatic warning about recovery-map labels overlapping was a false alarm when I looked at the picture.

**The test:** a throwaway script, not saved in the repo. If you build the T list, a permanent version should go in `source/test/`.

---

## 5. How other apps compare

Role: Emil's `ui-research`.

**Recommendation:** don't add more screens. Dingus's edge is that its areas share data, so join them up (ideas 1 to 4) and make the taps feel better.

| Finding | Who | How I know | For us |
|---|---|---|---|
| Study time is weighed against each deadline | Shovel [1] | Documented | Idea 1 |
| Sleep debt and energy timing are the pitch; no payback plan is described | RISE [3] | Documented | Idea 2 |
| Alerts when a subscription goes up | Emma [6], Rocket Money [7] | Documented | Idea 5 |
| Supersets, rest timer, plate calculator and muscle charts | Hevy [9] | Documented | Mostly there already; add swaps |
| Compares days with and without a habit, and warns about cause | Bearable [10] | Documented | Idea 7 |
| Alarms that "never activated" or "just won't ring" | Alarmy reviews [12] | Documented | Reliability comes before new alarm features |

**Skip:** streak pressure, pop-ups that sell, locked history and AI-only food scans. A competitor's study of 946 US App Store reviews lists paywalls, ads and scan accuracy among the main diet-app complaints [13]. Treat it as a lead, since the author sells a rival app.

**Couldn't check:** I had no phone to use these apps on, so nothing here is measured or seen in the apps themselves. Shopping and calendar evidence is thinner. An AnyList reviewer complained on 30/04/2026 that prices weren't remembered and it was "just a chore to use" [14]. I couldn't open a reliable source on Google Calendar and travel time.

---

## 6. The tools you asked about

### Is a component library needed?

No. `android-app/package.json` holds only four Capacitor packages, and the website has none. Most of what `pick-ui-library` recommends is for React, which Dingus doesn't use. Dingus already has its own sheets, charts, drag and rolling numbers. Copy the timing values instead.

### Did last30days work?

Only partly. I read its instructions and ran it on Python 3.12.3.

| Source | Result here |
|---|---|
| GitHub | Reachable in the probe, but rate-limited in the real run without a login |
| Reddit | Blocked |
| Hacker News | Blocked by this workspace's network settings |
| Polymarket | Blocked by this workspace's network settings |
| X, YouTube, TikTok, Instagram and others | Need keys, sign-ins or extra tools, so not set up |

Its setup check called four sources "available", but the real search for 24/11 to 24/12/2026 returned **0 results**. The evidence above comes from normal web search. Several quotes are older than 30 days and are dated where it matters.

### Should they be saved in the repo?

| Skill | Save it? | Why |
|---|---|---|
| `review-animations` | Yes | Found the most useful problems. 28 KB |
| `break-ui` | Yes | Good check before each release. 32 KB |
| `emil-design-eng` | Yes | Useful rules while building. 32 KB |
| `ui-research` | Optional | Good for the next research round. 16 KB |
| `pick-ui-library` | No | Mostly for React |
| `last30days` | No | About 20 MB of outside code, and it found nothing here |

If you say yes, copy the files into `.claude/skills/` at a fixed version (`82d613b`) with their MIT licence. I haven't added any.

---

## Suggested order

1. **Polish pack:** P1, P2, P4 to P7, T1 to T4. Small, safe and noticeable every day.
2. **Idea 2:** strengthens Sleep, your flagship.
3. **Idea 1 with V2:** the big one.
4. **Idea 3 with 5:** makes Money useful without typing.

## Sources

Opened unless marked. Quotes are from users except where noted.

1. [Shovel, study apps guide](https://shovelapp.io/the-25-best-study-apps-for-college-students/). The maker's own page.
2. [one-by.one, planner comparison](https://one-by.one/blog/best-planner-app). Sells its own planner; quotes Reddit users, this one from October 2026.
3. [RISE on the App Store](https://apps.apple.com/us/app/rise-sleep-tracker/id1453884781).
4. Monzo Community 2026 wish list, posts from 23–24/12/2025, on community.monzo.com.
5. [Forest reviews from Google Play](https://caitty.com/app-reviews/android/cc.forestapp), December 2026.
6. [Emma, recurring payments](https://emma-app.com/features/recurring-payments/). The maker's own page.
7. [Rocket Money, price increases](https://www.rocketmoney.com/learn/personal-finance/is-there-an-app-that-can-tell-me-when-my-subscription-price-increased), 06/07/2026. The maker's own page. It alerts above $1.99 and 5%.
8. [Bloom workout tracker, request 158](https://github.com/RuneHerreman/bloom-workout-tracker/issues/158), 11/12/2026.
9. [Hevy 2026 features guide](https://help.hevyapp.com/hc/en-us/articles/33106320824727-Everything-You-Need-to-Know-About-the-Hevy-App-2026-Features-Guide). The maker's own page.
10. [Bearable, health experiments](https://bearable.app/support/tips/health-experiments-a-guide-to-learning-how-your-habits-impact-your-health/). The maker's own page.
11. [Bearable, experiments and price](https://bearable.app/experiments-portal/).
12. [Alarmy on Google Play](https://play.google.com/store/apps/details?id=droom.sleepIfUCan&hl=en). Reviews from 10/04/2026 and 04/07/2025.
13. MyNetDiary Diet App Scorecard, November 2026. Published by a competitor.
14. AnyList reviews on Trustpilot, 30/04/2026.

Skills: [emilkowalski/skills](https://github.com/emilkowalski/skills) at `82d613b` and [mvanhorn/last30days-skill](https://github.com/mvanhorn/last30days-skill) at `d95277f`, both MIT.
