# Data model

What Dingus stores, where, and who can read it. Checked against the code on 24/12/2026. The meaning of the smaller fields is in
the Data section of [`source/README.md`](../source/README.md).

## Firestore paths

Everything is under `data/users/<uid>/`, where `<uid>` is the signed-in Google account.

| Path | Holds | Written by | How |
| --- | --- | --- | --- |
| `planner` | `schema`, `settings` | `saveSettings` (app.js) | only what changed |
| `planner/tasks/<id>` | One task, event (`kind: 'event'`) or study session (`rw`) | `putTask`, `putTasks` (app.js) | only what changed |
| `planner/habits/<id>` | One habit with `doneDates` | `putHabit` (app.js) | only what changed, day by day |
| `planner/routines/<id>` | One routine and its steps | `putRoutine` (app.js) | whole document |
| `focus` | The session running now. Not in backups | `app.js` | whole document |
| `focuslog` | `days` (minutes by session), `tags`, `at` (35 days) | `logFocus` (app.js) | only what changed |
| `me` | `days`, `weeks`, `cd` (countdowns), `exp` (two-week experiments) | `saveMe` (home.js) | merge |
| `money` | `bal`, `pay`, `subs`, `learn`, `goals`, `buys`, `subNo`; or `lock` and `e` when encrypted | `saveMoney` (life.js) | merge |
| `money/months/<yyyy-mm>` | `tx`; or `e` when encrypted | `putTx`, `dropTx`, `txMove` (life.js) | merge |
| `shop` | `items`, `hist`, `cat`, `cards`, `usual` | `saveShop` (life.js) | merge |
| `gym` | `plans`, `custom`, `live` (workout in progress; `u` is when it last changed, `st` the sets changed since it started), `gone` (the one discarded last) | `saveGym`, `saveLive` (life.js) | merge |
| `gym/months/<yyyy-mm>` | `w`: finished workouts | `gSave` (life.js) | merge |
| `sleep` | `alarms`, `nights`, `cur`, `pay` | `saveSleep` (sleep.js) | merge |
| `ext` | `cals` (names and .ics links; `at` last success, `err`, `tr`, `fn` last failure). Old copies also have `ev` | `calRefresh` (cal.js) | merge |
| `ext/ev/<calendar id>` | `ev`: that calendar's events as text, up to 2,500, and `at` | `calRefresh` (cal.js) | whole document |
| `food` | `goal`, `recent`, `codes` | `food.js` | merge |
| `food/months/<yyyy-mm>` | `d`: what was eaten each day | `food.js` | merge |
| `steps/days/<yyyy-mm-dd>` | `date`, `count`, `source`, `updatedAt` | `stepsPull` (steps.js), and the phone app itself (`StepsCloud.java`) if switched on | whole document |
| `recall/decks/<countdown id>` | `cards`: `title` (the question), `notes` (the answer) and when it's next due | `recall.js`, only while switched on | merge |
| `phone/months/<yyyy-mm>` | `d`: phone time each day, with its apps in `a` (`af`: the list covers the whole day) | `phoneSave`, `phonePast` (extra.js) | merge |
| `hobby` | `s` (last answer from each service), `life` (all music, added up) | `hbNote`, `hbLifeSet` (hobby.js) | merge |
| `hobby/months/<yyyy-mm>` | One packed text for each service | `hbPut` (hobby.js) | merge |

- In merged documents a deleted entry becomes `null`, because a merge can't remove a key. Read lists through `kept()`.
- The database refuses a list directly inside a list, and then the whole write is lost. Use a list of objects, or text. The stand-ins in `source/test/` refuse it too.
- Money is in whole pence. Dates are `yyyy-mm-dd`, times `HH:MM`, moments in milliseconds.
- A new document or collection must be added to `BK` in `backup.js`, or it is left out of backups.
- One document can hold at most 1 MiB. `focuslog` is the one that grows; days and labels older than about 3 years are dropped.

