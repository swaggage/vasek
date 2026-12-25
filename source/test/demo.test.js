// Demo mode's made-up life (demo_src/seed.js), with no browser: node test/demo.test.js
// It has to hold everything the 180-day test data holds (test/seed-180d/generate.py, needs python3), so a new part of Dingus that is
// added there but not to the demo fails here. It must also work for any number, date and language, and hold nothing real.
const { execFileSync } = require('child_process'), path = require('path'), { demoSeed, demoSky, DEMO_UID, DEMO_TOWNS } = require('../demo_src/seed.js');
let bad = 0; const ok = (n, c, d) => { console.log((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  ' + JSON.stringify(d).slice(0, 700))); if (!c) bad++; };
const one = (seed, o = {}) => demoSeed({ seed, now: new Date(2026, 11, 25, 13, 0), ru: false, zone: { la: 51.5, lo: 0 }, ...o });

/* the same kinds of document, with the same fields, as the test data */
const kinds = (docs, uid) => { // data/users/X/planner/tasks/t1 is planner/tasks/*, and a month is money/months/*
  const K = {}; for (const p in docs) { const s = p.slice(('data/users/' + uid).length + 1).split('/'), k = s.length === 1 ? s[0] : [...s.slice(0, -1), '*'].join('/'); for (const f in docs[p]) (K[k] = K[k] || new Set()).add(f); } return K;
};
const gen = JSON.parse(execFileSync('python3', ['-c', `import sys, json; sys.path.insert(0, sys.argv[1]); from generate import build; print(json.dumps(build('spring')[0]))`, path.join(__dirname, 'seed-180d')], { maxBuffer: 1 << 28 }));
const A = kinds(gen, 'u123'), B = kinds(one(1).docs, DEMO_UID);
const LEFT = new Set(['cc', 'od', 'cf', 'lx'].map(k => 'hobby/months/* ' + k)); // chess, Codeforces and the like: the demo only switches music and videos on
const gone = []; for (const k in A) { if (!B[k]) gone.push(k); else for (const f of A[k]) if (!B[k].has(f) && !LEFT.has(k + ' ' + f)) gone.push(k + ' ' + f); }
ok('the demo holds every kind of thing the 180-day test data does (' + Object.keys(A).length + ' kinds)', !gone.length, gone);
const S = one(1).docs['data/users/' + DEMO_UID + '/planner'].settings, G = gen['data/users/u123/planner'].settings; ok('and every setting in it', Object.keys(G).every(k => k in S), Object.keys(G).filter(k => !(k in S)));

/* the same number is the same life, another number another */
const str = x => JSON.stringify(x); ok('the same number gives the same life', str(one(7)) === str(one(7))); ok('another number gives another', str(one(7)) !== str(one(8)));

/* any number, day, time and language */
const DAYS = [[2027, 0, 1, 0, 3], [2027, 2, 28, 1, 30], [2027, 9, 31, 23, 58], [2028, 1, 29, 12, 0], [2027, 0, 31, 6, 0], [2027, 6, 15, 18, 40]], wrong = [];
const walk = (v, at, inList) => { if (v === undefined || typeof v === 'number' && !isFinite(v)) wrong.push(at + ' is ' + v); else if (Array.isArray(v)) { if (inList) wrong.push(at + ' is a list in a list'); v.forEach((x, i) => walk(x, at + '.' + i, true)); } else if (v && typeof v === 'object') for (const k in v) walk(v[k], at + '.' + k, false); };
let all = '', biggest = 0;
for (let seed = 1; seed <= 48; seed++) for (const ru of [false, true]) {
  const now = new Date(...DAYS[seed % DAYS.length]), r = one(seed * 7919, { now, ru, zone: { la: seed % 2 ? 51.5 : -33, lo: seed * 7 - 170 } }), T = str(r.docs); all += T + str(r.music) + str(r.place); biggest = Math.max(biggest, T.length);
  for (const p in r.docs) { if (!p.startsWith('data/users/' + DEMO_UID + '/')) wrong.push(p); walk(r.docs[p], p, false); if (/Invalid|NaN|undefined/.test(str(r.docs[p]))) wrong.push(p + ' has a bad value'); }
  const m = r.docs['data/users/' + DEMO_UID + '/money'], today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  if (!(m.bal.p > 0) || Object.values(m.subs).some(x => x && x.next < today) || m.pay.d <= today) wrong.push('money on ' + today + ' with ' + seed);
  if (r.docs['data/users/' + DEMO_UID + '/planner'].settings.comp.name !== (ru ? 'Святой Джеральд' : 'Saint Gerald')) wrong.push('the cat’s name');
  const w = demoSky(r.sky, r.place, +now).hourly; if (Object.values(w).some(x => x.length !== 48 || x.some(n => typeof n !== 'number' || !isFinite(n)))) wrong.push('the weather with ' + seed);
}
ok('48 numbers, 6 awkward dates, both languages: every value is usable', !wrong.length, wrong.slice(0, 6));
ok('small enough to make in a moment', biggest < 900000, biggest);

/* nothing real */
const REAL = /tesco|sainsbury|\blidl\b|\baldi\b|asda|waitrose|greggs|\bpret\b|starbucks|costa coffee|amazon|netflix|barclays|\bhsbc\b|lloyds|natwest|monzo|revolut|santander|trainline|\btfl\b|\buber\b|deliveroo|vodafone|\bee ltd\b|puregym|instagram|tiktok|whatsapp|\breading\b(?= (uni|station|town|borough))|\blondon\b|manchester|birmingham|moscow|москв|gmail\.com|outlook\.com|hotmail|\+44|\b\d{2}-\d{2}-\d{2}\b(?!-)/i;
const m = all.match(REAL); ok('no real shops, banks, apps, towns, addresses or phone numbers', !m, m && all.slice(m.index - 60, m.index + 60));
const mail = [...new Set(all.match(/[\w.-]+@[\w.-]+/g) || [])].filter(x => !/\.example$/.test(x)); ok('every email address ends in .example', !mail.length, mail);
ok('towns have a name in both languages', DEMO_TOWNS.length > 3 && DEMO_TOWNS.every(t => /[A-Z]/.test(str(t)) && /[А-Я]/.test(str(t))), DEMO_TOWNS);
console.log(bad ? `\n${bad} FAILED` : '\nALL OK'); process.exit(bad ? 1 : 0);
