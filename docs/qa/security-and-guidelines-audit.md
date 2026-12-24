# Security and guidelines audit

Done on 24/12/2026. Reading and testing only: no app code, build or setting was changed.

- **Looked at:** `main` at `2b0417d` and draft pull requests 27, 28, 29 and 30 as they stood that afternoon.
- **Not looked at yet:** `feat/phone-gaps-and-fixes`, `prototypes/ui-redesign-and-round3`, `feat/integrations-wave2` and `feat/experiments-transit-fsrs`. They had no code.
- Line numbers are for `main` unless a pull request is named.
- This repo is public. Anything serious that wasn't already public goes to the owner directly, not into this file.

"Tried" means it was run, in a test browser with a stand-in database or as a small script. "Read" means found by reading the code.

## Fix first

| # | What | Where | Needs a phone build? |
| --- | --- | --- | --- |
| 1 | Check every value when a backup is imported and when data is read | S1 | No |
| 2 | Draft inbox keeps emails with a password written out in them | S2 | Partly |
| 3 | Pop-up sheets don't work with a keyboard | U1 to U3 | No |
| 4 | "Add to Google Calendar" can't be read, dark on dark | U4 | No |
| 5 | The suggested fix for the £1250.00 bug would lose the pence | S3 | Yes |

## Method

Two sets of written instructions were read and followed. None of their scripts were run.

