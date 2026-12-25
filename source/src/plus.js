/* =====================================================================================================
   PLUS: what was added in December 2026, after research into other "life OS" apps.
   - Bottom bar: Sleep gets its own place next to Focus (Material 3 allows 3 to 5 places, plus the add button).
     Which places sit there can be changed in Settings, like Samsung Health and Google Fit let you pick tabs.
   - Review: Insights, the weekly review and Year in pixels in one place, with three switches (This week,
     Patterns, Year). Patterns now include one-tap day tags (coffee late, alcohol, a late meal...) compared with
     the night's sleep, the way Sleep Cycle's "sleep notes" and Exist's correlations work. Patterns, not causes.
   - Countdowns to exams and key dates on Home (Rise and Structured both show "days until").
   - Plan your day warns when there's more planned than free time before you wind down (Sunsama's daily limit).
   - Habits can be "x times a week" instead of every day (Streaks, Habitify, Loop all offer this).
   - One morning summary notification instead of many, and nothing during sleep hours (Android's Bedtime mode idea).
   Data: me { cd:{id:{n,d}}, days:{date:{tg:{caf:true}}} }; habits get wk (times a week); settings get tabs, lang,
   msum (morning summary), quiet (sleep hours), bank (card payments from bank notifications).
   ===================================================================================================== */
const PX = { ext: null };

/* ---------- the bottom bar and the rail ---------- */
const NAVP = {
  cal: ['Calendar', '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/></svg>'],
  focus: ['Focus', '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V10M10 2.5h4M12 2.5V6M18.3 7.2l1.4-1.4"/></svg>'], // a stopwatch, drawn like the other tab icons
  sleep: ['Sleep', '<svg class="i" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>'],
  life: ['Life', '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="2.2"/><rect x="13" y="4" width="7" height="7" rx="2.2"/><rect x="4" y="13" width="7" height="7" rx="2.2"/><rect x="13" y="13" width="7" height="7" rx="3.5"/></svg>'],
  money: ['Money', null], shop: ['Shopping', null], gym: ['Gym', null], food: ['Food', null], phone: ['Phone time', null], review: ['Review', null],
};
const NAVI = { money: 'pound', shop: 'cart', gym: 'gym', food: 'food', phone: 'phone', review: 'review' };
const DEFTABS = ['cal', 'focus', 'sleep', 'life'];
const navIcon = k => NAVP[k][1] || hico(NAVI[k]);
function navTabs() {
  const t = S.settings && Array.isArray(S.settings.tabs) ? S.settings.tabs : DEFTABS;
  const L = t.filter((k, i) => NAVP[k] && t.indexOf(k) === i && (!['money', 'shop', 'gym', 'sleep', 'food', 'phone'].includes(k) || areaOn(k))).slice(0, 4);
  return L.length >= 2 ? L : DEFTABS.filter(k => k !== 'sleep' || areaOn('sleep'));
}
function curTab() {
  if (S.view === 'home') return 'home';
  if (isCal(S.view)) return 'cal';
  if (S.view === 'focus') return 'focus';
  if (S.view === 'life') return S.life && navTabs().includes(S.life) ? S.life : 'life';
  return S.view;
}
let NAVSIG = '';
function navSync() {
  ruSync(); widgetSync();
  const T = navTabs(), sig = T.join() + '|' + (S.settings && S.settings.lang || '') + '|' + (isWide() && window.innerHeight > 760);
  if (sig === NAVSIG) return; NAVSIG = sig;
  const nb = (k, rail) => `<button data-act="tab" data-v="${k}">${k === 'home' ? '<svg class="i" viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>' : navIcon(k)}${rail ? '<span>' + (k === 'home' ? 'Home' : NAVP[k][0]) + '</span>' : (k === 'home' ? 'Home' : NAVP[k][0])}</button>`;
  const tb = $('.tabs');
  if (tb) {
    const plus = tb.querySelector('.tplus'), open = plus ? plus.getAttribute('aria-expanded') : 'false';
    // the + sits in the middle with the same number of places either side; Home is the lion picture at the top
    const half = Math.floor(T.length / 2);
    tb.innerHTML = T.slice(0, half).map(k => nb(k)).join('') + `<button class="tplus" data-act="plus" aria-label="Add" aria-expanded="${open}"><span class="pl"><svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span></button>` + T.slice(half).map(k => nb(k)).join('');
    tb.style.gridTemplateColumns = `repeat(${T.length + 1},minmax(0,1fr))`;
    tb.classList.toggle('t6', T.length + 1 >= 6);
  }
  const rl = $('.rail');
  if (rl) {
    rl.querySelectorAll('[data-act=tab]').forEach(b => b.remove());
    const at = rl.querySelector('.rsp'), more = ['money', 'shop', 'gym', 'review'].filter(k => !T.includes(k) && (k === 'review' || areaOn(k)));
    at.insertAdjacentHTML('beforebegin', ['home'].concat(T).map(k => nb(k, true)).join(''));
    if (isWide() && window.innerHeight > 760) at.insertAdjacentHTML('beforebegin', more.map(k => nb(k, true)).join(''));
  }
}
function tabsSetHTML() {
  const T = navTabs(), all = ['cal', 'focus', 'sleep', 'life', 'review', 'money', 'shop', 'gym', 'food', 'phone'].filter(k => !['money', 'shop', 'gym', 'sleep', 'food', 'phone'].includes(k) || areaOn(k));
  return `<div class="fld"><span class="lb">Bottom bar</span><div class="chips tabpick">${all.map(k => { const i = T.indexOf(k);
    return `<button class="chip" data-act="tab-pick" data-v="${k}" aria-pressed="${i >= 0}">${i >= 0 ? '<b class="num">' + (i + 1) + '</b>' : ''}${navIcon(k)}${NAVP[k][0]}</button>`; }).join('')}</div>` +
    `<p class="note-s">Up to four places in the order you tap them, two either side of the +: ${T.map(k => NAVP[k][0]).join(', ')}. Tap a place to take it off or put it back. On your phone, tap the lion picture at the top to go Home.</p></div>`;
}
function tabPick(k) {
  let T = navTabs().slice();
  if (T.includes(k)) { if (T.length <= 2) return toast('Keep at least two places'); T = T.filter(x => x !== k); }
  else { if (T.length >= 4) return toast('Four places at most. Take one off first.'); T.push(k); }
  S.settings.tabs = T; saveSettings(); render(); renderSheet();
}

