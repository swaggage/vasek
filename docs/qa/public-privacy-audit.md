# Public and private: what the repo gives away

25/12/2026, `main` at `8e069f7`, extended the same night with the GitHub Pro checks. Read only: nothing in the app, tests, workflow or history was changed.
**Personal values are never written here, only the kind and the place.** Line numbers for `app.js` move with every build.

**Update, later on 25/12/2026.** Three drafts now carry out parts of this report. Merge order:

1. **#44**, the one publishing file. Checked on `main` at `490f0e7`: 426 files on the website become 24.
2. **#47**, invented examples instead of the real details in part 1.
3. **#45**, fewer phone builds. After Build 28 is out.
4. **This report, #40, last.** Not before #44 is live: `docs/THREAT_MODEL.html` on the website must say 404 first.

The lists below show how things were at `8e069f7`, before those drafts.

## In short

1. **Going private does not hide the docs.** GitHub Pages publishes the whole repo, not just the app: 423 files, including
   `docs/THREAT_MODEL.md`, every audit, all source and tests. The website stays public on GitHub Pro, so they stay readable at the web address.
   One small file fixes it (part 2). Add it **before** switching.
2. **A real name and email are public** in 35 commits, and each merge on GitHub adds another. Two switches stop new ones (part 4, step 1).
3. No passwords, private keys, real calendar links, postcodes, phone numbers or personal Windows paths were found. No source maps.
4. The town and university are named in the app, so they stay public after the switch until the text is changed.
5. **Real exam dates are public.** The owner confirmed some in this repo are real. One is in the app's own text, one sits beside a subject in a guide.
6. **The phone download link stops working without a GitHub sign-in.** The installed app keeps working.
7. Cost is small: about $4 of the $18 a month at December's pace, and under 10% of the storage. The emulator check is 80% of the cost.
8. **GitHub's own secret blocking is on today and switches off when the repo goes private.** Pro can't buy it back. A free local check replaces it (part 4).

## 1. What was found

"Site" means also readable on the website, whatever the repo's setting.

### Personal

| Kind | Where | Site? | Do |
| --- | --- | --- | --- |
| Real name and personal email | Commit details only: 35 commits on all branches, 32 of them on `main`, 07/12/2026 to 25/12/2026. In no file | No | Part 4, step 1. Old ones: see "Rewriting history" |
| University named | `source/src/cal.js:192`, `source/src/ru.js:1037,1046`, `source/test/strings.json:1260,1269`, `source/test/strings_ru_left.json:71,73`; built: `app.js:5328,6506,6515` | Yes | Say "your university" |
| Home town as an example or label | `source/src/app.js:878`, `source/src/transit.js:15,77,84,93,112`, `source/src/transit-core.js:4`; built: `app.js:1238,12462,12658,12720,12727,12736,12755` | Yes | Examples: use a neutral town. The bus company's own name can stay |
| Home town in tests, as a name, station or rounded position | `source/test/drafts.py:95-97`, `source/test/phonegaps.py:20,45,49,52,56`, `source/test/lab.py:34,71,92,122`, `source/test/worst.py:17`, `source/test/outfit.test.js:8`, `source/test/transit.test.js:6,14,15,29,30`, `source/test/fixtures/openmeteo.js:10`, `source/test/fixtures/transit.json:2,5,15` | Yes | Same neutral town |
| Local bus company in docs | `docs/THREAT_MODEL.md:69`, `docs/experiments-transit-fsrs.md:37,48` | Yes | "a local bus company" |
| Module codes | `source/test/deny-vectors.json:11`, `source/test/drafts.py:17,27,41,75,77`, `source/test/drafts.test.js:24,31,57`, `source/test/newscreens.py:25`, `source/test/worst.py:38` | Yes | **Owner to check:** if any is real, use `ABC101` |
| **Real exam dates** (confirmed by the owner) | List below | Yes | Replace with a date years away, such as 10/06/2030. First the guide and the app text |
| Student finance | `source/src/life.js:400`, `source/src/ru.js:665`, `source/test/statement.py:16`, `source/test/strings.json:1109`, `source/test/strings_ru_left.json:54`; built: `app.js:2960,6134` | Yes | Low. General help text, but says the owner is a student |
| Bank used | `source/src/statement.js:2,3,185-187,192,196,215`; built: `app.js:10801-10831`; named in `docs/qa/post-pr25-audit.md:7,55,60` | Yes | Low. The feature needs the name in the app |
| Nickname | `design-system/MASTER.md:3,156`, `docs/prototypes/test/check.py:1`, `source/test/datebox.py:1` | Yes | "the owner" |
| Phone and laptop | `CLAUDE.md:4`, `docs/ARCHITECTURE.md:10`, `android-app/test/PHONE-GAPS.md:44` (exact model), `android-app/test/BUILD-26.md:33,68` | Yes | Low. Drop the exact model |
| How the app greets the owner | `source/src/app.js:2140,2154`, `source/src/body.html:1`; built: `app.js:2500,2514`, `index.html:3028` | Yes | Taste, not a leak |

