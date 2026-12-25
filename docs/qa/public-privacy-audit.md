# Public and private: what the repo gives away

25/12/2026, `main` at `8e069f7`. Read only: nothing in the app, tests, workflow or history was changed.
**Personal values are never written here, only the kind and the place.** Line numbers for `app.js` move with every build.

## In short

1. **Going private does not hide the docs.** GitHub Pages publishes the whole repo, not just the app: 423 files, including
   `docs/THREAT_MODEL.md`, every audit, all source and tests. The website stays public on GitHub Pro, so they stay readable at the web address.
   One small file fixes it (part 2). Add it **before** switching.
2. **A real name and email are public** in 35 commits, and each merge on GitHub adds another. Two switches stop new ones (part 4, step 1).
3. No passwords, private keys, real calendar links, postcodes, phone numbers or personal Windows paths were found. No source maps.
4. The town and university are named in the app, so they stay public after the switch until the text is changed.
5. Cost is small. The heaviest day so far would have used about 5% of a month's allowance. The emulator check is 78% of it.
6. **The phone download link stops working without a GitHub sign-in.** The installed app keeps working.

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
| Exam or deadline dates | `source/test/runway.py:12,19`, `source/test/lab.py:27`, `source/test/worst.py:27`, `source/test/newscreens.py:17`, `source/test/datebox.py:18`, `source/test/drafts.test.js:33`, `source/test/dst.py:65`, `docs/research/round2-upgrade-ideas.md:31`. One January date is used over 100 times, also as an example in the app: `source/src/drafts.js:127`, `app.js:11975` | Yes | They look invented. **Owner to check** that January date and the subject beside it |
| Student finance | `source/src/life.js:400`, `source/src/ru.js:665`, `source/test/statement.py:16`, `source/test/strings.json:1109`, `source/test/strings_ru_left.json:54`; built: `app.js:2960,6134` | Yes | Low. General help text, but says the owner is a student |
| Bank used | `source/src/statement.js:2,3,185-187,192,196,215`; built: `app.js:10801-10831`; named in `docs/qa/post-pr25-audit.md:7,55,60` | Yes | Low. The feature needs the name in the app |
| Nickname | `design-system/MASTER.md:3,156`, `docs/prototypes/test/check.py:1`, `source/test/datebox.py:1` | Yes | "the owner" |
| Phone and laptop | `CLAUDE.md:4`, `docs/ARCHITECTURE.md:10`, `android-app/test/PHONE-GAPS.md:44` (exact model), `android-app/test/BUILD-26.md:33,68` | Yes | Low. Drop the exact model |
| How the app greets the owner | `source/src/app.js:2140,2154`, `source/src/body.html:1`; built: `app.js:2500,2514`, `index.html:3028` | Yes | Taste, not a leak |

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

None: no `.map` file and no `sourceMappingURL` in the repo, its history or a test build of the site. It changes little, because `app.js` is
published unshrunk with its comments, and `source/src/` is published beside it.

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

## 3. Automatic jobs and minutes

Public repos run free. Private ones on Pro get $18 of machine time a month, about 3,000 Linux minutes at $0.006, each job rounded up to a whole minute.

| Job | Where | Private: counts? | Used so far |
| --- | --- | --- | --- |
| Build the phone app | `.github/workflows/android.yml:16` | **Yes** | 2 to 3 min a run |
| Emulator check | `.github/workflows/android.yml:77` | **Yes** | Usually 5 to 15 min; longest 35, its limit |
| Website publish | GitHub's own Pages job | No. GitHub lists Pages as free | About 40 s |
| Playwright and other tests | No workflow runs them | No | None |
| `ping.yml` | `ci-test` branch only | No, it can't be started from there | None |

