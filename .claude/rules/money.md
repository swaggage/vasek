---
paths:
  - "source/src/lock.js"
  - "source/src/life.js"
  - "source/src/plus2.js"
  - "source/src/bills.js"
  - "source/src/statement.js"
  - "source/src/river.js"
  - "source/src/afford.js"
  - "source/src/pricerise.js"
  - "source/src/backup.js"
---

# Money

- Money may be encrypted. Read `S.money` and `S.mtx`; write with `saveMoney`, `putTx`, `dropTx`, `moneyPut` or `txPut`. Never write to `LS.money` or `LS.months`.
- A new field in `money` goes into `PLAINK`, `vlRead`, `sealAll` and `moneyPut`.
- Nothing may be written by itself from this device's saved copy, which can be days old. `moneyCatchUp` asks the database first; do the same for anything new that writes without a tap.
- Amounts are whole pence. Show Money's own amounts with `gbp()`, which hides them while locked. `gbpX()` is for other prices.
- Leave amounts out of notifications when `mlPriv()` is true.
- Entry ids stay readable when Money is encrypted, so never build one from a name, date or amount.
- `vlRewrite` must stay one transaction that opens and compares its result before saving. Don't weaken it.
- Never log, send or save a bank statement, account number or recovery code. Names from a statement go through `stSafe`.
- Test with `lock.py`, plus `bills.py`, `statement.py`, `river.py`, `afford.py` or `pricerise.py`.