**Where the exam dates are.** The owner confirmed the kind, not each line, so treat them all as real.

- **With a subject and study hours:** `docs/research/round2-upgrade-ideas.md:31`. On the site as a readable page. Fix this first.
- **In the app, as an example:** `source/src/drafts.js:127`; built: `app.js:11975`. Stays public after the switch until changed.
- **Beside an exam, subject or coursework in tests:** `source/test/runway.py:19`, `source/test/lab.py:26`, `source/test/worst.py:27`, `source/test/datebox.py:18`,
  `source/test/fsrs.test.js:12`, `source/test/deny-vectors.json:11,13`, `source/test/drafts.py:17,41,75,77`, `source/test/drafts.test.js:24,31,57`, `android-app/tests/MailRulesTest.java:42,43`.
- **Same date, nothing beside it that says exam:** `source/test/runway.py:16,20`, `source/test/lab.py:8,99`, `source/test/worst.py:24`, `source/test/datebox.py:25`,
  `source/test/drafts.py:18,25,30,33,61,64,65,66`, `source/test/drafts.test.js:14,39,49`, `source/test/dst.py:36,37`, `source/test/gmail.test.js:7,8,10,11,14`,
  `source/test/gmail-dry.test.js:5,11,16`, `source/test/transit.test.js:4,9,16,22`, `source/test/weather-edge.test.js:17-21,24,25,30`, `source/test/strings.json:210`,
  `source/test/fixtures/transit.json:3,5,15`, `android-app/tests/MailRulesTest.java:39,44-47,49,52,55,56,58-62`.
- **On github.com only:** the text of pull request 29. Editing it still leaves the old version in its edit history until the repo is private.

Tests that count days from these dates need their other dates moved by the same amount. Changing `android-app/tests/` starts a phone build unless trim 1 in part 3 is in.

### Accounts, links and pictures

| Kind | Where | Do |
| --- | --- | --- |
| GitHub username | `.github/workflows/android.yml:72`, `android-app/capacitor.config.json:6`, `android-app/www/index.html:3`, `android-app/www/offline.html:23`, `android-app/scripts/smoke.py:157`, `source/src/laptop.js:76`, `source/src/stop.js:66`, `source/README.md:4,147`, `docs/ARCHITECTURE.md:13`, `docs/THREAT_MODEL.md:57`, `docs/integrations-wave2.md:55,68,73,74`, `docs/qa/security-and-guidelines-audit.md:74`; built: `app.js:9615,13447` | Leave. It is part of the web address the phone app opens. **Never rename the account or this repo to hide it:** the app would stop loading |
| Project and session links, nickname | Text of 16 pull requests; session links in about 100 commit messages | Hidden once private. They open nothing without the owner's sign-in |
| Firebase web key | `firebase-config.js:3`, `source/pwa_src/firebase-config.js:3`, `vasek-app.zip` | Public by design. The database rules do the protecting |
| Key-store password | `.github/workflows/android.yml:39,45`, `android-app/scripts/keystore.py:52` | Opens nothing alone. The real secret is the phrase in the private draft release |
| Windows paths | `docs/integrations-wave2.md:66,72`, `source/src/laptop.js:80`, `source/test/hobby.py:116` | Fine. General folders, no username |
| Emails in files | Only invented ones in tests (`example.com` and similar) | Fine |
| Old copy of the app | `vasek-app.zip`, on the site, with the same town and university text | Delete it. Nothing uses it |
| Pictures | Install pictures, prototype shots, `app-check` branch: made-up data. No location or camera details in any file. `source/assets/focus.jpg` shows part of a hand | Fine |

