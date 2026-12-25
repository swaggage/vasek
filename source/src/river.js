/* =====================================================================================================
   THE MONEY RIVER: what's in your account from today on, with each payment leaving on its real date
   The river is as wide as the money (to scale: the widest point fills the bed). A payment flows out to the right and the river
   is narrower after it by exactly that much; money coming in joins and widens it. The list underneath is made from the same
   steps, so the picture and the figures can't disagree. Everyday spending isn't guessed into the figures: it's only used to say
   when what's left would be under a week of what you usually spend ("low water", in yellow, always with the words too).
   ===================================================================================================== */
const RVW = { max: 45, base: 35 }; // days: up to a payday this near, or five weeks
function usualDay() { // what an ordinary day costs, without bills: the last 28 days, once there are 14 days to go on
  const td = todayStr(), from = V.addDays(td, -28), L = allTx().filter(t => t.k === 'out' && !t.s && t.c !== 'bills' && t.d >= from && t.d < td); if (!L.length) return null;
  const n = Math.min(28, dayDiff(L.reduce((a, t) => t.d < a ? t.d : a, td), td)); return n < 14 ? null : Math.round(L.reduce((a, t) => a + t.p, 0) / n);
}
function riverData() {
  const m = M(), start = balanceNow(); if (start == null) return null;
  const td = todayStr(), pay = m.pay && m.pay.d > td ? m.pay : null, far = pay ? dayDiff(td, pay.d) : 0, long = far > RVW.max, days = pay && (!long || S.rvLong) ? Math.max(28, Math.min(120, far + 5)) : RVW.base, end = V.addDays(td, days);
  const L = subsDue(V.addDays(td, 1), V.addDays(end, 1)).map(x => ({ d: x.d, n: x.s.n, p: -x.s.p, sid: x.s.id }));
  for (const b of buyList()) if (b.d <= end) L.push({ d: b.d > td ? b.d : V.addDays(td, 1), n: b.n, p: -b.p, bid: b.id }); // planned buys, dashed
  if (pay && pay.d <= end) L.push({ d: pay.d, n: T2('Money in', 'Поступление'), p: pay.p || 0, pay: true, unk: !pay.p });
  if (!L.length) return null;
  L.sort((a, b) => a.d.localeCompare(b.d) || a.p - b.p); let left = start; for (const x of L) x.left = left += x.p;
  const usual = usualDay(), first = L.findIndex(x => x.pay), till = first < 0 ? L : L.slice(0, first); // "lowest" is before money comes in
  const low = till.length ? { p: till[till.length - 1].left, d: till[till.length - 1].d } : { p: start, d: td };
  return { td, end, days, start, L, left, usual, low, pay, long, out: -L.reduce((a, x) => a + Math.min(0, x.p), 0), in: L.reduce((a, x) => a + Math.max(0, x.p), 0), weak: usual ? usual * 7 : 0 };
}
const rvDay = d => V.DAY_SHORT[V.weekday(d)] + ' ' + V.ddmm(d);
function riverSay(R) {
  const l = R.low, inn = R.pay ? T2(`Money comes in on ${rvDay(R.pay.d)}.`, `Деньги придут ${rvDay(R.pay.d)}.`) : '';
  if (l.p < 0) { const at = R.L.find(x => x.left < 0).d; return `<b>${T2(`Runs out on ${rvDay(at)}`, `Закончатся ${rvDay(at)}`)}</b>${T2(', after your payments. ', ', после платежей. ')}` + (R.pay && R.pay.d > l.d ? T2(`Short by ${gbp(-l.p)} before money comes in on ${rvDay(R.pay.d)}.`, `До поступления ${rvDay(R.pay.d)} не хватает ${gbp(-l.p)}.`) : T2(`Short by ${gbp(-l.p)} by ${rvDay(l.d)}.`, `К ${rvDay(l.d)} не хватает ${gbp(-l.p)}.`)); }
  const n = R.pay ? dayDiff(l.d, R.pay.d) : 0, a = n > 0 ? Math.floor(l.p / n) : 0;
  return `<b>${T2(`Lowest: ${gbp(l.p)}`, `Меньше всего: ${gbp(l.p)}`)}</b> ${T2(`on ${rvDay(l.d)}, after your payments.`, `${rvDay(l.d)}, после всех платежей.`)} ` + (R.usual && l.p < R.weak ? T2(`That’s less than a week of your usual spending, about ${gbp(R.usual)} a day.`, `Это меньше недели обычных трат, примерно ${gbp(R.usual)} в день.`) + ' ' + (n > 1 ? T2(`It leaves ${gbp(a)} a day until money comes in on ${rvDay(R.pay.d)}.`, `Остаётся ${gbp(a)} в день до поступления ${rvDay(R.pay.d)}.`) : inn) : inn);
}
function riverFig(R) {
  const wide = isWide(), W = wide ? 320 : 186, bed = W - 84, x0 = 42, y0 = 46, all = Math.max(R.start, ...R.L.map(x => x.left), 1), pi = R.L.findIndex(x => x.p > 0), near = Math.max(R.start, ...(pi < 0 ? R.L : R.L.slice(0, pi)).map(x => x.left), 1);
  const over = all > near * 1.7, k = bed / (over ? near * 1.25 : all); // a big payday would squeeze the weeks before it to a thread, so then the river is allowed to be wider than the picture
  const pd = Math.max(wide ? 11 : 10, (R.L.length * 44) / R.days), yOf = d => y0 + dayDiff(R.td, d) * pd, yE = yOf(R.end) + 8;
  let free = 0, done = 0; const E = R.L.map(x => { const T = Math.max(6, Math.min(28, Math.abs(x.p) * k)), y = Math.max(yOf(x.d), done); done = y + T + 1; const ly = Math.max(y + 8, free); free = ly + 44; return Object.assign({ y, ly, T }, x); }), H = Math.max(yE, free - 12);
  const bal = y => { let b = R.start; for (const e of E) { if (y >= e.y + e.T) b = e.left; else if (y > e.y) { const t = (y - e.y) / e.T; b += e.p * t * t * (3 - 2 * t); } } return b; };
  const xl = y => x0 + 7 * Math.sin(y / 58), wd = b => b > 0 ? Math.max(2.5, Math.min(bed, b * k)) : 0, xr = y => xl(y) + wd(bal(y)) + (over && bal(y) * k > bed ? Math.abs(y % 12 - 6) - 3 : 0), // a torn edge where it's cut off
     P = (x, y) => x.toFixed(1) + ' ' + y.toFixed(1);
  const st = y => { const b = bal(y); return b <= 0 ? 'dry' : b < R.weak ? 'low' : 'ok'; };
  let runs = [], y = y0 - 14; while (y < yE) { const s = st(y), a = y; while (y < yE && st(y) === s) y += 3; runs.push([s, a, Math.min(y, yE)]); }
  const water = runs.map(([s, a, b]) => {
    let l = '', r = ''; for (let q = a; q <= b + .1; q += 3) { l += (l ? 'L' : 'M') + P(xl(q), q); r = 'L' + P(s === 'dry' ? xl(q) + 12 : xr(Math.min(q, b)), q) + r; }
    return `<path class="rvr-${s}" d="${l}${r}Z"/>`;
  }).join('');
  let flow = ''; for (const f of [.3, .62]) { let d = ''; for (let q = y0 + 16; q < yE; q += 4) { const w = wd(bal(q)); d += w > 26 ? (d.endsWith('|') || !d ? 'M' : 'L') + P(xl(q) + w * f + 2 * Math.sin(q / 17 + f * 9), q) : d && !d.endsWith('|') ? '|' : ''; } flow += `<path class="rvr-fl" d="${d.replace(/\|/g, '')}"/>`; }
  const streams = E.map(e => {
    const h = Math.max(3, Math.min(11, Math.abs(e.p) * k)) / 2, ya = e.y, yb = e.y + e.T, A = xr(ya) - 1, B = xr(yb) - 1, m = Math.max(A, B) + (W - Math.max(A, B)) * .55, d = `M${P(A, ya)}C${P(m, ya)} ${P(m, e.ly - h)} ${P(W, e.ly - h)}L${P(W, e.ly + h)}C${P(m, e.ly + h)} ${P(m, yb)} ${P(B, yb)}Z`;
    if (e.p >= 0) { const X = B - 5, Y = yb + 7; return `<path class="rvr-in${e.unk ? ' unk' : ''}" stroke-width="${e.unk ? 2 : 11}" d="M${P(W, e.ly)}C${P(X + (W - X) * .4, e.ly)} ${P(X + (W - X) * .6, Y)} ${P(X, Y)}"/>`; }
    return `<path class="rvr-out${e.bid ? ' buy' : ''}" d="${d}"/>`;
  }).join('');
  let ticks = ''; for (let i = 1; i <= R.days; i++) { const d = V.addDays(R.td, i); if (V.weekday(d) === 1) ticks += `<path class="rvr-tk" d="M34 ${yOf(d).toFixed(1)}H${W}"/><text x="0" y="${(yOf(d) + 4).toFixed(1)}">${V.ddmm(d)}</text>`; }
  const bx = xl(y0) + Math.max(14, wd(R.start) / 2), cat = beastSVG(petBeast(), 'rvr-cat').replace('<svg ', `<svg x="${(bx - 17).toFixed(1)}" y="0" width="34" height="35" `);
  const boat = `<g>${cat}<path d="M${P(bx - 25, y0 - 19)}H${(bx + 25).toFixed(1)}L${P(bx + 16, y0 - 3)}H${(bx - 16).toFixed(1)}Z" fill="#FFF6E6"/><path d="M${P(bx - 25, y0 - 19)}H${(bx + 25).toFixed(1)}l-3 4.500h-44z" fill="#E4CFAE"/></g>`;
  const ly = E.filter(e => !e.pay && e.d === R.low.d).pop(), dot = ly && R.low.p >= 0 ? `<circle class="rvr-dot" cx="${(xl(ly.y + ly.T + 6) + wd(R.low.p) / 2).toFixed(1)}" cy="${(ly.y + ly.T + 6).toFixed(1)}" r="5"/>` : '';
  return { W, H, over, bed, svg: `<svg width="${W}" height="${Math.ceil(H)}" viewBox="0 0 ${W} ${Math.ceil(H)}" aria-hidden="true">${ticks}${water}${flow}${streams}${dot}${boat}</svg>`, E, k };
}
function riverCard() {
  const R = riverData(); if (!R) return ''; const F = riverFig(R), all = S.rvAll || R.L.length <= 9, rows = all ? R.L : R.L.slice(0, 8), amt = x => x.unk ? T2('not set', 'не указано') : (x.p > 0 ? '+' : '−') + gbp(Math.abs(x.p));
  const act = x => x.pay ? 'data-act="m-setup"' : x.bid ? `data-act="buy-edit" data-v="${esc(x.bid)}"` : `data-act="sub-edit" data-sid="${esc(x.sid)}"`, nm = x => x.pay ? x.n : `<span translate="no">${esc(x.n)}</span>`;
  const seg = svRvSeg(), kinds = seg && S.rvKind === 'kind';
  if (kinds) return `<section class="card rvr"><h2 class="ch">${T2('Money river', 'Река денег')}<span class="cn">${T2('Until money comes in', 'До поступления')}</span></h2>${seg}${svKinds()}</section>`;
  return `<section class="card rvr"><h2 class="ch">${T2('Money river', 'Река денег')}<span class="cn">${T2('Next ' + R.days + ' days', 'Следующие ' + plural(R.days, 'day'))}</span></h2>` + seg +
    (R.long ? `<div class="seg rvr-g" role="group" aria-label="${T2('How far ahead', 'На сколько вперёд')}"><button data-act="rv-long" data-v="0" aria-pressed="${!S.rvLong}">${T2('5 weeks', '5 недель')}</button><button data-act="rv-long" data-v="1" aria-pressed="${!!S.rvLong}">${T2('Until money comes in', 'До поступления')}</button></div>` : '') +
    `<p class="rvr-s">${riverSay(R)}</p><div class="rvr-x"><div><div class="rvr-f" style="height:${Math.ceil(F.H)}px;--rw:${F.W}px" aria-hidden="true">${F.svg}${F.E.map(e => `<span class="rvr-b${e.pay ? ' in' : ''}" ${act(e)} style="top:${(e.ly - 20).toFixed(1)}px"><b>${nm(e)}</b><small class="num">${amt(e)} · ${rvDay(e.d)}</small></span>`).join('')}</div>` +
    (R.weak && [R.start, ...R.L.map(x => x.left)].some(b => b > 0 && b < R.weak) ? `<p class="rvr-k"><i></i>${T2(`Low water: under ${gbp(R.weak)}, a week of your usual spending`, `Мелко: меньше ${gbp(R.weak)}, это неделя обычных трат`)}</p>` : '') + (R.L.some(x => x.bid) ? `<p class="rvr-k"><i class="buy"></i>${T2('Dashed: something you plan to buy', 'Пунктир: планируемая покупка')}</p>` : '') + (F.over ? `<p class="rvr-k">${T2('Once money comes in, the river is wider than fits here.', 'После поступления река шире, чем помещается.')}</p>` : '') + '</div>' +
    `<div><table class="rvr-t"><thead><tr><th scope="col">${T2('Date', 'Дата')}</th><th scope="col">${T2('What', 'Что')}</th><th scope="col">${T2('Amount', 'Сумма')}</th><th scope="col">${T2('Left', 'Остаток')}</th></tr></thead><tbody><tr><td>${T2('Now', 'Сейчас')}</td><td>${T2('In your account', 'На счёте')}</td><td></td><td class="num">${gbp(R.start)}</td></tr>` +
    rows.map(x => `<tr><td class="num">${V.ddmm(x.d)}</td><td><button ${act(x)}>${nm(x)}</button></td><td class="num${x.p > 0 ? ' in' : ''}">${amt(x)}</td><td class="num">${gbp(x.left)}</td></tr>`).join('') + '</tbody></table>' +
    (all ? '' : `<button class="btn wide" data-act="rv-all">${T2('Show all ' + R.L.length, 'Показать все: ' + R.L.length)}</button>`) +
    `<p class="rvr-e"><span>${T2('Payments', 'Платежи')} <b class="num">${gbp(R.out)}</b></span>${R.in ? `<span>${T2('Money in', 'Поступит')} <b class="num">${gbp(R.in)}</b></span>` : ''}<span>${T2('Left on ', 'Останется ')}${V.ddmm(R.end)} <b class="num">${gbp(R.left)}</b></span></p>` +
    `<p class="note-s">${T2('Only payments and money you’ve told Dingus about. Everyday spending isn’t taken off, so the real river will be narrower.', 'Только те платежи и поступления, о которых знает Dingus. Обычные траты не вычтены, поэтому настоящая река будет уже.')}</p></div></div></section>`;
}
function riverAct(act, v) {
  if (act === 'rv-long') { S.rvLong = v === '1'; S.rvAll = false; render(); return true; }
  if (act === 'rv-kind') { S.rvKind = v; render(); return true; }
  if (act === 'rv-all') { S.rvAll = true; render(); return true; }
  return false;
}