All 28 phone runs, 09/12 to 25/12/2026, came to about 360 minutes, or $2.16 (build 80, emulator 280; Build 27's check was still running).
The most a single run can use is 80 minutes, so about 37 worst-case runs fit in a month. Pull requests start nothing.

**Trims, best first.** Each touches `android.yml`, which itself starts a build, so make them together with the next planned build.

| # | Change | Saves |
| --- | --- | --- |
| 1 | Don't build when only tests or notes change. Under `paths`, add `'!android-app/test/**'`, `'!android-app/tests/**'`, `'!android-app/**/*.md'`, `'!android-app/scripts/smoke.py'` | Builds 6, 11, 13, 14, 16 and 17 changed only `smoke.py`, yet each released an app |
| 2 | Make the emulator check a choice. Add a tick box `check` under `workflow_dispatch`, and `if: github.event_name == 'push' \|\| inputs.check` on the job. Stricter: drop the `push` half | Up to 78% |
| 3 | Emulator limit from 35 to 25 minutes (`android.yml:80`) | 10 min when it hangs. The longest good run took 19 |
| 4 | Heavy builds by hand only: remove `push`, keep `workflow_dispatch` | Every accidental build. Costs one extra tap: Actions, Phone app, Run workflow |
| - | Cancel older runs | Already on, `android.yml:11-13` |

Kept files are small: the test app (6 to 9 MB) goes after 3 days and the site copy (11 MB) after 1. Pro includes 1 GB.

## 4. Switching to Private

### Now, no need to wait

1. **Stop new commits showing the email.** GitHub, your picture, **Settings**, **Emails**: switch on **Keep my email addresses private** and
   **Block command line pushes that expose my email**. For the name: **Settings**, **Public profile**, change **Name**, **Update profile**.

### Before

2. **Wait** until the open pull requests are merged or closed and no phone build is running (**Actions** has no yellow dot).
3. **Check the plan.** Open <https://github.com/settings/billing>. It must say **GitHub Pro**. An approved student application alone isn't
   enough. **If it says Free, stop:** GitHub takes the website down on Free, and the phone app with it.
4. **Keep three things safe,** off GitHub:
   - Dingus: Settings, Export.
   - The newest `vasek.apk` from **Releases**.
   - `phrase.txt` from the draft release "Private: app signing key". Put it in a password manager and never send it to anyone. Without it,
     updates can't install over the current app. Don't delete or publish that draft.
5. **Merge `_config.yml`** (part 2). After two minutes, `docs/THREAT_MODEL.html` on the site must say 404, and Dingus must still open.
6. **Check nothing can be charged.** On the billing page:
   - No card saved: usage stops when the included amount runs out. Nothing to do.
   - Card saved: **Budgets and alerts**, **New budget**, **Product-level budget**, **Actions**, amount **0**, tick **Stop usage when budget limit is
     reached**, **Create budget**.
   - GitHub's pages don't say whether $0 also blocks the included minutes, and some people report that it did. The next planned phone build is the test. If it says
     "blocked", raise the budget to $1.
   - If the allowance ever runs out, phone builds wait until next month. By GitHub's price page, the website isn't affected.

### Switch

7. Repo, **Settings**, bottom of the page, **Danger Zone**, **Change visibility**, **Make private**, and confirm.

### Straight after

8. **Settings**, **Pages**: the address should still be there. If not: **Deploy from a branch**, `main`, `/ (root)`, **Save**.
9. Open Dingus on the laptop and the phone. Tick something on one and see it on the other. Sign-in uses the web address, not the repo, so it shouldn't change.
10. Site gone and step 8 didn't help? **Change visibility** back to public, then look for the cause.
11. **Phone downloads.** In Chrome on the phone, sign in to GitHub once. Signed out, the `releases/latest/download/vasek.apk` link will say "Not found". That
    includes the update button in Dingus (`source/src/stop.js:66`). No new phone build is needed: the installed app opens the website, not the repo.
12. Expect one harmless line in the emulator report: `android-app/scripts/smoke.py:157` reads a public copy of `README.md`, which will be gone.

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

- [ ] Find the end date at <https://github.com/settings/education/benefits>. Put two reminders in Dingus: 60 and 14 days before.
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
{ "town": "Leeds", "station": "LDS", "university": "your university", "module": "ABC101", "examDate": "2030-01-15" }
```

`local-defaults.json`, real values, never committed: add it to `.gitignore` in the same change.

- [ ] Owner checks the module codes, the January date and the subject beside it (part 1).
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
[plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans),
[rewriting history](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository),
[email privacy](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/blocking-command-line-pushes-that-expose-your-personal-email-address),
[student terms](https://docs.github.com/en/education/about-github-education/github-education-for-students/github-terms-and-conditions-for-the-student-developer-pack).
From users, not GitHub: [private downloads](https://github.com/orgs/community/discussions/47453) and the $0 budget
([1](https://github.com/orgs/community/discussions/213219), [2](https://github.com/orgs/community/discussions/215411)).
