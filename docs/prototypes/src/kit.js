/* Shared by every prototype: language, dates, the sample person, sunrise and sunset, the lion and the cat.
   Everything below is made-up sample data. Nothing is read from Dingus and nothing is saved. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let RU = (() => { if (/[#-]ru\b/.test(location.hash)) return true; if (/[#-]en\b/.test(location.hash)) return false; try { return localStorage.getItem('dingus-proto-lang') === 'ru'; } catch (_) { return false; } })();
const T = (en, ru) => RU ? ru : en;
const REDUCE = matchMedia('(prefers-reduced-motion:reduce)'), still = () => REDUCE.matches;
const onLang = []; // each page adds its own redraw
function setLang(ru) { RU = !!ru; document.documentElement.lang = RU ? 'ru' : 'en-GB'; try { localStorage.setItem('dingus-proto-lang', RU ? 'ru' : 'en'); } catch (_) {} $$('[data-en]').forEach(e => e.textContent = RU ? e.dataset.ru : e.dataset.en); $$('[data-len]').forEach(e => e.setAttribute('aria-label', RU ? e.dataset.lru : e.dataset.len)); onLang.forEach(f => f()); }
addEventListener('message', e => { if (e.data && e.data.dingus === 'lang') setLang(e.data.ru === true); });
addEventListener('hashchange', () => { if (/[#-](ru|en)\b/.test(location.hash)) setLang(/[#-]ru\b/.test(location.hash)); });

const pad = n => String(n).padStart(2, '0'), mod = (a, n) => ((a % n) + n) % n, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fm = m => { m = mod(Math.round(m), 1440); return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
const hm = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return RU ? (h ? h + ' ч' + (r ? ' ' + r + ' мин' : '') : r + ' мин') : (h ? h + 'h' + (r ? ' ' + r + 'm' : '') : r + ' min'); };
const gbp = p => (p < 0 ? '−' : '') + '£' + (Math.abs(p) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const DAY = 864e5, dt = s => new Date(s + 'T12:00:00'), addD = (s, n) => { const d = new Date(dt(s).getTime() + n * DAY); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const wd = s => (dt(s).getDay() + 6) % 7, WDS = () => T('Mon Tue Wed Thu Fri Sat Sun', 'Пн Вт Ср Чт Пт Сб Вс').split(' '), dm = s => s.slice(8) + '/' + s.slice(5, 7), wdm = s => WDS()[wd(s)] + ' ' + dm(s);
const TODAY = '2026-12-24', NOW = 16 * 60 + 20; // the sample clock: Thu 24/12/2026, 16:20
function rnd(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* the sample person */
const SAMPLE = {
  tasks: [{ m: 840, d: 90, en: 'Micro problem set', ru: 'Задачи по микро', done: true, k: 'study' }, { m: 1050, d: 45, en: 'Wrap presents', ru: 'Упаковать подарки', k: 'home' }, { m: 1200, d: 30, en: 'Pack a bag', ru: 'Собрать сумку', k: 'home' }],
  sleep: { lo: 1410, w: 450, need: 480, wd: 1350 },
  // 612.40 in the account; every other money figure is worked out from these
  money: { payday: '2027-01-15',
    in: [{ p: 11240, en: 'Carried over', ru: 'Остаток' }, { p: 68000, en: 'Part-time job', ru: 'Подработка' }, { p: 5000, en: 'Christmas money', ru: 'Подарок на Рождество' }],
    spent: [{ p: 9860, en: 'Food', ru: 'Еда' }, { p: 8240, en: 'Presents', ru: 'Подарки' }, { p: 4900, en: 'Going out', ru: 'Развлечения' }],
    bills: [{ p: 1200, d: '2026-12-28', en: 'Phone', ru: 'Телефон' }, { p: 599, d: '2026-12-30', en: 'Music', ru: 'Музыка' }, { p: 18000, d: '2027-01-01', en: 'Rent share', ru: 'Доля за жильё' }, { p: 2495, d: '2027-01-02', en: 'Gym', ru: 'Зал' }],
    buys: [{ p: 6500, d: '2027-01-06', en: 'Trainers', ru: 'Кроссовки' }],
    shop: [{ p: 380, en: 'Oat milk × 2', ru: 'Овсяное молоко × 2' }, { p: 450, en: 'Coffee', ru: 'Кофе' }, { p: 1310, en: 'Food for 25/12', ru: 'Продукты на 25/12' }] },
};
const sum = L => L.reduce((a, x) => a + x.p, 0), nm = x => T(x.en, x.ru);
function moneyNow(off = {}) { // off: { buys0: true } leaves that item out
  const M = SAMPLE.money, keep = (k) => M[k].filter((_, i) => !off[k + i]), days = Math.round((dt(M.payday) - dt(TODAY)) / DAY);
  const inn = sum(M.in), spent = sum(M.spent), bills = sum(keep('bills')), buys = sum(keep('buys')), shop = sum(keep('shop')), bank = inn - spent, safe = bank - bills - buys - shop;
  return { inn, spent, bank, bills, buys, shop, safe, days, perDay: Math.floor(safe / days) };
}
/* 28 nights (and a fortnight before them, so the first scores have something to go on): weekday nights near 23:40, Friday and Saturday later */
const NIGHTS = (() => {
  const r = rnd(20261224), L = [];
  for (let i = 41; i >= 0; i--) { const d = addD(TODAY, -i), we = wd(d) >= 5, late = r() < .13 ? 60 + r() * 50 : 0, bed = Math.round((we ? 1505 : 1418) + (r() - .5) * 62 + late), wake = Math.round((we ? 555 : 452) + (r() - .5) * (we ? 60 : 22)), lost = Math.round(18 + r() * 26); L.push({ d, we, bed, wake, tst: wake + 1440 - bed - lost }); }
  L[41].bed = 1446; L[41].wake = 450; L[41].tst = 412; // last night
  const sd = a => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
  return L.map((n, i) => { // the same sums as source/src/ready.js: 45 for length, 30 for debt, 25 for regular times
    if (i < 14) return n; const W = L.slice(i - 6, i + 1), F = L.slice(i - 13, i + 1), debt = Math.max(0, W.reduce((a, x) => a + 480 - x.tst, 0)), vary = Math.round(Math.max(sd(F.map(x => x.wake)), sd(F.map(x => x.bed))));
    const P = { len: Math.round(45 * clamp((n.tst / 480 - .5) / .45)), debt: Math.round(30 * clamp(1 - (debt - 60) / 540)), reg: Math.round(25 * clamp(1 - (vary - 30) / 90)) }, score = P.len + P.debt + P.reg;
    return Object.assign(n, { debt, vary, P, score, band: score >= 75 ? 'hi' : score >= 50 ? 'mid' : 'low' });
  }).slice(14);
})();
const BAND = { hi: ['Ready for a big day', 'День для больших дел', '#FFD978'], mid: ['An ordinary day', 'Обычный день', '#C9B4FF'], low: ['Go gently', 'Поспокойнее', '#5DB9F0'] };
const median = a => { const s = a.slice().sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

/* sunrise and sunset, the same sums as source/src/dial.js, plus how high the sun is at any minute. London. */
const PLACE = { la: 51.51, lo: -.13, en: 'London', ru: 'Лондон' };
function sunDay(ds, tz) { // tz: minutes ahead of UTC (0 in winter, 60 in summer), so the page says the same on every device
  const R = Math.PI / 180, la = PLACE.la, lo = PLACE.lo, n = Math.round((Date.parse(ds + 'T00:00:00Z') - Date.UTC(2000, 0, 1, 12)) / DAY + .5 + lo / 360);
  const M = (357.5291 + .98560028 * n) * R, L = M + (1.9148 * Math.sin(M) + .02 * Math.sin(2 * M) + .0003 * Math.sin(3 * M) + 282.9372 + .0000471 * n) * R, dec = Math.asin(Math.sin(L) * Math.sin(23.4397 * R)), eq = .0053 * Math.sin(M) - .0069 * Math.sin(2 * L);
  const noon = 720 + tz + (eq - lo / 360) * 1440, half = alt => { const c = (Math.sin(alt * R) - Math.sin(la * R) * Math.sin(dec)) / (Math.cos(la * R) * Math.cos(dec)); return Math.abs(c) > 1 ? null : Math.acos(c) / R * 4; };
  const h = half(-.833), t = half(-6), alt = m => Math.asin(Math.sin(la * R) * Math.sin(dec) + Math.cos(la * R) * Math.cos(dec) * Math.cos((m - noon) / 4 * R)) / R;
  return { noon, rise: noon - h, set: noon + h, dawn: t == null ? null : noon - t, dusk: t == null ? null : noon + t, alt };
}
function moonAge(ds) { return mod((Date.parse(ds + 'T22:00:00Z') - Date.UTC(2000, 0, 6, 18, 14)) / DAY, 29.530588853); } // days since new moon, right to about half a day
function moonSVG(cx, cy, r, age, lit = '#FFF6DC', dark = 'rgba(255,255,255,.08)') { // the lit part, drawn as two arcs
  const f = age / 29.530588853, k = Math.cos(2 * Math.PI * f), wax = f < .5, rx = Math.abs(k) * r;
  const sweepOuter = wax ? 1 : 0, sweepIn = (k > 0) === wax ? 0 : 1;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${dark}"/><path d="M${cx} ${cy - r}A${r} ${r} 0 0 ${sweepOuter} ${cx} ${cy + r}A${rx.toFixed(2)} ${r} 0 0 ${sweepIn} ${cx} ${cy - r}Z" fill="${lit}"/>`;
}

/* the lion, the same drawing as the readiness card: thin places in the mane are where the points went */
function lionSVG(R, cls = '', empty = 'rgba(255,255,255,.1)') {
  const cx = 100, cy = 102, r0 = 40, RDC = { len: '#B79BFF', debt: '#5CE1C0', reg: '#FFD25A' }; let h = '', i = 0;
  const tuft = (a, r1, fill) => { const w = 15, m = (r0 + r1) / 2; return `<path transform="rotate(${a} ${cx} ${cy})" d="M${cx - 5} ${cy - r0}Q${cx - w} ${cy - m - 4} ${cx - 3} ${cy - r1 + 4}Q${cx} ${cy - r1 - 2} ${cx + 3} ${cy - r1 + 4}Q${cx + w} ${cy - m - 4} ${cx + 5} ${cy - r0}Z" fill="${fill}"/>`; };
  if (R) { for (const [k, n] of [['len', 9], ['debt', 6], ['reg', 5]]) for (let j = 0; j < n; j++, i++) { const a = i * 18 + 9, f = clamp(R.P[k] / 5 - j); h += tuft(a, 88, empty) + (f > 0 ? tuft(a, 56 + 32 * f, RDC[k]) : ''); } }
  else for (let j = 0; j < 20; j++) h += tuft(j * 18 + 9, j % 2 ? 84 : 78, j % 2 ? '#9A5426' : '#B4682F');
  const b = R ? R.band : 'hi', ln = '#3A1E16';
  const E = b === 'hi' ? `<circle cx="84" cy="98" r="6" fill="${ln}"/><circle cx="116" cy="98" r="6" fill="${ln}"/><circle cx="86.2" cy="95.8" r="2" fill="#fff"/><circle cx="118.2" cy="95.8" r="2" fill="#fff"/>` : b === 'mid' ? `<circle cx="84" cy="99" r="5" fill="${ln}"/><circle cx="116" cy="99" r="5" fill="${ln}"/><path d="M76 94q8-5 15 0M109 94q7-5 15 0" fill="none" stroke="#C2752A" stroke-width="3" stroke-linecap="round"/>` : `<path d="M77 99q7 6 14 0M109 99q7 6 14 0" fill="none" stroke="${ln}" stroke-width="3.5" stroke-linecap="round"/>`;
  return `<svg class="${cls}" viewBox="0 0 192 192" aria-hidden="true"><g transform="translate(-4 -6)">${h}<circle cx="66" cy="70" r="12" fill="#E39A3F"/><circle cx="134" cy="70" r="12" fill="#E39A3F"/><circle cx="66" cy="70" r="6" fill="#F7C9A0"/><circle cx="134" cy="70" r="6" fill="#F7C9A0"/><circle cx="${cx}" cy="${cy}" r="43" fill="#F6B252"/><path d="M93 66q3 6 0 11M100 63v13M107 66q-3 6 0 11" fill="none" stroke="#D98A33" stroke-width="3" stroke-linecap="round"/><ellipse cx="100" cy="117" rx="21" ry="15" fill="#FFE9C7"/>${E}<path d="M93 107h14l-7 8z" fill="#8A3B2E"/><path d="M89 119q5.5 6 11 0q5.5 6 11 0" fill="none" stroke="${ln}" stroke-width="2.8" stroke-linecap="round"/><path d="M96 123q4 9 8 0z" fill="#F28C9A"/></g></svg>`;
}
/* the cat, the same shapes as beastSVG in source/src/app.js, in parts so that each can move */
const FURS = { ginger: ['#F59A4C', '#C2611F', '#FFE4C6'], cream: ['#F2D6AA', '#C49B66', '#FFF5E3'], smoke: ['#9DA9C9', '#5F6B94', '#E6EAF6'], cosmic: ['#B79BFF', '#7652D6', '#EFE7FF'], midnight: ['#3D3754', '#211D35', '#7D76A3'], slime: ['#8EE5BE', '#3FA47C', '#E2FFF2'] };
function catSVG(o = {}) { // o: fur, eyes 'open' | 'shut' | 'both', cls, extra (drawn on top), hat
  const [c, st, belly] = FURS[o.fur || 'ginger'], dark = o.fur === 'midnight', eye = dark ? '#FFD45C' : '#2A1714', ink = dark ? '#E9E4FF' : '#3A1E16', pink = '#F29AA6', eyes = o.eyes || 'open';
  const open = `<g class="c-eo"><circle cx="47" cy="66" r="6" fill="#FFF8EE"/><circle cx="73" cy="66" r="6" fill="#FFF8EE"/><ellipse cx="47" cy="66.5" rx="2.4" ry="4.6" fill="${eye}"/><ellipse cx="73" cy="66.5" rx="2.4" ry="4.6" fill="${eye}"/></g>`, shut = `<path class="c-es" d="M41 66q6 5 12 0M67 66q6 5 12 0" fill="none" stroke="${dark ? eye : ink}" stroke-width="3" stroke-linecap="round"/>`;
  return `<svg class="cat ${o.cls || ''}" viewBox="0 0 124 124" aria-hidden="true"><g class="c-tail"><path d="M97 101c21-1 22-27 7-31" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/><path d="M110 82l7-3M109 92l7 1" stroke="${st}" stroke-width="3" stroke-linecap="round"/></g>` +
    `<g class="c-bd"><path d="M13 106C6 80 20 48 60 46c40 2 54 34 47 60-5 13-89 13-94 0z" fill="${c}"/><path d="M22 84q8 1 13-3M21 94q8 1 12-2M98 84q-8 1-13-3M99 94q-8 1-12-2" fill="none" stroke="${st}" stroke-width="3" stroke-linecap="round"/><ellipse cx="60" cy="96" rx="33" ry="18" fill="${belly}"/></g>` +
    `<g class="c-hd"><g class="c-e1"><path d="M29 61l5-33 20 19z" fill="${c}"/><path d="M34 53l2-17 11 11z" fill="${pink}" opacity=".85"/></g><g class="c-e2"><path d="M91 61l-5-33-20 19z" fill="${c}"/><path d="M86 53l-2-17-11 11z" fill="${pink}" opacity=".85"/></g><path d="M27 70c0-16 14-24 33-24s33 8 33 24-14 24-33 24-33-8-33-24z" fill="${c}"/><path d="M54 50q2.5 5 0 9.5M60 48.5v10.5M66 50q-2.5 5 0 9.5" fill="none" stroke="${st}" stroke-width="3" stroke-linecap="round"/>` +
    `<ellipse cx="60" cy="77" rx="14" ry="9" fill="${belly}"/>${eyes !== 'shut' ? open : ''}${eyes !== 'open' ? shut : ''}<path d="M56.5 72h7l-3.5 4z" fill="${pink}"/><path d="M54 78q3 3 6 0q3 3 6 0" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/><path d="M41 75l-19-4M41 79l-20 1M79 75l19-4M79 79l20 1" stroke="${dark ? '#9C95C2' : '#FFF4E6'}" stroke-width="1.3" stroke-linecap="round" opacity=".85"/>${o.hat || ''}</g>` +
    `<g class="c-pw"><ellipse cx="42" cy="113" rx="9" ry="5" fill="${belly}"/><ellipse cx="78" cy="113" rx="9" ry="5" fill="${belly}"/></g>${o.extra || ''}</svg>`;
}
/* the lion and the cat asleep on each other, from the Day Dial. Only the cat: napCat() */
const napCat = (f = 'ginger') => { const [c, st, belly] = FURS[f], cl = f === 'midnight' ? '#E9E4FF' : '#3A1E16'; return `<g class="nap-c"><path d="M104 64c2-22 20-32 40-31 21 1 32 16 29 33-2 8-9 9-16 9h-38c-9 0-15-3-15-11z" fill="${c}"/><path d="M141 35q2 5 0 10M151 36q1 5-1 10M160 41q0 5-3 9" fill="none" stroke="${st}" stroke-width="2.8" stroke-linecap="round"/><path d="M168 66c6 12-6 20-20 17-6-1-10-4-14-7" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/><path d="M147 87l2-7M156 84.5l0-7" stroke="${st}" stroke-width="2.6" stroke-linecap="round"/><path d="M100 45l1-17 12 9zM131 45l-1-17-12 9z" fill="${c}"/><path d="M102.5 41l.8-9 6.5 5zM128.5 41l-.8-9-6.5 5z" fill="#F29AA6" opacity=".85"/><ellipse cx="115.5" cy="53" rx="19" ry="16" fill="${c}"/><path d="M112 39.5v5.5M116 38.8v6M120 39.5v5.5" stroke="${st}" stroke-width="2.2" stroke-linecap="round"/><path d="M102.5 53q4 3.8 8 0M120.5 53q4 3.8 8 0" fill="none" stroke="${cl}" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="115.5" cy="60" rx="7.5" ry="5" fill="${belly}"/><path d="M113.5 57h4l-2 2.5z" fill="#F29AA6"/><path d="M112.5 61q1.5 1.5 3 0q1.5 1.5 3 0" fill="none" stroke="#3A1E16" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="106" cy="70" rx="8" ry="4.5" fill="${belly}"/><ellipse cx="124" cy="71" rx="8" ry="4.5" fill="${belly}"/></g>`; };
function napSVG(f, cls = '') {
  const L = '#E9A650', M = '#9A5426', M2 = '#7B3F1B', B = '#FFE3BC', ln = '#3A1E16'; let mane = ''; for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2; mane += `<circle cx="${(62 + 31 * Math.cos(a)).toFixed(1)}" cy="${(74 + 28 * Math.sin(a)).toFixed(1)}" r="11.5"/>`; }
  return `<svg class="nap ${cls}" viewBox="0 0 200 128" aria-hidden="true"><path d="M172 112c18 0 24-14 15-24" fill="none" stroke="${L}" stroke-width="7" stroke-linecap="round"/><path d="M182 92c-5-9 2-16 8-16 5 6 6 14-1 19z" fill="${M2}"/><path d="M58 118C54 82 88 62 124 62c38 0 58 26 54 48-2 9-10 10-18 10H70c-7 0-11 0-12-2z" fill="${L}"/><path d="M148 120c-14-6-14-26 2-32 18-6 32 8 28 24-2 8-10 9-30 8z" fill="#DD9640"/><ellipse cx="146" cy="117" rx="17" ry="6.5" fill="${B}"/><g fill="${M}">${mane}</g><circle cx="62" cy="74" r="32" fill="${M2}"/><circle cx="38" cy="52" r="8" fill="${L}"/><circle cx="86" cy="52" r="8" fill="${L}"/><circle cx="38" cy="52.5" r="4" fill="#F2B7A0"/><circle cx="86" cy="52.5" r="4" fill="#F2B7A0"/><ellipse cx="62" cy="77" rx="27" ry="24" fill="${L}"/><path d="M57 55q2 5 0 9M62 53.5v10M67 55q-2 5 0 9" fill="none" stroke="${M}" stroke-width="2.6" stroke-linecap="round"/><path d="M41 77q6 5.5 12 0M71 77q6 5.5 12 0" fill="none" stroke="${ln}" stroke-width="2.8" stroke-linecap="round"/><ellipse cx="62" cy="89" rx="14" ry="9.5" fill="${B}"/><path d="M60 92.5q3 9 6.5 0z" fill="#F28C9A"/><path d="M57 82h10l-5 5.5z" fill="#7A3B2C"/><path d="M55.5 90.5q3.2 3 6.5 0q3.3 3 6.5 0" fill="none" stroke="${ln}" stroke-width="2" stroke-linecap="round"/><ellipse cx="42" cy="114" rx="16" ry="7.5" fill="${B}"/><ellipse cx="80" cy="115" rx="16" ry="7" fill="${B}"/>${napCat(f)}</svg>`;
}
/* anything that keeps moving only does so for a while after a touch, and never off screen. Then nothing at all is running. */
let calmT = 0; const onCalm = [];
function wake(ms = 24000) { const b = document.body; if (still() || document.hidden) return rest(); if (!b.classList.contains('live')) { b.classList.add('live'); onCalm.forEach(f => f(true)); } clearTimeout(calmT); calmT = setTimeout(rest, ms); }
function rest() { clearTimeout(calmT); document.body.classList.remove('live'); onCalm.forEach(f => f(false)); }
document.addEventListener('visibilitychange', () => document.hidden && rest()); REDUCE.addEventListener('change', () => still() && rest());