/* ---------- day tags: one tap for things that might affect sleep ---------- */
const TAGS = [['caf', 'Caffeine late'], ['alc', 'Alcohol'], ['meal', 'Big meal late'], ['ex', 'Evening workout'], ['scr', 'Screens in bed'], ['str', 'Stressed'], ['nap', 'Napped'], ['ill', 'Unwell']];
const tagLabel = k => k === 'caf' ? 'Caffeine after ' + cafTime() : (TAGS.find(t => t[0] === k) || [k, k])[1];
const tagsOn = d => (meDay(d).tg) || {};
function tagOn(d, k) {
  if (tagsOn(d)[k]) return true;
  if (k === 'ex' && areaOn('gym')) { const lo = sleepTimes().lo; return workouts().some(w => V.ymd(new Date(w.s)) === d && new Date(w.s).getHours() * 60 + new Date(w.s).getMinutes() >= (lo - 180 + 1440) % 1440 && new Date(w.s).getHours() >= 17); }
  return false;
}
function tagToggle(d, k) { const on = !!tagsOn(d)[k]; saveMe({ days: { [d]: { tg: { [k]: on ? null : true } } } }); buzz(8); }
const tagChips = d => `<div class="chips tagc" role="group" aria-label="Tags">${TAGS.map(([k]) => `<button class="chip" data-act="tg" data-d="${d}" data-v="${k}" aria-pressed="${!!tagsOn(d)[k]}">${esc(tagLabel(k))}</button>`).join('')}</div>`;
function tagsCard(d) {
  return `<div class="card"><h2 class="ch">Today<span class="cn">Tap anything that happened</span></h2>${tagChips(d)}<p class="note-s">Dingus compares the nights after these days with your other nights. You can also tag yesterday when you log your sleep.</p></div>`;
}

