# Lock and encrypt Money (roadmap item 8)

Approved 24/12/2026. Done when: amounts and balances can't be read in the online database; a fingerprint opens Money; the
recovery code works on a second device; the readable copy is deleted only after that test.

**Rules:** nothing changes until the owner starts it. Never a breaking change: the old layout still works for anyone who
hasn't switched it on, there's an encrypted copy on the device first, and "Turn encryption off" puts everything back.
No library, only the browser's own WebCrypto. No bank password or PIN is ever asked for.

| Where | What | Proved by |
|---|---|---|
| `lock.js` (new) | 16-character recovery code → PBKDF2 (600,000) → opens a random 256-bit key → one key for values (AES-GCM), one for hiding words used as names (HMAC). `money.lock { v, kid, salt, it, w, on, at }`, `money.e`, `money/months/<m>.e`: every entry sealed by itself, so two devices adding at once still merge | `test/lock.py` |
| `life.js` | `saveMoney`, `putTx`, `dropTx` go through `moneyPut` and `txPut`; what arrives goes through `vlTake` | `test/lock.py`, `test/life.py` |
| `shell.js` | `db.atomic(fn)`: a Firestore transaction, so switching over is all or nothing | `test/lock.py` |
| `backup.js` | Money stays sealed in backup files; importing one made with an older code asks for that code | `test/lock.py`, `test/backup.py` |
| Home, Review, search, reminders | amounts hidden while locked | `test/lock.py` |
| `VasekAlarmPlugin.java`, `MainActivity.java` | `unlock` (fingerprint, face or the phone's own screen lock), `setPrivate` (blank in recent apps) | the emulator check |

**Order:** 1. Code made and written down. 2. Typed on the other device (the test). 3. Safety copy. 4. One transaction: read
everything fresh from the server, seal it, open it again and compare, then save sealed and drop the readable fields.

**Likely to bite:** an open tab with an older Dingus still writing readable entries (swept up and sealed); a change made
offline with an old key; a backup from before the lock; both devices adding at the same moment; no connection half-way.
