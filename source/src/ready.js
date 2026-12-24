/* =====================================================================================================
   MORNING READINESS: the lion's mane
   A score out of 100 for the day, worked out from your own sleep log and nothing else:
     45 last night's length, against the sleep you're aiming for (full from 95% of it, none at half)
     30 sleep debt over the last 7 nights (full up to 1 hour owed, none from 10)
     25 how regular your bed and wake times are over 14 nights (full within 30 minutes, none from 2 hours)
   The mane has 20 tufts of 5 points: 9 for length, 6 for debt, 5 for regular times. Where it's thin is where the points went.
   It needs last night with both times, and 3 nights in the last 7. Without them it isn't shown at all.
   On a low day it offers three changes (gym, focus, the hardest task). Each waits for a yes and can be refused; the answers
   are in me.days[day].rd, so the other device doesn't ask again. No red, no blame, no claim about the body.
   ===================================================================================================== */
const RDC = { len: COLORS.lav, debt: COLORS.mint, reg: COLORS.butter }, RDMAX = { len: 45, debt: 30, reg: 25 };
const rdBand = s => s >= 75 ? 'hi' : s >= 50 ? 'mid' : 'low';
const clamp01 = x => Math.max(0, Math.min(1, x));
function readyFor(d = todayStr()) {
  const N = (S.sleep && S.sleep.nights) || {}; if (!nightCalc(N[d])) return null;
  const from = V.addDays(d, -14), L = nightList().filter(n => n.d > from && n.d <= d).map(n => Object.assign(n, { c: nightCalc(n) })).filter(n => n.c), W = L.filter(n => n.d > V.addDays(d, -7));
  if (W.length < 3) return null;
  const need = SLP().need, tst = nightCalc(N[d]).tst, debt = Math.max(0, W.reduce((a, n) => a + need - n.c.tst, 0));
  const sd = (key, noon) => { const M = L.map(n => { const x = new Date(n[key]); let m = x.getHours() * 60 + x.getMinutes(); if (noon && m < 720) m += 1440; return m; }), a = M.reduce((p, q) => p + q, 0) / M.length; return Math.sqrt(M.reduce((p, q) => p + (q - a) ** 2, 0) / M.length); };
  const vary = Math.round(Math.max(sd('wake'), sd('bed', true)));
  const P = { len: Math.round(45 * clamp01((tst / need - .5) / .45)), debt: Math.round(30 * clamp01(1 - (debt - 60) / 540)), reg: Math.round(25 * clamp01(1 - (vary - 30) / 90)) };
  const score = P.len + P.debt + P.reg; return { d, score, band: rdBand(score), P, tst, need, debt, vary, wake: N[d].wake, n: W.length };
}
const readyOn = () => areaOn('sleep') && S.sleepLoaded ? readyFor() : null;
const rdSay = b => ({ hi: T2('Ready for a big day', 'День для больших дел'), mid: T2('An ordinary day', 'Обычный день'), low: T2('Go gently today', 'Сегодня поспокойнее') })[b];
const rdWhy = R => [
  ['len', T2(hm(R.tst) + ' asleep', 'Сон: ' + hm(R.tst)), T2('you aim for ' + hm(R.need), 'цель ' + hm(R.need))],
  ['debt', R.debt < 15 ? T2('No sleep debt', 'Недосыпа нет') : T2(hm(Math.round(R.debt / 15) * 15) + ' of sleep owed', 'Недосып: ' + hm(Math.round(R.debt / 15) * 15)), T2('over the last ' + plural(R.n, 'night'), 'за последние ' + plural(R.n, 'night'))],
  ['reg', T2('Times vary by ' + hm(R.vary), 'Разброс времени: ' + hm(R.vary)), T2('going to bed and getting up', 'отбой и подъём')]];

