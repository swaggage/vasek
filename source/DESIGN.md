# Dingus: design contract

Written before the December 2026 rebuild. New screens follow this; `src/look.css` is where it lives.

**The idea:** the lion runs the day, the cat keeps the house.

**Who it's for:** one person, a UK student, on a Samsung phone in short bursts and a Windows laptop for planning. They open
Dingus to answer three things: what's next, what's left, and "log this quickly".

## The two characters have jobs

| | Lion | Cat (the companion, with its own name and clothes) |
| --- | --- | --- |
| Means | *now* and *do* | *how it's going* |
| Where | the way Home, the sun on the Day Arc, and his **mane** (a scalloped edge) round the + and today's date | loading, empty, "couldn't load" and all-done moments, the Focus ring, its own card |
| Never | decoration on something that isn't now or the main action | next to a warning about money, sleep or alarms |

The cat is always the user's own companion, drawn by `petSVG()`. No stock mascots, no second cat.

## Hierarchy: one loud thing per screen

1. **The eared slab.** One solid block of the area's colour, dark ink, a pair of cat ears on top. It holds the screen's answer
   (money left, lights out, calories left). One per screen, never two.
2. **Open sections.** Everything else sits straight on the background under a thin rule. No box round every list.
3. **Tools** (inputs, switches, choices): a plain raised fill, because they're things you touch.

Exceptions: Life's doors are solid colour because choosing an area is that screen's whole job. Sheets are one raised surface.

## Colour

- Five themes stay (Garnet is the default); everything is built from their variables, never fixed greys.
- Gold (`--acc`) means "press this" or "now". It isn't used for decoration or for the tab you're on.
- Each area keeps one colour everywhere: Money mint, Shopping peach, Gym sky, Sleep lavender, Food sage, Phone rose.
- Flat colour. The only blends left are the time-of-day sky and the glass bottom bar, both chosen by the owner.
- No red for overdue. Text on the background is at least 4.5:1.

## Type

- **Unbounded**: screen titles, section headings, the one big number. **Nunito**: everything else.
- A title is never cut off: it steps down in size until it fits.
- Sizes: title 25/40, big number 46/60, heading 16, body 16, small 13. Nothing readable under 12.

## Space and shape

- 8 inside a group, 13 to 21 between things, 28 to 34 between sections.
- Corners: slab 28, tool 16, small 11. Main buttons have a solid lower edge and press down when tapped.
- Laptop: a labelled side rail, and two columns that use the width. Phone: one column, thumb zone at the bottom.

## Every area covers these states

| State | What it looks like |
| --- | --- |
| Loading | the cat, hopping, and what is loading |
| Empty | the cat, one sentence on what goes here, one button that starts it |
| Error | what couldn't load, that nothing is lost, and **Try again** |
| Success | a light bar with a tick and, where it can be undone, **Undo** |
| Disabled | faded, with no lower edge, not pressable |
| Permission | what it's for, one button per switch, and what still works without it |

## Words

Plain English, UK dates, 24-hour time, £. Labels name the real thing ("Left to spend today"). Real data only: no sample
numbers, no made-up activity. Every new sentence also goes in `ru.js`.
