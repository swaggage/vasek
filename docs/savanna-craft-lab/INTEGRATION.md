# Taking the paper kit into Paper savanna

Paper savanna went live on 25/12/2026 (pull request 39). Names of Dingus files and functions were read from its branch just before (commit `6d00ea8`); check them again first.

## Before you start

- **Names were chosen not to clash, but search again.** CSS classes and variables start `cp-`, mascots `mg-`, symbols `sn- pc- vb- st- ic- cp- mg-`. Dingus already uses the
  classes `pc-…` and the values `cp-open`, `cp-now`, `st-open`, `st-own`, `st-reset`, `st-split`. The kit uses `pc-` and `st-` **only as symbol ids**, never as classes. Keep it so.
- The kit makes these globals: `Textures Lighting Land Mascots Paper Foley`. The showcase adds `Postcard Screens Show`; leave `Screens` and `Show` behind.
- Each script is wrapped in its own function, so joining the files in `parts.py` can't silently replace a Dingus function.
- **Names, settled by the owner on 25/12/2026:** Dingus is the lion, Saint Gerald is the cat. `design-system/MASTER.md` says the same of the cat.

## What it weighs

Plain size, then gzipped (what is really downloaded). For scale, Dingus's `app.js` is 1,570 KB, 530 KB gzipped (25/12/2026).

| Part | Needs | KB | KB gzipped |
| --- | --- | ---: | ---: |
| `savanna-material.css` | | 17.3 | 4.8 |
| `textures.js` | | 3.0 | 1.5 |
| `lighting.js` | material | 8.3 | 3.5 |
| `landscape.js` | lighting | 6.7 | 2.7 |
| `mascots.js` | `mascots.svg` | 5.1 | 2.2 |
| `interactions.js` | | 9.5 | 3.6 |
| `sound-foley.js` | | 9.1 | 3.6 |
| `sprites.js` | (all three SVGs) | 203.5 | 26.8 |
| **The whole kit** | | **262.5** | **48.7** |
| `postcard.js`, if wanted | landscape, mascots, sprites | 10.0 | 4.5 |

The drawings alone, gzipped: `mascots.svg` 11.8, `scenes-and-icons.svg` 13.6, `savanna-defs.svg` 2.1. Take only the symbols you use: the 20 icons are a small part of the second file.

## Copy-in steps

1. Copy the wanted scripts into `source/src/`. Add them to `FILES` in `source/parts.py` after `savanna.js` and **before** `sleep.js`, which must stay last.
2. Append `savanna-material.css` in `build.py` and `build_pwa.py` after `savanna.css`. Its values sit on `:root` and `.cp-lit`, and nothing is styled unless it has a `cp-` class, so the look before is untouched.
3. `sprites.js` puts the drawings at the top of `<body>` when it runs. If you only take some symbols, delete the rest from the SVG and run `node tools/pack.mjs` again.
4. Map the colours (next section), so the kit follows `data-land` instead of bringing its own light.
5. Wire up movement, buzz and sound (below), then add the new pictures' Russian labels with `T2('English', 'Русский')`.
6. Rebuild, run `test/savanna.py`, `quiet`, `motion` and `worst.py`.

A website change like this updates by itself. It needs no phone build.

## Colours

Use Dingus's own values where a card only needs to look like paper:

```css
html[data-look=savanna] .cp-lit{--cp-paper:var(--s1);--cp-ink:var(--ink);--cp-acc:var(--acc);--cp-title:var(--game);--cp-text:var(--body)}
```

Don't call `Lighting.apply` on those: it writes its own values straight on the element and would win. Keep it for scenes that should follow the hour. The rest is mixed from those. Where they should match exactly rather than nearly, override them too:

| Kit | Paper savanna | |
| --- | --- | --- |
| `--cp-ground` | `--bg` | under everything |
| `--cp-paper` `--cp-paper2` `--cp-paper3` | `--s1` `--s2` `--s3` | sheet, front sheet, button |
| `--cp-ink` `--cp-mut` | `--ink` `--mut` | words, quiet words |
| `--cp-acc`, words on it `--cp-shade` | `--acc`, `--on` | the main colour |
| `--cp-acct` | `--acc` | the main colour as small text; a little paler, because grain eats contrast |
| `--cp-sage` `--cp-lilac` `--cp-river` `--cp-coral` | the same names without `cp-` | |
| `--cp-cut` `--cp-cut2` `--cp-cutb` | `--cut` `--cut2` `--cutb` | the hand-cut edges |
| `--cp-lift1` `--cp-lift2` `--cp-lift3` | `--psh` is the nearest | shadows that turn with the sun |

Set by the light, one value each: `--cp-sky1` to `--cp-sky4`, `--cp-land`, `--cp-glow`, `--cp-shade`, `--cp-sx` and `--cp-sy` (which way shadows fall), `--cp-len` (how long), `--cp-star`, `--cp-lamp`.

`clip-path` trims an outside `box-shadow`, so `.cp-sheet` draws its paper on `::before` and its shadow behind it. If you put a sheet inside another clipped box, the shadow goes.

## Symbols

Use one with `<svg viewBox="…"><use href="#name"/></svg>`. The viewBox is on each `<symbol>`.