| Source | Version | Used |
| --- | --- | --- |
| [trailofbits/skills](https://github.com/trailofbits/skills) | `c8b8821` | `insecure-defaults`, `sharp-edges`, `differential-review` |
| [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) | `18e8440` | `web-design-guidelines` and its `references/command.md`. Its SHA-256 matches the one in its `SKILL.md` |

## Security findings

| # | How bad | Where | What | Fix |
| --- | --- | --- | --- | --- |
| S1 | High | `source/src/app.js:1541`, `source/src/backup.js:45` | Import checks which records a file holds, but not the kind of value in each one. A damaged file can stop screens, or all of Dingus, from opening. Tried | Check times, dates and numbers on import and on read, and escape everything shown |
| S2 | Medium | PR 29: `source/src/drafts-core.js:16-25`, `android-app/native/MailRules.java:22`, `docs/gmail-drafts/dingus-gmail.gs` | The app says anything about a password is dropped. "Password: … valid until 26/12/2026", "Your temporary password", "Meeting passcode", "PIN 4821", sort codes and "Пароль: …" are kept. JavaScript tried, the other two lists read | Add those words to all three lists. The patterns tried hit none of the 18 "keep" examples in `source/test/deny-vectors.json` |
| S3 | Medium | PR 27: `docs/qa/reliability-bugs.md:125`, `android-app/native/BankListener.java:38`, `:127` | £1250.00 is read as £125 (already known, B2). The fix suggested there drops the pence: £4.50 becomes £4. Tried | `(?:£\|GBP\s?)\s?((?:\d{1,3}(?:,\d{3})+\|\d+)(?:\.\d{1,2})?)`. Right on all nine amounts tried |
| S4 | Low | `source/src/cal.js:82` | An event with one `"` in its title, such as `27" monitor`, shows as "Busy". Tried on `main` and PR 30 | Find the colon with `/^[^":]*(?:"[^"]*"[^":]*)*:/`. Tried on both cases |
| S5 | Low | `source/src/cal.js:136` | Event ids from an outside calendar are used as keys of a plain object, so an odd id can leave a stray value behind until Dingus is reopened. Tried | `Object.create(null)` or a `Map` |
| S6 | Low | `source/pwa_src/shell.js:112`, `:74` | Signing out leaves the offline copy, Money keys and safety copies on that device. Read | Offer "also clear this device", after checking that everything has synced |
| S7 | Low | `.github/workflows/android.yml:9-10`, `:30`, `:64`, `:96` | Both jobs may write to the repo, and three outside actions are pinned to a tag that can move. Read | Give write access to the release step only, and pin those three to a full commit |
| S8 | Low | `.github/workflows/android.yml:37`, `:48`, `:89` | Build packages have no fixed versions or lock file. Read | Add a lock file and version numbers |
| S9 | Low | PR 29: `android-app/native/DraftStore.java` | Any error reading saved drafts counts as "empty", so the next one replaces them. Same as B5. Read | Start again only when the key is really gone |
| S10 | Low | PR 28: `android-app/native/SpotifyListener.java` | Any app can send a false "now playing" message. Android gives no way to check it. Read | Accept. It only changes text on screen |

**One correction.** Pull request 30, P2, says a sign-in link from someone else works "also when already signed in". With the real
Firebase 10.14.1 the first account stayed signed in and the link was ignored. It matters only while the phone app is signed out.

### What was checked, area by area

| Area | Result |
| --- | --- |
| Money encryption | Sound. AES-256-GCM, each entry tied to its place, checked before saving, no quiet fall back to readable. Read, with PR 30's tests |
| Money lock | Hides the screen only, as documented. It turns itself off if the phone has no screen lock (`source/src/lock.js:271`) |
| Money export | Readable without unlocking when the lock is on and encryption is off. Known (PR 30, P1) |
| Revolut statement | Amounts, dates and columns are checked and names are escaped. Damaged files are fixed in PR 30 |
| Bank notifications | Only listed bank apps, off by default, sealed with a phone key. S3 is the one fault |
| Outlook and Gmail | Off by default, only those two apps, capped at 240 characters. S2 is the gap |
| Health Connect (PR 29, in no build) | Reads steps only. The reason screen and the Android 14 entry are in the manifest. Not tried on a phone |
| Short-video counter (PR 28) | Off by default, three apps only, `canRetrieveWindowContent="false"`, reads no text |
| Database rules | Not checked. They live only in the Firebase console. `docs/DATA_MODEL.md` (PR 27) says what they allow |
| Outside data | Food names and calendar events: no script ran (tried). Exchange rates and weather: numbers are checked and text is escaped (read). `__proto__` in a backup did nothing (tried). S4 and S5 are the faults |
| Links out of the phone app | `https` only, also after a redirect, with a size limit |

## Accessibility and screens

Over 30 screens, at 390 × 844 and 1366 × 768 in English and 390 × 844 in Russian, plus 320 × 640. The weather, inbox and steps
sheets from PR 29 were also checked in Russian at laptop size. Not tried: a real screen reader, or any screen that needs the real phone app.

### source/src/app.js

- U1 `source/src/app.js:1295` - sheet opens but focus stays behind it; Tab then walks the page underneath → focus the sheet, set `inert` on `#app`. Tried
- U2 `source/src/app.js:1300` - closing a sheet doesn't return focus to the button that opened it. Tried
- U3 `source/src/app.js:1308`, `:1153` - redraw drops focus: after pressing a button in a sheet, or ticking a task, Tab starts from the top → put focus back on the same control. Tried
- U5 `source/src/app.js:1791`, `:1752` - Escape, Cancel and × throw away a half-written task without a word. Pulling the sheet down offers "Go back" → call `shClose()` here too. Tried with Escape
- U6 `source/src/app.js:1649` - `#imp-text` has only a placeholder → add `aria-label`
- `source/src/app.js:1072`, `:1074` - Year view days are 12 × 12 px on a phone and 9 × 9 at 320 px → under the 24 px minimum; let a tap open the month instead
- `source/src/app.js:438` - block title button is 19 px tall on Day
- `source/src/app.js:1661` - messages go after 2.6 s, or 6 s with Undo → keep while focused, or longer

### source/src/style.css

- U4 `source/src/style.css:760` - `.btn` background overrides `.gcal` (`:369`): "Add to Google Calendar" is 1.3 to 1, needs 4.5 → `.btn.gcal{…}`. Tried
- `source/src/style.css:568-574` - `--dim` on `--s3` is 3.8 to 4.2 to 1 in all five colour themes → lighten `--dim`, or don't pair them
- `source/src/style.css:734` - Year view month names are 22 px wide

### source/src/body.html

- `source/src/body.html:3` - no skip link; 12 stops before the content on a laptop
- `source/src/body.html:4`, `:15` - logo has no `width` and `height`

### Other files

- `source/src/delight3.js:19`, `:23` - headings jump from `h1` to `h3` in the day list
- `source/src/scarf.js:44` - rows are 18 px tall at 320 px wide
- `source/src/food.js:304-306`, `:426-432` - no `autocomplete="off"`; browser suggestions can cover the form
- PR 29 `source/src/steps.js` (chart), `source/src/style.css:2830` - day names are 10.8 px → 12 px
- PR 29 `source/src/weather.js:81` - credit links are 18 px tall

### Passed

✓ every button has a name, except U6 · ✓ visible focus ring at every stop · ✓ text contrast in the default colours, except U4 ·
✓ nothing wider than the screen at 320 px · ✓ zoom allowed · ✓ reduced motion · ✓ no `transition: all` · ✓ page language changes with Russian ·
✓ the money river, muscle map and task icons are mouse-only, but each has a button for the same thing · ✓ nothing new broken in PR 30

Two guideline rules don't suit Dingus and were skipped: Title Case for buttons, and dates in the browser's own format (Dingus always uses DD/MM/YYYY and 24-hour time).

## If the repo goes private

**Don't switch it on the Free plan.** GitHub [unpublishes the website](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility)
when a public repo becomes private, and [only paid plans](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
can publish one from a private repo. The phone app loads that website, so both would break. The phone app's download link would need a GitHub sign-in too.

Making it private also can't take back what was already copied. The repo has no forks today.

| Section | Why hide it | Worth it? |
| --- | --- | --- |
| PR 27 `docs/THREAT_MODEL.md:39-51`, "Known gaps" | A ranked list of weak points. 1, 2 and 6 matter most | Yes, until they are fixed |
| PR 27 `docs/THREAT_MODEL.md:23-34`, "What is left" column | The same gaps by type of attacker | Yes, with the above |
| PR 30 `docs/qa/post-pr25-audit.md:23-32`, P1 to P4 | P1 and P2 give the steps | Yes, until they are fixed |
| This file, S1 to S10 | Open faults | Until they are fixed |
| PR 27 `docs/qa/reliability-bugs.md`, all | Bugs, not ways in | No |
| PR 27 `docs/DATA_MODEL.md`, `docs/ARCHITECTURE.md` | How it works. The website's code shows the same, and the encryption doesn't rely on secrecy | No |

**Better:** keep the repo public, fix the gaps, and put future open security notes in a small separate private repo, which is free.

## Should `web-design-guidelines` be kept in `.claude/skills/`?

**Yes.** It is two text files of about 10 KB, with no scripts. It reads its rules from the saved copy, not the internet. Its README says MIT.
Every U finding above came from one of its rules or from WCAG 2.1 and 2.2.

If it's added: copy both files unchanged, note commit `18e8440` and the SHA-256 in `.claude/skills/README.md`, and say there that Dingus's own
date, time and wording rules come first. Don't copy its "Updating the Guidelines" steps as something to run without reading the change.
The repo has no separate licence file, so link to its README.

The Trail of Bits skills are not worth keeping here. They suit larger audits, and can be read from their repo when needed.

## Not covered

- A real phone, a real Google account, the live database and its rules.
- Old versions of the code, beyond a search for passwords and keys in PR 30's audit.
- Every possible bad value. A few test loads in every 50 didn't open at all (S1), so the screens behind them weren't seen.