/* ---------- the lion ---------- */
function lionSVG(R, cls = '') {
  const cx = 100, cy = 102, r0 = 40, G = [['len', 9], ['debt', 6], ['reg', 5]], grow = Date.now() - (S.rdAt || (S.rdAt = Date.now())); let h = '', i = 0;
  const tuft = (a, r1, fill, k) => { const w = 15, m = (r0 + r1) / 2; return `<g transform="rotate(${a} ${cx} ${cy})"><path${k != null ? ` class="tf" style="--i:${k}"` : ''} d="M${cx - 5} ${cy - r0}Q${cx - w} ${cy - m - 4} ${cx - 3} ${cy - r1 + 4}Q${cx} ${cy - r1 - 2} ${cx + 3} ${cy - r1 + 4}Q${cx + w} ${cy - m - 4} ${cx + 5} ${cy - r0}Z" fill="${fill}"/></g>`; };
  for (const [k, n] of G) for (let j = 0; j < n; j++, i++) {
    const a = i * 18 + 9, f = clamp01(R.P[k] / 5 - j);
    h += tuft(a, 88, 'var(--s3)') + (f > 0 ? tuft(a, 56 + 32 * f, RDC[k], i) : '');
  }
  const E = R.band === 'hi' ? '<circle cx="84" cy="98" r="6" fill="#3A1E16"/><circle cx="116" cy="98" r="6" fill="#3A1E16"/><circle cx="86.200" cy="95.800" r="2" fill="#fff"/><circle cx="118.200" cy="95.800" r="2" fill="#fff"/>'
    : R.band === 'mid' ? '<circle cx="84" cy="99" r="5" fill="#3A1E16"/><circle cx="116" cy="99" r="5" fill="#3A1E16"/><path d="M76 94q8-5 15 0M109 94q7-5 15 0" fill="none" stroke="#C2752A" stroke-width="3" stroke-linecap="round"/>'
      : '<path d="M77 99q7 6 14 0M109 99q7 6 14 0" fill="none" stroke="#3A1E16" stroke-width="3.500" stroke-linecap="round"/>';
  const mo = R.band === 'hi' ? '<path d="M89 119q5.500 6 11 0q5.500 6 11 0" fill="none" stroke="#3A1E16" stroke-width="2.800" stroke-linecap="round"/>' : R.band === 'mid' ? '<path d="M91 120q4.500 4 9 0q4.500 4 9 0" fill="none" stroke="#3A1E16" stroke-width="2.800" stroke-linecap="round"/>' : '<ellipse cx="100" cy="123" rx="6" ry="5" fill="#6B2436"/>';
  return `<svg class="mane ${cls}${grow < 1500 ? ' mgrow' : ''}" style="--rd:-${grow}ms" viewBox="0 0 192 192" aria-hidden="true"><g transform="translate(-4 -6)">${h}<circle cx="66" cy="70" r="12" fill="#E39A3F"/><circle cx="134" cy="70" r="12" fill="#E39A3F"/><circle cx="66" cy="70" r="6" fill="#F7C9A0"/><circle cx="134" cy="70" r="6" fill="#F7C9A0"/>` +
    `<circle cx="${cx}" cy="${cy}" r="43" fill="#F6B252"/><path d="M93 66q3 6 0 11M100 63v13M107 66q-3 6 0 11" fill="none" stroke="#D98A33" stroke-width="3" stroke-linecap="round"/><ellipse cx="100" cy="117" rx="21" ry="15" fill="#FFE9C7"/>${E}<path d="M93 107h14l-7 8z" fill="#8A3B2E"/>${mo}<path d="M74 113l-13-3M74 118l-13 2M126 113l13-3M126 118l13 2" stroke="#FFF4E6" stroke-width="1.800" stroke-linecap="round" opacity=".8"/></g></svg>`;
}

