/* =====================================================================================================
   TWO-WEEK EXPERIMENTS, THE SUMS (no page, no storage, so test/exper.test.js can run it on its own)
   Compares the nights after days you kept to one change with the 14 nights before you started.
   Two weeks is a tiny sample, so this is built to say "can't tell" easily:
     - under 5 nights on either side it says nothing at all
     - the range is a 95% Welch interval, widened when a night resembles the one before it (such nights count for less)
     - a range that includes "no difference" is reported as no clear difference, and a real but tiny one as too small to matter
     - one result is chosen before it starts; anything else is only shown, never judged
   It's a comparison of before and after, not a trial, so it can show a link and never a cause.
   An experiment: { k, from, len, t: the time it's about, ans: { day: 1 kept, -1 not }, end: the day it was stopped early }.
   A night: { tst: minutes asleep, lat: minutes to fall asleep, q: 1 to 5, bed: minutes, after noon counted on past midnight }.
   ===================================================================================================== */
const XP = (() => {
  const LEAST = 5, LEN = 14, num = d => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5), add = (d, n) => new Date((num(d) + n) * 864e5).toISOString().slice(0, 10), gap = (a, b) => num(b) - num(a), ok = v => typeof v === 'number' && isFinite(v);
  const mean = L => L.reduce((a, b) => a + b, 0) / L.length;
  function side(L) { const m = L.length ? mean(L) : null, v = L.length > 1 ? L.reduce((a, x) => a + (x - m) ** 2, 0) / (L.length - 1) : 0; return { n: L.length, mean: m, sd: Math.sqrt(v), v }; }
  function t95(v) { const z = 1.959964; return z + (z ** 3 + z) / (4 * v) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * v * v) + (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * v ** 3) + (79 * z ** 9 + 776 * z ** 7 + 1482 * z ** 5 - 1920 * z ** 3 - 945 * z) / (92160 * v ** 4); }
  function lean(...G) { // how much a night resembles the one before, 0 to 0.6
    let up = 0, dn = 0; for (const L of G) { const m = mean(L); L.forEach((x, i) => { dn += (x - m) ** 2; if (i) up += (x - m) * (L[i - 1] - m); }); } return dn ? Math.min(.6, Math.max(0, up / dn)) : 0;
  }
  function compare(before, kept, o = {}) { // numbers in date order; o.small: the least difference worth mentioning
    const A = before.filter(ok), B = kept.filter(ok), a = side(A), b = side(B); if (a.n < LEAST || b.n < LEAST) return { a, b, say: 'few' };
    const rho = o.rho ?? lean(A, B), ea = a.v / a.n, eb = b.v / b.n, diff = b.mean - a.mean, se = Math.sqrt((ea + eb) * (1 + rho) / (1 - rho)), df = ea + eb ? (ea + eb) ** 2 / (ea * ea / (a.n - 1) + eb * eb / (b.n - 1)) : a.n + b.n - 2, w = t95(Math.max(4, df)) * se, lo = diff - w, hi = diff + w;
    const all = side(A.concat(B)), r = all.v ? diff * Math.sqrt(a.n * b.n / (a.n + b.n) / (a.n + b.n - 1)) / all.sd : 0; // the correlation between "kept it" and the result
    return { a, b, diff, lo, hi, r, rho, say: !diff || lo <= 0 && hi >= 0 ? 'none' : Math.abs(diff) < (o.small || 0) ? 'tiny' : diff > 0 ? 'more' : 'less' };
  }
  const least = (sd, n = LEN) => ok(sd) && sd > 0 ? 2.8 * sd * Math.sqrt(2 / n) : null; // smaller differences than this would usually be missed (80% power)

  /* ---------- days and nights ---------- */
  const mins = t => { const [h, m] = t.split(':').map(Number), x = h * 60 + m; return x < 720 ? x + 1440 : x; };
  function kept(e, d, N) { // 1 kept, -1 not, 0 not known
    const a = (e.ans || {})[d]; if (a === 1 || a === -1) return a; if (e.k !== 'lo') return 0;
    const n = N[add(d, 1)]; return n && ok(n.bed) ? n.bed <= mins(e.t) + 15 ? 1 : -1 : 0;
  }
  const last = e => { const z = add(e.from, (e.len || LEN) - 1); return e.end && e.end < z ? e.end : z; };
  function split(e, N, today) { // each entry { d: the day, n: the morning its night ends }
    const has = d => add(d, 1) <= today && N[add(d, 1)], R = { before: [], kept: [], broke: 0, blank: 0, lost: 0 };
    for (let i = LEN; i >= 1; i--) { const d = add(e.from, -i); if (has(d)) R.before.push({ d, n: add(d, 1) }); }
    for (let d = e.from; d <= last(e) && d <= today; d = add(d, 1)) { const k = kept(e, d, N); if (k < 0) R.broke++; else if (!k) R.blank++; else if (has(d)) R.kept.push({ d, n: add(d, 1) }); else if (add(d, 1) <= today) R.lost++; }
    return R;
  }
  function where(e, today, N) {
    const z = last(e), n = gap(e.from, z) + 1, over = today > z, o = { day: Math.max(1, Math.min(n, gap(e.from, today) + 1)), over }; if (e.end && over) o.early = n < (e.len || LEN);
    if (N) o.wait = over && today === add(z, 1) && !N[today]; return o;
  }
  function also(R, tags, own) { // what else was different: weekends ('we') and day tags at least a quarter more or less common
    const share = (L, f) => L.length ? L.filter(f).length / L.length : 0, far = f => Math.abs(share(R.before, f) - share(R.kept, f)) >= .25, out = [], all = new Set(R.before.concat(R.kept).flatMap(x => tags(x.d)));
    for (const t of all) if (t !== own && far(x => tags(x.d).includes(t))) out.push(t); if (far(x => (num(x.d) + 4) % 7 >= 5)) out.push('we'); return out; // Friday and Saturday
  }

  /* ---------- a made-up month, to see how it looks. Never saved. ---------- */
  function fake(kind, today) {
    let x = { link: 37, none: 23, few: 5 }[kind] || 5; const rnd = () => (x = x * 48271 % 2147483647) / 2147483647, nor = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()); for (let i = 0; i < 9; i++) rnd();
    const from = add(today, -LEN), nights = {}, ans = {}; for (let i = -16; i < LEN; i++) {
      const on = i >= 0, no = on && (kind === 'few' ? i % 4 !== 1 : i === 4 || i === 10); if (on) ans[add(from, i)] = no ? -1 : 1; const up = kind === 'link' && on && !no ? 48 : 0;
      nights[add(from, i + 1)] = { tst: Math.round(425 + up + 26 * nor()), lat: Math.max(3, Math.round(22 - up / 6 + 6 * nor())), q: Math.max(1, Math.min(5, Math.round(3 + up / 60 + .7 * nor()))), bed: Math.round(1425 + 20 * nor()) };
    }
    return { e: { k: 'caf', from, len: LEN, t: '14:00', ans, fake: true }, nights };
  }
  return { LEAST, LEN, add, gap, t95, compare, least, kept, last, split, where, also, fake };
})();
if (typeof module !== 'undefined') module.exports = XP;
