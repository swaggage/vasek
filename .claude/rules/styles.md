---
paths:
  - "source/src/style.css"
  - "source/src/savanna.css"
---

# Styles

- The look is approved. Don't change it unless the owner asked for that change.
- `savanna.css` is Paper savanna, all of it under `html[data-look=savanna]`. `style.css` is the look before, which the owner can switch back to: check both.
- Use the variables at the top: colours, `--f1` to `--f6` spacing, `--t*` sizes, `--r*` corners, and the easing curves.
- The file is in layers: later rules overrule earlier ones for the same thing. Search for every rule with that name before editing one, and change the last one that applies.
- Class names are often built in code (`'lv-' + key`), so a name that looks unused may not be. Check before deleting.
- Move with `transform`, `scale` and `opacity` only. `:hover` goes inside `@media (hover:hover) and (pointer:fine)`.
- Endless animations go in the `.calm` rule at the end.
- No guilt-red for overdue things.
- Check with `motion.py`, `quiet.py`, `worst.py` and `savanna.py`.
