# Threat model

What Dingus protects, from whom, and where the gaps are. Checked against the code on 24/12/2026. Storage details are in
[`DATA_MODEL.md`](DATA_MODEL.md). This repo and its website are public, so never put keys, codes, account names or real data in it.

## What matters most

1. Money: spending, balance, bills and card payments.
2. The Google session, which opens everything else.
3. Private life: sleep, tasks, calendar, food and phone use.
4. Alarms ringing and nothing being lost. For this app that matters as much as secrecy.

## Rules that must stay true

- Never store bank passwords, PINs, raw IBANs or account numbers.
- Never keep a balance or bank payment in plain text outside the owner's own account area.
- Access to bank notifications is read-only, opt-in, and switched off (and wiped) in one tap.
- Never ask the owner for the Money recovery code or a real statement file.
- New data stays under `data/users/<uid>/`.

## Who could get at what

| Threat | What stops it | What is left |
| --- | --- | --- |
| **A stranger on the internet** | Firestore rules: only the signed-in owner. The Firebase settings in `firebase-config.js` are public by design and open nothing by themselves | The rules live only in the console, so a mistake there wouldn't show up in the repo |
| **Someone who gets into the Google account** | Google's own sign-in checks. Money is sealed once its encryption is set up | Everything that isn't Money is readable |
| **Google or Firebase staff, or a leak there** | Money entries sealed on the device before they are sent | Other areas are readable. So are Money's entry ids, month names and counts. Private calendar links are stored readable in `ext` |
| **Someone holding the unlocked phone or laptop** | Optional Money lock: fingerprint on the phone, Windows Hello on the laptop. Locks again after 60 seconds away, hides figures in notifications and the recent-apps view | Everything else is open. The lock hides Money on screen; it is not encryption |
| **A stolen, locked device** | The device's own encryption. Money keys and safety-copy keys can't be exported | Depends on the screen lock |
| **Another app on the phone** | Private app storage, Android backup off, bank payments sealed with a Keystore key, only bank and wallet apps' notifications read, alarm parts not open to other apps | The sign-in hand-over, see gap 1 |
| **Someone who can get into the phone's storage** | The step counter's copy of the sign-in is sealed with a Keystore key, can't be read before the first unlock after a restart, and is only there while "Update while Dingus is closed" is on | The WebView keeps the same sign-in in its own private storage, unsealed, whether or not that switch is on |
| **Bad text in a task, calendar or product name** | `esc()` before anything becomes HTML | Relies on every new screen doing it |
| **A changed outside file** | HTTPS; Firebase pinned to version 10.14.1 | No Content-Security-Policy, so outside code runs with full access |
| **Someone changing the repo** | GitHub access to one account | A push to `main` is live in a minute and can also release a phone build |
| **Losing the phone, or the browser clearing its storage** | Everything syncs to Firestore; weekly copies on the device; Export | Changes not sent yet. If the recovery code is lost too, Money |
| **Someone using the unlocked laptop or phone** | Transit keys never leave the device's own browser: not in Firestore, backups or messages | They are readable there (`localStorage`, `vasek.tp`). They only open free timetable services |

**Test for bad text, 24/12/2026:** names, notes, shops, calendar events and foods were all replaced with HTML that would run a
script. None ran on 28 screens, at phone and laptop size in English and at phone size in Russian.

## Known gaps, most important first

1. **Sign-in hand-over to the phone app** (`source/pwa_src/shell.js`, `showHandoff` and `takeSignin`). Google blocks sign-in
   inside apps, so Chrome passes the session to the app through a `vasek://signin` link. Android lets any app claim that kind of
   link. Since 24/12/2026 the app only accepts a link that carries back the one-time number it sent out, so a link made by someone
   else is refused. Another app on the phone could still catch a real one. *Better:* a verified `https` app link or Android's own Google sign-in, and a
   "sign in as …?" question. Needs a phone build.
2. **No Content-Security-Policy.** One listing only our site, `www.gstatic.com`, Google sign-in and Firestore, the font hosts,
   `api.frankfurter.dev`, Open Food Facts and the transit, music and hobby services would limit what injected code could do. It needs careful testing with sign-in.
3. **Database rules aren't in the repo.** A copy with a small test would catch a bad edit.
4. **Private calendar links are readable** in `ext`. Anyone with a link can read that calendar. They could be sealed like Money.
5. **A readable Money entry can appear for a moment** if an old tab or old backup adds one. `sweepSoon` seals it when a device with the key is online.
6. **Exports hold calendar links in readable form**, like `ext` itself. Money is only exported after unlocking, or sealed if it is encrypted.
7. **The key-store password is written in `.github/workflows/android.yml`.** On its own it opens nothing: the signing key is made from
   a phrase in a private draft release. That phrase is the real secret. Losing it means updates can't install over the current app.
8. **The Spotify sign-in and the ActivityWatch key are readable in `localStorage`** once those are switched on, like anything else there, by any
   page on `swaggage.github.io`. The sign-in can only read recent songs and top tracks, and Disconnect deletes it along with the saved copy of those lists. Details: `docs/integrations-wave2.md`.

## What leaves the device

| Goes to | What | When |
| --- | --- | --- |
| Google sign-in and Firestore | The account and the data in `DATA_MODEL.md` | Always |
| `www.gstatic.com`, Google Fonts | Ordinary file requests | On opening |
| Google sign-in and Firestore, from the phone app itself | One number a day: your steps | Once an hour at most, only if "Update while Dingus is closed" is on |
| Open-Meteo | A place rounded to about a kilometre: a town, or where you are if you switched that on | When the weather is on screen, at most every 45 minutes |
| Open Food Facts | The food you typed or the barcode number | When you look up food |
| `api.frankfurter.dev` | A currency name, never an amount | When a bill is in euros or dollars |
| Reading Buses (`reading-opendata.r2p.com`) | A stop code and your key, in the address | Only when live transit is on: once a minute at most while Home is open, from 2½ hours before something at a linked place |
| Rail Data Marketplace (`api1.raildata.org.uk`) | Two station codes and your key, in a header | The same |
| Bus Open Data Service (`data.bus-data.dft.gov.uk`) | A bus company, a line and your key, in the address | The same |
| ListenBrainz, Chess.com, OpenDota, Codeforces, Letterboxd | The name typed there, and a contact if one was typed (phone app only) | Only when switched on, every few hours while Dingus is open |
| `accounts.spotify.com`, `api.spotify.com` | The Spotify sign-in, in a browser | Only when switched on, while the Music card or its screen is being used |
| `i.scdn.co` and Spotify's other picture addresses | Ordinary requests for album covers, without saying which page asked | The same |
| `localhost:5600` (ActivityWatch, on the same laptop) | Questions about app use, and its key if there is one | Only when switched on. Nothing leaves the laptop |
| The calendar's own address | A request for the .ics file | About every 3 hours in the phone app |

A bank statement is read on the device and never saved or sent. `stSafe` (`source/src/statement.js`) removes account numbers from names.
Card payments from notifications stay on the phone until they are logged.

Steps are read from Health Connect as daily totals and nothing else is asked for. Where you are is Android's rough location, read only while Dingus
is open and never synced. Before the first unlock after a restart, only alarms can be read (times, names and sounds of alarms, no tasks).

## Before adding something new

- Does it send anything to a new address? Add it to the table and tell the owner.
- Does it put typed or fetched text on the page? Use `esc()`.
- Does it touch Money? Use the functions in `DATA_MODEL.md`, `gbp()` for amounts and `mlPriv()` in notifications.
- Does it need a new Android permission? Ask first.
