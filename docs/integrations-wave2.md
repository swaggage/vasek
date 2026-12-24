# Music, hobbies and the laptop

Everything here is **off until you switch it on** in Settings, **Music, hobbies and laptop**. Dingus only reads: it never posts or
changes anything at these services. Checked against each service's own documentation on 24/12/2026.

**Not tried for real yet.** The cloud computer this was built on can't reach any of these services, so all of it was tested with
made-up answers (`source/test/hobby.test.js` and `source/test/hobby.py`). See "What to try first" near the end.

## At a glance

| | What you get | Who can see it | Where it works | Cost |
| --- | --- | --- | --- | --- |
| Spotify history file | Everything you've ever played, once | Only you | Phone and laptop | Free |
| ListenBrainz | New songs, even with Dingus closed | **Everyone** | Phone and laptop | Free |
| Spotify's web service | A list of your last songs, no statistics | Only you | Browser only | Needs Premium |
| ActivityWatch | Apps you really used on the laptop | Only you, only that laptop | Laptop | Free |
| Chess.com, OpenDota, Codeforces | Games, results, ratings | Already public | Phone and laptop | Free |
| Letterboxd | Films from your diary | Already public | Your phone asks, the laptop shows it | Free |
| YouTube history file | When you opened videos | Only you | Phone and laptop | Free |

They show in Review, **This week**. With **Late evenings and your mornings** on as well, Review, **Patterns** compares your morning
readiness after late nights with other mornings.

## Setting up

Open Dingus, press the cog, find **Music, hobbies and laptop** and press **Choose what to show**.

### Spotify history file (the private way)

1. Open <https://www.spotify.com/account/privacy/> and find **Download your data**.
2. Tick only **Extended streaming history** and ask for it. Confirm with the button in the email.
3. It can take up to 30 days. When the .zip comes, switch on **Your Spotify history file**, press **Get and add the file**, and
   choose or drop the .zip as it is.
4. Check the dates and numbers, then press **Add**. There's an Undo.

Plays under 30 seconds are left out as skips. Podcasts and audiobooks are left out unless you switch on **Count podcasts too**. Adding
a newer file later never counts anything twice. The short one-year "Account data" download won't work, and Dingus says so.

### ListenBrainz (public)

> **Anyone who knows your ListenBrainz name can see every song and when you played it. It can't be made private.** Late-night
> listening shows when you were awake. If you don't want that, use the history file.

1. Make an account at <https://listenbrainz.org/>.
2. Open <https://listenbrainz.org/settings/music-services/details/> and let it record from Spotify.
3. Switch on **ListenBrainz** in Dingus, type your name there and press **Save**.

With both music sources on, each day is counted from whichever heard more, so nothing counts twice.

### Spotify's web service (optional)

It needs Premium and a free developer app of your own. Do it in a browser, not in the phone app.

1. Open <https://developer.spotify.com/dashboard>, sign in and press **Create app**. Any name will do.
2. For **Redirect URI** paste exactly `https://swaggage.github.io/vasek/`
3. Tick **Web API** and save.
4. Copy the **Client ID** into Dingus and press **Sign in**. Dingus never needs the Client secret, so don't paste it anywhere.

**Why it only shows a list.** Spotify's developer rules forbid analysing what this service returns, working out listening figures from
it, or keeping it. So Dingus holds the songs only while the page is open, never saves or counts them, and links each one to Spotify.
It can't fill in history either: it knows your last 50 plays and no podcasts.

### ActivityWatch (laptop)

1. Install it from <https://activitywatch.net/> and start it.
2. Press the Windows key and R together, paste `%LOCALAPPDATA%\activitywatch` and press Enter.
3. Open the `aw-server` folder, then `aw-server.toml` with Notepad. Under `[server]` add this line and save:
   `cors_origins = "https://swaggage.github.io"`
4. Right-click the ActivityWatch icon by the clock, quit it, and start it again.
5. In Dingus press **Check now**. When the browser asks about apps on this device, allow it.

