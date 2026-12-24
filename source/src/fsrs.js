/* =====================================================================================================
   SPACED REPETITION, THE RULES (no page, no storage, so test/fsrs.test.js can run it on its own)
   FSRS-6 with its published default numbers: how long an answer lasts (stability s, in days), how hard it is (difficulty d,
   1 to 10), and how likely it is to come back after some days. Written out here because ts-fsrs 6 needs Node 24 and brings a
   second package; checked step by step against ts-fsrs 5.4.2 (test/fixtures/fsrs-vectors.json). No random spreading of dates.
   The formulas and numbers are from ts-fsrs and the FSRS project, (c) Open Spaced Repetition, MIT licence:
   https://github.com/open-spaced-repetition/ts-fsrs/blob/main/LICENSE
   The exam rules are Dingus's own: nothing is planned after the day before the exam, and a forgotten card comes back the same day.
   A card: { title, notes, at, s, d, last, due, n: answers, miss: times forgotten, first: the day it was first answered }.
   ===================================================================================================== */
const SRS = (() => {
  const W = [.212, 1.2931, 2.3065, 8.2956, 6.4133, .8334, 3.0194, .001, 1.8722, .1666, .796, 1.4835, .0614, .2629, 1.6483, .6014, 1.8729, .5425, .0912, .0658, .1542];
  const KEEP = .9, LO = .001, HI = 36500, lim = (x, a, b) => Math.min(b, Math.max(a, x)), F = Math.exp(Math.log(.9) / -W[20]) - 1;
  const recall = (s, days) => Math.pow(1 + F * Math.max(0, days) / s, -W[20]); // 0 to 1
  const interval = (s, keep = KEEP) => lim(Math.round(s * (Math.pow(keep, -1 / W[20]) - 1) / F), 1, HI);
  const hard0 = g => W[4] - Math.exp((g - 1) * W[5]) + 1;
  function next(m, t, g) { // m { s, d } or null, t days since the last answer, g 1 forgot, 2 hard, 3 good, 4 easy
    if (!Number.isInteger(g) || g < 1 || g > 4) throw new Error('grade'); if (!m) return { s: Math.max(W[g - 1], .1), d: lim(hard0(g), 1, 10) };
    const { s, d } = m; let ns;
    if (t < 1) { const k = Math.pow(s, -W[19]) * Math.exp(W[17] * (g - 3 + W[18])); ns = s * (g > 1 ? Math.max(1, k) : k); }
    else { const r = recall(s, t); ns = g === 1 ? Math.min(s / Math.exp(W[17] * W[18]), W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]))
      : s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1)); }
    return { s: lim(ns, LO, HI), d: lim(W[7] * hard0(4) + (1 - W[7]) * (d - W[6] * (g - 3) * (10 - d) / 9), 1, 10) };
  }

  /* ---------- days, as yyyy-mm-dd ---------- */
  const num = d => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5), day = n => new Date(n * 864e5).toISOString().slice(0, 10), gap = (a, b) => num(b) - num(a), isDay = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d));
  const good = x => typeof x === 'number' && isFinite(x), isNew = c => !(c && good(c.s) && c.s > 0 && good(c.d) && c.d >= 1 && c.d <= 10 && isDay(c.last));
  function dueOn(c, exam) { // the exam may have moved since the card was planned
    const eve = isDay(exam) ? day(num(exam) - 1) : null, d = isDay(c.due) ? c.due : eve ? day(num(c.last) + interval(c.s)) : null;
    if (!d) return null; return eve && d > eve ? (isDay(c.due) && c.last < eve ? eve : null) : d;
  }
  function answer(c, g, today, exam) { // the card after an answer; the old one isn't touched
    const fresh = isNew(c), m = next(fresh ? null : c, fresh ? 0 : Math.max(0, gap(c.last, today)), g), eve = isDay(exam) ? day(num(exam) - 1) : null;
    let due = g === 1 ? today : day(num(today) + interval(m.s)); if (g > 1 && eve && due > eve) due = today < eve ? eve : null;
    return Object.assign({}, c, { s: +m.s.toFixed(6), d: +m.d.toFixed(6), last: today, due, n: (fresh ? 0 : c.n || 0) + 1, miss: (fresh ? 0 : c.miss || 0) + (g === 1 ? 1 : 0), first: fresh ? today : c.first || c.last });
  }
  function due(cards, today, max = Infinity, exam = null) { // shakiest first, then new ones in the order they were added, then the ones forgotten a moment ago
    const L = Object.entries(cards || {}).filter(([, c]) => c && c.title).map(([id, c]) => Object.assign({}, c, { id })), old = L.filter(c => { if (isNew(c)) return false; const d = dueOn(c, exam); return !!d && d <= today; });
    const r = c => recall(c.s, Math.max(0, gap(c.last, today))), left = Math.max(0, max - L.filter(c => !isNew(c) && c.first === today).length);
    const by = (a, b) => r(a) - r(b) || a.id.localeCompare(b.id), again = c => c.last === today;
    return old.filter(c => !again(c)).sort(by).concat(L.filter(isNew).sort((a, b) => (a.at || 0) - (b.at || 0) || a.id.localeCompare(b.id)).slice(0, left), old.filter(again).sort((a, b) => a.n - b.n || by(a, b)));
  }
  const pace = (fresh, today, exam) => Math.max(5, Math.ceil(fresh / Math.max(1, Math.floor(gap(today, exam) / 2)))); // everything seen in the first half of the days left
  function forecast(cards, exam) { // the share that should come back on the day if you did nothing more
    const L = Object.values(cards || {}).filter(c => c && c.title), S = L.filter(c => !isNew(c)); return { n: S.length, fresh: L.length - S.length, p: S.length ? S.reduce((a, c) => a + recall(c.s, Math.max(0, gap(c.last, exam))), 0) / S.length : null };
  }
  function parse(text) { // one a line, "question = answer"; the answer is optional
    return String(text || '').slice(0, 60000).split(/\r?\n/).map(l => l.trim()).filter(l => l && l[0] !== '=').map(l => { const i = l.search(/\s=\s/), t = l.indexOf('\t'), k = i < 0 ? t : i; return k < 0 ? { title: l.slice(0, 200), notes: '' } : { title: l.slice(0, k).trim().slice(0, 200), notes: l.slice(k + (i < 0 ? 1 : 3)).trim().slice(0, 600) }; }).filter(x => x.title);
  }
  return { KEEP, recall, interval, next, isNew, dueOn, answer, due, pace, forecast, parse, gap };
})();
if (typeof module !== 'undefined') module.exports = SRS;
