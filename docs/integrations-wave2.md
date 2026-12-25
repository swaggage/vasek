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
| Spotify's web service | The Music card: your last songs and top tracks, no statistics | Only you | Browser only | Needs Premium |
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

### Spotify's web service: the Music card

Your last 50 songs and your top tracks, on Home and in Review. It needs Premium and a free developer app of your own. Takes about 5 minutes,
in a browser (laptop or phone), not in the phone app.

**What to register**

| Box at developer.spotify.com | What to put there |
| --- | --- |
| App name, App description | Anything, for example `Dingus` and `My own planner` |
| Website | Leave it empty |
| Redirect URI | `https://swaggage.github.io/vasek/` exactly, with the `/` at the end |
| Which API/SDKs are you planning to use? | Tick **Web API** only |
| Android packages, iOS app bundles | Leave them empty |

**Click by click**

1. In Dingus press the cog, then **Choose what to show** under Music, hobbies and laptop, and switch on **Music card**.
2. Open <https://developer.spotify.com/dashboard> and sign in with the Spotify account that has Premium.
3. Press **Create app** and fill in the boxes as above. After pasting the Redirect URI press **Add** beside it.
4. Tick the box to accept the terms and press **Save**.
5. On the app's page, copy the **Client ID**: 32 letters and numbers. **Don't copy the Client secret.** Dingus never needs it.
6. Back in Dingus, paste it under **Client ID** and press **Sign in**.
7. Spotify lists two permissions, your recently played songs and your top content. Press **Agree**. You come back to Dingus with your songs.

**If Spotify says "Invalid redirect URI"**, the address isn't exactly the same. Copy it from the box in Dingus again.

**About addresses.** Spotify accepts `https://` addresses. The only `http://` ones it takes are `http://127.0.0.1:<port>/…` and `http://[::1]:<port>/…`,
for trying Dingus on your own computer. It refuses `localhost`, so Dingus says so and gives the right address instead.

**The phone app** can't do this sign-in yet, because Spotify's page opens in the phone's browser and can't come back. There the card shows what's
playing on the phone (Build 26 or newer) and your own history. A later build could add an address of its own such as `com.vasek.app.spotify://callback`
as a second Redirect URI. **Don't register that now**: nothing answers it yet. The phone's `vasek://` address is for the Google sign-in and
mustn't be shared with this.

**What it shows**

- **Recent:** at most 50 songs, in UK time. That's Spotify's limit. Podcasts aren't in it.
- **Top tracks:** 4 weeks, 6 months (first shown) or 1 year. Spotify's longest list covers about the last year. It's not "all time".
- Every song opens in Spotify, because its rules ask for that link.

**When something is in the way**

| What happened | What Dingus does |
| --- | --- |
| Six months are nearly up | Spotify ends every sign-in 180 days after you gave it, however often it's used. For the last 14 days the card shows the date and **Sign in again** |
| The sign-in ran out or was taken back | Deletes it, stops asking and shows **Reconnect Spotify** |
| Premium ended | Says "Spotify Premium required for live sync" and shows songs from your own history file, or how to add it. Looks again once a day |
| Too many questions | Waits as long as Spotify says. Up to 10 seconds it waits by itself, three goes at most |
| Spotify's limit reached (`QUOTA_EXCEEDED`) | Stops at once and says until when |

**Before Premium ends:** ask for your history file early (above). It can take up to 30 days. It's what the card shows afterwards: your last 50 songs and
your most played ones, from the last four months. Without it the card only says what's wrong and how to add the file.

**The saved copy, and Spotify's terms.** Spotify's lists are forgotten when you close the page. **Keep a copy of the last lists** is off,
because Spotify's terms say apps may store its content only temporarily, as far as the app needs it to work right then, and not indefinitely. If you
switch it on, one copy stays in that browser for when Spotify stops answering, and each answer replaces the one before. That goes further than the
terms allow. **Delete the saved copy** and **Disconnect and delete** clear it at once. Your own history file isn't covered by this: it's your data, sent to you.

**Why there are no statistics.** Spotify's rules forbid analysing what this service returns. Dingus never counts these songs or mixes them with your own history.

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
| Spotify's web service | Nothing, unless you switch on the copy: then one copy of the last lists in that browser (song, artist, link, cover address, when) | Everything else |
| ActivityWatch | Nothing: only on screen while the page is open | Apps, window titles |
| Chess.com | When, result, your rating, whether it's days per move | Opponents, moves |
| OpenDota | When, how long, won or lost | Heroes, players |
| Codeforces | When, which problem, solved or not, latest rating | Code |
| Letterboxd | Date, film, year, stars, seen before or not | Reviews |
| YouTube | When a video was opened | Titles, channels, links, searches |

