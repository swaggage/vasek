# Dingus design system (draft)

Status: **look A, Paper savanna, was picked on 24/12/2026** and is the app's look, with the watch from B on the Day Dial. The app's own colours and shapes are in `source/src/savanna.css`; that file wins where it differs from here. B and C are kept as a record of what was tried.

See them moving: `docs/prototypes/index.html`. The colour tables below are checked against the mock-ups by `docs/prototypes/test/check.py`, so they cannot drift apart.

## 1. Why a system at all

Counted in `source/src/style.css` on 24/12/2026:

| | Different values in use | Proposed |
|---|---|---|
| Colours | 151 | 12 to 15 named ones |
| Letter sizes | 42 | 7 |
| Corner sizes | 47 | 3 |
| Shadows | 65 | 2 |

Most of the "nearly right" feeling comes from this. A new look is the moment to fix it, because every rule gets touched anyway.

## 2. Shared by all three looks

These do not depend on the pick.

### Space
Keep today's scale: 5, 8, 13, 21, 34, 55. Nothing in between, except 2 to 4 inside a drawing.

### Letters
Seven sizes on a phone: 13, 15, 17, 21, 26, 34, and one large size per screen that belongs to the look. Reading text is never under 15, labels never under 12. Numbers that sit in columns or change in place use equal-width digits. Every font needs Cyrillic.

### Movement

| Name | Value | For |
|---|---|---|
| `--eo` | `cubic-bezier(.23,1,.32,1)` | things arriving or answering a tap |
| `--eio` | `cubic-bezier(.77,0,.175,1)` | things moving from place to place |
| `--ed` | `cubic-bezier(.32,.72,0,1)` | sheets from the bottom |

- Anything done many times a day takes under 300 ms. A press answers in 100 to 160 ms.
- One arrival per screen, 1.2 seconds at most, and only the look's own signature.
- Nothing loops for ever. A screen left alone must have no running animation and use no measurable processor time.
- With reduced motion on, nothing moves. Colours may still fade.

### Touch and reading
- Everything you can tap is at least 44 by 44 on a phone.
- Text contrast is at least 4.5 to 1, or 3 to 1 at 24 px and over.
- Colour never carries meaning alone. There is always a word, a tick or a position too.
- A visible outline for keyboard focus, on every control.
- Works at 360, 390, 1366 and 1920 wide, in both languages, with no sideways scroll and no text touching other text.

### Lion and cat
- The lion carries **state**: how ready you are, where you are in the day. The cat, Saint Gerald, carries **mood**: asleep at night, awake by the money.
- Each appears once on a screen at most, always doing something the screen is about. Never as a sticker in a corner.
- The photo of the lion stays top left on every screen and in the app icon.

### Words
Sentence case. Say the thing itself ("Wrap presents", not "Next task: Wrap presents"). UK dates (24/12), 24-hour time, £ with pence. A button says what happens.

### Do not go back to
- Bright cards with cat ears and scalloped yellow buttons (tried and turned down on 23/12/2026).
- The day as a plain timetable of numbers and lines (tried and turned down on 23/12/2026).
- A grid of same-sized rounded cards, whatever the colour.

## 3. Look A: Paper savanna

**Idea:** layers you could pick up. Each screen is a landscape cut from paper, and the landscape is the information. Depth says what matters: the front sheet is the thing to do.

**Letters:** Piazzolla (heavy, 800 to 850) for names and figures. Golos Text for everything else. **Large size:** 66 phone, 88 laptop.

| Token | Home | Sleep | Money | For |
|---|---|---|---|---|
| `--bg` | `#10231F` | `#0D1330` | `#0E262B` | the ground |
| `--s1` | `#1C3A34` | `#1C2650` | `#1A3F45` | a sheet |
| `--s2` | `#2A5048` | `#2C3869` | `#28565D` | the front sheet, the menu |
| `--mut` | `#BFD0C0` | `#BCC4E6` | `#B5D0D0` | quieter words |
| `--acc` | `#FFB25E` | `#FFD98A` | `#FFB25E` | the one main button, flags |

| Token | Value | For |
|---|---|---|
| `--ink` | `#F8F0DC` | words |
| `--sage` | `#A9D498` | money, done |
| `--lilac` | `#C3B1F2` | sleep, bills |
| `--river` | `#6CC5DA` | water, short nights |
| `--coral` | `#F58E6C` | shopping list |

- **Corners:** none are round. Sheets are cut slightly off-square with `clip-path`. The words on them stay straight.
- **Depth:** one shadow, `0 10px 16px rgba(4,10,12,.42)`. Two levels only: sheet and front sheet. One front sheet per screen.
- **Signature:** the layers rise once when a screen opens, back to front, 0.9 seconds.
- **Watch out for:** every new screen needs its own scene. Screens you use fast, such as adding a task, get sheets and no scene.

