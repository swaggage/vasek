/* =====================================================================================================
   TWO-WEEK EXPERIMENTS, ON SCREEN (the sums are in exper-core.js; off until switched on in Settings)
   Pick one change, live with it for 14 days, answer one question a day. On Review, Patterns. The result stays closed until the
   14 days are over, because looking early finds patterns that aren't there. "A made-up month" shows what the result looks like;
   it's worked out on the spot and never saved.
   Data: me.exp[id] = { k, from, len: 14, t, ans: { day: 1 kept, -1 not }, end: stopped early on, at }. One at a time.
   ===================================================================================================== */
const XPK = { // the change, and what to ask in the evening. t: the time it starts with
  caf: { ic: () => hico('food'), tag: 'caf', t: () => cafTime(), n: () => T2('No late caffeine', 'Без кофеина вечером'), say: t => T2(`No coffee, tea or energy drinks after ${t}.`, `Без кофе, чая и энергетиков после ${t}.`), q: t => T2(`No caffeine after ${t}?`, `Без кофеина после ${t}?`) },
  lo: { ic: () => I.moon, tag: '', t: () => expBed(), n: () => T2('Lights out earlier', 'Отбой пораньше'), say: t => T2(`Lights out by ${t}. Dingus reads it from your sleep log, so there’s nothing to answer.`, `Отбой не позже ${t}. Dingus сам видит это в журнале сна, отвечать не нужно.`), q: t => T2(`Lights out by ${t}?`, `Отбой до ${t}?`) },
  mus: { ic: () => lico('wind'), tag: '', t: () => V.fromMin(sleepTimes().wd), n: () => T2('Music off before bed', 'Без музыки перед сном'), say: t => T2(`No music or podcasts after ${t}. Sleep sounds are fine.`, `Без музыки и подкастов после ${t}. Звуки для сна можно.`), q: t => T2(`No music after ${t}?`, `Без музыки после ${t}?`) },
  scr: { ic: () => hico('phone'), tag: 'scr', t: () => V.fromMin((sleepTimes().lo - 30 + 1440) % 1440), n: () => T2('No screens in bed', 'Без экрана в кровати'), say: t => T2(`Phone and laptop away by ${t}.`, `Телефон и ноутбук убраны к ${t}.`), q: t => T2(`Screens away by ${t}?`, `Экраны убраны к ${t}?`) },
};
const expList = () => kept(S.me.exp).filter(([, e]) => isObj(e) && Object.hasOwn(XPK, e.k) && dayOr(e.from)).map(([id, e]) => ({ id, k: e.k, from: e.from, len: XP.LEN, t: timeOr(e.t) || '14:00', ans: isObj(e.ans) ? e.ans : {}, end: dayOr(e.end), at: e.at })).sort((a, b) => b.from.localeCompare(a.from));
function expNights() { const o = {}; for (const n of nightList()) { const c = nightCalc(n); if (!c) continue; const b = new Date(n.bed); let m = b.getHours() * 60 + b.getMinutes(); if (m < 720) m += 1440; o[n.d] = { tst: c.tst, lat: n.lat ?? null, q: n.q || null, bed: m }; } return o; }
const expNow = () => labOn('exp') && areaOn('sleep') && S.sleepLoaded ? expList().find(e => !XP.where(e, todayStr()).over) || null : null;
function expBed() { // half an hour before your usual time
  const L = Object.values(expNights()).slice(0, 14).map(n => n.bed).sort((a, b) => a - b), m = L.length ? L[Math.floor(L.length / 2)] : sleepTimes().lo + (sleepTimes().lo < 720 ? 1440 : 0); return V.fromMin((Math.round((m - 30) / 5) * 5) % 1440);
}
const expQ = n => ({ few: '', none: T2('No clear difference', 'Явной разницы нет'), tiny: T2('A difference too small to matter', 'Разница слишком мала, чтобы о ней думать'), more: T2('You slept longer', 'Сон стал длиннее'), less: T2('You slept less', 'Сон стал короче') })[n];
const xmin = m => hm(Math.abs(Math.round(m)));