### Source maps

None: no `.map` file and no `sourceMappingURL` in the repo, its history, a test build of the site, or the new bundles in pull requests 37 and 39. It changes little, because `app.js` is
published unshrunk with its comments, and `source/src/` is published beside it.

**Personal presets inside the published `app.js`:** town, university, one exam-time date, student finance text and the bank's name, at the "built" lines above. `index.html`
has only the greeting. `shell.js`, `sw.js` and `firebase-config.js` have none. Nothing the owner has typed into Dingus is in any of them; that stays in the account.

### How it was checked

- Pattern search of every text file, the built files, every branch's history, commit details, pull request text and releases. Pictures were looked at.
- The site was rebuilt with GitHub's own `github-pages` tool: 423 files. Then eight live pages were opened, including
  `docs/THREAT_MODEL.html`, `docs/qa/security-and-guidelines-audit.html`, `CLAUDE.html` and `source/src/cal.js`. All are there.
- Not seen: the GitHub account, plan and billing pages, the inside of the 26 released phone apps, or copies on other sites.

## 2. What the switch hides

| | After switching to Private |
| --- | --- |
| Code, branches, commit names and emails, pull requests, Actions logs, releases, on github.com | **Hidden** from everyone not invited |
| `app.js`, `index.html`, `shell.js`, `sw.js`, `firebase-config.js`, icons, pictures | **Public**, and they must be: the phone app loads them |
| `docs/`, `source/`, `android-app/`, `design-system/`, `CLAUDE.md`, `README.md`, `vasek-app.zip` | **Still public on the site** until the file below is added |
| `.github/`, `.claude/` | Hidden. Pages skips names that start with a dot |
| A website only the owner can open | Not possible on Pro. It needs an organisation on GitHub Enterprise Cloud |
| Copies already taken | Stay with whoever has them. GitHub counted 396 clones by 168 cloners in its last two weeks. Many are probably Claude's and GitHub's own machines, but the count can't tell |

**Fix, not applied here:** a file called `_config.yml` at the top of the repo.

```yaml
# Only the app goes on the website. Everything else stays in the repo.
exclude: [source, docs, android-app, design-system, CLAUDE.md, README.md, vasek-app.zip]
```

Tried with the same tool: the site drops from 423 files to 24, and the eight app files compared are identical. Side effect: the prototype pages
stop opening from the web address. New top-level folders must be added to the list.

### Section by section

**Keep** = safe in the repo. **Move** = to a separate private repo, or delete. **Generic** = keep, with a placeholder.
This matters while the repo is public. **Once it is private and `_config.yml` is in, nothing has to move.**

