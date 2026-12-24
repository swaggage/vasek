/* =====================================================================================================
   CAN I AFFORD IT?  Something you're thinking of buying, with a price and a day
   The answer compares two numbers: what's left a day until money comes in now, and with it bought. "Tight" means less than you
   usually spend on an ordinary day (usualDay in river.js, only once there are two weeks to go on). Add it as planned and its price
   comes off safe-to-spend straight away, and it leaves the money river on its day as a dashed stream. It uses only the numbers
   already in Dingus.
   Data: money.buys { id: { n, p, d, at } }, sealed like the rest of Money. A payment that turned out to be a planned buy has pb: 1,
   so it isn't taken off today's amount a second time.
   ===================================================================================================== */
const buyList = () => kept(M().buys).map(([id, b]) => Object.assign({}, b, { id })).filter(b => b.p > 0 && b.d).sort((a, b) => a.d.localeCompare(b.d) || (a.at || 0) - (b.at || 0));
const buysDue = (before, skip) => buyList().filter(b => b.d < before && b.id !== skip).reduce((a, b) => a + b.p, 0); // the ones before money comes in
function affordIt(p, d, skip) { // null without a balance
  const m = M(), s = safe(); if (!s) return null;
  const td = todayStr(), usual = usualDay();
  if (!s.pay) { const end = V.addDays(td, 30), out = subsDue(V.addDays(td, 1), end).reduce((a, x) => a + x.s.p, 0), rest = s.bal - out - buysDue('9999', skip) - p; return { v: rest < 0 ? 'no' : 'ok', nopay: true, rest, out }; }
  const base = s.bal + s.today - s.bills - buysDue(s.pay, skip), now = Math.floor(base / s.days);
  if (d >= s.pay) return { v: 'later', now, then: now, pay: s.pay, usual, days: s.days };
  const then = Math.floor((base - p) / s.days);
  return { v: then < 0 ? 'no' : usual && then < usual && then < now ? 'tight' : 'ok', now, then, usual, pay: s.pay, days: s.days, short: Math.max(0, p - base), known: m.pay && m.pay.p };
}
function affordHTML(p, d, skip) { // the answer: a sentence, and the two days side by side
  const A = affordIt(p, d, skip);
  if (!A) return `<p class="af-a">${T2('Tell Dingus your balance first', 'Сначала укажи баланс')}</p><button class="btn" data-act="m-setup">${T2('Set it up', 'Настроить')}</button>`;
  if (A.nopay) return `<p class="af-a">${A.v === 'no' ? T2('Not with what you have now', 'С тем, что есть, не получится') : T2('Yes', 'Да')}</p><p class="af-s">${A.v === 'no' ? T2(`You’d be ${gbp(-A.rest)} short after the next 30 days of payments.`, `После платежей за 30 дней не хватит ${gbp(-A.rest)}.`) : T2(`${gbp(A.rest)} would be left after the next 30 days of payments.`, `После платежей за 30 дней останется ${gbp(A.rest)}.`)} ${T2('Add when money next comes in for a daily amount.', 'Добавь дату следующего поступления, и появится сумма на день.')}</p>`;
  const day = shortDay(A.pay), max = Math.max(A.now, A.usual || 0, 1), bar = (v, l, c) => `<div class="af-r"><span>${l}</span><i><i class="${c}" style="width:${Math.max(1, Math.round(clamp01(v / max) * 100))}%"></i>${A.usual ? `<u style="left:${Math.round(A.usual / max * 100)}%"></u>` : ''}</i><b class="num">${gbp(Math.max(0, v))}</b></div>`;
  if (A.v === 'later') return `<p class="af-a">${T2(`It waits for ${day}`, `Подождёт до ${day}`)}</p><p class="af-s">${T2(`That’s when money comes in, so today’s amount stays at ${gbp(Math.max(0, A.now))} a day.`, `Тогда придут деньги, поэтому на день остаётся те же ${gbp(Math.max(0, A.now))}.`)}</p>`;
  return `<p class="af-a">${A.v === 'no' ? T2(`Not before ${day}`, `Не раньше ${day}`) : A.v === 'tight' ? T2('Yes, but it gets tight', 'Да, но впритык') : T2('Yes', 'Да')}</p>` +
    `<div class="af-b" role="img" aria-label="${esc(T2(`${gbp(Math.max(0, A.now))} a day now, ${gbp(Math.max(0, A.then))} a day with it`, `Сейчас ${gbp(Math.max(0, A.now))} в день, с покупкой ${gbp(Math.max(0, A.then))}`))}">${bar(A.now, T2('Now', 'Сейчас'), '')}${bar(A.then, T2('With it', 'С покупкой'), A.v)}</div>` +
    `<p class="af-s">${A.v === 'no' ? T2(`You’d be ${gbp(A.short)} short before money comes in.`, `До поступления не хватит ${gbp(A.short)}.`) : T2(`A day, until money comes in on ${day}.`, `В день, до поступления ${day}.`)}${A.usual ? ' ' + T2(`The mark is an ordinary day for you, about ${gbp(A.usual)}.`, `Отметка — твой обычный день, примерно ${gbp(A.usual)}.`) : ''}</p>`;
}