- **Icons** (24 × 24, one colour, `currentColor`): `ic-home ic-sleep ic-money ic-gym ic-food ic-focus ic-weather ic-inbox ic-music ic-review ic-settings ic-back ic-add ic-lock ic-unlock ic-swap ic-share ic-postcard ic-stamps ic-sound`
- **Quiet scenes**: `sn-inbox-empty sn-gym-empty sn-money-locked sn-first-star sn-offline-camp sn-zero-spend`
- **Verbs**: `vb-seal vb-seal-paw vb-button vb-press-here`
- **Stamps**: `st-first-star st-streak-7 st-gym-pr st-zero-spend st-rainy-walk st-focus-hour st-early-morning st-exam-checkpoint`
- **Landscape pieces**: `pc-tree pc-giraffe pc-tent pc-lantern pc-cloud-a pc-cloud-b pc-bolt pc-grass pc-raft`
- **Mascots** (don't `<use>` these, call `Mascots.mount`): `mg-dingus` (the lion) `mg-gerald` (the cat)
- **Paper parts**: filters `cp-rim-warm cp-rim-cool`, pattern `cp-grain`, clip paths `cp-torn cp-torn-core cp-deckle`, `cp-tape cp-washi cp-brad`

## Calls

```js
Textures.grain();                                   // once, at start. One 160 px tile, kept in --cp-grain

const light = Lighting.at(18 * 60, 'clear');         // any minute of the day, any of the 7 weathers
Lighting.apply(el, light);                           // el has the class cp-lit
Lighting.preset('golden', 'rain');                   // or one of: dawn morning midday golden dusk night bedside-dim

const lion = Mascots.mount(box, 'dingus', 'focus-lamp'); // box can be a button
lion.set('sleep-curled'); lion.react(); lion.remove();
// dingus: morning-ready focus-lamp gym-pr-celebrate exam-trail-walk tired-low-readiness sleep-curled
// gerald: knitting-scarf rain-umbrella cold-scarf-beanie sunny-chill night-dozing

Paper.seal(button, true);                            // a .cp-seal button: wax, puff of ink, thud, buzz
Paper.scraps(host, x, y); Paper.shootingStar(host, { x, y }); // host is position:relative. Both clean up after themselves
Paper.drag(el, move, { start, end });                 // move() at most once a frame, only while a finger is down
Paper.swap(box, change);                              // view transition, or a fade

Foley.on();                                          // ONLY inside a tap, click or key press
Foley.set('rain', .4); Foley.play('stamp'); Foley.mute(true); Foley.off();
```

Saint Gerald's fur takes `--mg-coat`, `--mg-stripe` and `--mg-belly`, so it can wear the companion's colours.

## Join it to what Dingus already has

- **Buzz:** don't use `Paper.opt.haptics`. Dingus's `haptic('light' | 'tick' | 'done' | 'celebrate' | 'purr')` in `delight.js` already uses the phone's own motor. Call it next to `Paper.seal` and `react()`.
- **Sound:** set `Paper.opt.sound = k => { if (soundsAreOn) Foley.play(k); }`. Dingus already has two audio engines (`audio()` in `app.js`, `MCTX` in `sleep2.js`). Pass `Foley` one of them rather than running a third, and respect the phone's ring mode as the other small sounds do.
- **Calm motion:** `reduceMo()` is the app's answer. Set `Paper.opt.calm` from it, or put the class `cp-calm` on `<html>`.
- **Clock:** there is no timer in the kit. If the light should follow the real time, change it from `beat()`, once every few minutes, and only while the page is seen.
- **The phone's top bar:** call `barTint()` after the sky changes colour.

## Speed rules it keeps, so please keep them

- Grain is a picture made once. There is no `feTurbulence`, and no `backdrop-filter`.
- Hills cast shadows with a few wide faint lines. `drop-shadow` is only on cut-out shapes. `mascots.svg` has none on its parts.
- Between touches: no frame loop, no timer, no animation.
- **A light change restyles everything under the element it is set on.** That is the expensive part. Put `cp-lit` on small layers, not on the whole page, and during a drag let them take turns, as `relight()` in `showcase.js` does. Doing that cut the long frames from 104 to between 8 and 19 with the processor slowed four times.
- `content-visibility: auto` (`.cp-later`) only on things that start off screen.

## Browser support

| Used | Where it is missing |
| --- | --- |
| [`linear()`](https://web-platform-dx.github.io/web-features-explorer/features/linear-easing) springs | `cubic-bezier()` written first |
| [`shape()`](https://web-platform-dx.github.io/web-features-explorer/features/shape-function) torn edges | the SVG clip paths `cp-torn` and `cp-deckle`. Newer than the rest: Chrome 135, Firefox 148, Safari 18.4 |
| `oklch(from …)` and `color-mix()` | plain colours in the CSS, and `lighting.js` works the mixes out itself |
| View transitions, `@starting-style` | a short fade, or nothing |
| [`navigator.vibrate`](https://caniuse.com/mdn-api_navigator_vibrate) | does nothing on Safari and iPhone |

Run in Chromium 159 only. I also ran the page with these features reported as missing: the JavaScript mixes came out the same colours as the CSS ones and nothing threw an error. A truly old browser was not tried. A few showcase-only parts (clouds, envelope) use `color-mix()` directly and need Chrome 111.

## What was measured, and what wasn't

Desktop Chromium in a cloud computer with no graphics card, 25/12/2026. The numbers are in the pull request. **Nothing was tried on a real Galaxy A54 or inside the Android app**, so smoothness, buzz, sound and saving the postcard there are unproven.
