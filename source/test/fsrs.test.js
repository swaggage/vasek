/* The spaced-repetition core against answers from ts-fsrs 5.4.2, and its exam rules:  node test/fsrs.test.js */
const SRS = require('../src/fsrs.js'), X = require('./fixtures/fsrs-vectors.json'); let bad = 0, n = 0;
const eq = (what, got, want) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { bad++; console.log('✗', what, '\n   got ', a, '\n   want', b); } };
const near = (what, got, want) => { n++; if (!(Math.abs(got - want) <= 2e-5 * Math.max(1, Math.abs(want)))) { bad++; console.log('✗', what, got, want); } };

// the same numbers as the reference
X.runs.forEach((R, i) => { let m = null; R.forEach(([t, g, s, d, iv, r9], j) => { m = SRS.next(m, t, g); near(`run ${i}.${j} stability`, m.s, s); near(`run ${i}.${j} difficulty`, m.d, d); eq(`run ${i}.${j} interval`, SRS.interval(m.s, .9), iv); near(`run ${i}.${j} recall`, SRS.recall(m.s, 9), r9); }); });
X.ret80.forEach(([s, iv]) => eq('a lower target waits longer, stability ' + s, SRS.interval(s, .8), iv));
eq('after exactly its stability, 90% comes back', Math.round(SRS.recall(12, 12) * 1000), 900);

// one card, on real days
const T = '2027-01-04', EX = '2027-01-18', c0 = { title: 'Elasticity' };
const a = SRS.answer(c0, 3, T, EX); eq('a first "good"', [a.last, a.due, a.n, a.miss], [T, '2027-01-06', 1, 0]);
eq('the first answer decides the wait', [1, 2, 3, 4].map(g => SRS.answer(c0, g, T, null).due), ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-12']);
const forgot = SRS.answer(a, 1, '2027-01-06', EX); eq('forgotten: comes back the same day, and is counted', [forgot.due, forgot.miss, forgot.n], ['2027-01-06', 1, 2]);
eq('the old card isn’t changed', [a.due, a.miss], ['2027-01-06', 0]);

// never after the exam
let c = c0, day = T, seen = []; while (day < EX) { c = SRS.answer(c, 4, day, EX); seen.push(c.due); if (!c.due || c.due <= day) break; day = c.due; }
eq('every date is before the exam, and the last one is none', [seen.every(d => d === null || d < EX), seen[seen.length - 1]], [true, null]);
eq('a wait that would pass the exam ends the day before', SRS.answer({ title: 'x', s: 60, d: 3, last: '2027-01-01', due: '2027-01-04', n: 4, miss: 0 }, 3, T, EX).due, '2027-01-17');
eq('the day before the exam: nothing more to plan', SRS.answer(a, 3, '2027-01-17', EX).due, null); eq('but a forgotten one still comes back today', SRS.answer(a, 1, '2027-01-17', EX).due, '2027-01-17');
eq('no exam day: no limit', SRS.answer({ title: 'x', s: 60, d: 3, last: '2027-01-01', due: '2027-01-04', n: 4, miss: 0 }, 3, T, null).due > '2027-02-10', true);

// what's due
const Q = { a: { title: 'new', at: 5 }, b: { title: 'late', s: 5, d: 5, last: '2027-01-01', due: '2027-01-03', n: 1, miss: 0 }, c: { title: 'shaky', s: 1, d: 5, last: '2027-01-01', due: '2027-01-04', n: 1, miss: 0 }, d: { title: 'later', s: 9, d: 5, last: T, due: '2027-01-12', n: 1, miss: 0 }, e: { title: 'finished', s: 9, d: 5, last: T, due: null, n: 3, miss: 0 }, f: { title: 'older new', at: 1 } };
eq('due today: shakiest first, then new ones in the order they were added', SRS.due(Q, T).map(x => x.id), ['c', 'b', 'f', 'a']); eq('at most so many new ones a day', SRS.due(Q, T, 1).map(x => x.id), ['c', 'b', 'f']);
eq('one forgotten a moment ago waits until the others are done', SRS.due({ ...Q, h: { title: 'h', s: .4, d: 8, last: T, due: T, n: 2, miss: 1, first: '2026-12-01' } }, T).map(x => x.id), ['c', 'b', 'f', 'a', 'h']);
eq('new ones already started today use up the limit', SRS.due({ ...Q, g: { title: 'x', s: 2, d: 5, last: T, due: '2027-01-06', n: 1, miss: 0, first: T } }, T, 1).map(x => x.id), ['c', 'b']);
eq('the exam moved: a card with no date left gets one', SRS.due({ e: { ...Q.e, last: '2027-01-01' } }, T, 10, '2027-03-01').map(x => x.id), []); eq('and it comes back when it would be forgotten', SRS.due({ e: { ...Q.e, last: '2027-01-01' } }, '2027-01-20', 10, '2027-03-01').map(x => x.id), ['e']);
eq('new cards a day so all are seen by the eve', [SRS.pace(100, T, EX), SRS.pace(3, T, EX), SRS.pace(5, '2027-01-17', EX), SRS.pace(0, T, EX)], [15, 5, 5, 5]);

// how it stands on the day
const F = SRS.forecast(Q, EX); eq('forecast counts only what you have been through', [F.n, F.fresh], [4, 2]); eq('and is a share between 0 and 1', F.p > .5 && F.p < 1, true); eq('nothing yet', SRS.forecast({ a: Q.a }, EX), { n: 0, fresh: 1, p: null });

// odd data
eq('broken numbers count as new', [SRS.isNew({ title: 'x', s: 'NaN', d: 4 }), SRS.isNew({ title: 'x', s: -1, d: 4, last: T }), SRS.isNew({ title: 'x', s: 3, d: 4, last: T })], [true, true, false]);
eq('a clock put back doesn’t break it', SRS.answer(a, 3, '2027-01-01', EX).s > 0, true); eq('a bad grade is refused', [0, 5, null, '3'].map(g => { try { SRS.next(null, 0, g); return 'taken'; } catch (_) { return 'refused'; } }), Array(4).fill('refused'));
eq('typing them in', SRS.parse('Elasticity = % change in Q / % change in P\n\n  IS curve  \n= nothing\nE = mc²\nThe slope: what is it? = dy/dx = m\n' + 'x'.repeat(400)).map(x => [x.title.length > 90 ? x.title.length : x.title, x.notes]), [['Elasticity', '% change in Q / % change in P'], ['IS curve', ''], ['E', 'mc²'], ['The slope: what is it?', 'dy/dx = m'], [200, '']]);
console.log(bad ? `${bad} of ${n} failed` : `fsrs: all ${n} passed`); process.exit(bad ? 1 : 0);