| File and lines | Section | Verdict |
| --- | --- | --- |
| `docs/THREAT_MODEL.md:1-19` | Intro, What matters most, Rules | Keep |
| `:21-39` | Who could get at what | **Move** the "What is left" column. Rest and the test note: keep |
| `:41-57` | Known gaps | **Move** until fixed. Gaps 1, 2, 4, 6 and 8 matter most |
| `:59-81` | What leaves the device | Keep. **Generic:** the local bus company, line 69 |
| `:83-88` | Before adding something new | Keep |
| `docs/qa/security-and-guidelines-audit.md:12-29` | Fix first, Method | Keep |
| `:31-47` | Security findings | **Move** S5 to S8, still open. The fixed ones: keep |
| `:49-63` | Area by area | Keep |
| `:65-77` | The new drafts | **Move** the "Left over" column (same as gap 8) |
| `:79-127` | Accessibility and screens | Keep |
| `:129-146` | If the repo goes private | **Move.** It points at the weak spots, and this report replaces it |
| `:148-155`, `:176-180` | Skill, Not covered | Keep |
| `:157-174` | Merge order | Delete. Those merges are done |
| `docs/qa/post-pr25-audit.md:23-34` | Privacy and security | **Move** P3 and P4, still open. P1 and P2 are fixed: keep |
| Rest of that file | Bugs, screens, tests, battery, motion, size | Keep. **Generic:** the bank's name |
| `docs/qa/reliability-bugs.md`, all | Fixed bugs | Keep |
| `docs/qa/cleanup-report.md`, all | Tidying | Keep |
| `docs/qa/public-privacy-audit.md` | This report | **Move**, or merge only after `_config.yml`. It is a map of where personal details are |
| `docs/specs/` | Not on `main` yet | Rule: plans and screens **keep**; open weak spots **move**; names, places, dates and amounts **generic** |

## 3. Automatic jobs, dollars and storage

Public repos run free. A private one on Pro gets **$18 of machine time a month**. Each job is rounded up to a whole minute. Failed, cancelled and repeated jobs count too.

### Cost by workflow

