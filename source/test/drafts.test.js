/* The draft rules without a page:  TZ=Europe/London node test/drafts.test.js */
process.env.TZ = 'Europe/London';
global.CHR = require('../src/vendor/chrono.js');
const DR = require('../src/drafts-core.js'), V = require('./deny-vectors.json');
let bad = 0, n = 0; const eq = (what, got, want) => { n++; const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) { bad++; console.log('✗', what, '\n   got ', a, '\n   want', b); } };
const NOW = new Date('2026-12-24T16:00:00'), R = (t, o, now = NOW) => DR.read(t, now, o).map(e => [e.t, e.d, e.st, e.du, e.k]);

for (const s of V.drop) eq('refused: ' + s, DR.secret(s), true);
for (const s of V.keep) eq('kept: ' + s, DR.secret(s), false);

// British dates
eq('DD/MM/YYYY', R('Dentist 03/04/2027 14:30'), [['Dentist', '2027-04-03', '14:30', null, 'event']]);
eq('DD/MM rolls to next year', R('Essay due 03/04'), [['Essay', '2027-04-03', null, null, 'task']]);
eq('DD/MM/YY with a range', R('Workshop 11/02/27 2pm-4pm'), [['Workshop', '2027-02-11', '14:00', 120, 'event']]);
eq('no such day', R('Party 31/02/2027')[0][1], null);
eq('American order is not a date', R('Party 13/25/2027')[0][1], null);
eq('a past day is left out', R('Lecture 03/04/2024')[0][1], null);
eq('10-11am is a time, not 2010', R('Meeting Mon 4 Jan 10-11am'), [['Meeting', '2027-01-04', '10:00', 60, 'event']]);
eq('11-1pm crosses noon', R('Lunch 4 January 11-1pm')[0].slice(1, 4), ['2027-01-04', '11:00', 120]);
eq('Dec 25 is a day', R('Dinner Dec 25 at 14:00')[0].slice(1, 3), ['2026-12-25', '14:00']);
eq('time in brackets', R('Report: 12 Feb 2027 (23:59)')[0].slice(1, 3), ['2027-02-12', '23:59']);
eq('time after a bar', R('Report 12 Feb 2027 | 23:59')[0].slice(1, 3), ['2027-02-12', '23:59']);
eq('date and time on two lines', R('Careers fair\nDate: 12 February 2027\nTime: 14:00'), [['Careers fair', '2027-02-12', '14:00', null, 'event']]);
eq('Blackboard', R("CS101 Coursework 2\nDue: Thursday, 11 February 2027 23:59 o'clock GMT"), [['CS101 Coursework 2', '2027-02-11', '23:59', null, 'task']]);
eq('words', R('Football Friday at 4pm')[0].slice(0, 3), ['Football', '2026-12-25', '16:00']);
eq('tomorrow', R('Call mum tomorrow 10:00 to 11:30')[0].slice(1, 4), ['2026-12-25', '10:00', 90]);
eq('a month is not a day', R('Exams are in May')[0][1], null);
eq('"now" is not a time', R('You may come now')[0][1], null);
eq('"at 5" is the afternoon', R('Meet Sam at 5')[0].slice(0, 3), ['Meet Sam', '2026-12-24', '17:00']);
eq('between two times', R('Delivery between 10:00 and 14:00 tomorrow'), [['Delivery', '2026-12-25', '10:00', 240, 'event']]);
eq('the name without the chat around it', R('Hi all, just a reminder that the CS101 coursework is due on Friday 12 February at 12:00. Thanks, Dr Smith'), [['CS101 coursework', '2027-02-12', '12:00', null, 'task']]);
eq('booked for', R('Your GP appointment is booked for Tue 5 Jan 2027 at 09:20 at the Health Centre.'), [['GP appointment', '2027-01-05', '09:20', null, 'event']]);
eq('two on one line', R('Exam 1: 10/05/2027 09:30-11:30, Exam 2: 12/05/2027 14:00-16:00'), [['Exam 1', '2027-05-10', '09:30', 120, 'event'], ['Exam 2', '2027-05-12', '14:00', 120, 'event']]);
eq('no date at all', R('Read chapter four'), [['Read chapter four', null, null, null, 'event']]);
eq('nothing', R(''), []); eq('only marks', R(' \u200b\n--- '), []);
eq('today later', R('Shop closes today at 18:00')[0].slice(1, 3), ['2026-12-24', '18:00']);

// clocks going forward and back
eq('GMT text in winter', R('Call 11 February 2027 15:00 GMT')[0].slice(1, 3), ['2027-02-11', '15:00']);
eq('BST text in summer', R('Call 14 July 2027 15:00 BST')[0].slice(1, 3), ['2027-07-14', '15:00']);
eq('UTC text in summer is an hour later here', R('Call 14 July 2027 15:00 UTC')[0].slice(1, 3), ['2027-07-14', '16:00']);
eq('plain time in summer', R('Call 14/07/2027 15:00')[0].slice(1, 3), ['2027-07-14', '15:00']);
eq('the day the clocks go forward', R('Run 28/03/2027 09:00')[0].slice(1, 3), ['2027-03-28', '09:00']);
eq('the day the clocks go back', R('Run 31/10/2027 09:00')[0].slice(1, 3), ['2027-10-31', '09:00']);
eq('tomorrow across the change', R('Run tomorrow at 09:00', {}, new Date('2027-03-27T23:30:00'))[0].slice(1, 3), ['2027-03-28', '09:00']);
eq('just before midnight', R('Run tomorrow', {}, new Date('2027-10-30T23:59:00'))[0][1], '2027-10-31');

