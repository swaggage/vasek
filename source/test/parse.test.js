const V = require('../src/core.js');
const now = new Date(2026, 11, 6, 22, 15); // Sun 06/12/2026 22:15
const cases = [
  'gym upper mon 18:00 1h every week',
  'make spaghetti for dinner today 19:00',
  'buy bootcut jeans and jacket this week',
  'do some math tomorrow',
  'buy sun cream',
  'put on sun cream',
  'call bob sat',
  'dinner at 7 fri',
  'dentist 14/12 10:30',
  'pay rent every month on the 1st',
  'standup every weekday 09:30 15m',
  'read 20 pages',
  'run every mon, wed and fri 07:00 30min',
  'meeting 18:00-19:30 next tue',
  'essay due fri p1',
  'essay !high next tue',
  'walk for 45 min tomorrow 17:00',
  'half an hour piano tonight',
  'call mum 09:00',
  'lecture 6-7pm thursday',
  'swim mondays and thursdays 7am for 1 hour 30 min',
  'project review 3 jan',
  'plan trip in 2 days',
  'laundry weekend',
  'water plants daily',
  'pay phone bill monthly 15th',
  'something low priority',
  'later this week tidy room',
  'gym on wed at 18:30 for 1.5h',
];
for (const c of cases) {
  const r = V.parse(c, now);
  console.log(JSON.stringify(c).padEnd(55), '→', JSON.stringify(r.title), r.date ? V.fmtDay(r.date) : (r.week ? 'week of ' + V.ddmm(r.week) : 'no date'), r.start || '', r.duration ? V.fmtDur(r.duration) : '', r.repeat ? V.repeatLabel(r.repeat, r.date) : '', r.priorityGiven ? r.priority : '');
}
// occurrence checks
const gym = { date: '2026-12-07', repeat: { type: 'weekly' } };
console.log('gym next after 07/12:', V.nextOccurrence(gym, '2026-12-07'));
const rent = { date: '2027-01-31', repeat: { type: 'monthly', day: 31 } };
console.log('rent feb:', V.occursOn(rent, '2027-02-28'), 'mar 31:', V.occursOn(rent, '2027-03-31'));