/* ---------- what it offers on a low day ---------- */
const rdAns = k => ((meDay().rd || {})[k]) || 0;
const rdYes = k => areaOn('sleep') && rdAns(k) === 1;
const rdLow = () => { const R = readyOn(); return !!R && R.band === 'low'; };
const rdShort = w => { const s = Math.max(10, Math.round(w * .6 / 5) * 5); return s < w ? s : w; }; // 25 → 15, 50 → 30, 90 → 55
const rdWork = () => { const w = S.settings.focusWork || 25; return rdYes('focus') ? rdShort(w) : w; };
function rdHard() { // the hardest thing still open today, and the first gap for it in the best energy still to come
  const td = todayStr(), n = nowMin(), open = itemsOn(td).filter(o => !o.done && !o.t.repeat && !(o.start && V.toMin(o.start) <= n));
  const o = open.find(x => x.t.priority === 'high') || open.filter(x => x.dur >= 45).sort((a, b) => b.dur - a.dur)[0]; if (!o) return null;
  const E = energyDay(), PK = E.P.filter(p => p.k === 'peak' || p.k === 'peak2'), len = o.dur || 45; if (o.start && PK.some(p => V.toMin(o.start) >= p.a && V.toMin(o.start) < p.b)) return null; // already in a good place
  const busy = itemsOn(td).filter(x => x.start && !x.done && x.t !== o.t).map(x => [V.toMin(x.start), V.toMin(x.start) + (x.dur || 30)]).concat(extOn(td).filter(x => !x.all).map(x => [x.s, x.e])).sort((a, b) => a[0] - b[0]);
  for (const p of PK) {
    let s = Math.ceil(Math.max(p.a, n + 5) / 15) * 15; for (const [a, b] of busy) if (a < s + len && b > s) s = Math.ceil(b / 15) * 15;
    if (s + len <= p.b + 15 && s + len < 1440) return { o, at: V.fromMin(s), eve: p.k === 'peak2' };
  }
  return null;
}
function rdOffer(k) { // { title, sub, yes } or null when it doesn't apply
  if (k === 'gym') return areaOn('gym') && planList().length && !S.glive && !workouts().some(w => V.ymd(new Date(w.s)) === todayStr()) ? { ic: lico('gym'), title: T2('One set fewer at the gym', 'На один подход меньше в зале'), sub: T2('If you train today, each exercise starts with one set fewer. Your saved workouts stay the same.', 'Если пойдёшь сегодня, в каждом упражнении будет на один подход меньше. Сохранённые тренировки не изменятся.'), yes: T2('One fewer today', 'На один меньше'), done: T2('One set fewer at the gym today', 'Сегодня на один подход меньше') } : null;
  if (k === 'focus') { const w = S.settings.focusWork || 25, s = rdShort(w); return s < w && draft().mode !== 'flow' && !S.focus ? { ic: I.clock, title: T2('Shorter focus blocks', 'Фокус покороче'), sub: T2(`${s} minutes instead of ${w}, just for today.`, `${s} мин вместо ${w}, только сегодня.`), yes: T2(`Use ${s} minutes`, `Поставить ${s} мин`), done: T2(`Focus blocks are ${s} minutes today`, `Сегодня фокус по ${s} мин`) } : null; }
  const H = rdHard(); return H ? { H, ic: `<svg class="i" viewBox="0 0 24 24"><path d="${BOLT}"/></svg>`, title: T2('Do the hard thing at your best time', 'Сложное — в лучшее время'), sub: `<span translate="no">${esc(H.o.t.title)}</span>${H.o.start ? T2(', now at ', ', сейчас в ') + H.o.start : ''}. ${H.eve ? T2('Your evening peak is your best time still to come.', 'Лучшее время впереди — вечерний пик.') : T2('Your morning peak is your best time today.', 'Лучшее время сегодня — утренний пик.')}`, yes: T2('Move it to ', 'Поставить на ') + H.at } : null;
}
function rdRow(k) { // one offer, with a yes and a no; after a yes, what changed and an undo
  const a = rdAns(k); if (a < 0 || (a === 1 && k === 'task') || !rdLow()) return '';
  const O = rdOffer(k); if (!O) return '';
  if (a === 1) return hrow(CHECK, O.done, '', `<button class="lnk hlnk" data-act="rd-undo" data-v="${k}">${T2('Back to normal', 'Вернуть как обычно')}</button>`);
  return hrow(O.ic, O.title, O.sub, `<div class="row2"><button class="btn" data-act="rd-yes" data-v="${k}">${O.yes}</button><button class="btn" data-act="rd-no" data-v="${k}">${T2('No, thanks', 'Не надо')}</button></div>`);
}
const rdBox = k => { const r = rdRow(k); return r ? `<div class="card rdbox">${r}</div>` : ''; }; // the same offer, where it matters: Gym and Focus
const rdSet = (k, v) => { XPC = null; saveMe({ days: { [todayStr()]: { rd: { [k]: v } } } }); if (S.sheet === 'ready') renderSheet(); render(); };