// Russian
eq('ru date', R('Сдать курсовую до 11.02.2027 23:59')[0].slice(1), ['2027-02-11', '23:59', null, 'task']);
eq('ru tomorrow', R('Созвон завтра в 15:00'), [['Созвон', '2026-12-25', '15:00', null, 'event']]);
eq('ru weekday', R('Ужин в пятницу в 18:30')[0].slice(1, 3), ['2026-12-25', '18:30']);
eq('ru month', R('Концерт 5 февраля'), [['Концерт', '2027-02-05', null, null, 'event']]);

// emails
eq('forwarded email', R('---------- Forwarded message ---------\nFrom: Uni <a@b.ac.uk>\nDate: Wed, 23 Dec 2026 at 09:12\nSubject: Fwd: Seminar change\nTo: me\n\nHi all,\nThe seminar is now on 09/02/2027 at 11:00 in room 104.'), [['Seminar change', '2027-02-09', '11:00', null, 'event']]);
eq('quoted lines are skipped', R('See you 09/02/2027\nOn 26 Dec 2026, at 10:00, Sam <s@x.y> wrote:\n> Is it 10/02/2027?').map(x => x[1]), ['2027-02-09']);
eq('several deadlines', R('CS101 Essay: 11/02/2027\nMA101 Problem sheet: 18/02/2027\nEssay deadline 11/02/2027'), [['CS101 Essay', '2027-02-11', null, null, 'event'], ['MA101 Problem sheet', '2027-02-18', null, null, 'event'], ['Essay', '2027-02-11', null, null, 'task']]);
eq('never more than 8', R(Array.from({ length: 20 }, (_, i) => `Thing ${i} ${i + 1}/03/2027`).join('\n')).length, 8);
eq('a known title wins', R('It is on 09/02/2027 at 11:00', { title: 'Tutorial' })[0][0], 'Tutorial');

// text nobody should trust
const X = '<img src=x onerror=alert(1)> Party 09/02/2027 <script>alert(2)</script>'; eq('tags stay plain text', R(X)[0][0].includes('mg src=x onerror=alert(1)>'), true);
eq('hidden and backwards marks go', DR.line('Pa\u200brty\u202e gnp.exe', 100), 'Party gnp.exe');
eq('javascript: is not a link', DR.link('javascript:alert(1)'), ''); eq('data: is not a link', DR.link('data:text/html,x'), ''); eq('name:pass@ is not a link', DR.link('https://google.com:x@evil.com/'), '');
eq('full stop is not in the link', DR.link('see https://a.co/x?y=1.'), 'https://a.co/x?y=1');
eq('huge input ends quickly', (() => { const t = Date.now(); DR.read('1/1 a@ '.repeat(20000), NOW); DR.secret('your '.repeat(4000)); return Date.now() - t < 2000; })(), true);

// sharing: Android puts the link inside the text
eq('link inside the text', DR.share({ title: 'Page', text: 'Look at this https://a.co/x', url: '' }), { title: 'Page', text: 'Look at this', url: 'https://a.co/x' });
eq('text is only the link', DR.share({ title: '', text: 'https://a.co/x', url: '' }), { title: '', text: '', url: 'https://a.co/x' });
eq('url filled in properly', DR.share({ title: 'T', text: 'words', url: 'https://a.co/' }), { title: 'T', text: 'words', url: 'https://a.co/' });
eq('bad url dropped', DR.share({ title: 'T', text: 'words', url: 'javascript:alert(1)' }).url, '');

// the same thing twice
const k = (t, d, st) => DR.key({ t, d, st });
eq('Re: and capitals are the same', k('Re: Seminar  change!', '2027-02-09', '11:00'), k('seminar change', '2027-02-09', '11:00'));
eq('another day is not', k('Seminar', '2027-02-09') === k('Seminar', '2027-02-10'), false);
eq('another time is not', k('Seminar', '2027-02-09', '10:00') === k('Seminar', '2027-02-09', '11:00'), false);
eq('names differ', k('Семинар', '2027-02-09') === k('Лекция', '2027-02-09'), false);

// reading back what's saved
const OK = { t: 'Party', s: 'script', d: '2027-02-09', st: '11:00', du: 60, k: 'event', at: 5 };
eq('fine', DR.check(OK), { t: 'Party', x: '', f: '', u: '', s: 'script', d: '2027-02-09', st: '11:00', du: 60, k: 'event', at: 5, raw: false });
eq('bad day', DR.check({ ...OK, d: '2027-02-31' }).d, null); eq('bad time', DR.check({ ...OK, st: '"><b>' }).st, null); eq('bad link', DR.check({ ...OK, u: 'javascript:1' }).u, '');
eq('unknown source', DR.check({ ...OK, s: 'x' }), null); eq('no name', DR.check({ ...OK, t: {} }), null); eq('a code that got in anyway', DR.check({ ...OK, x: 'Your OTP is 1234' }), null); eq('junk', [null, 1, 'a', []].map(DR.check), [null, null, null, null]);
eq('long text is cut', DR.check({ ...OK, t: 'a'.repeat(999), x: 'b'.repeat(999) }).x.length, 240);

console.log(bad ? `${bad} of ${n} failed` : `drafts: all ${n} passed`); process.exit(bad ? 1 : 0);