## Rules

The live rules are only in the Firebase console (Databases and storage, Firestore, Rules), not in this repo. They were read on
24/12/2026 and allow exactly one thing: a signed-in person may read and write their own `data/users/<uid>/**`. Everything else is
refused. New data must stay under that path. This is the same rule written out, **not** a copy of the console text:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /data/users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

## Money encryption

Off until the owner sets it up in Life, Money. The code is `source/src/lock.js`.

**Setting it up (`lockMake`, `vlRewrite('on')`)**

```
random 256-bit master key
   |-- HKDF-SHA-256, "values" --> AES-256-GCM key     seals each entry
   |-- HKDF-SHA-256, "names"  --> HMAC-SHA-256 key    hides shop names used as keys
   `-- sealed with AES-256-GCM under a key made from the recovery code  -->  money.lock.w
         recovery code: 16 characters (80 bits), PBKDF2-SHA-256, 600,000 rounds, random salt
```

1. The code is shown to the owner and saved nowhere. The master key is wiped from memory after use.
2. A full copy is kept on the device first (`copyKeep('before')`).
3. One Firestore transaction reads Money, seals it, opens the result again and compares. Any difference stops it with nothing changed. This step needs a connection.
4. After saving, it reads Money back from the database and opens it once more.

**What is stored**

- `money.lock`: `{ v, kid, salt, it, w, on, at }`. `w` is the wrapped master key and `kid` names the key.
- `money.e` and `money/months/*.e`: each entry is `1.<kid>.<base64 of nonce + ciphertext>`, padded to 128-byte steps and tied to its place, so it can't be moved to another entry.
- Still readable: entry ids, month names and how many entries there are.

**Reading and writing**

- The two keys sit in the browser store `dingus-lock` on each device and can't be exported. A new device needs the recovery code once (`lockTry`).
- `vlTake` opens what arrives and fills `S.money` and `S.mtx`, so the rest of the app always sees ordinary values.
- Write only through `saveMoney`, `putTx`, `dropTx`, `moneyPut` or `txPut`. A new field in `money` must be added to `PLAINK`, `vlRead`, `sealAll` and `moneyPut`.
- Readable entries that turn up later (an old tab or an old backup) are sealed by `sweepSoon`.
- `vlRewrite` also does `code` (new code and key), `off` (readable again), `sweep` and `wipe` (start empty).
- **If the code is lost and no device still has the key, Money can't be opened by anyone.**

The fingerprint or Windows Hello lock is separate. It hides Money on screen on one device (`vasek.mlock`) and locks again after 60 seconds away. By itself it encrypts nothing.

## On the device

| Where | What | Protected by |
| --- | --- | --- |
| Firestore's own store (IndexedDB) | A copy of the account's data, and changes waiting to be sent | Nothing extra; Money entries stay sealed |
| `dingus-lock` (IndexedDB) | The Money keys | Can't be exported |
| `dingus-copies` (IndexedDB) | Weekly and "before a big change" copies, last 4 of each | AES-GCM, with a key that can't be exported |
| Firebase sign-in (IndexedDB) | The Google session | The browser |
| `localStorage`, `dingus.sp` | Spotify sign-in, only if switched on. Can only read recent songs and top tracks | Nothing |
| `localStorage`, `dingus.sp.last` | One copy of the last Spotify lists, tied to the account. Only if its switch is on; it's off by default | Nothing |
| `localStorage`, `dingus.aw` | ActivityWatch switch and optional key | Nothing |
| `localStorage`, `vasek.*` | Small choices for this device | Nothing; holds no Money figures |
| Phone: `AlarmStore` | Alarms, reminders, widget text | The app's private storage |
| Phone: `BankStore` | Card payments waiting to be logged | AES-256-GCM, key in the Android Keystore |
| Phone: other `vasek_*` settings | Which switches are on | The app's private storage; Android backup is off |

A backup file made with Export holds readable data, apart from Money entries that are encrypted.