/* ---------- the picture: a dot for each night before, a paw for each night you kept to it ---------- */
const XPAW = '<ellipse cx="0" cy="2.600" rx="3.700" ry="3"/><circle cx="-4.800" cy="-1.200" r="1.700"/><circle cx="-1.900" cy="-4.300" r="1.800"/><circle cx="1.900" cy="-4.300" r="1.800"/><circle cx="4.800" cy="-1.200" r="1.700"/>';
const XPC1 = COLORS.lav, XPC2 = COLORS.mint;
function expPlot(e, N, today) {
  const R = XP.split(e, N, today), P = R.before.map(x => ({ ...x, s: 'b' })).concat(R.kept.map(x => ({ ...x, s: 'k' }))), z = XP.last(e);
  for (let d = e.from; d <= z && d <= today; d = XP.add(d, 1)) if (!R.kept.some(x => x.d === d) && N[XP.add(d, 1)] && XP.add(d, 1) <= today) P.push({ d, n: XP.add(d, 1), s: 'x' });
  const W = 340, H = 190, L = 34, top = 14, base = 160, T = P.map(p => N[p.n].tst), a = Math.floor(Math.min(...T, 420) / 60 - .3) * 60, b = Math.ceil(Math.max(...T, 480) / 60 + .3) * 60, y = v => base - (v - a) / (b - a) * (base - top), x0 = XP.add(e.from, -XP.LEN), w = (W - L - 14) / (XP.LEN + (e.len || XP.LEN)), x = d => L + 7 + (XP.gap(x0, d) + .5 + (d >= e.from ? .25 : 0)) * w, cut = L + 7 + (XP.LEN + .125) * w;
  const step = b - a > 360 ? 120 : 60; let g = ''; for (let v = a + (a / 60 % 2 && step === 120 ? 60 : 0); v <= b; v += step) g += `<path d="M${L} ${y(v).toFixed(1)}H${W}" class="xp-g"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${v / 60}${T2('h', 'ч')}</text>`;
  const line = (S0, from, to, c) => { const M = S0.map(q => N[q.n].tst); if (M.length < XP.LEAST) return ''; const m = M.reduce((p, q) => p + q, 0) / M.length; return `<path d="M${from.toFixed(1)} ${y(m).toFixed(1)}H${to.toFixed(1)}" stroke="${c}" class="xp-m"/>`; };
  const st = { b: T2('before', 'до'), k: T2('kept to it', 'получилось'), x: T2('left out', 'не считается') }, dot = p => { const X = x(p.d).toFixed(1), Y = y(N[p.n].tst).toFixed(1), l = `${shortDay(p.n)}: ${hm(N[p.n].tst)}, ${st[p.s]}`;
    return `<g class="xp-p" transform="translate(${X} ${Y})" data-act="xp-pt" data-v="${esc(l)}"><title>${esc(l)}</title><circle r="11" fill="transparent"/>${p.s === 'k' ? `<g fill="${XPC2}">${XPAW}</g>` : p.s === 'b' ? `<circle r="4.200" fill="${XPC1}"/>` : '<circle r="3.600" class="xp-o"/>'}</g>`; };
  return `<svg class="xp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T2(`Hours asleep each night: ${R.before.length} before and ${R.kept.length} after days you kept to it`, `Часы сна по ночам: до — ${R.before.length}, после дней, когда получилось, — ${R.kept.length}`))}">${g}<path d="M${cut.toFixed(1)} ${top - 6}V${base + 6}" class="xp-c"/>${line(R.before, L + 4, cut - 4, XPC1)}${line(R.kept, cut + 4, W - 4, XPC2)}${P.map(dot).join('')}` +
    `<text x="${((L + cut) / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" class="xp-t">${T2('Before', 'До')}</text><text x="${((cut + W) / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" class="xp-t">${T2('During', 'Во время')}</text></svg>` +
    `<p class="xp-pt" aria-live="polite">${T2('Tap a night to see it.', 'Нажми на ночь, чтобы увидеть её.')}</p><p class="xp-k"><span><svg viewBox="-7 -7 14 14"><circle r="4.200" fill="${XPC1}"/></svg>${st.b}</span><span><svg viewBox="-7 -7 14 14"><g fill="${XPC2}">${XPAW}</g></svg>${st.k}</span>${P.some(p => p.s === 'x') ? `<span><svg viewBox="-7 -7 14 14"><circle r="3.600" class="xp-o"/></svg>${st.x}</span>` : ''}</p>`;
}
function expRange(c) { // where the real difference could be
  const m = Math.max(30, Math.ceil(Math.max(Math.abs(c.lo), Math.abs(c.hi)) / 30) * 30), x = v => 170 + v / m * 150, l = v => (v > 0 ? '+' : v < 0 ? '−' : '') + (v ? xmin(v) : '0');
  return `<svg class="xp-svg xp-rg" viewBox="0 0 340 58" aria-hidden="true"><path d="M20 22H320" class="xp-g"/><path d="M170 8V36" class="xp-c"/><path d="M${x(c.lo).toFixed(1)} 22H${x(c.hi).toFixed(1)}" stroke="${XPC2}" stroke-width="8" stroke-linecap="round" opacity=".45"/><circle cx="${x(c.diff).toFixed(1)}" cy="22" r="6" fill="${XPC2}"/><text x="20" y="54">${l(-m)}</text><text x="170" y="54" text-anchor="middle">${T2('no difference', 'нет разницы')}</text><text x="320" y="54" text-anchor="end">${l(m)}</text></svg>`;
}
function expResult(e, N, today, tags) {
  const R = XP.split(e, N, today), v = (L, k) => L.map(x => N[x.n][k]), c = XP.compare(v(R.before, 'tst'), v(R.kept, 'tst'), { small: 10 }), h = [];
  if (c.say === 'few') h.push(`<p class="xp-a">${T2('Not enough nights to say', 'Ночей пока мало')}</p><p>${T2(`It takes at least ${XP.LEAST} logged nights on each side. You have ${c.a.n} before and ${c.b.n} during.`, `Нужно хотя бы по ${XP.LEAST} записанных ночей с каждой стороны. Сейчас до — ${c.a.n}, во время — ${c.b.n}.`)}</p>`, R.before.length + R.kept.length ? expPlot(e, N, today) : '');
  else {
    const up = c.diff > 0, sure = c.say === 'more' || c.say === 'less', about = T2(`about ${xmin(c.diff)} ${up ? 'more' : 'less'} a night`, `примерно на ${xmin(c.diff)} ${up ? 'больше' : 'меньше'} за ночь`), end = x => T2(`${xmin(x)} ${x < 0 ? 'less' : 'more'}`, `${xmin(x)} ${x < 0 ? 'меньше' : 'больше'}`);
    h.push(`<p class="xp-a">${expQ(c.say)}${sure ? T2(`, ${about}`, `, примерно на ${xmin(c.diff)} за ночь`) : ''}</p><p>${sure ? T2(`Going by these nights, the real difference is probably between ${end(c.lo)} and ${end(c.hi)}. It goes together with the change. That doesn’t prove the change did it.`, `Судя по этим ночам, настоящая разница, скорее всего, где-то от «на ${end(c.lo)}» до «на ${end(c.hi)}». Она совпала с переменой, но это не доказывает, что дело в ней.`)
      : c.say === 'tiny' ? T2(`It came out as ${about}.`, `Вышло ${about}.`) : T2(`On paper it’s ${about}, but your nights vary too much to tell. The real difference could be anywhere from ${end(c.lo)} to ${end(c.hi)}.`, `По цифрам ${about}, но ночи слишком разные. Настоящая разница может быть любой: от «на ${end(c.lo)}» до «на ${end(c.hi)}».`)}</p>`, expPlot(e, N, today), expRange(c));
    const row = (l, k, f) => { const m = L => { const G = v(L, k).filter(x => x != null); return G.length >= XP.LEAST ? f(G.reduce((a, b) => a + b, 0) / G.length) : '–'; }; return `<tr><th scope="row">${l}</th><td class="num">${m(R.before)}</td><td class="num">${m(R.kept)}</td></tr>`; };
    h.push(`<table class="xp-tb"><thead><tr><th scope="col">${T2('A night, on average', 'В среднем за ночь')}</th><th scope="col">${T2('Before', 'До')}</th><th scope="col">${T2('Kept to it', 'Получилось')}</th></tr></thead><tbody>${row(T2('Asleep', 'Сон'), 'tst', x => hm(Math.round(x)))}${row(T2('Falling asleep', 'Засыпание'), 'lat', x => hm(Math.round(x)))}${row(T2('Rested, 1 to 5', 'Бодрость, 1–5'), 'q', x => x.toFixed(1).replace('.', RUON ? ',' : '.'))}</tbody></table>` +
      `<p class="note-s">${T2(`Only the first row was chosen before you started, so only that one is judged. Link between keeping to it and sleep: ${c.r.toFixed(2)}, where 0 is none and 1 is perfect.`, `Заранее выбрана только первая строка, поэтому вывод только о ней. Связь между переменой и сном: ${c.r.toFixed(2).replace('.', ',')}, где 0 — никакой, а 1 — полная.`)}</p>`);
  }
  const als = XP.also(R, tags, XPK[e.k].tag).map(k => k === 'we' ? T2('a different share of weekends', 'другая доля выходных') : trS(tagLabel(k)).toLowerCase()), out = [R.broke && T2(`${plural(R.broke, 'day')} you didn’t keep to it`, `дней, когда не получилось: ${R.broke}`), R.blank && T2(`${R.blank} not answered`, `без ответа: ${R.blank}`), R.lost && T2(`${plural(R.lost, 'night')} not logged`, `ночей без записи: ${R.lost}`)].filter(Boolean);
  h.push(`<div class="xp-n"><b>${T2('Keep in mind', 'Учти')}</b><ul><li>${T2('Two weeks is a small sample. A real effect can hide in it, and chance can look like one.', 'Две недели — это мало. Настоящий эффект может спрятаться, а случайность — сойти за него.')}</li><li>${T2('This is before and after, so term dates, stress or the weather may have changed too.', 'Это сравнение «до и после», поэтому могли измениться и учёба, и нервы, и погода.')}</li>${als.length ? `<li>${T2('Also different in the two halves: ', 'Ещё отличалось: ')}${esc(als.join(', '))}.</li>` : ''}${out.length ? `<li>${T2('Left out: ', 'Не вошло: ')}${out.join(', ')}.</li>` : ''}</ul></div>`);
  return h.join('');
}