- No `aw-server` folder? Look in `%APPDATA%\activitywatch` instead. If there's an `aw-server-rust` folder, open its `config.toml` and add
  `cors = ["https://swaggage.github.io"]`
- That line lets any page at `swaggage.github.io` read ActivityWatch on that laptop, so remove it if you stop using this.
- A key is optional. If you set one in ActivityWatch, type it in Dingus too.

You then see your week in Review, what was in front during focus sessions, and a short list after each session.

### Chess.com, Dota 2, Codeforces, Letterboxd

Switch it on, type your name there or paste the address of your profile, and press **Save**.

- **Dota 2:** find yourself on <https://www.opendota.com/>. In the game, **Expose Public Match Data** must be on in Settings, Options.
- **Letterboxd:** your profile has to be public. It refuses web pages, so the phone app asks and saves the films to your account.

### YouTube history file

1. Open <https://takeout.google.com/>, press **Deselect all** and tick only **YouTube and YouTube Music**.
2. Press **All YouTube data included** and leave only **history**.
3. Press **Multiple formats** and change History from HTML to **JSON**.
4. Create the export, download the .zip and choose it in Dingus.

**The file doesn't say how long you watched anything**, only when each video was opened. A "run" is videos opened within half an hour
of each other. A "late rabbit hole" is five or more of them, with at least 30 minutes after lights out between the first and the last.

## What's kept, and where

| | Kept | Not kept |
| --- | --- | --- |
| Songs (file, ListenBrainz) | Song, artist, when it started, how long | Place, devices, internet address, album, account name |
| Spotify's web service | Nothing | Everything |
| ActivityWatch | Nothing: only on screen while the page is open | Apps, window titles |
| Chess.com | When, result, your rating, whether it's days per move | Opponents, moves |
| OpenDota | When, how long, won or lost | Heroes, players |
| Codeforces | When, which problem, solved or not, latest rating | Code |
| Letterboxd | Date, film, year, stars, seen before or not | Reviews |
| YouTube | When a video was opened | Titles, channels, links, searches |

- It's in your own account, `data/users/<uid>/hobby` and `hobby/months/<yyyy-mm>`, which the database rules open only to you. It's in
  Export and the weekly copies.
- The Spotify sign-in (`dingus.sp`) and the ActivityWatch switch and key (`dingus.aw`) stay in that one browser. They're never in your
  account or a backup.
- Each part has **Delete what's saved**, with Undo. Switching off stops the asking but keeps what's there. Changing a name deletes
  what the old name brought in.
- History files are read on your device and never uploaded anywhere as files.

## What each service is told

It's told the name you typed and, like any website, your internet address. No cookies are sent and no Dingus account details.

**Contact.** ListenBrainz, Chess.com and others ask apps to say who to write to if something goes wrong. That goes in a header called
`User-Agent`. Browsers don't let a web page set it, so only the phone app sends it: `Dingus/1.0 (personal app)`. You can add an
email or web address under **How these services can reach you**. It's your choice, and it's empty to start with.

## Limits

One question at a time, whatever it's for, and only while Dingus is on screen. Several open tabs take turns. When a service says "too
many", Dingus waits as long as it asks (15 minutes if it doesn't say), even if you press **Check now**.

| | Their limit | What Dingus does |
| --- | --- | --- |
| ListenBrainz | Set by its headers; at most 1 a second | 1 a second, every 30 minutes; now playing every 2 minutes while Review is open |
| Chess.com | One at a time is unlimited; answers change at most every 12 hours | Every 12 hours, up to 3 months the first time |
| OpenDota | 60 a minute and 3,000 a day without a key | Every 6 hours, one question for 3 months |
| Codeforces | 1 every 2 seconds | 2 questions, 2.1 seconds apart, every 6 hours |
| Letterboxd | Not published; about 50 newest entries | Every 12 hours from the phone; films add up over time |
| Spotify | Not published, shared by all your apps | While Review is open, at most every 5 minutes |
| ActivityWatch | None, it's your own laptop | While Review is open, at most every 5 minutes |

