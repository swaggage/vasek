# Checklist for phone build 26

What build 26 adds: three extras in Settings, under "Extras on this phone", all off until switched on. Honest focus, the
short-video counter, and what's playing in Spotify. Nothing here has run on a real phone yet. Written 24/12/2026.

## Before building (Claude does this)

1. Only when the owner asks for build 26. Merging to `main` anything in `android-app/` starts a phone build by itself.
2. `python3 android-app/test/run.py` ends with ALL OK.
3. `cd source && python3 build.py && python3 test/phoneplus.py`, then the other tests in `source/README.md`.
4. `python3 build_pwa.py`, then copy `source/pwa/` to the repo root. The branch leaves this out on purpose, so that it
   doesn't clash with other work. Without it the switches never appear on the phone.
5. After the build, look at the `app-check` branch: alarms still ring, no crashes. The test emulator has no TikTok,
   Instagram, YouTube Shorts or Spotify, so only the phone can answer the questions below.

## On the phone (about 15 minutes)

Install vasek.apk over the old app and open Dingus. Write down anything that differs.

### 1. Nothing changed by itself
- [ ] Settings → Extras on this phone: three switches, all off.
- [ ] Android Settings → Accessibility → Installed apps: no "Dingus short-video counter" in the list yet.
- [ ] An alarm set for two minutes from now still rings.

### 2. Honest focus
- [ ] Switch it on. If it asks for Usage access, follow the steps.
- [ ] Start a 5-minute focus. Open WhatsApp for about 1 minute and Instagram for about 2, then come back.
- [ ] Pause for a minute with another app open, then resume.
- [ ] At the end: both apps are listed, right to within a minute, and the paused minute isn't counted.
- [ ] Nothing popped up or was blocked during the session.

### 3. Short-video counter
- [ ] Switch it on and follow the steps. If Android says "Restricted setting", do the ⋮ part. Were the steps right for this Samsung?
- [ ] Do your banking apps still open? If one refuses, switch the counter off and say which one.
- [ ] Do each row below, then read the numbers in Settings. Write what you got.

| Do this | Should add | Got |
| --- | --- | --- |
| TikTok: swipe up 10 times | about 10 to TikTok | |
| Instagram, Reels tab: swipe up 10 times | about 10 to Reels | |
| YouTube, Shorts: swipe up 10 times | about 10 to Shorts | |
| Instagram home feed: scroll for 30 seconds | 0 | |
| YouTube home page: scroll for 30 seconds | 0 | |
| TikTok: open comments and scroll them | 0 | |
| Instagram: swipe sideways through a photo set | 0 | |

- [ ] Switch it off. It also disappears from Android's Accessibility list, and switching it on again starts from 0.

### 4. Spotify
- [ ] Switch it on and follow the steps. Is Device Broadcast Status where the steps say? Can it be switched on? (In 2025 some people found it greyed out.)
- [ ] Play a song and go back to Dingus: the right song and artist within about 5 seconds.
- [ ] Skip to the next song, then pause: Dingus follows both.
- [ ] Play a podcast: what does it show?
- [ ] Close Dingus fully while a song plays, then open it. Does the song show straight away, or only after the next change?

### 5. A day later
- [ ] Android Settings → Battery: Dingus isn't using noticeably more than before.

## What is not known until this is done

| Question | Why it's open | If it goes wrong |
| --- | --- | --- |
| Do TikTok, Reels and Shorts say which video is on screen in the way `ShortScroll` expects? | Their apps are closed, and other counters find the player by reading the names of the parts of the screen. Dingus doesn't, because that needs Android's permission to read the screen. | A count of 0 or far too low. Adjust the rules in `ShortScroll.java`. If the numbers really aren't there, the only other way is the read-the-screen permission: ask the owner first. |
| Does an ordinary feed ever look like a short-video player? | One tall post can fill the screen. Two in a row with nothing else showing would count. | The three "0" rows above aren't 0. |
| Is `length` in seconds or milliseconds? | Spotify's page says seconds. `SpotifyNow` accepts both, and nothing shows it yet. | Nothing visible. |
| Does Spotify repeat its last message to an app that starts later? | Its page calls the messages "sticky". Not tried. | The song only shows after the next change. |
| Podcasts | One user report: the show's name comes in the album field and there is no length. | The show may be missing. |
| The wording on this Samsung | Google's help page and other makers' guides, not One UI itself. | Correct the steps in `source/src/phoneplus.js` (updates by itself, no phone build). |

## Known limits, by design

- Spotify's messages only arrive while Dingus is running. Since Android 8 an app can't ask to be woken for them.
- Any app on the phone could send a message that looks like Spotify's. Dingus only ever shows it as text, and saves nothing.
- Android 17's Advanced Protection blocks this kind of counter. That is Android working as intended.
- Android keeps app-use records for a limited time, so a session is looked at when it ends, not weeks later.

## Sources (read 24/12/2026)

- Spotify, Android Media Notifications (Beta): https://developer.spotify.com/documentation/android/guides/android-media-notifications/
- Android, broadcasts: https://developer.android.com/guide/components/broadcasts
- Android, making an accessibility service: https://developer.android.com/guide/topics/ui/accessibility/views/service
- Google, restricted settings: https://support.google.com/android/answer/12623953
- Spotify Community, podcasts: https://community.spotify.com/t5/Android/Android-14-Broadcast-Receiver-bugs/td-p/5950255
- Spotify Community, the switch greyed out: https://community.spotify.com/t5/Android/Device-Broadcast-Status-greyed-out-and-throws-quot-this-setting/m-p/6966355