/* ---------- on Home, on the Sleep page, and its own sheet ---------- */
const rdReasons = (R, big) => `<ul class="rdy-w">${rdWhy(R).map(([k, a, b]) => `<li style="--rc:${RDC[k]}"><i></i><span><b>${a}</b><small>${b} · <span class="num">${T2(`${R.P[k]} of ${RDMAX[k]}`, `${R.P[k]} из ${RDMAX[k]}`)}</span></small>${big ? `<em><i style="width:${Math.round(R.P[k] / RDMAX[k] * 100)}%"></i></em>` : ''}</span></li>`).join('')}</ul>`;
const rdNum = R => `<span class="rdy-s"><b class="num">${R.score}</b><span>${T2('of 100', 'из 100')}</span><em>${rdSay(R.band)}</em></span>`;
function readyCard(cls = 'hc') {
  const R = readyOn(); if (!R || (cls === 'hc' && Date.now() - R.wake > 6 * 3600e3)) return '';
  const offers = ['task', 'focus', 'gym'].map(rdRow).filter(Boolean).join('');
  return `<section class="${cls} rdy ${R.band}"><button class="rdy-t" data-act="rd-open" aria-label="${esc(T2(`Morning readiness ${R.score} of 100. ${rdSay(R.band)}. See how it’s worked out`, `Готовность к дню ${R.score} из 100. ${rdSay(R.band)}. Как это считается`))}">${lionSVG(R)}<span class="rdy-h"><span class="rdy-n">${T2('Morning readiness', 'Готовность к дню')}</span>${rdNum(R)}</span></button>${rdReasons(R)}` + (offers ? `<div class="hm-l rdy-o"><p>${T2('To make today easier, if you like:', 'Чтобы день был полегче, если хочешь:')}</p>${offers}</div>` : '') + '</section>';
}
function readyHint() { // in the sleep log card, until there's enough to go on
  if (readyOn()) return ''; const td = todayStr(), n = nightList().filter(x => x.d > V.addDays(td, -7) && nightCalc(x)).length;
  return n ? `<p class="note-s">${n < 3 ? T2(`Morning readiness appears after 3 nights in a week with both times logged. You have ${n}.`, `Готовность к дню появится, когда за неделю будет записано 3 ночи с отбоем и подъёмом. Сейчас: ${n}.`) : T2('Log last night to see how ready you are for today.', 'Запиши прошлую ночь, чтобы увидеть готовность к дню.')}</p>` : '';
}
function readyHTML() {
  const R = readyOn(); if (!R) return `<div class="sh-h"><h2 id="shTitle">${T2('Morning readiness', 'Готовность к дню')}</h2>${xBtn}</div><p class="muted">${T2('Log last night first, with the time you went to bed.', 'Сначала запиши прошлую ночь, вместе со временем отбоя.')}</p><div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="ck-open">${T2('Log last night', 'Записать ночь')}</button></div>`;
  const days = Array.from({ length: 7 }, (_, i) => { const d = V.addDays(todayStr(), i - 6); return [d, readyFor(d)]; });
  return `<div class="sh-h"><h2 id="shTitle">${T2('Morning readiness', 'Готовность к дню')}</h2>${xBtn}</div><div class="rdy rdy-big ${R.band}">${lionSVG(R, 'big')}${rdNum(R)}</div>` +
    `<p class="sub">${T2('Each tuft of the mane is 5 points. Where it’s thin is where the points went.', 'Каждая прядь гривы — 5 очков. Где грива редкая, там и потеряны очки.')}</p>${rdReasons(R, true)}` +
    `<h3 class="sh-3">${T2('The last 7 mornings', 'Последние 7 утр')}</h3><div class="rdy-7" role="img" aria-label="${esc(days.map(([d, r]) => V.DAY_SHORT[V.weekday(d)] + ' ' + (r ? r.score : T2('not enough logged', 'мало записей'))).join(', '))}">${days.map(([d, r]) => `<span><b class="num">${r ? r.score : ''}</b><i>${r ? ['reg', 'debt', 'len'].map(k => `<u style="height:${(r.P[k] * .8).toFixed(1)}px;background:${RDC[k]}"></u>`).join('') : ''}</i><small>${V.DAY_SHORT[V.weekday(d)]}</small></span>`).join('')}</div>` +
    `<p class="note-s">${T2('Up to 45 points for last night’s length, 30 for sleep debt this week and 25 for regular times. It’s an estimate from what you log. It doesn’t measure your body, and it’s only there to help you plan.', 'До 45 очков за длину сна, 30 за недосып за неделю и 25 за режим. Это оценка по твоим записям. Она не измеряет организм, а только помогает планировать день.')}</p>` +
    `<div class="sh-f"><button class="btn" data-act="sl-diary">${T2('Sleep log', 'Журнал сна')}</button><span class="sp"></span><button class="btn pri" data-act="close">${T2('Done', 'Готово')}</button></div>`;
}
GLANCE.ready = { n: 'Morning readiness', area: 'sleep', get() { const R = readyOn(); return R ? { v: String(R.score), l: T2('ready, of 100', 'готовность из 100'), go: 'sleep', c: COLORS.butter } : null; } };
HCARDS.splice(1, 0, ['ready', 'Morning readiness', 'sleep']); EST.ready = 2;
const readySheet = k => k === 'ready' ? readyHTML() : undefined;
function readyAct(act, k) {
  switch (act) {
    case 'rd-open': openSheet('ready'); break;
    case 'rd-no': rdSet(k, -1); toast(T2('Nothing changes', 'Всё остаётся как есть'), () => rdSet(k, 0)); break;
    case 'rd-undo': rdSet(k, 0); break;
    case 'rd-yes': {
      const O = rdOffer(k); if (!O) { render(); break; }
      if (k !== 'task') { rdSet(k, 1); toast(O.done, () => rdSet(k, 0)); break; }
      const old = clone(O.H.o.t); putTask(Object.assign(clone(old), { start: O.H.at })); rdSet('task', 1);
      toast(T2('Moved to ', 'Перенесено на ') + O.H.at, () => { putTask(old); rdSet('task', 0); }); break;
    }
    default: return false;
  }
  return true;
}
