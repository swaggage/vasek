/* The two-week experiment sums, without a page:  node test/exper.test.js */
const XP = require('../src/exper-core.js'); let bad = 0, n = 0;
const eq = (what, got, want) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { bad++; console.log('✗', what, '\n   got ', a, '\n   want', b); } };
const near = (what, got, want, by = .02) => { n++; if (!(Math.abs(got - want) <= by * Math.max(1, Math.abs(want)))) { bad++; console.log('✗', what, got, want); } };
const add = XP.add, F = '2026-12-07', many = (x, k) => Array(k).fill(x);

// Welch's interval, against scipy 1.x (ttest_ind, equal_var=False)
const A = [420, 455, 390, 470, 440, 415, 460, 430], B = [465, 480, 450, 495, 470, 440, 500], c = XP.compare(A, B, { rho: 0 });
near('difference', c.diff, 36.4286); near('from', c.lo, 9.2437); near('to', c.hi, 63.6134); near('correlation', c.r, .62117, .001); eq('how many', [c.a.n, c.b.n], [8, 7]);
[[4, 2.7764], [5, 2.5706], [8, 2.306], [12, 2.1788], [26, 2.0555]].forEach(([v, t]) => near('t for ' + v, XP.t95(v), t, .002));
// nights that lean on the night before make the range wider, never narrower
const run = [400, 405, 410, 415, 480, 485, 490, 495], d1 = XP.compare(run, B, { rho: 0 }), d2 = XP.compare(run, B); eq('a run of similar nights counts for less', [d2.rho > 0, d2.hi - d2.lo > d1.hi - d1.lo], [true, true]);
const zig = XP.compare([400, 480, 400, 480, 400, 480], B); eq('but zigzag nights don’t count for more', zig.rho, 0);

// what it's allowed to say
const say = (a, b, o) => XP.compare(a, b, o).say;
eq('under 5 nights on a side: nothing', [say(A.slice(0, 4), B), say(A, B.slice(0, 4)), say([], [])], ['few', 'few', 'few']); eq('a link, up', say(A, B, { small: 10 }), 'more'); eq('a link, down', say(B, A, { small: 10 }), 'less');
eq('the range includes nothing at all: no clear difference', say([400, 500, 420, 480, 450, 460], [410, 505, 430, 470, 455, 465]), 'none'); eq('real but too small to matter', say([400, 401, 400, 401, 400, 401], [404, 405, 404, 405, 404, 405], { small: 10 }), 'tiny');
eq('every night the same on both sides', [say(many(450, 6), many(450, 6)), XP.compare(many(450, 6), many(450, 6)).r], ['none', 0]); eq('no NaN or endless numbers', Object.values(XP.compare(many(450, 6), many(480, 6))).every(v => typeof v !== 'number' || isFinite(v)), true);
eq('a broken number is left out', XP.compare([...A, NaN, null, undefined], B).a.n, 8);
near('what two weeks can show', XP.least(50, 14), 2.8 * 50 * Math.sqrt(2 / 14)); eq('unknown spread', XP.least(null, 14), null);
// it cries wolf about as often as it says: 5% of the time, with nothing going on
let x = 11, wolf = 0; const rnd = () => (x = x * 48271 % 2147483647) / 2147483647, nor = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.283185 * rnd()); for (let i = 0; i < 2000; i++) { const q = () => Array.from({ length: 14 }, () => 450 + 50 * nor()); if (/more|less/.test(say(q(), q()))) wolf++; } eq('false alarms stay at about 1 in 20 or fewer: ' + wolf / 2000, wolf / 2000 <= .055, true);