- It's in your own account, `data/users/<uid>/hobby` and `hobby/months/<yyyy-mm>`, which the database rules open only to you. It's in
  Export and the weekly copies.
- The Spotify sign-in (`dingus.sp`), any copy of its last lists (`dingus.sp.last`) and the ActivityWatch switch and key (`dingus.aw`) stay in that one browser. They're never in your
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
| Spotify | Not published, shared by all your apps | Only when you open or touch a screen with music: recent songs every 5 minutes at most, top tracks every 6 hours, or **Refresh** |
| ActivityWatch | None, it's your own laptop | While Review is open, at most every 5 minutes |

- Browsers hide ListenBrainz's and OpenDota's limit headers from web pages, so there Dingus relies on its own waiting times. If a
  browser does pass them on, they're obeyed.
- **Offline, or a service is down:** what was saved stays on screen, and the settings page says what went wrong. Dingus tries again after 30
  minutes. ActivityWatch says nothing in Review when it isn't running.

**Spotify's Personal tier, December 2026.** It replaced Development Mode on 08/12/2026, and is for personal, non-commercial use: the app's owner, who
needs Premium, and up to 5 other people. The updated [Developer Terms](https://developer.spotify.com/terms) and
[Policy](https://developer.spotify.com/policy) apply to existing apps from **07/01/2027**, and going on using the service counts as accepting them. Spotify
doesn't document what it answers once the owner's Premium has ended. Dingus treats any "not allowed" (403) that isn't about permissions or the
list of people as that. It doesn't use anything Spotify has taken away: popularity, previews, genres, or your email, country or plan.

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
4. The Spotify sign-in, which has never been through the real page, and then the Music card.
5. A real history file. Very large ones (over 300 MB) have to be opened first and the .json files chosen.

## For whoever works on this next

- `hobby-core.js` holds the rules and reading, with no page or internet; `hobby.js` the asking, saving, Review and settings;
  `laptop.js` ActivityWatch; `spotify.js` the web service; `music.js` its card and screen. The connection points are listed in `source/README.md`.
- A backup put back **joins** the months (`hbMend`), it doesn't replace them.
- `hbSure` reads from the account, not the device's copy, before adding anything. Don't remove it: an old copy would wipe newer songs.
- Don't count or mix in anything from `spotify.js`, or save it anywhere but its one optional copy. That's Spotify's rule, not a missing feature.
- A Samsung home-screen widget (outside the app) is left for a phone build after Build 27.
- No phone build is needed: the phone parts use `fetchText`, which the app has already.

## Sources

- ListenBrainz: [API](https://listenbrainz.readthedocs.io/en/latest/users/api/index.html), [listens](https://listenbrainz.readthedocs.io/en/latest/users/api/core.html), [adding data](https://listenbrainz.org/add-data)
- Spotify: [December 2026 changes](https://developer.spotify.com/blog/2026-12-08-updates-to-spotify-for-developers), [access tiers](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers), [recently played](https://developer.spotify.com/documentation/web-api/reference/get-recently-played), [top tracks](https://developer.spotify.com/personal/documentation/web-api/reference/get-users-top-artists-and-tracks), [limits](https://developer.spotify.com/personal/documentation/web-api/concepts/rate-limits-personal), [redirect addresses](https://developer.spotify.com/personal/documentation/web-api/concepts/redirect_uri), [sign-in](https://developer.spotify.com/personal/documentation/web-api/concepts/authorization-code-pkce-flow), [refresh tokens](https://developer.spotify.com/personal/documentation/web-api/concepts/refresh-tokens), [policy](https://developer.spotify.com/policy), [terms](https://developer.spotify.com/terms), [the history file](https://support.spotify.com/uk/article/understanding-my-data/)
- ActivityWatch: [API](https://docs.activitywatch.net/en/latest/api/rest.html), [settings](https://docs.activitywatch.net/en/latest/configuration.html), [folders](https://docs.activitywatch.net/en/latest/directories.html), [security](https://docs.activitywatch.net/en/latest/security.html); [the browser's question](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)
- [Chess.com PubAPI](https://www.chess.com/announcements/view/published-data-api), [OpenDota](https://docs.opendota.com/), [Codeforces](https://codeforces.com/apiHelp)