## 4. Look B: The watch

**Idea:** an instrument, not a dashboard. One dial per screen holds the picture, and plates below it hold the words.

**Letters:** Jost only, 450 to 600. **Large size:** the dial itself. Figures on plates are 38 phone, 46 laptop.

| Token | Value | For |
|---|---|---|
| `--bg` | `#0B1420` | the case |
| `--plate` | `#142335` | plates |
| `--deep` | `#08101A` | sunk holes: ticks, windows |
| `--ink` | `#F4ECD8` | words, daytime on the ring |
| `--mut` | `#A9B8C8` | quieter words |
| `--hand` | `#FF6B3B` | now, and the one main button |
| `--lume` | `#B9F3CC` | sleep, money, done: whatever should glow |
| `--brass` | `#E0B96E` | times, bills |
| `--sky` | `#7FB9E6` | focus, shopping list |

- **Corners:** 50% for dials and ticks, 10 for plates, 7 for buttons.
- **Depth:** raised (a light top edge) for what you press, sunk (a dark top edge) for what you read. Nothing floats.
- **Signature:** the hand swings to its place once, 1.1 seconds. It then steps once a minute, and only while the screen is open.
- **Watch out for:** a dial needs something that goes round. Shopping, notes and settings get plates only. A fake dial is worse than none.

## 5. Look C: Highlighter

**Idea:** Dingus just tells you. One sentence per screen, with marker over the parts that matter. The quietest of the three.

**Letters:** Onest only, 450 to 800, set tight at large sizes. **Large size:** up to 124 phone, 224 laptop, for one figure on Sleep and Money.

| Token | Value | For |
|---|---|---|
| `--bg` | `#25262B` | the page |
| `--s1` | `#32343B` | second buttons |
| `--paper` | `#F3F1EA` | the one bright sheet, the main button |
| `--ink` | `#F3F1EA` | words, pen lines |
| `--mut` | `#B4B6BF` | quieter words |
| `--on` | `#1B1C20` | words on marker and on paper |
| `--yel` | `#FFE14A` | time and tasks |
| `--grn` | `#86F0A0` | money |
| `--lil` | `#C7B2FF` | sleep |
| `--pnk` | `#FF9CC2` | habits |
| `--org` | `#FFB15C` | a fourth part of a whole, never on its own |

- **Corners:** 6 for the sheet, full for buttons, uneven for marker strokes.
- **Depth:** none. No shadows. One bright sheet per screen is the only layer.
- **Signature:** ticking something off draws the marker across it, 0.28 seconds.
- **Marker rule:** three strokes at most in a sentence, and always over a real figure or name. Each colour means one area. The exception is a split of one total, where the four colours are parts and each is labelled.
- **Watch out for:** the sentences. Each needs a version for nothing planned, running late, over budget and no data, in both languages.

## 6. Parts and their states

| Part | Normal | Pressed | Keyboard focus | Done or on | Cannot be used |
|---|---|---|---|---|---|
| Main button | filled in the look's main colour, one per screen | A and C shrink to 97%, B sinks 3 px | 3 px outline, 3 px away | | words stay readable, fill goes to the plain button |
| Plain button | filled a step above its background | the same | the same | | the same |
| Tick | empty box or hole with a visible edge | | the same | filled, with a tick as well as colour | |
| Menu item | quiet word and icon | | the same | full colour, plus `aria-current` | |
| Message | slides up 12 px and fades | | | goes after 2.2 seconds | |

Not drawn yet for any look: text boxes, date boxes, the bottom sheet, charts with axes, and the empty, loading and error versions of each screen. They come right after the pick, before any screen is changed.

## 7. How it went into the app

- Everything about the look is in two files, `source/src/savanna.css` and `source/src/savanna.js`. Every rule sits under `html[data-look=savanna]`, so the look before is untouched.
- It keeps the variable names of `style.css` (`--bg`, `--s1` to `--s3`, `--ink`, `--mut`, `--dim`, `--acc`, `--hi`...) and gives them new values. A new card that uses those names fits both looks without extra rules.
- The ground follows the page, in `data-land`: `day` (green hills), `night` (Sleep), `canyon` (Money and Shopping).
- Settings, Look switches between the two. The choice is saved, and reaches the other device.
- It is all website, so it reaches the phone and the laptop by itself. No new phone build.

## 8. Settled, and still to decide

- The five colours (garnet, ginger, arc, grape, forest) belong to the look before. Paper savanna has one set, so the choice of colour only shows with the look before.
- Money River v2 in the mock-up took the shopping list off "safe to spend". The app doesn't: the river marks it inside the safe part, and the number is the same in both looks.
- Still open: whether there should be a light version.
- Still open: when to delete the look before. Not until boss says so.