// which night belongs to which day
const night = (o = {}) => ({ tst: 450, lat: 15, q: 3, bed: 23 * 60 + 30, ...o }), N = {}; for (let i = -14; i < 14; i++) N[add(F, i + 1)] = night({ tst: i < 0 ? 440 : 470 });
const ans = {}; for (let i = 0; i < 14; i++) ans[add(F, i)] = i === 3 || i === 9 ? -1 : 1; delete ans[add(F, 5)]; const E = { k: 'caf', from: F, len: 14, t: '14:00', ans }, R = XP.split(E, N, '2026-12-24');
eq('14 before, 11 kept, 2 broken, 1 not answered', [R.before.length, R.kept.length, R.broke, R.blank], [14, 11, 2, 1]); eq('a day’s night is the one you wake from the next morning', [R.before[0].d, R.before[0].n, R.kept[0].d, R.kept[0].n], ['2026-11-23', '2026-11-24', '2026-12-07', '2026-12-08']);
delete N[add(F, 2)]; eq('a night not logged isn’t counted, and is said', (r => [r.kept.length, r.lost])(XP.split(E, N, '2026-12-24')), [10, 1]); eq('nothing after today', XP.split(E, N, '2026-12-10').kept.every(x => x.n <= '2026-12-10'), true);
// lights out earlier is read from the log, so nobody has to answer
const L = { k: 'lo', from: F, len: 14, t: '23:00', ans: {} }, M = { [add(F, 1)]: night({ bed: 23 * 60 + 14 }), [add(F, 2)]: night({ bed: 23 * 60 + 40 }), [add(F, 3)]: night({ bed: 24 * 60 + 10 }), [add(F, 4)]: night({ bed: null }) }; eq('within 15 minutes counts', [0, 1, 2, 3].map(i => XP.kept(L, add(F, i), M)), [1, -1, -1, 0]); eq('lights out after midnight', XP.kept({ ...L, t: '00:15' }, F, { [add(F, 1)]: night({ bed: 24 * 60 + 20 }) }), 1); eq('your own answer wins', XP.kept({ ...L, ans: { [add(F, 1)]: 1 } }, add(F, 1), M), 1);

// how far along
eq('day 1, day 14, then done', ['2026-12-07', '2026-12-20', '2026-12-21'].map(t => { const p = XP.where(E, t); return [p.day, p.over]; }), [[1, false], [14, false], [14, true]]); eq('stopped early', XP.where({ ...E, end: '2026-12-12' }, '2026-12-13'), { day: 6, over: true, early: true }); eq('last night still to be logged', [XP.where(E, '2026-12-21', {}).wait, XP.where(E, '2026-12-21', { '2026-12-21': night() }).wait, XP.where(E, '2026-12-22', {}).wait], [true, false, false]);
// other things that changed at the same time
const tags = d => d >= F && XP.gap(F, d) < 8 ? ['alc'] : []; eq('more alcohol than before: said', XP.also(R, tags), ['alc']); eq('the experiment’s own tag isn’t news', XP.also(R, d => d >= F ? ['caf'] : [], 'caf'), []); eq('weekends', XP.also({ before: R.before, kept: R.kept.filter(x => [5, 6].includes(new Date(x.d + 'T12:00Z').getUTCDay())) }, () => []), ['we']);

// a dozy lab cat's made-up month
for (const k of ['link', 'none', 'few']) { const P = XP.fake(k, '2026-12-24'), S = XP.split(P.e, P.nights, '2026-12-24'); eq('made up: ' + k, XP.compare(S.before.map(x => P.nights[x.n].tst), S.kept.map(x => P.nights[x.n].tst), { small: 10 }).say, { link: 'more', none: 'none', few: 'few' }[k]); eq('the same every time: ' + k, JSON.stringify(XP.fake(k, '2026-12-24')) === JSON.stringify(P), true); eq('30 days: ' + k, XP.gap(XP.add(P.e.from, -16), '2026-12-24'), 30); eq('marked as made up: ' + k, P.e.fake, true); }
console.log(bad ? `${bad} of ${n} failed` : `experiments: all ${n} passed`); process.exit(bad ? 1 : 0);