/* ---------- the card on Money ---------- */
function buyMatch(b) { // a payment that looks like this buy, already logged by hand, from the bank app or a statement
  return allTx().find(t => t.k === 'out' && !t.s && !t.pb && t.d >= V.ymd(new Date(b.at || 0)) && t.d <= todayStr() && Math.abs(t.p - b.p) <= Math.max(Math.min(100, b.p * .1), b.p * .03)) || null;
}
function affordCard() {
  if (!S.money) return '';
  const L = buyList(), td = todayStr(), s = safe();
  return `<section class="card afc"><h2 class="ch">${T2('Can I afford it?', 'Могу ли я это купить?')}${L.length ? `<button class="lnk cn" data-act="buy-new">${T2('+ Another', '+ Ещё')}</button>` : ''}</h2>` +
    (L.length ? L.map(b => { const t = buyMatch(b), late = b.d < td, wait = s && s.pay && b.d >= s.pay;
      return `<div class="buy"><button class="mrow" data-act="buy-edit" data-v="${esc(b.id)}" style="${tone(COLORS.butter)}"><span class="cap">${lico('bag')}</span><span class="rt"><b translate="no">${esc(b.n)}</b><small>${late ? T2('Was planned for ', 'Было на ') + shortDay(b.d) : b.d === td ? T2('Planned for today', 'На сегодня') : T2('By ', 'До ') + shortDay(b.d)}${wait ? T2(', after money comes in', ', после поступления') : ''}</small></span><span class="amt num">${gbp(b.p)}</span></button>` +
        (t && !mHid() ? `<p class="buy-q">${T2('Was it this?', 'Это оно?')} <span translate="no">${esc(t.n || mcat(t.c).n)}</span>, <span class="num">${gbp(t.p)}, ${shortDay(t.d)}</span></p>` : '') +
        `<div class="row2"><button class="btn" data-act="buy-done" data-v="${esc(b.id)}">${CHECK}${t ? T2('Yes, that’s it', 'Да, это оно') : T2('Bought it', 'Куплено')}</button>${late ? `<button class="btn" data-act="buy-del" data-v="${esc(b.id)}">${T2('Not any more', 'Уже не нужно')}</button>` : ''}</div></div>`; }).join('') +
      (s && s.buys ? `<p class="note-s">${T2(`${gbp(s.buys)} is set aside, so what’s left a day already allows for it.`, `${gbp(s.buys)} отложено, сумма на день уже это учитывает.`)}</p>` : '')
      : `<p class="muted">${T2('Type what you want and its price. Dingus shows what it does to each day until money comes in.', 'Напиши, что хочешь купить и за сколько. Dingus покажет, сколько останется на каждый день до поступления.')}</p><button class="btn wide" data-act="buy-new">${T2('Try a price', 'Проверить цену')}</button>`) + '</section>';
}

