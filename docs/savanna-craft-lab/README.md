# Savanna craft lab

A cut-paper kit and a page that shows it off, made for the Paper savanna look. Everything on the page is made up: Alex, the amounts, the songs and the exam.
Nothing here is part of Dingus. No file outside this folder was changed, and Dingus does not load any of it.

**To see it:** download the folder and double-click `index.html`. It works offline and asks nothing of the internet.

| File | What it is |
| --- | --- |
| `savanna-material.css`, `savanna-defs.svg`, `textures.js` | Paper: colours, three heights, torn edges, thread, tape, grain |
| `lighting.js` | The seven lights, the seven weathers, and every minute between |
| `landscape.js` | Sky bands, mountains, hills, sun and moon |
| `mascots.svg`, `mascots.js` | Dingus the lion (six poses) and Saint Gerald the cat (five poses) |
| `scenes-and-icons.svg` | Six quiet scenes, three verbs, eight stamps, 20 icons |
| `interactions.js`, `sound-foley.js` | Seal, scraps, shooting star, dragging; sounds and the background mixer |
| `sprites.js` | The three SVG files in one script, so the page opens from a folder. Made by `node tools/pack.mjs` |
| `index.html`, `showcase.*`, `screens.js`, `postcard.js` | The showcase only |

Read next: [`INTEGRATION.md`](INTEGRATION.md) (how to take parts of it) and [`WOW-FEATURES-SPEC.md`](WOW-FEATURES-SPEC.md) (which features are worth building).

Checks: `node test/check.mjs`, or one part at a time: `look contrast idle drag card sound calm hands`. Add `phone` or `laptop` to do one size of `look` or `idle`.
They need Node's Playwright with its Chromium. After changing an SVG, run `node tools/pack.mjs`.
