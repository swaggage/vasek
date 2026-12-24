# Prototypes

Drafts to look at and try. Nothing in this folder is part of Dingus, reads its data or changes how it works. Every name and number is made up.

Open `index.html` first. It puts the three new looks next to today's, opens each one at phone or laptop size, and says how big the job is and what it does to the battery.

| Page | What it is |
|---|---|
| `concept-a.html` | Look A, Paper savanna: Home, Sleep and Money |
| `concept-b.html` | Look B, The watch: Home, Sleep and Money |
| `concept-c.html` | Look C, Highlighter: Home, Sleep and Money |
| `day-dial-v2.html` | Sun, cloud and UV round the day, drag to any time, bedside clock |
| `night-sky-v2.html` | Four weeks of nights, with a card for each and a weekday or weekend filter |
| `gerald-den.html` | Saint Gerald the cat at home: resting, asleep, focusing, back from the gym |
| `money-river-v2.html` | Money in, bills, planned buys, shopping list, safe to spend |

Each page is one file, works offline, and is in English and Russian (`#ru` or `#en` at the end of the address). The only thing that can go online is the live weather button on the Day Dial. It is off until pressed, asks Open-Meteo for London, and falls back to the sample if there is no answer.

## Changing one

Edit `src/`, never the built files, then:

    python3 docs/prototypes/src/build.py
    python3 docs/prototypes/test/check.py
    python3 docs/prototypes/src/shots.py

`check.py` needs Playwright and Pillow and takes about two minutes. The rules each look follows are in `design-system/MASTER.md`.
