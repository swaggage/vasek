# Design contract: the day is a timetable

Written with the anti-ui-slop skill (UIZZE, MIT): start from the product, one coherent direction, spacing before boxes,
familiar controls, every state covered. Read this before changing how anything looks.

**Who and when.** One student, on a phone between lectures and on a laptop at a desk. The question is always the same:
what's now, what's next, and how much is left (time, money, food).

**The idea.** Dingus reads like a station timetable: the time or the number comes first, then what it's for. Home *is* the
day, top to bottom. The lion's picture rides down it and marks now; the cat is asleep at the bottom, at lights out.
Those two places are where the character lives, plus the companion's own page, the focus ring and the empty screens.

| Part | Rule |
| --- | --- |
| Order | Where am I, then the day or the number, then the one main action, then detail. |
| Numbers first | Lists of facts are lines: number in a fixed left column, then its name, then one line of detail. No tiles. |
| Boxes | None around content. Group with space and one thin line above a heading. Fills are only for things you type in or press, timeline blocks, pop-ups and the bars. |
| Type | Sofia Sans Condensed for titles, times and numbers (narrow, so nothing is cut off, in English or Russian). Nunito for everything you read. No shadows on text. |
| Sizes | Title 34 (laptop 44), main number 72, line number 28, heading 21, text 16, small 14. Nothing under 12. |
| Accent | One per theme. It means now, or the one main button. Chosen options are underlined or outlined in ink, never filled with it. |
| Area colours | Only on icons, chart ink and timeline blocks. Never a background behind text. |
| Corners | 6 small, 10 buttons and fields, 16 pop-ups. Circles only for ticks and the focus ring. |
| Buttons | One filled button per screen section. The rest are outlined, or plain underlined words. At least 44 tall. |
| Movement | Only to show something changed: ticking, the ring, the bar's marker, a page sliding in. |
| Phone | One column. Bars fixed to the edges. |
| Laptop | Named side bar. The day or the main list on the left, facts on the right. |

**States**

| State | What shows |
| --- | --- |
| Loading | The cat's face and what is loading. |
| Empty | The companion, what goes here, and the button that adds the first one. |
| Couldn't load | The companion gone grey, "Nothing is lost", and Try again. |
| Stopped updating | A line at the top with Try again. The last data stays. |
| Done | A short message at the bottom, with Undo when it can be undone. |
| Not ready yet | The button is dimmed and keeps its words. |
| Permission needed | One line per permission: why, and a tap that opens the right setting. |

**Never.** Made-up numbers, buttons that do nothing, guilt-red for late tasks, or anything on the turned-down list in the README.