| Workflow, job | Machine | One run | Used so far (09/12 to 25/12) |
| --- | --- | --- | --- |
| Phone app, build (`.github/workflows/android.yml:16`) | Linux 2-core, $0.006 | 2 to 3 min, $0.02 | 80 min, $0.48 |
| Phone app, emulator check (`.github/workflows/android.yml:77`) | Linux 2-core, $0.006 | 5 to 26 min, up to $0.16. Limit 35 | 321 min, $1.93 |
| Website publish (GitHub's own) | Linux | About 40 s, 3 jobs | 70 runs, **$0**: GitHub lists Pages as free |
| Tests, Playwright | No workflow runs them | - | $0 |
| `ping.yml` | `ci-test` branch only, can't be started | - | $0 |

401 minutes in all, **$2.41**. A second try of Build 27's check was still running. Of that, 62 minutes ($0.37) were a failed build, a check that hit its limit, and repeats.
Pull requests start nothing.

| A month like | Minutes | Cost | Share of $18 |
| --- | --- | --- | --- |
| December's pace, about 49 builds | 710 | $4.25 | 24% |
| The same, if every check takes as long as Build 27's (26 min) | 1,420 | $8.50 | 47% |
| December's pace with trims 1 and 2 | About 220 | $1.30 | 7% |
| Everything stuck until its limit | 80 a run | $0.48 a run | 37 runs use it all |

### Would another machine be cheaper?

| Machine | Rate | $18 buys | For Dingus |
| --- | --- | --- | --- |
| `ubuntu-slim`, 1 core | $0.002 | 9,000 min | **Not the check:** no low-level system access, which the emulator needs, and it stops at 15 min. The build would save about a cent a run at best and may run short of memory. Good for a small text-only job, if one is ever added |
| Linux arm64, 2-core | $0.005 | 3,600 min | **No.** The check uses an Intel-type phone image (`android.yml:99`), and I found no official Android build tools for arm64 Linux. Saves a sixth at most |
| Linux, 2-core (now) | $0.006 | 3,000 min | **Keep** |
| Windows, 2-core | $0.010 | 1,800 min | Not needed |
| macOS | $0.062 | 290 min | Avoid. Ten times the price |

None of these was tried. The verdicts come from GitHub's list of what each machine supports.

### Storage

Pro includes 1 GB of kept files, counted by the hour: 1 GB kept all month is 720 GB-hours. **Deleting a file stops the count but doesn't undo the hours already used.**

| Kept file | Size | Kept | A month at December's pace |
| --- | --- | --- | --- |
| `test-apk` (`android.yml:58-62`) | 5 to 9 MB | 3 days | 28 GB-hours |
| `github-pages` (GitHub's own) | 8 to 11 MB | 1 day | 28 GB-hours. GitHub doesn't say whether these count, so they're included |
| **Total** | | | **56 of 720, about 8%** |

The released `vasek.apk` files are downloads, not kept files, and aren't in this count.

**Cache:** a separate 10 GB for each repo. No step in `android.yml` saves one, so it should be empty. The usage page couldn't be read. Don't add one: the build is only 2 to 3 minutes.

### Trims, best first

**Draft #45 does trims 1, 2 (the stricter half) and 3.** It also takes `android.yml` off its own list, so merging it starts no build.
With about 4 emulator checks a month by hand, that comes to about $1.40.

| # | Change | Saves |
| --- | --- | --- |
| 1 | Don't build when only tests or notes change. Under `paths`, add `'!android-app/test/**'`, `'!android-app/tests/**'`, `'!android-app/**/*.md'`, `'!android-app/scripts/smoke.py'` | Builds 6, 11, 13, 14, 16 and 17 changed only `smoke.py`, yet each released an app |
| 2 | Make the emulator check a choice. Add a tick box `check` under `workflow_dispatch`, and `if: github.event_name == 'push' \|\| inputs.check` on the job. Stricter: drop the `push` half | Up to 80% |
| 3 | `retention-days: 3` to `1` (`android.yml:62`). Only the check uses the file, minutes later. After a day, a repeat needs a new build | 19 GB-hours a month |
| 4 | `_config.yml` from part 2 also shrinks the site copy | Most of the other 28 |
| 5 | Heavy builds by hand only: remove `push`, keep `workflow_dispatch` | Every accidental build. Costs one extra tap: Actions, Phone app, Run workflow |
| - | `cancel-in-progress` | Already on, `android.yml:11-13`. The minutes before the cancel still count |

**Leave the 35-minute limit alone.** An earlier version of this report suggested 25. Build 27's first check passed after 25 minutes and 2 seconds, so that would have failed a good run.

## 4. Switching to Private

### Now, no need to wait

1. **Stop new commits showing the email.** GitHub, your picture, **Settings**, **Emails**: switch on **Keep my email addresses private** and
   **Block command line pushes that expose my email**. For the name: **Settings**, **Public profile**, change **Name**, **Update profile**.

### Before

2. **Wait** until the open pull requests are merged or closed and no phone build is running (**Actions** has no yellow dot).
3. **Check the plan.** Open <https://github.com/settings/billing>. It must say **GitHub Pro**. An approved student application alone isn't
   enough. **If it says Free, stop:** GitHub takes the website down on Free, and the phone app with it.
   Then open <https://github.com/settings/education/benefits> and **write down the date the student status must be checked again** (two years after it was approved). If it's
   within about two months, renew it first.
4. **Keep three things safe,** off GitHub:
   - Dingus: Settings, Export.
   - The newest `vasek.apk` from **Releases**.
   - `phrase.txt` from the draft release "Private: app signing key". Put it in a password manager and never send it to anyone. Without it,
     updates can't install over the current app. Don't delete or publish that draft.
5. **Merge #44** (`_config.yml`, part 2). After two minutes, `docs/THREAT_MODEL.html` on the site must say 404, and Dingus must still open. Then merge the others in the order at the top.
6. **Check the Actions budget. Don't set it to $0.00 without looking.** On the billing page, open **Budgets and alerts**.
   - In October to December 2026 some people with a hand-made `$0.00` Actions budget and no card saw **"Usage blocked"** on the billing page, even with most of their
     included allowance unused. They were on Free accounts, nobody from GitHub answered, and none said whether a run really failed. So the only proof is a run (step 9).
   - **No card saved:** you don't need a budget. GitHub stops by itself when the $18 allowance runs out.
   - **Card saved:** **New budget**, **Product-level budget**, **Actions**, amount **1**, tick **Stop usage when budget limit is reached**, **Create budget**. The most it can cost is $1.
   - **A $0.00 Actions budget is already there:** leave it for now, and let step 9 show whether it blocks. If it does, open the menu beside it, **Edit**, and make it $1.
   - If the allowance ever runs out, phone builds wait until next month. By GitHub's price page, the website isn't affected.
7. **Check what the Firebase web key can open.** The key is meant to be public, so this list is what limits it. Going Private doesn't hide it: it is part of the website.
   1. Open <https://console.cloud.google.com/apis/credentials?project=vasek-97255> with the Google account that owns the Firebase project.
   2. Under **API keys**, open the one called something like **Browser key (auto created by Firebase)**. If there are several, do this for each.
   3. Under **API restrictions**, **Restrict key** must be chosen, not **Don't restrict key**. Look at the list of selected APIs.
   4. **Must be there,** or sign-in and saving stop: **Identity Toolkit API**, **Token Service API**, **Cloud Firestore API**.
   5. **Fine to leave:** the others Firebase adds itself, such as Firebase Installations, Firebase Management, Firebase Rules, Cloud Datastore and Cloud Logging.
   6. **Must not be there:** **Generative Language API** (Gemini, which costs money), Maps, or anything else that isn't Firebase. Untick it, then **Save**.
   7. If you changed anything, wait five minutes, then sign out of Dingus on the laptop, sign in again and tick something. If that fails, put back what you removed.
   - Leave **Application restrictions** on **None**. The phone app and the Gmail script use this key too, and a website-only rule could stop them.

### Switch

8. One last look: the plan still says **GitHub Pro**. Then: repo, **Settings**, bottom of the page, **Danger Zone**, **Change visibility**, **Make private**, and confirm.

### Straight after

9. **Prove that Actions still runs.** With #45 merged: **Actions**, **Phone app**, **Run workflow**, **untick both boxes**, **Run workflow**. It builds the app in about 3 minutes,
   costs about 2 cents of the allowance and releases nothing. Without #45, don't: a run by hand releases a new phone app.
   - **Green tick:** done.
   - **Stops at once, with a message about billing, a spending limit or "Usage blocked":** go back to step 6 and raise or delete the $0.00 budget, then run it again.
   - Still blocked: <https://support.github.com>. The installed app keeps working meanwhile. Only new phone builds wait.
10. **Settings**, **Pages**: the address should still be there. If not: **Deploy from a branch**, `main`, `/ (root)`, **Save**.
11. Open Dingus on the laptop and the phone. Tick something on one and see it on the other. Sign-in uses the web address, not the repo, so it shouldn't change.
12. Site gone and step 10 didn't help? **Change visibility** back to public, then look for the cause.
13. **Phone downloads.** In Chrome on the phone, sign in to GitHub once. Signed out, the `releases/latest/download/vasek.apk` link will say "Not found". That
    includes the update button in Dingus (`source/src/stop.js:66`). No new phone build is needed: the installed app opens the website, not the repo.
14. Expect one harmless line in the emulator report: `android-app/scripts/smoke.py:157` reads a public copy of `README.md`, which will be gone.

### Security features that switch off

| Feature | Today | Private on Pro |
| --- | --- | --- |
| Secret scanning | On | **Off.** Private repos need Secret Protection, sold only to organisations on Team or Enterprise |
| Push protection for the repo (blocks a push that holds a known kind of key) | On | **Off**, same reason |
| Push protection for the account | GitHub's default | Covers public repos only |
| CodeQL, code scanning | Never set up | Not available on Pro. Nothing in use is lost |
| Dependabot alerts | Off | Still available and free. Little to watch here |
| Branch rules | - | Stay available on Pro |

If a secret is ever committed, change the secret first. Deleting the commit isn't enough.

### A free check instead, on the machine that commits

Not applied. It uses no Actions minutes. The owner never commits; Claude does, so it has to run there, not on the owner's laptop.
[gitleaks](https://github.com/gitleaks/gitleaks) 8.30.1 is free. Its author now gives it security fixes only, which is fine for this.

**Checked on 25/12/2026:** every branch's history and all current files. The only thing it finds is the Firebase web key, which is meant to be public.

`.gitleaks.toml`:

```toml
[extend]
useDefault = true

# The Firebase web key is public by design
[[allowlists]]
paths = ['''(^|/)firebase-config\.js$''']

[[rules]]
id = "private-calendar-link"
description = "Private calendar link"
regex = '''(?i)(?:https?|webcal)://(?:calendar\.google\.com/calendar/ical/[^\s"']+/private-[0-9a-f]+|outlook\.(?:office365|live|office)\.com/owa/(?:calendar|\w+)/[^\s"']+\.ics)'''

[[rules]]
id = "signing-phrase"
description = "The app's signing phrase"
regex = '''(?i)(?:VASEK_PHRASE|signing[_ -]?phrase)\s*[:=]\s*["']?([A-Za-z0-9_-]{40,})'''

[[rules]]
id = "private-file"
description = "A file that must never be committed"
path = '''(^|/)(phrase\.txt|local-defaults\.json|[^/]+\.(p12|jks|keystore)|vasek-backup[^/]*\.json)$'''
```

`.githooks/pre-commit`, marked as runnable:

```sh
#!/bin/sh
# Stops a commit that holds a secret. Shows the place, never the value.
command -v gitleaks >/dev/null || { echo "gitleaks is missing, so nothing was committed"; exit 1; }
gitleaks git --pre-commit --staged --redact --no-banner -v .
```

Tried in a throwaway repo with invented secrets. It stopped a Google and an Outlook calendar link, a signing phrase, `phrase.txt`, `local-defaults.json` and a GitHub token, and
printed none of the values. It let the Firebase settings and an ordinary file through. With these rules, today's files and history come up clean.

- [ ] Add both files, and to the set-up script: `go install github.com/zricethezav/gitleaks/v8@v8.30.1`, put it on the path, `git config core.hooksPath .githooks`.
- [ ] One line in `CLAUDE.md`: never commit with `--no-verify`.
- [ ] Before the switch and once a month: `gitleaks git --redact --log-opts=--all .` and `gitleaks dir --redact .`
- [ ] Know its limits: it can be skipped, GitHub's couldn't be so easily, and it doesn't know names, towns or dates. The word test in part 5 covers those.

### Forks, clones and old history

- **Nothing is erased for others.** Clones on other computers stay. Public forks stay public and are cut loose. There are no forks today. Stars and watchers are wiped (there are none).

| | Leave history as it is (**recommended**) | Rewrite it |
| --- | --- | --- |
| Name and email | Hidden from new visitors once private | Gone from the branches only |
| Copies already taken | Still have them | Still have them |
| Old pull requests | Hidden with the repo | GitHub keeps their commits. Support removes only sensitive data that can't be made safe another way |
| Risk | None | Every commit number changes, open drafts break, release tags and links in the notes point nowhere |
| Worth it | Yes | Only if the repo is to be public again |

### Before the student plan ends

GitHub checks student status again after two years. Its pages don't say what happens to a private repo's website when Pro ends, so assume it goes down.
The phone's saved alarms should still ring, but Dingus would only open from its offline copy.

- [ ] Take the date from step 3. Put two reminders in Dingus: 60 and 14 days before.
- [ ] Still a student: apply again there.
- [ ] Not a student: pay for Pro (check the price then), or use the split below. Making the repo public again also works, but shows the old history.

**The split, free for good:** rename this repo and keep it private, then make a new public repo called `vasek` with only the 23 app files and the phone downloads.
The web address and download link stay the same, with no sign-in. It needs a workflow change, a key that lets one repo publish to the other,
and care with the draft release that holds the signing phrase. It is also the better choice now if signing in for downloads is a nuisance.

## 5. Templates, not applied

### README.md

~~~~markdown
# Dingus

A personal planner for one person: tasks, calendar, habits, focus, sleep and alarms, gym, food, money and shopping.
It runs as a website and as an Android app that opens the same website. English and Russian.

| Folder | What's in it |
| --- | --- |
| Top level | The built website. Don't edit it by hand |
| `source/` | Source code and tests. Start with [source/README.md](source/README.md) |
| `android-app/` | The Android app |
| `docs/` | How it works, decisions and checks |

**Names.** Dingus was called Vasek. The web address, the package `com.vasek.app` and `vasek://` links keep the old name so nothing breaks.

**Data.** Everything a person enters stays in their own account. This repo holds no personal data: examples and tests are invented.
Never commit names, places, dates, amounts, keys or calendar links.

**Use.** Made for private use. No support, and no licence to reuse it.
~~~~

### Moving personal presets out

**A settings file can't hide anything the website reads:** whatever is built into `app.js` is public. So real values go into Dingus's own Settings, saved in
the owner's account, and the file is only for tests and examples.

`local-defaults.example.json`, committed, neutral values only:

```json
{ "town": "Leeds", "station": "LDS", "university": "your university", "module": "ABC101", "examDate": "2030-06-10" }
```

`local-defaults.json`, real values, never committed: add it to `.gitignore` in the same change.

- [ ] Owner checks the module codes (part 1). The exam dates are real, so they go first.
- [ ] App text, English and Russian: `cal.js:192`, `ru.js:1037,1046`, `transit.js:77,93,112`, the name in `app.js:878`, the example in `drafts.js:127`.
- [ ] Tests read town, station, module and date from the example file, through `source/test/kit.py`.
- [ ] Update `strings.json` and `strings_ru_left.json` to match.
- [ ] Docs: nickname, exact phone model, local bus company.
- [ ] Delete `vasek-app.zip`.
- [ ] Add a small test that fails if a word from `local-defaults.json` is in a committed file. It must print the place, never the word.
- [ ] Rebuild, run the tests, check phone and laptop in both languages. Updates by itself, no phone build.
- [ ] Do it after Paper savanna and pull request 37, which touch the same files.

## Noticed, not a privacy point

`source/pwa_src/sw.js:28-30` saves any page opened under the web address as Dingus's offline start page, including a prototype or a guide. Open one, lose the connection, and
Dingus would start with that page until it is online again. Read, not tried. `_config.yml` removes most ways to hit it.

## Sources

GitHub's own pages, read on 25/12/2026 from copies saved between 21/10 and 24/12/2026:
[visibility](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility),
[forks](https://docs.github.com/pull-requests/collaborating-with-pull-requests/working-with-forks/about-permissions-and-visibility-of-forks),
[Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions),
[prices and rounding](https://docs.github.com/en/billing/reference/actions-runner-pricing),
[budgets](https://docs.github.com/en/billing/how-tos/set-up-budgets),
[Pages](https://docs.github.com/en/enterprise-cloud@latest/pages/getting-started-with-github-pages/creating-a-github-pages-site),
[what Pages skips](https://docs.github.com/en/pages/setting-up-a-github-pages-site-with-jekyll/about-github-pages-and-jekyll),
[machines](https://docs.github.com/en/actions/reference/runners/github-hosted-runners),
[security features](https://docs.github.com/en/code-security/getting-started/github-security-features),
[CodeQL on Pro](https://docs.github.com/en/code-security/reference/code-scanning/troubleshoot-analysis-errors/private-repository-enablement),
[push protection](https://docs.github.com/en/code-security/concepts/secret-security/push-protection),
[private websites](https://docs.github.com/en/enterprise-cloud@latest/pages/getting-started-with-github-pages/changing-the-visibility-of-your-github-pages-site),
[plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans),
[rewriting history](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository),
[email privacy](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/blocking-command-line-pushes-that-expose-your-personal-email-address),
[student terms](https://docs.github.com/en/education/about-github-education/github-education-for-students/github-terms-and-conditions-for-the-student-developer-pack).
[Firebase key limits](https://firebase.google.com/docs/projects/api-keys).
From users, not GitHub: [private downloads](https://github.com/orgs/community/discussions/47453) and the $0 budget
([1](https://github.com/orgs/community/discussions/213219), [2](https://github.com/orgs/community/discussions/215411), [3](https://github.com/orgs/community/discussions/210874), [4](https://github.com/orgs/community/discussions/210649)).
