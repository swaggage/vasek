# Security and guidelines audit

Done on 24/12/2026. Reading and testing only: no app code, build or setting was changed.

- **First pass, afternoon:** `main` at `2b0417d` and draft pull requests 27 to 30. These went live at 18:40 as pull request 34, with several of the faults below fixed.
- **Second pass, evening:** draft pull requests 32 (`3e7b5af`), 33 (`8e2907c`), 35 (`dfa16c9`) and 36 (`ad14495`), and the fixes in pull request 34.
- Line numbers are for `main` at `524a025` unless a pull request is named.
- This repo is public. Anything serious that wasn't already public goes to the owner directly, not into this file.

"Tried" means it was run, in a test browser with a stand-in database or as a small script. "Read" means found by reading the code.

## Fix first

| # | What | Where | Needs a phone build? |
| --- | --- | --- | --- |
| 1 | Pop-up sheets don't work with a keyboard | U1 to U3 | No |
| 2 | £1250.00 on a bank notification is read as £125 | S3, fixed in pull request 33 | Yes |
| 3 | Escape throws away a half-written task | U5 | No |

Already fixed and live: S1, S2, S4 and U4.

## Method

Two sets of written instructions were read and followed. None of their scripts were run.

| Source | Version | Used |
| --- | --- | --- |
| [trailofbits/skills](https://github.com/trailofbits/skills) | `c8b8821` | `insecure-defaults`, `sharp-edges`, `differential-review` |
| [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | `18e8440` | `web-design-guidelines` and its `references/command.md`. Its SHA-256 matches the one in its `SKILL.md` |

## Security findings

| # | State | How bad | Where | What | Fix |
| --- | --- | --- | --- | --- | --- |
| S1 | **Fixed**, pull request 34 | High | `source/src/app.js:142` (`plain`), `:153` (`listen`) | Import checked which records a file holds, but not the kind of value in each one | Every saved or imported value is now checked as it's read. Tried again with about 730 kinds of value marked: none reached a screen as anything but text |
| S2 | **Fixed**, pull request 34 | Medium | `source/src/drafts-core.js`, `android-app/native/MailRules.java`, `docs/gmail-drafts/dingus-gmail.gs` | Emails with a password, passcode, PIN or sort code written out in them were kept | The words were added to all three lists. Six examples tried again: all refused |
| S3 | Fixed in draft 33 | Medium | `android-app/native/BankListener.java:39`, `docs/qa/reliability-bugs.md:128` | £1250.00 is read as £125 (already known, B2). The fix first suggested there drops the pence. Tried | `(?:£\|GBP\s?)\s?((?:\d{1,3}(?:,\d{3})+\|\d+)(?:\.\d{1,2})?)`. Pull request 33 uses this pattern, in `PayText.java`, with tests |
| S4 | **Fixed**, pull request 34 | Low | `source/src/cal.js:84` | An event with one `"` in its title, such as `27" monitor`, showed as "Busy" | Tried again on four titles: all right |
| S5 | Open | Low | `source/src/cal.js:137-139` | Event ids from an outside calendar are used as keys of a plain object, so an odd id can leave a stray value behind until Dingus is reopened. Tried | `Object.create(null)` or a `Map` |
| S6 | Open | Low | `source/pwa_src/shell.js:158`, `:111` | Signing out leaves the offline copy, Money keys and safety copies on that device. Read | Offer "also clear this device", after checking that everything has synced |
| S7 | Open | Low | `.github/workflows/android.yml:9-10`, `:30`, `:64`, `:96` | Both jobs may write to the repo, and three outside actions are pinned to a tag that can move. Read | Give write access to the release step only, and pin those three to a full commit |
| S8 | Open | Low | `.github/workflows/android.yml:37`, `:48`, `:89` | Build packages have no fixed versions or lock file. Read | Add a lock file and version numbers |
| S9 | Fixed in draft 33 | Low | `android-app/native/DraftStore.java:51` | Any error reading saved drafts counts as "empty", so the next one replaces them. Same as B5. Read | Start again only when the key is really gone |
| S10 | Accept | Low | `android-app/native/SpotifyListener.java` | Any app can send a false "now playing" message. Android gives no way to check it. Read | Accept. It only changes text on screen |

**One correction.** Pull request 30, P2, says a sign-in link from someone else works "also when already signed in". With the real
Firebase 10.14.1 the first account stayed signed in and the link was ignored. It mattered only while the phone app is signed out, and pull request 34 now ties the link to the request that started it.

### What was checked, area by area

| Area | Result |
| --- | --- |
| Money encryption | Sound. AES-256-GCM, each entry tied to its place, checked before saving, no quiet fall back to readable. Read, with PR 30's tests |
| Money lock | Hides the screen only, as documented. It turns itself off if the phone has no screen lock (`source/src/lock.js:278`) |
| Money export | Asks for an unlock first since pull request 34 |
| Revolut statement | Amounts, dates and columns are checked and names are escaped. Damaged files are fixed in PR 30 |
| Bank notifications | Only listed bank apps, off by default, sealed with a phone key. S3 is the one fault, and pull request 33 fixes it |
| Outlook and Gmail | Off by default, only those two apps, capped at 240 characters |
| Health Connect (in no build) | Reads steps only. The reason screen and the Android 14 entry are in the manifest. Not tried on a phone |
| Short-video counter | Off by default, three apps only, `canRetrieveWindowContent="false"`, reads no text |
| Database rules | Not checked. They live only in the Firebase console. `docs/DATA_MODEL.md` says what they allow |
| Outside data | Food names and calendar events: no script ran (tried). Exchange rates and weather: numbers are checked and text is escaped (read). `__proto__` in a backup did nothing (tried). S5 is the fault left |
| Links out of the phone app | `https` only, also after a redirect, with a size limit |

### The new drafts: pull requests 32, 33, 35 and 36

**No open hole found.** Everything new is off until it's switched on. Drafts 32, 33 and 35 were put together on a test machine and
every kind of saved value was marked with HTML that would run a script, 938 kinds in all, twice over for the new ones. None got through.

| Draft | Read and tried | Left over |
| --- | --- | --- |
| 32 Experiments, transit, exam questions | Keys stay in this browser and out of backups. Outside text is escaped. Exam questions, linked stops and experiments are checked before use (missing at first, added in `3e7b5af`) | Two bus services take the key in the web address, because that is how they work. The docs say so |
| 33 Phone fixes, steps, location | Steps: read only. The sign-in kept for updates while closed is sealed with a phone key, sent only to Google, never follows a redirect, and is deleted when switched off or signed out. Location is rough, rounded to about a kilometre, and asked for only after a tap. Before the first unlock only alarms can be read. Read, not tried on a phone | None |
| 35 Music, hobbies, laptop | Every answer from outside is checked and cut to size. Spotify can only read recent songs, and the sign-in is protected against swapping (PKCE and state) | The Spotify sign-in and ActivityWatch key are readable in `localStorage`, by any page on `swaggage.github.io`. The docs say so |
| 36 Prototypes | Nothing loads from outside when they open. The day dial can ask Open-Meteo for the weather. They use made-up data | They're served from the same web address as Dingus, so keep outside scripts out of `docs/` |

One more, on `main`: a sound volume that isn't a number stops the focus sound (`focusVol`). Not a security fault. `+vol || 0.4` fixes it.

## Accessibility and screens

Over 30 screens, at 390 × 844 and 1366 × 768 in English and 390 × 844 in Russian, plus 320 × 640. The weather, inbox and steps
sheets were also checked in Russian at laptop size. U1 to U3 and U5 were tried again on `524a025` with the new drafts added: still there. Not tried: a real screen reader, or any screen that needs the real phone app.

### source/src/app.js

- U1 `source/src/app.js:1412` - sheet opens but focus stays behind it; Tab then walks the page underneath → focus the sheet, set `inert` on `#app`. Tried
- U2 `source/src/app.js:1417` - closing a sheet doesn't return focus to the button that opened it. Tried
- U3 `source/src/app.js:1425`, `:1270` - redraw drops focus: after pressing a button in a sheet, or ticking a task, Tab starts from the top → put focus back on the same control. Tried
- U5 `source/src/app.js:1911`, `:1872` - Escape, Cancel and × throw away a half-written task without a word. Pulling the sheet down offers "Go back" → call `shClose()` here too. Tried with Escape
- U6 `source/src/app.js:1770` - `#imp-text` has only a placeholder → add `aria-label`
- `source/src/app.js:1177`, `:1179` - Year view days are 12 × 12 px on a phone and 9 × 9 at 320 px → under the 24 px minimum; let a tap open the month instead
- `source/src/app.js:544` - block title button is 19 px tall on Day
- `source/src/app.js:1782` - messages go after 2.6 s, or 6 s with Undo → keep while focused, or longer

### source/src/style.css

- U4 `source/src/style.css:365` - "Add to Google Calendar" was dark on dark → **fixed**, pull request 34
- `source/src/style.css:564-570` - `--dim` on `--s3` is 3.8 to 4.2 to 1 in all five colour themes → lighten `--dim`, or don't pair them
- `source/src/style.css:725` - Year view month names are 22 px wide

### source/src/body.html

- `source/src/body.html:3` - no skip link; 12 stops before the content on a laptop
- `source/src/body.html:4`, `:15` - logo has no `width` and `height`

### Other files

- `source/src/delight3.js:19`, `:23` - headings jump from `h1` to `h3` in the day list
- `source/src/scarf.js:44` - rows are 18 px tall at 320 px wide
- `source/src/food.js:303-305`, `:425-431` - no `autocomplete="off"`; browser suggestions can cover the form
- `source/src/steps.js` (chart), `source/src/style.css:2824` - day names are 10.8 px → 12 px
- `source/src/weather.js:81` - credit links are 18 px tall

### The new drafts

- PR 32 `source/src/exper.js:33` - dots in the experiment chart can only be tapped, not reached with a keyboard → the title already names each night; add a short list or `tabindex`
- PR 32 `source/src/transit.js:87`, PR 35 `source/src/hobby.js:196` - links 18 to 22 px tall → 24 px
- PR 36 day dial and night sky - the page takes focus with no visible ring. Prototypes only
- Everything else in 32, 33, 35 and 36 passed the same checks

### Passed

✓ every button has a name, except U6 · ✓ visible focus ring at every stop · ✓ text contrast in the default colours ·
✓ nothing wider than the screen at 320 px · ✓ zoom allowed · ✓ reduced motion · ✓ no `transition: all` · ✓ page language changes with Russian ·
✓ the money river, muscle map and task icons are mouse-only, but each has a button for the same thing · ✓ nothing wider than its place in the new drafts

Two guideline rules don't suit Dingus and were skipped: Title Case for buttons, and dates in the browser's own format (Dingus always uses DD/MM/YYYY and 24-hour time).

## If the repo goes private

**Don't switch it on the Free plan.** GitHub [unpublishes the website](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility)
when a public repo becomes private, and [only paid plans](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
can publish one from a private repo. The phone app loads that website, so both would break. The phone app's download link would need a GitHub sign-in too.

Making it private also can't take back what was already copied. The repo has no forks today.

| Section | Why hide it | Worth it? |
| --- | --- | --- |
| `docs/THREAT_MODEL.md:39-55`, "Known gaps" (PR 35 adds one more) | A ranked list of weak points. 1, 2 and 6 matter most | Yes, until they are fixed |
| `docs/THREAT_MODEL.md:23-34`, "What is left" column | The same gaps by type of attacker | Yes, with the above |
| `docs/qa/post-pr25-audit.md:23-32`, P1 to P4 | P1 and P2 gave the steps, and are fixed. P3 and P4 are small | No longer |
| This file, S1 to S10 | Open faults | Until they are fixed |
| `docs/qa/reliability-bugs.md`, all | Bugs, not ways in | No |
| `docs/DATA_MODEL.md`, `docs/ARCHITECTURE.md` | How it works. The website's code shows the same, and the encryption doesn't rely on secrecy | No |

**Better:** keep the repo public, fix the gaps, and put future open security notes in a small separate private repo, which is free.

## Should `web-design-guidelines` be kept in `.claude/skills/`?

**Yes.** It is two text files of about 10 KB, with no scripts. It reads its rules from the saved copy, not the internet. Its README says MIT.
Every U finding above came from one of its rules or from WCAG 2.1 and 2.2.

If it's added: copy both files unchanged, note commit `18e8440` and the SHA-256 in `.claude/skills/README.md`, and say there that Dingus's own
date, time and wording rules come first. Don't copy its "Updating the Guidelines" steps as something to run without reading the change.
The repo has no separate licence file, so link to its README.

The Trail of Bits skills are not worth keeping here. They suit larger audits, and can be read from their repo when needed.

## Order for merging the drafts

Tried on 24/12/2026 on a test machine, on top of `524a025`. Nothing was pushed.

| Step | Draft | Clashes when its turn comes |
| --- | --- | --- |
| 1 | 31, this report | None |
| 2 | 36, prototypes | None |
| 3 | 35, music, hobbies, laptop | None |
| 4 | 32, experiments, transit, exam questions | `docs/THREAT_MODEL.md`, `source/parts.py`, `source/src/app.js`, `source/src/backup.js`, `source/test/worst.py` |
| 5 | 33, phone fixes. **Starts a phone build** | `docs/DATA_MODEL.md`, `source/README.md`, `source/src/app.js`, `source/src/weather.js` |

No order avoids every clash: 32, 33 and 35 each add to the same lines, whichever goes first. Each clash is two additions side by side, and
the answer is always to keep both. So bring 32 up to date after 35 goes in, and 33 after 32. `backup.js` matters most: its list must end up with
`hobby`, `hobby/months` and `recall/decks`, or those would be missing from backups. "Known gaps" gets two number 7s; make one 8.

With all five put together this way the page built, no two parts used the same name, and the tests that were run passed: ten Node tests, 190 phone app checks and
18 browser runs, including the worst-case screens on phone and laptop in both languages.

## Not covered

- A real phone, a real Google account, the live database and its rules.
- Old versions of the code, beyond a search for passwords and keys in PR 30's audit.
- Live answers from Spotify, the bus and train services, and the hobby sites. Stand-ins were used.