/* ---------- Review: this week, patterns, the year ---------- */
function reviewPageHTML() {
  const t = S.rvt || 'week';
  let h = `<div class="seg rvseg" role="group" aria-label="Review">${[['week', 'This week'], ['patterns', 'Patterns'], ['year', 'Year']].map(([k, l]) => `<button data-act="rv-t" data-v="${k}" aria-pressed="${t === k}">${l}</button>`).join('')}</div>`;
  if (t === 'patterns') return h + (areaOn('sleep') ? tagsCard(todayStr()) : '') + expCard() + insightsHTML();
  if (t === 'year') {
    if (!S.year) S.year = +todayStr().slice(0, 4);
    return h + `<div class="rvy"><button class="ib" data-act="rv-y" data-v="-1" aria-label="Previous year">${I.left}</button><b class="num">${S.year}</b><button class="ib" data-act="rv-y" data-v="1" aria-label="Next year"${S.year >= +todayStr().slice(0, 4) ? ' disabled' : ''}>${I.chev}</button></div>` + yearHTML();
  }
  return h + weekReviewHTML();
}
function weekNums(mon, upto) {
  const X = xpDays(), o = { t: 0, f: 0, w: 0, pr: 0, h: 0, hn: 0, m: 0, sl: [], best: null };
  const H = habitList().filter(x => !hWk(x)), st = habitStarts(), sp = {};
  for (const t of allTx()) if (t.k === 'out' && t.d >= mon && t.d <= upto) sp[t.d] = (sp[t.d] || 0) + t.p;
  for (let i = 0; i < 7; i++) {
    const d = V.addDays(mon, i); if (d > upto) break;
    const x = X[d] || {};
    o.t += x.t || 0; o.f += x.f || 0; o.w += x.w || 0; o.pr += x.pr || 0; o.m += sp[d] || 0;
    for (const y of H) if (st[y.id] && st[y.id] <= d && hDue(y, d)) { o.hn++; if ((y.doneDates || {})[d]) o.h++; }
    if (!o.best || (x.t || 0) > (X[o.best] || {}).t) o.best = (x.t || 0) ? d : o.best;
    const n = S.sleep && S.sleep.nights && S.sleep.nights[d], c = n && nightCalc(n); if (c) o.sl.push(c.tst);
  }
  o.slAvg = o.sl.length ? Math.round(o.sl.reduce((a, b) => a + b, 0) / o.sl.length) : null;
  return o;
}
function weekReviewHTML() {
  const td = todayStr(), mon = V.mondayOf(td), lmon = V.addDays(mon, -7), dIn = dayDiff(mon, td);
  const A = weekNums(mon, td), B = weekNums(lmon, V.addDays(lmon, dIn)), BF = weekNums(lmon, V.addDays(lmon, 6));
  const cmp = (a, b, f, unit) => b == null ? '' : a === b ? 'Same as last week' : (a > b ? f(a - b) + ' more' : f(b - a) + ' less') + ' than by now last week';
  const tiles = [[A.t, 'tasks done', cmp(A.t, B.t, String), I.ok]];
  if (A.hn) tiles.push([Math.round(A.h / A.hn * 100) + '%', 'of daily habits ticked', B.hn ? cmp(Math.round(A.h / A.hn * 100), Math.round(B.h / B.hn * 100), x => x + ' points') : '']);
  tiles.push([hm(A.f), 'of focus', cmp(A.f, B.f, hm)]);
  if (areaOn('gym')) tiles.push([A.w, A.w === 1 ? 'workout' : 'workouts', cmp(A.w, B.w, String) + (A.pr ? ' · ' + plural(A.pr, 'new best') : '')]);
  if (areaOn('sleep') && A.slAvg != null) tiles.push([hm(A.slAvg), 'asleep a night, on average', B.slAvg != null ? cmp(A.slAvg, B.slAvg, hm) : '']);
  if (areaOn('money') && !mHid()) tiles.push([gbp(A.m, true), 'spent', cmp(A.m, B.m, x => gbp(x, true))]);
  let h = `<div class="card"><h2 class="ch">Week ${isoWeek(mon)}<span class="cn">${V.ddmm(mon)} to ${V.ddmm(V.addDays(mon, 6))}</span></h2><div class="rvt">` +
    tiles.map(([v, l, s]) => `<div><b class="num">${esc(String(v))}</b><span>${l}</span>${s ? `<small>${esc(s)}</small>` : ''}</div>`).join('') + '</div>';
  if (A.best) h += `<p class="note-s">Your most productive day so far: ${esc(V.DAY_LONG[V.weekday(A.best)])}, ${plural((xpDays()[A.best] || {}).t || 0, 'task')} done.</p>`;
  h += wpcOpenBtn() + '</div>' + scarfCard() + hbCard() + mscCard('card') + awCard();
  const W = (S.me.weeks || {})[mon] || {}, G = W.goals || [];
  h += `<div class="card"><h2 class="ch">This week’s goals</h2>` + (G.length ? G.map((g, i) => `<div class="row hrow${g.done ? ' done' : ''}"><span class="rt"><span class="ti">${esc(g.t)}</span></span><button class="tick" data-act="rv-goal" data-v="${i}" aria-label="${g.done ? 'Not done' : 'Done'}" style="${tone(COLORS.peri)}"><i>${I.check}</i></button></div>`).join('')
    : '<p class="muted">No goals set for this week. The weekly review asks for up to three, and they sit on Home.</p>');
  h += `<button class="btn ${reviewDueW() ? 'pri ' : ''}wide" data-act="wr-open">${hico('review')}${W.done ? 'Do the weekly review again' : 'Do the weekly review'}</button><p class="note-s">About 5 minutes: look back, sort what’s left over, then plan next week. Dingus offers it on Sunday from 16:00 and on Monday.</p></div>`;
  h += `<div class="card"><h2 class="ch">Last week<span class="cn">${V.ddmm(lmon)} to ${V.ddmm(V.addDays(lmon, 6))}</span></h2><div class="rvt sm">` +
    [[BF.t, 'tasks'], [hm(BF.f), 'focus']].concat(areaOn('gym') ? [[BF.w, 'workouts']] : []).concat(areaOn('sleep') && BF.slAvg != null ? [[hm(BF.slAvg), 'sleep a night']] : []).concat(areaOn('money') && !mHid() ? [[gbp(BF.m, true), 'spent']] : [])
      .map(([v, l]) => `<div><b class="num">${esc(String(v))}</b><span>${l}</span></div>`).join('') + '</div></div>';
  return h;
}
function sleepInsights(out) { // nights after tagged days, and how sleep goes with the next day
  if (!areaOn('sleep') || !S.sleep) return;
  const N = {}; for (const n of nightList()) { const c = nightCalc(n); if (c) N[n.d] = Object.assign({ q: n.q, lat: n.lat }, c); }
  const td = todayStr(), D = []; for (let i = 70; i >= 1; i--) D.push(V.addDays(td, -i));
  const avg = (L, k) => L.reduce((a, x) => a + (x[k] || 0), 0) / L.length, found = [];
  for (const [k] of TAGS) {
    const A = [], B = [];
    for (const d of D) { const n = N[V.addDays(d, 1)]; if (n) (tagOn(d, k) ? A : B).push(n); }
    if (A.length < 3 || B.length < 3) continue;
    const a = Math.round(avg(A, 'tst')), b = Math.round(avg(B, 'tst')), la = A.filter(x => x.lat != null), lb = B.filter(x => x.lat != null);
    const lat = la.length >= 2 && lb.length >= 2 ? [Math.round(avg(la, 'lat')), Math.round(avg(lb, 'lat'))] : null;
    found.push({ k, d: Math.abs(a - b), out: { cross: true, title: tagLabel(k) + ' and sleep',
      text: (Math.abs(a - b) < 10 ? `After days tagged “${esc(tagLabel(k).toLowerCase())}”, you slept about the same as usual (${hm(Math.round((a + b) / 2))}).` : `After days tagged “${esc(tagLabel(k).toLowerCase())}”, you slept ${hm(Math.abs(a - b))} ${a < b ? 'less' : 'more'} on average: ${hm(a)}, against ${hm(b)} after other days.`) +
        (lat && Math.abs(lat[0] - lat[1]) >= 5 ? ` Falling asleep took about ${lat[0]} min, against ${lat[1]}.` : '') + ` From ${plural(A.length, 'tagged day')}.`,
      viz: vizCmp([['After ' + tagLabel(k).toLowerCase(), a, hm(a)], ['Other nights', b, hm(b)]], COLORS.lav) } });
  }
  found.sort((x, y) => y.d - x.d).slice(0, 4).forEach(f => out.unshift(f.out));
  const X = xpDays(), need = SLP().need, G = [], Bd = [];
  for (const d of D) { const n = N[d]; if (!n) continue; (n.tst >= need - 30 ? G : Bd).push({ t: (X[d] || {}).t || 0, f: (X[d] || {}).f || 0 }); }
  if (G.length >= 3 && Bd.length >= 3) {
    const a = avg(G, 't'), b = avg(Bd, 't'), fa = Math.round(avg(G, 'f')), fb = Math.round(avg(Bd, 'f'));
    out.push({ cross: true, title: 'Sleep and the next day', text: `On days after a full night (within 30 min of your ${hm(need)}), you finished ${one(a)} tasks and focused ${hm(fa)} on average. After shorter nights: ${one(b)} tasks and ${hm(fb)}.`,
      viz: vizCmp([['After a full night', a, one(a)], ['After a short night', b, one(b)]], COLORS.lav) });
  }
}

