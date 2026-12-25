# Which of this is worth building

An honest sort of what the showcase can do. "Works" means it runs in the showcase with made-up data. None of it is connected to Dingus.

**Size:** S = one or two files and a test. M = several files, both languages, both looks. L = a project of its own.
**Update:** *by itself* = a website change, on the phone in about a minute. *New build* = needs a phone build (Build 28 or later) and an install.

## Straight into Paper savanna (website only, updates by itself)

Best value first. I would do 1 to 4 and then stop and look.

| # | What | Why | Size | Catch |
| --- | --- | --- | --- | --- |
| 1 | **Six quiet scenes** for empty pages: drafts, gym, Money locked, first night, offline, nothing spent | Today these are a line of text. The cheapest visible change here | S | "Offline" must check `notHere(snap)`, and "nothing spent" must read `safe()` or the day's transactions, never guess |
| 2 | **Wax-seal tick** on tasks and habits | The thing you press most often. Goes with the existing `haptic('done')` | S | Must not slow ticking several in a row. Keep today's undo |
| 3 | **20 icons** cut from one sheet | One family instead of several styles | S | Every place that uses an old icon needs a look at 360 px |
| 4 | **Mascot poses** that follow what is already known: readiness, focus, a gym record, an exam, bedtime | The poses are real states, not decoration | M | Five or so kinds of screen. Don't replace the readiness lion or the scarf cat, which carry numbers. Settle first who is called Saint Gerald |
| 5 | **Light that follows the clock** on Home | The picture at 18:00 is not the one at 09:00 | M | Paper savanna already has four skies. This adds the ones between and turns the shadows. Change it every few minutes, not continuously |
| 6 | **Weather on the landscape** | The forecast is already in Dingus | S, after 5 | Still pictures only. No falling rain while you read |
| 7 | **Weekly postcard** | The weekly review has the numbers; this makes them worth keeping | M | Laptop only at first, see below. Money hidden unless you choose to show it |
| 8 | **Stamp passport** | Eight firsts, worked out from what is already saved | M | It must never take a stamp away or mention a missed day. Work it out each time instead of saving a new list, so there is nothing to sync |
| 9 | **Focus background mixer**: rain, pages, crickets, lamp | Dingus has focus sounds. This adds mixing, with no audio files | M | Merge with `soundPlay`, don't add a second player. Android may stop it when the screen is off |

## Later, needs a new phone build

| What | Why it can't be website only | Size |
| --- | --- | --- |
| **Save or share the postcard from the phone app** | The app's `saveFile` takes text, not pictures, and I found nothing in the app that handles a picture download. It needs a small Android method | S |
| **Focus sounds with the screen off** | The website part of the app can be paused. It needs a proper Android sound service with a notification | L |
| **Mascot on a home-screen widget** | Widgets are drawn by Android. The puppet would be a picture for each pose, without movement | M |
| **Paper start-up screen and app icon** | Both live in the app, and are still the old dark red | S |

## Keep in the showcase

- **Pulling the layers apart.** Lovely once. It has no job in a daily app.
- **Dragging the sun.** It is how to look at the lights. Inside Dingus, the clock should do it. The Day Dial already shows the day.
- **Throwing paper scraps at everything.** One real gym record, yes. Daily ticks, no.
- **Shooting star.** Harmless on the Sleep page if you want a secret; skip it otherwise.

## Must be tried on the real A54 before any of it goes live

1. Scroll Home with one mascot and the light on it. If it stutters, use the plain `--cp-lift` shadows and no grain there first.
2. Sound: that it starts on the first tap, stops when the app is left, and is silent on silent.
3. That the buzz feels like the rest of Dingus.
4. Battery over an evening with the page open. The page does nothing when idle in a test browser; that is not a battery test.

## What this does not claim

- The kit adds about 49 KB to a 505 KB download, a tenth more, if all of it is taken. Most of that is drawings.
- "Smooth" was measured in a desktop browser with its processor slowed down. That is a stand-in for a phone, not a phone.
- Russian texts were written by me and checked for fit. A Russian speaker should read them once.