/* ---------- the made-up month ---------- */
function expDemo() {
  const k = S.xpDemo, t = todayStr(), F = XP.fake(k, t);
  return `<div class="xp-demo"><p class="xp-made">${T2('Made-up month. None of this is yours, and nothing is saved.', 'Выдуманный месяц. Это не твои данные, и ничего не сохраняется.')}</p><div class="seg sm" role="group" aria-label="${T2('Example', 'Пример')}">${[['link', T2('A link', 'Есть связь')], ['none', T2('No difference', 'Нет разницы')], ['few', T2('Too few nights', 'Мало ночей')]].map(([v, l]) => `<button data-act="xp-ex" data-v="${v}" aria-pressed="${v === k}">${l}</button>`).join('')}</div>` +
    `<h3 class="sh-3">${XPK.caf.n()}</h3>${expResult(F.e, F.nights, t, () => [])}</div>`;
}
const expTog = () => `<label class="tog"><input type="checkbox" id="xp-demo"${S.xpDemo ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${T2('Show a made-up month', 'Показать выдуманный месяц')}</b><small>${T2('30 days of example nights, to see what a result looks like', '30 дней примера, чтобы увидеть, как выглядит результат')}</small></span></label>`;

/* ---------- its card in Review, and the daily question ---------- */
const expRun = e => { const td = todayStr(), N = expNights(), w = XP.where(e, td, N); return `<div class="xp-run"><p><b>${td < e.from ? T2('Starts tomorrow.', 'Начнётся завтра.') : T2(`Day ${w.day} of ${e.len}.`, `День ${w.day} из ${e.len}.`)}</b> ${XPK[e.k].say(esc(e.t))}</p><div class="xp-days" role="img" aria-label="${T2(`Day ${w.day} of ${e.len}`, `День ${w.day} из ${e.len}`)}">${Array.from({ length: e.len }, (_, i) => { const d = XP.add(e.from, i), k = d > td ? 0 : XP.kept(e, d, N); return `<svg class="${k > 0 ? 'ok' : k < 0 ? 'no' : ''}${d === td ? ' td' : ''}" viewBox="-8 -8 16 16">${XPAW}</svg>`; }).join('')}</div></div>`; };
function expAskRow(e) { // today from the evening on, otherwise yesterday
  if (!e || e.k === 'lo') return ''; const td = todayStr(), yd = XP.add(td, -1), ask = d => d >= e.from && d <= XP.last(e) && !(e.ans || {})[d], late = nowMin() >= 18 * 60, d = ask(yd) ? yd : late && ask(td) ? td : null; if (!d) return '';
  return hrow(XPK[e.k].ic(), (d === td ? T2('Today: ', 'Сегодня: ') : T2('Yesterday: ', 'Вчера: ')) + XPK[e.k].q(esc(e.t)), T2('For your experiment.', 'Для твоего эксперимента.'), `<div class="row2"><button class="btn" data-act="xp-ans" data-v="1" data-d="${d}">${T2('Yes, kept to it', 'Да, получилось')}</button><button class="btn" data-act="xp-ans" data-v="-1" data-d="${d}">${T2('Not this time', 'В этот раз нет')}</button></div>`);
}
const expAsk = () => { const r = expAskRow(expNow()); return r ? `<section class="hc xpq"><div class="hm-l">${r}</div></section>` : ''; };
function expCard() {
  if (!labOn('exp') || !areaOn('sleep')) return ''; const td = todayStr(), N = expNights(), now = expNow(), past = expList().filter(e => XP.where(e, td).over); let h = `<div class="card xp" id="xp-card"><h2 class="ch">${T2('Two-week experiment', 'Эксперимент на две недели')}</h2>`;
  if (now) { const n = Object.keys(N).filter(d => d > now.from && d <= td).length; h += expRun(now) + (r => r ? `<div class="hm-l">${r}</div>` : '')(expAskRow(now)) + `<p class="note-s">${T2(`${plural(n, 'night')} logged so far. The result opens after day ${now.len}: looking early finds patterns that aren’t there.`, `Записано ночей: ${n}. Результат откроется после дня ${now.len}: если смотреть раньше, легко увидеть то, чего нет.`)}</p><div class="row2"><button class="btn" data-act="xp-stop" data-v="${esc(now.id)}">${T2('Stop here', 'Закончить сейчас')}</button></div>`; }
  else {
    const last = past[0]; if (last && !S.xpDemo) { const w = XP.where(last, td, N); h += `<h3 class="sh-3">${XPK[last.k].n()}<small>${V.ddmm(last.from)} – ${V.ddmm(XP.last(last))}${w.early ? T2(', stopped early', ', закончен раньше') : ''}</small></h3>` + (w.wait ? `<p>${T2('All 14 days are done. Log last night to see the result.', 'Все 14 дней позади. Запиши прошлую ночь, и появится результат.')}</p><button class="btn pri" data-act="ck-open">${T2('Log last night', 'Записать ночь')}</button>` : expResult(last, N, td, d => TAGS.map(t => t[0]).filter(k => tagOn(d, k)))); }
    h += `<p class="${last ? 'xp-next' : ''}">${last ? T2('Try something else for two weeks:', 'Попробовать что-то ещё на две недели:') : T2('Change one thing for 14 days. Dingus compares those nights with the 14 before.', 'Поменяй что-то одно на 14 дней. Dingus сравнит эти ночи с 14 предыдущими.')}</p><div class="xp-pick">${Object.entries(XPK).map(([k, x]) => `<button class="mrow" data-act="xp-new" data-v="${k}" style="${tone(COLORS.mint)}"><span class="cap">${x.ic()}</span><span class="rt"><b>${x.n()}</b></span>${I.chev}</button>`).join('')}</div>`;
  }
  if (past.length > (now ? 0 : 1)) h += `<details class="xp-old"><summary>${T2('Earlier experiments', 'Прошлые эксперименты')}</summary>${past.slice(now ? 0 : 1, 8).map(e => { const R = XP.split(e, N, td), c = XP.compare(R.before.map(x => N[x.n].tst), R.kept.map(x => N[x.n].tst), { small: 10 }); return `<div class="brow"><span>${XPK[e.k].n()}, ${V.ddmm(e.from)}</span><b>${c.say === 'few' ? T2('Not enough nights', 'Мало ночей') : expQ(c.say)}</b></div>`; }).join('')}</details>`;
  return h + expTog() + (S.xpDemo ? expDemo() : '') + '</div>';
}
function expNewHTML() {
  const X = S.xpn; if (!X) return ''; const K = XPK[X.k], N = expNights(), td = todayStr(), L = []; for (let i = 0; i < XP.LEN; i++) if (N[XP.add(td, -i)]) L.push(N[XP.add(td, -i)].tst); const m = L.reduce((a, b) => a + b, 0) / (L.length || 1), sd = L.length >= XP.LEAST ? Math.sqrt(L.reduce((a, b) => a + (b - m) ** 2, 0) / (L.length - 1)) : null, least = XP.least(sd);
  return `<div class="sh-h"><h2 id="shTitle">${K.n()}</h2>${xBtn}</div><p class="sub" id="xp-say">${K.say(esc(X.t))}</p><div class="fld"><label class="lb" for="xp-t">${T2('Time', 'Время')}</label>${timeBox('xp-t', X.t, { label: T2('Time', 'Время') })}</div>` +
    `<div class="fld"><span class="lb">${T2('Start', 'Начать')}</span><div class="seg sm" role="group">${[[td, T2('Today', 'Сегодня')], [XP.add(td, 1), T2('Tomorrow', 'Завтра')]].map(([d, l]) => `<button data-act="xp-from" data-v="${d}" aria-pressed="${X.from === d}">${l}</button>`).join('')}</div></div>` +
    `<div class="xp-n"><b>${T2('What gets compared', 'Что сравнивается')}</b><ul><li>${T2('How long you sleep, against the 14 nights before.', 'Сколько ты спишь, по сравнению с 14 ночами до этого.')}</li><li>${L.length >= XP.LEAST ? T2(`${L.length} of those are logged.`, `Из них записано: ${L.length}.`) : T2(`Only ${L.length} of those are logged, and it needs at least ${XP.LEAST}. Without them there’ll be no result.`, `Из них записано только ${L.length}, а нужно хотя бы ${XP.LEAST}. Без этого результата не будет.`)}</li>${least ? `<li>${T2(`Going by how much your nights vary, two weeks can only spot a change of about ${hm(Math.round(least / 5) * 5)} or more.`, `Судя по разбросу твоих ночей, за две недели можно заметить разницу только примерно от ${hm(Math.round(least / 5) * 5)}.`)}</li>` : ''}</ul></div>` +
    `<div class="sh-f"><button class="btn" data-act="close">${T2('Cancel', 'Отмена')}</button><span class="sp"></span><button class="btn pri" data-act="xp-start">${T2('Start 14 days', 'Начать 14 дней')}</button></div>`;
}
const expSheet = k => k === 'xpnew' ? expNewHTML() : undefined;
function expChange(t) {
  if (t.id === 'xp-demo') { S.xpDemo = t.checked ? 'link' : ''; render(); return true; }
  if (t.id === 'xp-t' && S.xpn) { if (/^\d\d:\d\d$/.test(t.value)) { S.xpn.t = t.value; const p = $('#xp-say'); if (p) p.innerHTML = XPK[S.xpn.k].say(esc(t.value)); } return true; }
  return false;
}
function expAct(act, b) {
  const v = b.dataset.v; if (!/^xp-/.test(act)) return false; const set = (id, part) => { saveMe({ exp: { [id]: part } }); render(); };
  switch (act) {
    case 'xp-open': closeSheet(); S.rvt = 'patterns'; lifeGo('review'); setTimeout(() => { const c = $('#xp-card'); if (c) c.scrollIntoView(); }, 60); break;
    case 'xp-ex': S.xpDemo = v; render(); break;
    case 'xp-pt': { const p = b.closest('.xp').querySelector('.xp-pt'); if (p) p.textContent = v; break; }
    case 'xp-new': S.xpn = { k: v, t: XPK[v].t(), from: nowMin() < 14 * 60 ? todayStr() : XP.add(todayStr(), 1) }; openSheet('xpnew'); break;
    case 'xp-from': S.xpn.from = v; renderSheet(); break;
    case 'xp-start': { const X = S.xpn, id = newId(); if (!X || expNow()) { closeSheet(); break; } S.xpn = null; S.xpDemo = ''; closeSheet(); set(id, { k: X.k, from: X.from, len: XP.LEN, t: X.t, ans: {}, at: Date.now() }); toast(T2('Started. 14 days from ', 'Начали. 14 дней с ') + V.ddmm(X.from), () => set(id, null)); break; }
    case 'xp-ans': { const e = expNow(), d = b.dataset.d; if (!e) { render(); break; } set(e.id, { ans: { [d]: +v } }); buzz(8); toast(+v > 0 ? T2('Noted: kept to it', 'Записано: получилось') : T2('Noted. That day just isn’t counted.', 'Записано. Этот день просто не считается.'), () => set(e.id, { ans: { [d]: null } })); break; }
    case 'xp-stop': { const yd = XP.add(todayStr(), -1), e = expList().find(x => x.id === v); if (!e) break; const old = clone(S.me.exp[v]); set(v, yd < e.from ? null : { end: yd }); toast(T2('Experiment stopped', 'Эксперимент закончен'), () => set(v, Object.assign({ end: null }, old))); break; }
    default: return false;
  }
  return true;
}