/* ---------- the sheet ---------- */
function openBuy(id) {
  const b = id && (M().buys || {})[id]; S.buy = b ? { id, n: b.n, p: (b.p / 100).toFixed(2).replace(/\.00$/, ''), d: b.d } : { n: '', p: '', d: todayStr() };
  openSheet('buy'); if (!b && !isTouch) setTimeout(() => { const el = $('#by-n'); if (el) el.focus(); }, 80);
}
const buyAnswer = () => { const B = S.buy, p = pence(B.p); return p > 0 ? affordHTML(p, B.d || todayStr(), B.id) : `<p class="af-s">${T2('Type a price to see.', 'Напиши цену, и появится ответ.')}</p>`; };
function buyHTML() {
  const B = S.buy, td = todayStr(), s = safe(), D = [[td, T2('Today', 'Сегодня')], [V.addDays(td, 7), T2('In a week', 'Через неделю')]]; if (!B) return '';
  if (s && s.pay && s.pay > V.addDays(td, 7)) D.push([s.pay, T2('After ', 'После ') + shortDay(s.pay)]);
  return `<div class="sh-h"><h2 id="shTitle">${B.id ? T2('Planned buy', 'Планируемая покупка') : T2('Can I afford it?', 'Могу ли я это купить?')}</h2>${xBtn}</div>` +
    `<div class="fld"><label for="by-n">${T2('What is it?', 'Что это?')}</label><input id="by-n" class="tin tsm" maxlength="40" autocomplete="off" placeholder="${T2('e.g. trainers', 'напр. кроссовки')}" value="${esc(B.n)}"></div>` +
    `<div class="fld"><label for="by-p">${T2('Price', 'Цена')}</label><div class="amt-in"><span>£</span><input id="by-p" class="tin" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(B.p)}"></div></div>` +
    `<div class="fld"><label for="by-d">${T2('By when?', 'К какому дню?')}</label><div class="chips">${D.map(([d, l]) => `<button class="chip" data-act="buy-day" data-v="${d}" aria-pressed="${B.d === d}">${l}</button>`).join('')}</div>${dateBox('by-d', B.d, { min: td, label: T2('By when?', 'К какому дню?') })}</div>` +
    `<div class="af" id="by-a" aria-live="polite">${buyAnswer()}</div>` +
    `<div class="sh-f">${B.id ? `<button class="btn del" data-act="buy-del" data-v="${esc(B.id)}">${T2('Remove', 'Убрать')}</button>` : ''}<span class="sp"></span><button class="btn pri" data-act="buy-save">${B.id ? T2('Save', 'Сохранить') : T2('Plan it', 'Запланировать')}</button></div>`;
}
const affordSheet = k => k === 'buy' ? buyHTML() : undefined;
const buyFresh = () => { const a = $('#by-a'); if (a && S.buy) a.innerHTML = buyAnswer(); };
function affordInput(t) { const B = S.buy, k = { 'by-n': 'n', 'by-p': 'p' }[t.id]; if (B && t.id === 'by-d' && t.value) { B.d = t.value; return false; } if (!B || !k) return false; B[k] = t.value; if (k === 'p') buyFresh(); return true; }
function affordChange(t) { if (t.id !== 'by-d' || !S.buy) return false; if (/^\d{4}-\d\d-\d\d$/.test(t.value)) { S.buy.d = t.value; renderSheet(); } return true; }
function affordAct(act, b) {
  const v = b.dataset.v;
  switch (act) {
    case 'buy-new': openBuy(); break;
    case 'buy-edit': openBuy(v); break;
    case 'buy-day': S.buy.d = v; renderSheet(); break;
    case 'buy-save': {
      const B = S.buy, p = pence(B.p); if (!p || p <= 0) { toast(T2('Type a price, like 80', 'Напиши цену, например 80')); const el = $('#by-p'); if (el) el.focus(); break; }
      if (vlStop()) break;
      const id = B.id || newId(), old = clone((M().buys || {})[id] || null); saveMoney({ buys: { [id]: { n: B.n.trim().slice(0, 40) || T2('Something nice', 'Покупка'), p, d: B.d || todayStr(), at: old ? old.at : Date.now() } } });
      S.buy = null; closeSheet(); render(); toast(old ? T2('Saved', 'Сохранено') : T2(`${gbp(p)} set aside`, `Отложено ${gbp(p)}`), () => { saveMoney({ buys: { [id]: old } }); render(); }); break;
    }
    case 'buy-del': { const old = clone((M().buys || {})[v]); if (!old || vlStop()) break; saveMoney({ buys: { [v]: null } }); if (S.sheet === 'buy') closeSheet(); render(); toast(T2('No longer planned', 'Больше не планируется'), () => { saveMoney({ buys: { [v]: old } }); render(); }); break; }
    case 'buy-done': {
      const old = clone((M().buys || {})[v]); if (!old || vlStop()) break; const t = buyMatch(old); let undo;
      if (t) { const raw = clone(S.mtx[t.m][t.id]); putTx(t.id, Object.assign({}, raw, { pb: 1 })); undo = () => putTx(t.id, raw); }
      else { const id = newId(), d = todayStr(); putTx(id, { k: 'out', p: old.p, c: guessCat(old.n), n: old.n, d, at: Date.now(), pb: 1 }); undo = () => dropTx(id, ymOf(d)); }
      saveMoney({ buys: { [v]: null } }); buzz(10); render(); toast(T2('Added to your spending', 'Добавлено в траты'), () => { undo(); saveMoney({ buys: { [v]: old } }); render(); }); break;
    }
    default: return false;
  }
  return true;
}

/* ---------- under the shopping list's total ---------- */
function shopFits(p) {
  if (!areaOn('money') || mHid() || !(p > 0)) return ''; const s = safe(); if (!s || !s.pay) return '';
  const then = Math.floor((s.bal + s.today - s.bills - s.buys - p) / s.days), short = then < 0;
  return `<p class="shfit ${short ? 'no' : p <= s.left ? 'ok' : 'mid'}">${short ? T2(`That’s more than you have until ${shortDay(s.pay)}, after payments.`, `Это больше, чем останется до ${shortDay(s.pay)} после платежей.`)
    : p <= s.left ? T2(`Fits today’s ${gbp(s.left)}.`, `Укладывается в сегодняшние ${gbp(s.left)}.`) : T2(`More than today’s ${gbp(Math.max(0, s.left))}, but it fits: ${gbp(then)} a day until ${shortDay(s.pay)}.`, `Больше сегодняшних ${gbp(Math.max(0, s.left))}, но хватает: по ${gbp(then)} в день до ${shortDay(s.pay)}.`)}</p>`;
}