- Browsers hide ListenBrainz's and OpenDota's limit headers from web pages, so there Dingus relies on its own waiting times. If a
  browser does pass them on, they're obeyed.
- **Offline, or a service is down:** what was saved stays on screen, and the settings page says what went wrong. Dingus tries again after 30
  minutes. ActivityWatch says nothing in Review when it isn't running.

**Spotify's Personal tier, December 2026.** It replaced Development Mode on 08/12/2026. The app's owner needs Premium, and up to 5 other
people can use it. Audio features, audio analysis and recommendations aren't used. A sign-in stops working after 180 days however
often it's used, so Dingus shows the date and asks you to sign in again. **Disconnect** deletes the sign-in at once.

## How the comparisons work

- "Late" is the five hours after your lights-out time in Sleep. A night counts with 10 minutes or more of music, any Chess.com (not days
  per move) or Dota game, any Codeforces try, a late rabbit hole, or 15 minutes or more on the laptop. Letterboxd only gives a day, so
  films count for the whole evening.
- It looks at the last 60 mornings that have a readiness score, and needs 5 nights with and 5 without. Until then it shows the count.
- Fewer than 4 points apart is "about the same". It always says how many nights it used. It's a hint, not proof: a late game may be the
  result of not sleeping, not the reason.

## What to try first

1. One name at a time in a browser on the laptop, then **Check now**. If it says the browser couldn't reach it, the phone will still work.
   Codeforces is the least certain, because it doesn't document whether web pages may ask.
2. Letterboxd on the phone.
3. ActivityWatch's steps, and the browser's question.
4. The Spotify sign-in, which has never been through the real page.
5. A real history file. Very large ones (over 300 MB) have to be opened first and the .json files chosen.

## For whoever works on this next

- `hobby-core.js` holds the rules and reading, with no page or internet; `hobby.js` the asking, saving, Review and settings;
  `laptop.js` ActivityWatch; `spotify.js` the web service. The connection points are listed in `source/README.md`.
- A backup put back **joins** the months (`hbMend`), it doesn't replace them.
- `hbSure` reads from the account, not the device's copy, before adding anything. Don't remove it: an old copy would wipe newer songs.
- Don't save, count or mix in anything from `spotify.js`. That's Spotify's rule, not a missing feature.
- No phone build is needed: the phone parts use `fetchText`, which the app has already.

## Sources

- ListenBrainz: [API](https://listenbrainz.readthedocs.io/en/latest/users/api/index.html), [listens](https://listenbrainz.readthedocs.io/en/latest/users/api/core.html), [adding data](https://listenbrainz.org/add-data)
- Spotify: [December 2026 changes](https://developer.spotify.com/blog/2026-12-08-updates-to-spotify-for-developers), [access tiers](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers), [recently played](https://developer.spotify.com/documentation/web-api/reference/get-recently-played), [sign-in](https://developer.spotify.com/personal/documentation/web-api/concepts/authorization-code-pkce-flow), [refresh tokens](https://developer.spotify.com/personal/documentation/web-api/concepts/refresh-tokens), [policy](https://developer.spotify.com/policy), [terms](https://developer.spotify.com/terms), [the history file](https://support.spotify.com/uk/article/understanding-my-data/)
- ActivityWatch: [API](https://docs.activitywatch.net/en/latest/api/rest.html), [settings](https://docs.activitywatch.net/en/latest/configuration.html), [folders](https://docs.activitywatch.net/en/latest/directories.html), [security](https://docs.activitywatch.net/en/latest/security.html); [the browser's question](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)
- [Chess.com PubAPI](https://www.chess.com/announcements/view/published-data-api), [OpenDota](https://docs.opendota.com/), [Codeforces](https://codeforces.com/apiHelp)
