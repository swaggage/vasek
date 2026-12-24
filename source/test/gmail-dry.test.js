/* The Gmail script's trial run, and what it does when Google says no. No account, no internet:  node test/gmail-dry.test.js */
const { world, TODAY } = require('./fixtures/google.js'); let bad = 0, n = 0;
const eq = (what, got, want) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { bad++; console.log('✗', what, '\n   got ', a, '\n   want', b); } };
const run = f => { try { f(); return 'ok'; } catch (e) { return e.message; } }, FB = { MODE: 'firestore', FIREBASE_API_KEY: 'KEY', FIREBASE_PROJECT_ID: 'proj' };
const M = [{ id: 'a1', s: 'Tutorial', f: 'Dr Lee <lee@uni.ac.uk>', b: 'It is on 12/01/2027 at 10:00 in room 4.' }, { id: 'a2', s: 'Your verification code', b: '1234, valid until 14/01/2027' }, { id: 'a3', s: 'News', b: 'Nothing here' }, { id: 'a4', s: 'Deadline 14/01/2027', b: 'Please submit' }];

// the trial run touches nothing
for (const [name, props] of [['calendar', {}], ['Dingus', FB]]) {
  const w = world({ ...props }, M), before = JSON.stringify(w.P); eq(name + ': it runs', run(() => w.S.tryOut()), 'ok');
  eq(name + ': nothing is made, sent, scheduled or remembered', [w.events, w.cals, w.fetched, w.triggers, JSON.stringify(w.P) === before], [[], [], [], [], true]);
  eq(name + ': it says how many and which dates', w.log, ['Trial run, nothing was saved. Looked at 4 emails, would keep 2:', '12/01/2027 10:00', '14/01/2027']); eq(name + ': never what an email says or who sent it', /Tutorial|Lee|Deadline|1234|room/.test(w.log.join(' ')), false);
}
let w = world({}, M); w.S.tryOut(); w.S.checkMail(); eq('a real run afterwards still finds them', w.events.length, 2); w.log.length = 0; w.S.tryOut(); eq('and the trial then says there’s nothing new', w.log, ['Trial run: no new emails to look at.']); w = world({}, []); w.S.tryOut(); eq('an empty mailbox', w.log, ['Trial run: no new emails to look at.']);

// half-way failures
w = world({}, M); w.break = k => k === 2; eq('the calendar refuses the second one: said', run(() => w.S.checkMail()), 'Service invoked too many times'); w.break = null; w.S.checkMail(); eq('next time only the missing one is added', w.events.map(e => e.t), ['Tutorial', 'Deadline 14/01/2027']);
w = world({ SEEN: '{"broken' }, M); eq('a spoilt memory doesn’t stop it for good', [run(() => w.S.checkMail()), w.events.length, JSON.parse(w.P.SEEN).length], ['ok', 2, 4]); w = world({ SEEN: '"text"' }, M); eq('nor one that isn’t a list', run(() => w.S.checkMail()), 'ok');
for (const [code, body, says] of [[429, { error: { message: 'QUOTA_EXCEEDED' } }, 'Sign-in failed: QUOTA_EXCEEDED'], [500, '<html>oops</html>', 'Sign-in failed: 500'], [503, '', 'Sign-in failed: 503']]) { w = world(FB, M); w.reply = () => [code, body]; eq('sign-in answers ' + code, [run(() => w.S.checkMail()), w.P.SEEN], [says, undefined]); }
for (const code of [403, 429, 500]) { w = world(FB, M); w.reply = u => u.includes('signInWithIdp') ? [200, { idToken: 'T', localId: 'u1' }] : [code, '<html>']; eq('the database answers ' + code + ': tried again next time', [run(() => w.S.checkMail()), w.P.SEEN], ['Dingus said no: ' + code, undefined]); w.reply = null; w.S.checkMail(); eq('and then it works', JSON.parse(w.P.SEEN).length, 4); }

// awkward emails
const keep = (s, b) => { const x = world({}, []).S.draftOf({ id: 'x', at: 1, subject: s, from: null, body: b }, TODAY); return x && [x.title, x.date.d, x.date.t]; };
eq('no subject', keep(null, 'on 12/01/2027'), ['Email', '2027-01-12', null]); eq('no body', keep('Due 12/01/2027', null), ['Due 12/01/2027', '2027-01-12', null]); eq('nothing', keep('', ''), null); eq('the day the clocks change', keep('Trip', 'Meet 28/03/2027 at 01:30'), ['Trip', '2027-03-28', '01:30']); eq('29 February only when there is one', [keep('x', '29/02/2027'), keep('x', '29/02/2028')], [null, ['x', '2028-02-29', null]]); eq('a very long email is cut before it’s read', keep('Notes', 'a '.repeat(5000) + '12/01/2027'), null);
console.log(bad ? `${bad} of ${n} failed` : `gmail trial run: all ${n} passed`); process.exit(bad ? 1 : 0);
