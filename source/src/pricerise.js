/* =====================================================================================================
   PRICE RISES: a payment that came out higher than the bill it belongs to
   Looks at payments you logged, captured or imported (not the ones Dingus adds by itself at the bill's own price). It must have the
   bill's name, land within a few days of a date the bill is due, and be more by at least 50p and at least 5%, so exchange rates and
   rounding stay quiet (10% for a bill in euros or dollars). Up to half as much again: more than that is probably something else.
   "Update" changes the bill; "Not a rise" is remembered for that price as `np` on the bill.
   ===================================================================================================== */
const RISE = { p: 50, pc: .05, fx: .1, max: .5 };
function cycBack(d, s) { // the due date before this one
  if (s.cyc === 'w') return V.addDays(d, -7);
  let [y, m] = d.split('-').map(Number); m -= s.cyc === 'y' ? 12 : s.cyc === 'q' ? 3 : 1; while (m < 1) { m += 12; y--; }
  return y + '-' + V.pad(m) + '-' + V.pad(Math.min(s.day || +d.slice(8), V.dim(y, m)));
}
function nearDue(d, s) { const w = s.cyc === 'w' ? 2 : 5; let x = s.next; for (let i = 0; i < 20 && x >= V.addDays(d, -w); i++) { if (Math.abs(dayDiff(d, x)) <= w) return x; x = cycBack(x, s); } return null; }
function priceRises() { // [{ s, p, d, t }]
  if (!S.money || !S.mtxLoaded) return [];
  const td = todayStr(), from = V.addDays(td, -125), all = allTx().filter(t => t.k === 'out' && t.n && t.d >= from && t.d <= td).map(t => ({ n: t.n, p: t.p, d: t.d, t }))
    .concat((S.caps || []).map(c => ({ n: c.who, p: c.p, d: V.ymd(new Date(c.at)) }))).sort((a, b) => b.d.localeCompare(a.d));
  const out = [];
  for (const s of subList()) {
    if (s.trial) continue; const k = subKey(s.n), auto = t => t && t.id.startsWith('s' + s.id) && !t.rv && !t.rm;
    const x = all.find(x => !auto(x.t) && (!x.t || !x.t.s || x.t.s === s.id) && (stLike(x.n, s.n) || (k && (subKey(x.n) || {}).key === k.key)) && x.p >= s.p * .5 && x.p <= s.p * (1 + RISE.max) && nearDue(x.d, s)); // its latest payment
    if (!x) continue; const more = x.p - s.p;
    if (more < RISE.p || more < s.p * (s.cur ? RISE.fx : RISE.pc) || (s.np && Math.abs(x.p - s.np) < RISE.p)) continue;
    out.push({ s, p: x.p, d: x.d, t: x.t || null });
  }
  return out;
}
function riseCard() {
  const L = priceRises(); if (!L.length) return '';
  return `<section class="card sspot rise"><h2 class="ch">${T2(L.length > 1 ? 'Prices went up' : 'A price went up', 'Подорожало')}</h2>` + L.map(({ s, p, d }) => { const yr = Math.round((p - s.p) * CYC[s.cyc || 'm'][2] * 12);
    return `<div class="ssrow"><span class="cap" style="${tone(COLORS.butter)}">${lico('rise')}</span><span class="rt"><b translate="no">${esc(s.n)}</b><span class="rs-p num"><s>${gbp(s.p)}</s> ${gbp(p)}</span><small>${T2(`Paid ${V.ddmm(d)}. ${gbp(yr)} more a year.`, `Оплачено ${V.ddmm(d)}. На ${gbp(yr)} больше в год.`)}${s.cur ? ' ' + T2('It could be the exchange rate.', 'Возможно, дело в курсе.') : ''}</small></span>` +
      `<span class="ss-b"><button class="btn" data-act="rise-no" data-v="${esc(s.id)}">${T2('Not a rise', 'Нет')}</button><button class="btn pri" data-act="rise-yes" data-v="${esc(s.id)}">${T2('Update it', 'Обновить')}</button></span></div>`; }).join('') + '</section>';
}
function riseAct(act, id) {
  if (act !== 'rise-yes' && act !== 'rise-no') return false;
  const x = priceRises().find(r => r.s.id === id); if (!x) { render(); return true; } if (vlStop()) return true;
  const { s, p, t } = x;
  if (act === 'rise-no') { saveMoney({ subs: { [id]: { np: p } } }); render(); toast(T2('Left at ', 'Осталось ') + gbp(s.p), () => { saveMoney({ subs: { [id]: { np: s.np || null } } }); render(); }); return true; }
  const due = t && nearDue(x.d, s), aid = due && 's' + id + due.replace(/-/g, ''), m = due && ymOf(due), au = due && t.id !== aid && (S.mtx[m] || {})[aid], twin = au && !au.rv && !au.rm ? clone(au) : null, raw = t && clone(S.mtx[t.m][t.id]);
  saveMoney({ subs: { [id]: { p, np: null } } });
  if (twin) txMove([[m, aid, null], [t.m, t.id, Object.assign({}, raw, { s: id })]]); // Dingus had added this payment too, at the old price: only the real one stays
  buzz(10); render(); toast(T2(`${s.n} is now ${gbp(p)}`, `${s.n}: теперь ${gbp(p)}`), () => { saveMoney({ subs: { [id]: { p: s.p, np: s.np || null } } }); if (twin) txMove([[m, aid, twin], [t.m, t.id, raw]]); render(); });
  return true;
}