/* ---------- countdowns to exams and key dates ---------- */
const cdList = () => kept(S.me.cd).map(([id, c]) => Object.assign({ id }, c)).filter(c => c.d && c.d >= todayStr()).sort((a, b) => a.d.localeCompare(b.d));
const EXAMW = /\b(exam|exams|test|deadline|assessment|submission|coursework|essay due|viva|presentation|quiz|mock)\b|экзамен|зач[её]т|дедлайн|контрольн/i;
function countCard() {
  const L = cdList();
  if (!L.length) return `<div class="hc hcd"><div class="hc-h"><h2>Countdowns</h2></div><p class="hc-e">Add an exam, a deadline or a trip, and see the days left here.</p><div class="row2"><button class="btn" data-act="cd-new">${lico('plus')}Add a countdown</button></div></div>`;
  return `<div class="hc hcd"><div class="hc-h"><h2>Countdowns</h2><button class="lnk" data-act="cd-new">+ Add</button></div><div class="cdl">` + L.slice(0, 5).map(c => { const n = dayDiff(todayStr(), c.d);
    return `<button class="cdr" data-act="cd-edit" data-v="${esc(c.id)}"><b class="num">${n === 0 ? 'Today' : n}</b><span><b translate="no">${esc(c.n)}</b><small>${n === 0 ? '' : n === 1 ? 'day left · ' : 'days left · '}${esc(V.DAY_SHORT[V.weekday(c.d)] + ' ' + V.ddmm(c.d))}${c.t ? ' ' + esc(c.t) : ''}</small></span></button>` + rwRow(c); }).join('') + '</div></div>';
}
function cdSuggest() {
  const td = todayStr(), out = [], have = new Set(kept(S.me.cd).map(([, c]) => c.n + c.d));
  for (const e of extAll()) if (e.d >= td && e.d <= V.addDays(td, 180) && EXAMW.test(e.t) && !have.has(e.t + e.d)) out.push({ n: e.t, d: e.d, t: e.all ? '' : V.fromMin(e.sm) });
  for (const t of S.tasks.values()) if (t.deadline && t.deadline >= td && !t.done && !have.has(t.title + t.deadline)) out.push({ n: t.title, d: t.deadline, t: '' });
  const seen = new Set(); return out.filter(x => { const k = x.n + x.d; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 8);
}
const cdOf = id => { const c = id && S.me.cd && S.me.cd[id]; return c ? { id, n: c.n, d: c.d, t: c.t || '', h: c.h ? String(Math.round(c.h / 6) / 10) : '', len: c.len, max: c.max, from: c.from } : null; };
function openCd(id) { S.pcd = cdOf(id) || { n: '', d: '', t: '', h: '' }; openSheet('cd'); if (!S.pcd.id) setTimeout(() => { const el = $('#cd-n'); if (el && !isTouch) el.focus(); }, 80); }
function cdHTML() {
  const C = S.pcd, sg = C.id ? [] : cdSuggest();
  return `<div class="sh-h"><h2 id="shTitle">${C.id ? 'Countdown' : 'Add a countdown'}</h2>${xBtn}</div>` +
    (sg.length ? `<div class="fld"><span class="lb">From your calendar and deadlines</span><div class="chips">${sg.map((x, i) => `<button class="chip" data-act="cd-sg" data-v="${i}">${esc(x.n)} · ${esc(V.ddmm(x.d))}</button>`).join('')}</div></div>` : '') +
    `<div class="fld"><label for="cd-n">What</label><input id="cd-n" class="tin tsm" maxlength="60" placeholder="e.g. Statistics exam" value="${esc(C.n)}"></div>` +
    `<div class="ck-t"><label><span>Date</span>${dateBox('cd-d', C.d, { min: todayStr(), label: T2('Date', 'Дата') })}</label><label><span>Time <span class="muted">optional</span></span>${timeBox('cd-t', C.t, { label: T2('Time', 'Время') })}</label></div>` + rwField() +
    `<div class="sh-f">${C.id ? '<button class="btn del" data-act="cd-del">Delete</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="cd-save">Save</button></div>`;
}
GLANCE.count = { n: 'Next countdown', get() { const c = cdList()[0]; if (!c) return null; const n = dayDiff(todayStr(), c.d); return { v: n === 0 ? 'Today' : n + (n === 1 ? ' day' : ' days'), l: c.n, go: 'home', c: COLORS.peri }; } };
HCARDS.splice(3, 0, ['count', 'Countdowns']);
EST.count = 1.4;

/* ---------- Plan your day: is there more planned than time? ---------- */
function planLoad(d = todayStr()) {
  const n = d === todayStr() ? nowMin() : 0, items = itemsOn(d).filter(o => !o.done);
  let planned = 0, nolen = 0;
  for (const o of items) {
    if (o.start) { const s = V.toMin(o.start), e = Math.min(1440, s + (o.dur || 30)); if (e > n) planned += e - Math.max(s, n); }
    else if (o.dur) planned += o.dur; else nolen++;
  }
  let end = areaOn('sleep') && S.settings.sleep ? sleepTimes().wd : 22 * 60; if (end < 240) end += 1440;
  let busy = 0; for (const e of extOn(d)) if (!e.all) { const s = Math.max(n, e.s), f = Math.min(end, e.e); if (f > s) busy += f - s; }
  return { planned, nolen, end: end % 1440, free: Math.max(0, end - n - busy), busy };
}
function planWarnRow() {
  const P = planLoad();
  if (P.planned < 60 || P.planned <= P.free + 15) return '';
  return hrow(I.clock, `About ${hm(Math.round(P.planned / 15) * 15)} planned, ${P.free < 15 ? 'almost no time' : 'about ' + hm(Math.round(P.free / 15) * 15)} free`,
    `Before you wind down at ${V.fromMin(P.end)}${P.busy ? ', after your calendar' : ''}. Pick what can move to another day, so today stays doable.`, '<div class="row2"><button class="btn" data-act="hm-openday">Open today</button></div>');
}

/* ---------- habits: every day, or a few times a week ---------- */
const hWk = x => x && x.wk > 0 && x.wk < 7 ? +x.wk : 0;
function wkCount(x, d) { const mon = V.mondayOf(d), dd = x.doneDates || {}; let n = 0; for (let i = 0; i < 7; i++) if (dd[V.addDays(mon, i)]) n++; return n; }
const hDone = (x, d) => !!(x.doneDates || {})[d] || (hWk(x) > 0 && wkCount(x, d) >= hWk(x));
function wkStreak(x, td) { // weeks in a row that hit the target; this week counts once it's reached
  const k = hWk(x); let mon = V.mondayOf(td), cur = 0;
  if (wkCount(x, td) < k) mon = V.addDays(mon, -7);
  while (wkCount(x, mon) >= k && cur < 520) { cur++; mon = V.addDays(mon, -7); }
  return cur;
}
function habitMeta(x) {
  const td = todayStr();
  if (hDays(x)) return hDaysText(hDays(x)) + ' · ' + streakText(streaks(x, td));
  if (!hWk(x)) return streakText(streaks(x, td));
  const n = wkCount(x, td), s = wkStreak(x, td);
  return `${Math.min(n, 7)}/${hWk(x)} this week${s ? ' · ' + s + (s === 1 ? ' week' : ' weeks') + ' in a row' : ''}`;
}
const WKRE = /\s*(?:(\d)\s*(?:x|×|times?|раза?)\s*(?:a|per|в)?\s*(?:week|wk|неделю)|(once|twice)\s*(?:a|per)\s*week)\s*$/i;
function habitFreqSel(x) {
  return `<select class="sel hfreq" data-hid="${esc(x.id)}" aria-label="How often">${[[0, 'Every day'], [1, 'Once a week'], [2, '2 times a week'], [3, '3 times a week'], [4, '4 times a week'], [5, '5 times a week'], [6, '6 times a week'], ['d', 'On chosen days']].map(([v, l]) => `<option value="${v}"${(hDays(x) ? 'd' : hWk(x)) === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
}

/* ---------- morning summary and quiet sleep hours (phone app) ---------- */
function inSleepHours(at) {
  if (!areaOn('sleep') || !S.settings.sleep || S.settings.quiet === false) return false;
  const d = new Date(at), m = d.getHours() * 60 + d.getMinutes(), t = sleepTimes();
  return t.lo < t.w ? m >= t.lo && m < t.w : m >= t.lo || m < t.w;
}
function morningText(d) {
  const items = itemsOn(d).filter(o => !o.done), first = items.find(o => o.start), ev = extOn(d).filter(e => !e.all), H = habitsOn(d).filter(x => !hDone(x, d));
  const R = RUON, bits = [];
  bits.push(items.length ? plural(items.length, 'task') + (first ? (R ? ', первая в ' : ', first ') + first.start + ' ' + first.t.title : '') : R ? 'Пока нет задач' : 'No tasks yet');
  const lo = leftAt(d); if (lo.length) bits.push(R ? plural(lo.length, 'task') + ' с прошлых дней' : lo.length + ' left over');
  if (ev.length) bits.push(plural(ev.length, 'event') + (R ? ', первое в ' : ', first ') + V.fromMin(ev[0].s) + ' ' + ev[0].t);
  if (H.length) bits.push(R ? 'не отмечено: ' + plural(H.length, 'habit') : plural(H.length, 'habit') + ' to tick');
  const c = cdList()[0]; if (c) { const n = dayDiff(d, c.d); if (n >= 0 && n <= 30) bits.push(c.n + (n === 0 ? (R ? ' сегодня' : ' today') : n === 1 ? (R ? ' завтра' : ' tomorrow') : (R ? ' через ' + plural(n, 'day') : ' in ' + n + ' days'))); }
  if (areaOn('money')) { const due = subsDue(d, V.addDays(d, 1)); if (due.length) bits.push(due.map(x => x.s.n + (mlPriv() ? '' : ' ' + gbpX(x.s.p))).join(', ') + (R ? ' сегодня' : ' today')); }
  if (areaOn('sleep')) bits.push((R ? 'Кофе до ' : 'Coffee until ') + cafTime() + (R ? ', отбой ' : ', lights out ') + V.fromMin(sleepTimes().lo));
  return bits.join(' · ');
}
function morningItems(now) {
  const out = [];
  if (S.settings.msum === false) return out;
  const wake = V.toMin(SLP().wake), as = T2(' · as of ', ' · по данным на ') + V.ddmm(todayStr());
  for (let i = 0; i < REMDAYS; i++) {
    const d = V.addDays(todayStr(), i), at = atMin(d, wake + 15);
    if (at > now) out.push({ id: 'ms' + d, at, title: 'Good morning · ' + V.DAY_SHORT[V.weekday(d)] + ' ' + V.ddmm(d), text: morningText(d) + (i > 1 ? as : ''), kind: 'task' }); // written now, for later: say how old it is
  }
  return out;
}
/* ---------- clicks, typing ---------- */
function plusAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined;
  switch (act) {
    case 'tab-pick': tabPick(v); break;
    case 'rv-t': S.rvt = v; render(); { const lv = $('#main .lv'); if (lv) lv.scrollTop = 0; } break;
    case 'rv-y': S.year = Math.min(+todayStr().slice(0, 4), (S.year || +todayStr().slice(0, 4)) + +v); render(); break;
    case 'rv-goal': { const mon = V.mondayOf(todayStr()), G = clone(((S.me.weeks || {})[mon] || {}).goals || []), g = G[+v]; if (g) { g.done = !g.done; saveMe({ weeks: { [mon]: { goals: G } } }); } break; }
    case 'tg': tagToggle(b.dataset.d, v); if (S.sheet === 'slchk') renderSheet(); break;
    case 'cd-new': openCd(null); break;
    case 'cd-edit': openCd(v); break;
    case 'cd-sg': { const x = cdSuggest()[+v]; if (x) { Object.assign(S.pcd, x); renderSheet(); } break; }
    case 'cd-save': { const C = S.pcd; if (!C.n.trim()) { toast('Give it a name'); break; } if (!/^\d{4}-\d\d-\d\d$/.test(C.d)) { toast('Pick a date'); break; }
      const was = C.id && shWas(), cur = was && cdOf(C.id); if (cur) for (const k in cur) if (sameAs(was[k], C[k])) C[k] = cur[k]; // only what you changed here
      closeSheet(); rwSave(C.id || newId(), { n: C.n.trim().slice(0, 60), d: C.d, t: C.t || '' }); break; }
    case 'cd-del': { const id = S.pcd.id, old = S.me.cd[id], r = rwSpread(id, { n: old.n, d: old.d, h: 0 }, true); saveMe({ cd: { [id]: null } }); closeSheet(); toast('Countdown deleted', () => { saveMe({ cd: { [id]: old } }); r.undo(); }); break; }
    case 'hrem-add': { const id = b.dataset.hid, R = hRem(S.habits.get(id)), n = R.length; if (n >= 3) break;
      R.push(n ? V.fromMin(Math.min(21 * 60, V.toMin(R[n - 1]) + 240)) : '09:00'); habitRemSet(id, R);
      setTimeout(() => { const el = document.querySelector(`[data-hrem="${id}"][data-i="${n}"]`); if (el) { el.focus(); if (!DTYPE) try { el.showPicker(); } catch (_) {} } }, 60); break; }
    case 'hrem-del': { const id = b.dataset.hid, R = hRem(S.habits.get(id)); R.splice(+v, 1); habitRemSet(id, R); break; }
    default: return plusAct2(act, b, v);
  }
  return true;
}
/* ---------- habit reminders: up to 3 times a day, as phone notifications; skipped once it's ticked ---------- */
const hRem = x => (Array.isArray(x && x.rem) ? x.rem : []).filter(t => /^\d\d:\d\d$/.test(t)).slice(0, 3);
const BELL = '<svg class="i" viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/></svg>';
function habitRemHTML(x) {
  const R = hRem(x), id = esc(x.id);
  return `<div class="hrem">${BELL}` + R.map((t, i) => `<span class="hrt">${timeBox('', t, { label: 'Reminder time', cls: '', data: ` data-hrem="${id}" data-i="${i}"` })}<button class="x" data-act="hrem-del" data-hid="${id}" data-v="${i}" aria-label="Remove reminder">${I.x}</button></span>`).join('') +
    (R.length < 3 ? `<button class="lnk" data-act="hrem-add" data-hid="${id}">${R.length ? 'Add a time' : 'Remind me'}</button>` : '') + (R.length && !NATIVE ? '<small>On your phone</small>' : '') + '</div>';
}
function habitRemSet(id, R) { const x0 = S.habits.get(id); if (!x0) return; putHabit(Object.assign(clone(x0), { rem: [...new Set(R)].sort() })); if (S.sheet === 'habits') renderSheet(); }
function habitRemItems(now) {
  const out = [];
  for (const x of habitList()) for (const t of hRem(x)) for (let i = 0; i < REMDAYS; i++) {
    const d = V.addDays(todayStr(), i), at = atMin(d, V.toMin(t));
    if (at <= now || hDone(x, d) || !hDue(x, d)) continue;
    const wk = hWk(x);
    out.push({ id: 'hb' + x.id + d + t.replace(':', ''), at, title: x.name, text: wk ? wkCount(x, d) + ' of ' + wk + ' this week' : 'Not ticked yet today', kind: 'habit', ref: { k: 'habit', id: x.id, d }, acts: NOTEACTS });
  }
  return out;
}
function plusInput(e) {
  const t = e.target, id = t.id || '';
  if (S.pcd && (id === 'cd-n' || id === 'cd-d' || id === 'cd-t')) { S.pcd[id.slice(3)] = t.value; return true; }
  return plusInput2(e);
}
function plusChange(e) {
  const t = e.target;
  if (t.dataset && t.dataset.hrem) { const id = t.dataset.hrem, R = hRem(S.habits.get(id)); if (t.value) R[+t.dataset.i] = t.value; else R.splice(+t.dataset.i, 1); habitRemSet(id, R); return true; }
  if (t.classList && t.classList.contains('hfreq')) { const x = S.habits.get(t.dataset.hid); if (x && t.value === 'd') { putHabit(Object.assign(clone(x), { wk: 0, days: [V.weekday(todayStr())] })); if (S.sheet === 'habits') renderSheet(); return true; } if (x) { putHabit(Object.assign(clone(x), { wk: +t.value || 0, days: null })); if (hDays(x) && S.sheet === 'habits') setTimeout(renderSheet, 0); toast(+t.value ? 'Now ' + t.selectedOptions[0].text.toLowerCase() : 'Now every day'); } return true; }
  if (t.id === 'cd-d' && S.pcd) { S.pcd.d = t.value; return true; }
  return plusChange2(e);
}
function plusSheet(k) {
  if (k === 'cd') return S.pcd ? cdHTML() : '';
  return plusSheet2(k);
}
function plusConnect(db, uid) {
  try { PX.ext = db.doc('data/users/' + uid + '/ext'); PX.ev = PX.ext.collection('ev'); } catch (_) { return; }
  listen(PX.ext, s => { if (notHere(s)) return; S.ext = s.data() || {}; EXI = null; S.extLoaded = true; scheduleRender(); if (NATIVE) setTimeout(() => calRefresh(false), 1500); });
  listen(PX.ev, s => { const m = {}; for (const d of s.docs) { const x = d.data(); if (x) m[d.id] = x.ev; } S.extEv = m; S.evLoaded = true; EXI = null; scheduleRender(); });
}
