/* =====================================================================================================
   LIFE: Money, Shopping, Gym and Sleep, plus sharing things into Dingus from other apps.
   Research behind the design (December 2026):
   - Navigation: a bottom bar should hold 3-5 destinations (Material / Android guidance), so the four new areas
     share one "Life" tab, a hub with a live tile for each, instead of turning five tabs into nine.
   - Money: one "safe to spend" number, like PocketGuard's "In My Pocket": what's in the bank, minus the bills due
     before money next comes in, spread over the days until then. People want real-time feedback while spending
     (CFPB), and typing each spend in by hand keeps the "pain of paying" that card payments take away.
     English student loans arrive at the start of each term, so it counts down to the next payment, not a month end.
   - Subscriptions: a manual list (like Bobby) with monthly and yearly totals, free-trial end dates and alerts on Today.
     Payments are added to spending automatically on their date, so the balance stays right.
   - Shopping: items sorted into supermarket aisles automatically (Bring!, AnyList), "buy again" from what you've
     bought before, ticked items drop into the trolley, and the shop's total goes straight into Money.
   - Gym: last time's weights and reps beside every set, one tap to log a set, a rest timer that starts itself
     (Hevy, Strong), personal bests by estimated one-rep max (Epley: weight x (1 + reps/30)). Default rest is
     3 minutes for big lifts and 60-90 s for small ones: longer rests built more strength and muscle (Schoenfeld 2016).
   - Sleep: a fixed wake time and a bedtime worked back from it, an hour of wind-down (NHS advice), sleep sounds that
     fade out on a timer, and breathing: 5 minutes of cyclic sighing lifted mood more than mindfulness
     (Balban et al., Cell Reports Medicine 2023), plus box and 4-7-8 breathing.
   Data, all under data/users/<uid>/ (nothing here is shared with anyone):
     money                  { bal:{p,d,at}, pay:{d,p}, subs:{id:{n,p,cyc,day,next,trial,c,at}}, learn:{word:category} }
     (once Money is encrypted, both hold "e" instead: see lock.js)
     money/months/<YYYY-MM> { tx:{id:{k:'out'|'in', p:pence, c:category, n:note, d:'YYYY-MM-DD', at:ms, s?:subId}} }
     shop                   { items:{id:{n,q,c,done,at}}, hist:{key:{n,c,k:count,t:ms}}, cat:{key:aisle} }
     gym                    { plans:{id:{n,ex:[{x,sets,rest}],at,last}}, custom:{id:{n,g,k,rest}}, live:{workout in progress}|null }
     gym/months/<YYYY-MM>   { w:{id:{n,s,e,ex:[{x,sets:[{w,r}]}],v,pr}} }
   Writes merge into these documents, so the phone and laptop adding things at the same time never overwrite each
   other. A deleted entry is written as null and skipped when reading.
   ===================================================================================================== */
Object.assign(S, { life: null, money: null, mtx: {}, mtxLoaded: false, shop: null, gym: null, gwk: {}, glive: null, gliveAt: 0,
  ssnd: null, lsh: null, lpick: null, lplan: null, mshow: 20, night: false, br: null });
const LS = { money: null, months: null, shop: null, gym: null, gmonths: null };
const LCOL = { money: 'mint', shop: 'peach', gym: 'sky', sleep: 'lav', food: 'sage', phone: 'rose' };
const LP = { // extra icons (24px grid, stroked)
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  cart: 'M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.4-1.1L21 8H6M9 20h.01M17 20h.01',
  bag: 'M6 8h12l-1 12H7zM9 8a3 3 0 0 1 6 0',
  glass: 'M6 3h12l-1.5 7a4.5 4.5 0 0 1-9 0zM12 14.5V20M8 20h8',
  bus: 'M5 4h14v12H5zM5 11h14M8 19v-3M16 19v-3M8 14h.01M16 14h.01',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  rep: 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h16M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4',
  ticket: 'M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM14 6v12',
  dots: 'M6 12h.01M12 12h.01M18 12h.01',
  pound: 'M15 6.5A3.5 3.5 0 0 0 9 9v9M7 13h6M6 18h11',
  plus: 'M12 5v14M5 12h14', rise: 'M4 17l6-6 4 4 6.500-7.500M15 7h5.500v5.500', swap: 'M7 4L3.500 7.500 7 11M3.500 7.500H17M17 13l3.500 3.500L17 20M20.500 16.500H7', minus: 'M5 12h14',
  play: 'M8 5.5v13l10.5-6.5z', stop: 'M7 7h10v10H7z',
  wind: 'M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7',
  more: 'M12 6h.01M12 12h.01M12 18h.01',
  share: 'M12 15V3M7 8l5-5 5 5M5 13v7h14v-7', lock: 'M6 11h12v9H6zM8.5 11V8a3.500 3.500 0 0 1 7 0v3M12 14.500v2.500',
};
const lico = k => `<svg class="i" viewBox="0 0 24 24"><path d="${LP[k] || ICONS[k] || LP.dots}"/></svg>`;
const kept = o => Object.entries(o || {}).filter(([, v]) => v && typeof v === 'object');
function deep(a, b) {
  const o = Object.assign({}, a);
  for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? deep(o[k], b[k]) : b[k];
  return o;
}
function mergeTo(ref, key, part) { // write just the changed part; works offline
  if (!ref) return;
  const p = clone(part);
  queue(key, () => ref.merge ? ref.merge(p) : ref.get().then(s => ref.set(deep(s.exists ? s.data() : {}, p))));
}
const ymOf = d => d.slice(0, 7);
const LIFE_SHEETS = new Set(['spend', 'msetup', 'sub', 'item', 'shopdone', 'plan', 'expick', 'exm', 'gdone', 'wview', 'sleepset', 'breathe', 'shared', 'stmt']);

/* ---------- connecting ---------- */
function lifeConnect(db, uid) {
  try {
    LS.money = db.doc('data/users/' + uid + '/money'); LS.months = LS.money.collection('months');
    LS.shop = db.doc('data/users/' + uid + '/shop');
    LS.gym = db.doc('data/users/' + uid + '/gym'); LS.gmonths = LS.gym.collection('months');
  } catch (_) { return; }
  const redraw = () => { if (S.view === 'life' || S.view === 'day' || S.view === 'home') scheduleRender(); };
  VL.keys = keysLoad(); // Money may be encrypted: lock.js opens it and fills S.money and S.mtx
  listen(LS.money, s => { VL.kept = !!(s.metadata && s.metadata.fromCache); if (!notHere(s)) vlTake(s.data() || {}, null); });
  listen(LS.months, s => { if (notHere(s)) return; const m = {}; for (const d of s.docs) m[d.id] = d.data() || {}; vlTake(null, m); });
  listen(LS.shop, s => { if (notHere(s)) return; const x = s.data() || {}; S.shop = { items: x.items || {}, hist: x.hist || {}, cat: x.cat || {}, cards: x.cards || {}, usual: x.usual || {} }; redraw(); });
  listen(LS.gym, s => {
    if (notHere(s)) return;
    const x = s.data() || {}, R = gOpen(x.live), Lc = S.glive, off = x.gone;
    S.gym = { plans: x.plans || {}, custom: x.custom || {} };
    if (R && Lc && Lc.id === R.id) { // the same workout on two devices: every set by itself, and what's typed here but not saved yet stays
      const mine = GSENT && GSENT.id === R.id ? gDiff(GSENT, Lc) : null, N = mine ? gOpen(Object.assign({}, R, mine)) : R; GSENT = clone(R); if (canon(N) !== canon(Lc)) S.glive = N;
    } else if (!R && Lc && off && off.id === Lc.id && (Lc.u || 0) > (off.u || 0)) { GSENT = null; saveLive(); } // thrown away on the other device, which didn't know you were still doing it here
    else if (Date.now() - S.gliveAt > 4000) { S.glive = R; GSENT = R && clone(R); } // started or finished on the other device (our own recent edits win)
    redraw();
  });
  listen(LS.gmonths, s => { if (notHere(s)) return; const m = {}; for (const d of s.docs) { const x = d.data(); m[d.id] = (x && x.w) || {}; } S.gwk = m; redraw(); });
}

/* ---------- navigation ---------- */
function lifeGo(sub, quiet) {
  if (sub === 'insights' || sub === 'year') { S.rvt = sub === 'year' ? 'year' : 'patterns'; sub = 'review'; }
  S.view = 'life'; S.life = sub || null; S.night = false;
  render(); if (sub === 'money' && !quiet && VL.pref === 'n' && mLocked()) mUnlock(); // on the phone, asked for straight away
  const lv = $('#main .lv'); if (lv) lv.scrollTop = 0;
}
function lifeHead() {
  const L = S.life;
  if (L === 'money' && mHid()) return { h1: 'Money', sub: mHead() };
  if (L === 'money') { const sf = safe(); return { h1: 'Money', sub: sf && sf.pay ? (sf.left >= 0 ? gbp(sf.left) + T2(' left today', ' осталось сегодня') : gbp(-sf.left) + T2(' over today', ' сверх нормы сегодня')) : 'Spending and subscriptions' }; }
  if (L === 'shop') { const n = shopItems().filter(i => !i.done).length; return { h1: 'Shopping', sub: n ? plural(n, 'thing') + ' to buy' : 'Shopping list' }; }
  if (L === 'gym') return { h1: 'Gym', sub: S.glive ? 'Workout in progress' : gymWeekText() };
  if (L === 'sleep') { const t = sleepTimes(), nx = nextAlarm(); return { h1: 'Sleep', sub: nx ? 'Alarm ' + hhmm(nx.at) + ' · ' + untilText(nx.at) : 'Lights out ' + V.fromMin(t.lo) + ' · up ' + V.fromMin(t.w) }; }
  if (L === 'review') return { h1: 'Review', sub: S.rvt === 'year' ? 'Every day of the year as a square' : S.rvt === 'patterns' ? 'What tends to go together' : 'This week so far' };
  if (L === 'pet') return { h1: 'Companion', sub: 'Grows with everything you do' };
  if (L === 'food') return foodHead();
  if (L === 'phone') return phoneHead();
  return { h1: 'Life', sub: 'Your areas, insights and companion' };
}
function lifePlaceholder() {
  if (S.view !== 'life') return null;
  if (S.life === 'money') return isWide() ? 'Log spending… e.g. £4.50 meal deal, or +£20 from mum' : 'e.g. £4.50 lunch';
  if (S.life === 'shop') return isWide() ? 'Add to the list… e.g. milk, 2 bread, eggs' : 'Add milk, eggs…';
  return null;
}
function lifeHTML() {
  const body = S.life === 'review' ? reviewPageHTML() : S.life === 'pet' ? petHTML() : S.life === 'money' ? moneyHTML() : S.life === 'shop' ? shopHTML() : S.life === 'gym' ? gymHTML() : S.life === 'sleep' ? sleepHome() : S.life === 'food' ? foodHTML() : S.life === 'phone' ? phoneHTML() : hubHTML();
  const pic = S.life === 'sleep' ? svScene(svSleep) : S.life === 'money' && !mHid() ? svScene(svMoney) : '';
  return `<section class="lv lv-${S.life || 'hub'}${pic ? ' has-sv' : ''}" data-keep>${pic}<div class="lx">${body}</div></section>`;
}
function areaTile(k, cls = '') { // a live tile for one area, used on the Life hub and on Home
  const tile = (icon, big, label, sub, extra = '') => `<button class="${cls ? cls + ' ' : ''}ht" data-act="life-go" data-v="${k}" style="${tone(COLORS[LCOL[k]])}">` +
    `<span class="ht-h"><span class="cap">${lico(icon)}</span><b>${{ money: 'Money', shop: 'Shopping', gym: 'Gym', sleep: 'Sleep', food: 'Food', phone: 'Phone time' }[k]}</b>${extra}</span>` +
    `<span class="ht-n num">${big}</span><span class="ht-l">${label}</span><span class="ht-s">${sub}</span></button>`;
  if (k === 'food' || k === 'phone') return (k === 'food' ? foodTile : phoneTile)(tile);
  if (k === 'money' && mHid()) return tile('lock', '£•••', mHead(), vlMiss() ? T2('Tap to type it', 'Нажми, чтобы ввести') : T2('Tap to open', 'Нажми, чтобы открыть'));
  if (k === 'money') { const sf = safe(), wk = weekSpent();
    return sf && sf.pay ? tile('pound', gbp(Math.abs(sf.left), true), sf.left >= 0 ? 'left to spend today' : T2('over today, tomorrow adjusts', 'сверх нормы, завтра пересчёт'), esc(gbp(sf.perDay, true) + ' a day until ' + shortDay(sf.pay)))
      : tile('pound', gbp(wk, true), 'spent this week', S.money && S.money.bal ? 'Add your payday for a daily budget' : 'Set up your balance for a daily budget'); }
  if (k === 'shop') { const todo = shopItems().filter(i => !i.done); return tile('cart', todo.length, todo.length === 1 ? 'thing to buy' : 'things to buy', todo.length ? esc(todo.slice(0, 3).map(i => i.n).join(', ') + (todo.length > 3 ? '…' : '')) : 'Your list is empty'); }
  if (k === 'gym') { const G = S.glive, last = workouts()[0];
    return G ? tile('gym', `<span id="hub-gel">${mmss(Date.now() - G.s)}</span>`, 'workout in progress', esc(G.n || 'Workout'), '<i class="ht-live"></i>')
      : tile('gym', gymWeek().n, gymWeek().n === 1 ? 'workout this week' : 'workouts this week', last ? esc((last.n || 'Workout') + ' · ' + shortDay(V.ymd(new Date(last.s)))) : 'No workouts logged yet'); }
  const T = sleepTileData();
  return S.ssnd ? tile('rest', soundLabel(S.ssnd.kind), S.ssnd.end ? 'fading out in ' + Math.max(1, Math.ceil((S.ssnd.end - Date.now()) / 60000)) + ' min' : 'playing', 'Tap to stop or change', '<i class="ht-live"></i>')
    : tile('rest', T.big, T.label, esc(T.sub));
}
function hubHTML() {
  const on = AREAS.map(a => a[0]).filter(areaOn), A = areaOn('money') && !mHid() ? subAlerts() : [];
  let h = on.length ? '<div class="hub">' + on.map(k => areaTile(k)).join('') + '</div>' : '';
  if (A.length) h += `<div class="card"><h2 class="ch">Payments coming up</h2>${A.map(x => subRow(x.s)).join('')}</div>`;
  return h + hubMore();
}

/* =====================================================================================================
   MONEY
   ===================================================================================================== */
const MCAT = [
  ['groc', 'Groceries', 'mint', 'cart', 'tesco aldi lidl sainsbury sainsburys asda morrisons coop co-op waitrose iceland groceries grocery supermarket food milk bread bigshop'],
  ['eat', 'Eating out', 'peach', 'food', 'mealdeal lunch coffee costa starbucks pret greggs mcdonalds maccies kfc nandos subway pizza takeaway deliveroo ubereats justeat dominos burger cafe breakfast dinner brunch snack snacks chippy kebab sushi wagamama'],
  ['out', 'Going out', 'lav', 'glass', 'pub club drinks drink bar pint pints nightout su cocktails'],
  ['trans', 'Transport', 'sky', 'bus', 'bus train uber taxi bolt trainline rail railcard fuel petrol parking tube oyster flight coach'],
  ['shop', 'Shopping', 'butter', 'bag', 'amazon asos primark clothes shoes jeans zara hm ebay vinted argos ikea jacket hoodie trainers'],
  ['bills', 'Bills and rent', 'rose', 'bolt', 'rent bill bills phone energy electric electricity gas water wifi internet broadband insurance council licence'],
  ['subs', 'Subscriptions', 'peri', 'rep', 'netflix spotify disney prime icloud youtube chatgpt claude subscription membership'],
  ['fun', 'Fun', 'butter', 'ticket', 'cinema game games steam playstation xbox concert gig festival hobby gift present book books'],
  ['health', 'Health', 'sage', 'health', 'gym boots pharmacy superdrug dentist doctor prescription vitamins protein creatine haircut barber skincare physio'],
  ['other', 'Other', 'lav', 'dots', ''],
].map(([k, n, c, i, w]) => ({ k, n, c, i, w: new Set(w.split(' ').filter(Boolean)) }));
const RU_MCAT = { // Russian notes, e.g. "обед 5.50", "такси 12"
  groc: 'продукт магазин супермаркет теско алди лидл',
  eat: 'обед ужин завтрак кофе кафе ресторан пицц шаурм бургер суши доставк перекус ланч',
  out: 'бар паб клуб выпивк коктейл тусовк',
  trans: 'автобус поезд электричк такси метро бензин парковк проезд самолет билет транспорт',
  shop: 'одежд обувь кроссовк куртк джинс футболк',
  bills: 'аренд квартир счет счета коммуналк свет газ электричеств интернет телефон связь страховк',
  subs: 'подписк',
  fun: 'кино игр концерт подар книг развлечен',
  health: 'аптек лекарств врач стоматолог витамин протеин спортзал зал стрижк парикмахер',
};
MCAT.forEach(c => { c.r = ruSet(RU_MCAT[c.k] || ''); });
const MIN = { k: 'in', n: 'Money in', c: 'mint', i: 'pound' };
const mcat = k => k === 'in' ? MIN : MCAT.find(c => c.k === k) || MCAT[MCAT.length - 1];
const noteWords = s => yo(s).replace(/[&']/g, '').split(/[^a-zа-я0-9-]+/).filter(Boolean);
function guessCat(note) {
  const w = noteWords(note), L = (S.money && S.money.learn) || {};
  for (const x of w) if (L[x] && MCAT.some(c => c.k === L[x])) return L[x];
  const pairs = w.slice(0, -1).map((x, i) => x + w[i + 1]); // "meal deal" → mealdeal
  for (const x of pairs.concat(w)) { const c = MCAT.find(c => c.w.has(x) || (cyr(x) && c.r && ruHit(c.r, x))); if (c) return c.k; }
  return 'other';
}
function pence(v) {
  let s0 = String(v ?? '').trim(); if (/^[-+]?£?\s*\d+,\d{1,2}$/.test(s0)) s0 = s0.replace(',', '.');
  const s = s0.replace(/[£,\s]/g, ''), neg = s.startsWith('-'), m = s.replace(/^[-+]/, '').match(/^(\d{1,7})(?:\.(\d{0,2}))?$/);
  if (!m) return null;
  const p = +m[1] * 100 + (m[2] ? +(m[2] + '0').slice(0, 2) : 0);
  return neg ? -p : p;
}
const gbp = (p, short) => mHid() ? '£•••' : gbpX(p, short); // hidden while Money is locked, wherever it's shown
function gbpX(p, short) { // for amounts that aren't part of Money, like prices on the shopping list, or that you've just typed
  const v = Math.abs(p || 0) / 100;
  const s = short && (v >= 100 || Number.isInteger(v)) ? Math.round(v).toLocaleString('en-GB') : v.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (p < 0 ? '−' : '') + '£' + s;
}
const M = () => S.money || { bal: null, pay: null, subs: {}, learn: {} };
function allTx() {
  const out = [];
  for (const m in S.mtx) for (const [id, t] of kept(S.mtx[m])) if (t.d && t.p) out.push(Object.assign({}, t, { id, m }));
  return out.sort((a, b) => b.d.localeCompare(a.d) || (b.at || 0) - (a.at || 0));
}
function saveMoney(part) { if (vlStop()) return; S.money = deep(M(), part); moneyPut(part); scheduleRender(); }
function putTx(id, t) {
  if (vlStop()) return;
  const m = ymOf(t.d); S.mtx[m] = Object.assign({}, S.mtx[m], { [id]: t });
  txPut(m, { [id]: t }); scheduleRender();
}
function txMove(L) { // [[month, id, payment or null], …]: moving a payment to another month is one save, so it can't end up in both or in neither
  if (vlStop()) return; const by = {};
  for (const [m, id, t] of L) { (by[m] = by[m] || {})[id] = t; S.mtx[m] = Object.assign({}, S.mtx[m], { [id]: t }); }
  if (LS.months) vlPutAll(Object.entries(by).map(([m, tx]) => [LS.months.doc(m), 'mt' + m, { tx }, txCells(m, tx)])); scheduleRender();
}
function dropTx(id, m) {
  if (vlStop()) return;
  S.mtx[m] = Object.assign({}, S.mtx[m], { [id]: null });
  txPut(m, { [id]: null }); scheduleRender();
}
// A spend counts against the balance if it happened after the balance was typed in (earlier ones are already in it)
const counts = (t, b) => !b || t.d > b.d || (t.d === b.d && (t.at || 0) > (b.at || 0));
function balanceNow() {
  const b = M().bal; if (!b) return null;
  let p = b.p; for (const t of allTx()) if (counts(t, b)) p += t.k === 'in' ? t.p : -t.p;
  for (const x of billsWaiting()) if (counts({ d: x.d, at: Date.now() }, b)) p -= x.s.p;
  return p;
}
function safe() {
  const m = M(); if (!m.bal) return null;
  const td = todayStr(), bal = balanceNow();
  const today = allTx().filter(t => t.d === td && t.k === 'out' && !t.pb).reduce((a, t) => a + t.p, 0) + billsWaiting().reduce((a, x) => a + (x.d === td ? x.s.p : 0), 0);
  const pay = m.pay && m.pay.d > td ? m.pay.d : null;
  if (!pay) return { bal, today, pay: null, buys: 0 };
  const days = Math.max(1, dayDiff(td, pay)), bills = subsDue(V.addDays(td, 1), pay).reduce((a, x) => a + x.s.p, 0), buys = buysDue(pay); // planned buys (afford.js) come off as if they were bills
  const perDay = Math.floor((bal + today - bills - buys) / days); // this morning's money, less bills, spread over the days left
  return { bal, today, pay, days, bills, buys, perDay, left: perDay - today };
}
function weekSpent(from = V.mondayOf(todayStr())) { return allTx().filter(t => t.k === 'out' && t.d >= from && t.d <= todayStr()).reduce((a, t) => a + t.p, 0); }
// Subscriptions: next payment date moves on by its cycle; monthly ones keep their day of the month (31st → 28th/29th/30th)
const CYC = { w: ['Weekly', 'a week', 52 / 12], m: ['Monthly', 'a month', 1], q: ['Every 3 months', 'every 3 months', 1 / 3], y: ['Yearly', 'a year', 1 / 12] };
function addMonths(d, n, day) {
  let [y, m] = d.split('-').map(Number); m += n; while (m > 12) { m -= 12; y++; }
  const last = new Date(y, m, 0).getDate();
  return y + '-' + V.pad(m) + '-' + V.pad(Math.min(day || +d.slice(8), last));
}
const nextCycle = (d, s) => s.cyc === 'w' ? V.addDays(d, 7) : addMonths(d, s.cyc === 'y' ? 12 : s.cyc === 'q' ? 3 : 1, s.day);
const subList = () => kept(M().subs).map(([id, s]) => Object.assign({}, s, { id })).filter(s => s.next && s.p).sort((a, b) => a.next.localeCompare(b.next));
const perMonth = s => Math.round(s.p * CYC[s.cyc || 'm'][2]);
function subsDue(from, to) { // payments falling between two dates (to not included)
  const out = [];
  for (const s of subList()) { let d = s.next, n = 0; while (d < to && n++ < 60) { if (d >= from) out.push({ s, d }); d = nextCycle(d, s); } }
  return out.sort((a, b) => a.d.localeCompare(b.d));
}
function subAlerts() {
  const td = todayStr();
  return subList().map(s => ({ s, n: dayDiff(td, s.next) })).filter(x => x.n >= 0 && x.n <= Math.max(0, bWarn(x.s)));
}
// On each day: payments due today or missed while the app was closed go into spending; money due in arrives.
// The copy kept on this device can be days old, and your other device may have moved the payday or changed a bill since. So the database is
// asked first, and nothing is written unless this device has exactly what's there. If it hasn't, the newer copy is on its way and brings us back here
function moneyCatchUp() {
  if (!S.money || !S.mtxLoaded || !LS.money || VL.kept || VL.asking) return;
  const td = todayStr(), pay = M().pay; if (!(pay && pay.d <= td && pay.p) && !subList().some(s => s.next <= td)) return;
  if (!store.db || !store.db.atomic) return moneyArrive();
  const from = VL.from, again = () => { VL.asking = false; if (VL.from !== from) moneyCatchUp(); };
  VL.asking = true;
  store.db.atomic(t => t.get('data/users/' + store.uid + '/money')).then(x => {
    if (VL.from === from && canon(x || {}) === canon(from)) { VL.tries = 0; moneyArrive(); } again();
  }).catch(() => { again(); if (VL.tries++ < 5) setTimeout(moneyCatchUp, 20000); }); // no connection after all
}
function billsWaiting() { // due by now but not in your spending yet: offline, or the database hasn't answered. They count straight away
  const td = todayStr(), out = []; if (!S.mtxLoaded) return out;
  for (const s of subList()) for (let d = s.next, k = 0; d <= td && k++ < 24; d = nextCycle(d, s)) if (!(S.mtx[ymOf(d)] || {})['s' + s.id + d.replace(/-/g, '')]) out.push({ s, d });
  return out;
}
function moneyArrive() {
  const td = todayStr(), subs = {}, now = Date.now(); let n = 0;
  for (const s of subList()) {
    let d = s.next, k = 0;
    while (d <= td && k++ < 24) {
      const id = 's' + s.id + d.replace(/-/g, ''), m = ymOf(d);
      if (!(S.mtx[m] && S.mtx[m][id])) { putTx(id, { k: 'out', p: s.p, c: s.c || 'subs', n: s.n, d, at: now, s: s.id }); n++; }
      d = nextCycle(d, s);
    }
    if (d !== s.next) subs[s.id] = { next: d, trial: false };
  }
  if (Object.keys(subs).length) saveMoney({ subs });
  const pay = M().pay;
  if (pay && pay.d <= td && pay.p) {
    const id = 'p' + pay.d.replace(/-/g, ''), m = ymOf(pay.d);
    if (!(S.mtx[m] && S.mtx[m][id])) putTx(id, { k: 'in', p: pay.p, c: 'in', n: 'Money in', d: pay.d, at: now });
    saveMoney({ pay: null });
    setTimeout(() => toast(gbp(pay.p) + ' arrived. When does the next payment come in?', () => openMoneySetup(), 'Add date'), 1200);
  }
  if (n) setTimeout(() => toast(n === 1 ? 'A subscription payment was added to your spending.' : n + ' subscription payments were added to your spending.'), 900);
}
function moneyHTML() {
  if (mHid()) return lockPage();
  const m = M(), sf = safe(), td = todayStr();
  let h = '';
  if (!S.money) h += '<div class="card"><p class="muted ldrow">' + LOADER + 'Loading…</p></div>';
  else if (!m.bal) h += `<div class="card mhero setup"><h2 class="ch">See what's safe to spend</h2><p>Tell Dingus how much is in your account and when money next comes in (like your next student loan payment). It takes off your subscriptions and works out how much you can spend each day until then.</p>` +
    `<div class="row2"><button class="btn pri" data-act="m-setup">Set it up</button><button class="btn" data-act="m-new">Just log spending</button></div></div>`;
  else if (!sf.pay) h += `<div class="card mhero"><span class="mh-l">In your account</span><b class="mh-n num">${gbp(sf.bal)}</b>` +
    `<p>${m.pay && m.pay.d <= td ? 'Did your money arrive? Update your balance and add the next payment date.' : 'Add when money next comes in, and Dingus will show how much you can spend each day until then.'}</p>` +
    `<div class="row2"><button class="btn pri" data-act="m-setup">Add next payment</button><button class="btn" data-act="m-new">Log spending</button></div></div>`;
  else {
    const over = sf.left < 0, short = sf.perDay < 0;
    h += short ? `<div class="card mhero over"><span class="mh-l">${T2(`Short before ${shortDay(sf.pay)} by`, `До ${rvDay(sf.pay)} не хватает`)}</span><b class="mh-n num">${gbp(sf.bills + sf.buys - sf.bal)}</b><p>${T2('Your payments before money comes in add up to more than you have. Spend only what you must, and check your balance is right.', 'Платежей до поступления больше, чем денег на счёте. Трать только на необходимое и проверь, верно ли указан остаток.')}</p>`
      : `<div class="card mhero${over ? ' over' : ''}"><span class="mh-l">${over ? 'Over today’s amount by' : 'Left to spend today'}</span><b class="mh-n num">${gbp(Math.abs(sf.left))}</b>` +
      `<p>${gbp(sf.perDay)} a day for ${plural(sf.days, 'day')}, until money comes in on ${shortDay(sf.pay)}.${over ? ' <span>' + T2('Tomorrow’s amount adjusts.', 'Сумма на завтра пересчитается.') + '</span>' : ''}</p>`;
    h += 
      `<div class="mh-f"><span>${gbp(sf.bal)} in the bank${sf.bills ? ' · ' + gbp(sf.bills) + ' of payments before then' : ''}</span><button class="lnk" data-act="m-setup">Update</button></div>` + (sf.buys ? `<p class="mh-b">${T2(`${gbp(sf.buys)} set aside for what you plan to buy`, `${gbp(sf.buys)} отложено на покупки`)}</p>` : '') +
      `<div class="row2"><button class="btn pri" data-act="m-new">Log spending</button><button class="btn" data-act="m-new" data-v="in">Money in</button></div></div>`;
  }
  h = capsCard() + h + lockCard() + riverCard() + '<div class="mcols"><div>' + affordCard() + moneyWeek(sf) + billTaskCard() + riseCard() + subSpotCard() + subsCard() + goalsCard() + '</div><div>' + catCard() + recentCard() + '</div></div>' + lockLink();
  return h;
}
function moneyWeek(sf) {
  const td = todayStr(), mon = V.mondayOf(td), tx = allTx().filter(t => t.k === 'out' && t.d >= mon && t.d <= V.addDays(mon, 6));
  const by = {}; for (const t of tx) by[t.d] = (by[t.d] || 0) + t.p;
  const max = Math.max(1, ...Object.values(by), sf && sf.pay && sf.perDay > 0 ? sf.perDay : 0), tot = tx.reduce((a, t) => a + t.p, 0);
  let b = '';
  for (let i = 0; i < 7; i++) {
    const d = V.addDays(mon, i), v = by[d] || 0;
    b += `<div class="fwd${d === td ? ' td' : ''}${d > td ? ' fut' : ''}" title="${V.fmtDay(d)}: ${gbp(v)}"><em class="num">${v ? gbp(v, true) : ''}</em><i style="height:${Math.max(3, Math.round(v / max * 76))}px"></i><span>${V.DAY_SHORT[i + 1].slice(0, 1)}</span></div>`;
  }
  const line = sf && sf.pay && sf.perDay > 0 ? `<div class="mline" style="bottom:${21 + Math.round(sf.perDay / max * 76)}px"><span>${gbp(sf.perDay, true)} a day</span></div>` : '';
  return `<div class="card"><h2 class="ch">This week <span class="cn num">${gbp(tot)}</span></h2><div class="mweek">${line}<div class="fw-b">${b}</div></div></div>`;
}
function catCard() {
  const td = todayStr(), m = ymOf(td), by = {};
  for (const t of allTx()) if (t.k === 'out' && ymOf(t.d) === m) by[t.c] = (by[t.c] || 0) + t.p;
  const rows = Object.entries(by).sort((a, b) => b[1] - a[1]), max = rows.length ? rows[0][1] : 1, tot = rows.reduce((a, r) => a + r[1], 0);
  const mn = V.MONTH_LONG[+m.slice(5) - 1];
  if (!rows.length) return `<div class="card"><h2 class="ch">${mn}</h2><p class="muted">Nothing spent yet this month.</p></div>`;
  return `<div class="card"><h2 class="ch">${mn} <span class="cn num">${gbp(tot)}</span></h2><div class="mcat">` + rows.map(([k, v]) => {
    const c = mcat(k);
    return `<div class="mc-r" style="${tone(COLORS[c.c])}"><span class="cap">${lico(c.i)}</span><span class="mc-t"><span class="mc-n"><b>${c.n}</b><span class="num">${gbp(v)}</span></span><i class="mc-bar"><i style="width:${Math.max(2, Math.round(v / max * 100))}%"></i></i></span></div>`;
  }).join('') + '</div></div>';
}
function txRow(t) {
  const c = mcat(t.c);
  return `<button class="mrow" data-act="m-edit" data-tid="${esc(t.id)}" data-m="${esc(t.m)}" style="${tone(COLORS[c.c])}"><span class="cap">${lico(c.i)}</span>` +
    `<span class="rt">${t.n ? `<b translate="no">${esc(t.n)}</b>` : `<b>${esc(c.n)}</b>`}<small>${t.s ? 'Subscription' : c.n}</small></span><span class="amt num${t.k === 'in' ? ' in' : ''}">${t.k === 'in' ? '+' : ''}${gbp(t.p)}</span></button>`;
}
function recentCard() {
  const all = allTx(), td = todayStr(), L = all.slice(0, S.mshow);
  if (!all.length) return '<div class="card"><h2 class="ch">Recent</h2><p class="muted">Nothing logged yet. Type something like <b>£4.50 meal deal</b> in the box at the bottom, or tap Log spending.</p>' + stBtn(' wide') + '</div>';
  let h = '<div class="card"><h2 class="ch">Recent</h2>', last = '';
  for (const t of L) {
    if (t.d !== last) { last = t.d; const dd = t.d === td ? 'Today' : t.d === V.addDays(td, -1) ? 'Yesterday' : V.fmtDay(t.d); const sum = all.filter(x => x.d === t.d && x.k === 'out').reduce((a, x) => a + x.p, 0); h += `<h3 class="mday">${dd}<span class="num">${sum ? gbp(sum) : ''}</span></h3>`; }
    h += txRow(t);
  }
  if (all.length > L.length) h += '<button class="btn wide" data-act="m-more">Show more</button>';
  return h + stBtn(' wide') + '</div>';
}
function subRow(s) {
  const n = dayDiff(todayStr(), s.next);
  const when = s.trial ? `Free trial ends ${n === 0 ? 'today' : n === 1 ? 'tomorrow' : shortDay(s.next)}, then ${gbp(s.p)} ${CYC[s.cyc || 'm'][1]}` : (n === 0 ? 'Payment today' : n === 1 ? 'Renews tomorrow' : 'Renews ' + shortDay(s.next));
  const own = bOwn(s) && !s.trial ? ` · <span class="num">${bOwn(s)}</span>` : '';
  return `<button class="mrow" data-act="sub-edit" data-sid="${esc(s.id)}" style="${tone(COLORS.peri)}"><span class="cap">${lico('rep')}</span>` +
    `<span class="rt"><b translate="no">${esc(s.n)}</b><small class="${s.trial || n <= 1 ? 'soon' : ''}">${when}${own}</small></span><span class="amt num">${gbp(s.p)}<small>${CYC[s.cyc || 'm'][1]}</small></span></button>`;
}
function subsCard() {
  const L = subList(), mo = L.reduce((a, s) => a + perMonth(s), 0);
  return `<div class="card"><h2 class="ch">Subscriptions${L.length ? ` <span class="cn num">${gbp(mo)} a month · ${gbp(mo * 12, true)} a year</span>` : ''}</h2>` +
    (L.length ? L.map(subRow).join('') : '<p class="muted">Add Spotify, Netflix, your phone contract and any free trials. Dingus adds each payment to your spending on its date, and warns you on Today the day before, or 3 days before a free trial ends.</p>') +
    '<button class="btn wide" data-act="sub-new">' + lico('plus') + 'Add a subscription</button></div>';
}
/* sheets: log spending, balance and payday, subscription */
function openSpend(t, k) {
  const td = todayStr();
  S.lsh = t ? { id: t.id, m: t.m, k: t.k, amt: (t.p / 100).toFixed(2).replace(/\.00$/, ''), note: t.n || '', c: t.k === 'in' ? null : t.c, d: t.d, s: t.s }
    : { k: k || 'out', amt: '', note: '', c: null, d: td };
  openSheet('spend');
  if (!t) setTimeout(() => { const el = $('#m-amt'); if (el) el.focus(); }, 80);
}
const catChips = cur => MCAT.map(c => `<button data-act="m-cat" data-v="${c.k}" aria-pressed="${c.k === cur}" style="${tone(COLORS[c.c])}">${lico(c.i)}${c.n}</button>`).join('');
function dayChips(act, cur) {
  const td = todayStr(), y = V.addDays(td, -1);
  return `<button data-act="${act}" data-v="${td}" aria-pressed="${cur === td}">Today</button><button data-act="${act}" data-v="${y}" aria-pressed="${cur === y}">Yesterday</button>`;
}
function spendHTML() {
  const L = S.lsh, out = L.k === 'out', c = L.c || guessCat(L.note), td = todayStr();
  return `<div class="sh-h"><h2>${L.id ? (out ? 'Edit spending' : 'Edit money in') : out ? 'Log spending' : 'Money in'}</h2>${xBtn}</div>` +
    (L.s ? '<p class="sub">This was added automatically from your subscriptions.</p>' : '') +
    `<div class="seg" role="group" aria-label="Spent or received"><button data-act="m-k" data-v="out" aria-pressed="${out}">Spent</button><button data-act="m-k" data-v="in" aria-pressed="${!out}">Money in</button></div>` +
    (!L.id && out ? usualChips() : '') +
    `<div class="fld"><label for="m-amt">Amount</label><div class="amt-in"><span>£</span><input id="m-amt" class="tin" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.amt)}"></div></div>` +
    `<div class="fld"><label for="m-note">${out ? 'What for' : 'From'}</label><input id="m-note" class="tin tsm" autocomplete="off" maxlength="80" placeholder="${out ? 'e.g. meal deal' : 'e.g. student loan'}" value="${esc(L.note)}"><p class="hint2" id="m-hint"></p></div>` +
    (out ? `<div class="fld"><span class="lb">Category${L.c ? '' : ' <span class="muted">· picked from what you typed</span>'}</span><div class="seg mcats" id="m-cats">${catChips(c)}</div></div>` : '') +
    `<div class="fld"><span class="lb">When</span><div class="seg">${dayChips('m-day', L.d)}${dateBox('m-date', L.d, { max: td, label: 'Pick a date', cls: 'datein' })}</div></div>` +
    `<div class="sh-f">${L.id ? '<button class="btn del" data-act="m-del">Delete</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="m-save">${L.id ? 'Save' : out ? 'Log it' : 'Add it'}</button></div>`;
}
function spendSave() {
  if (vlStop()) return;
  const L = S.lsh, p = pence(L.amt), now = L.id && allTx().find(t => t.id === L.id); if (now) L.m = now.m; // your other device may have moved it to another month
  if (!p || p < 0) { toast('Type an amount, like 4.50'); const el = $('#m-amt'); if (el) el.focus(); return; }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(L.d || '')) L.d = todayStr();
  const c = L.k === 'in' ? 'in' : (L.c || guessCat(L.note)), id = L.id || newId();
  const old = L.id && S.mtx[L.m] && S.mtx[L.m][L.id];
  const t = { k: L.k, p, c, n: cap(L.note.trim()).slice(0, 80), d: L.d, at: old ? old.at : Date.now() };
  if (L.s) t.s = L.s;
  const w0 = old && shWas(); if (w0) for (const [k, f] of [['k', 'k'], ['p', 'amt'], ['c', 'c'], ['n', 'note'], ['d', 'd']]) if (sameAs(w0[f], L[f]) && (k !== 'c' || w0.k === L.k)) t[k] = old[k]; // only what you changed here
  if (old) for (const k of ['rv', 'im', 'rm', 'sp']) if (old[k]) t[k] = old[k]; // still the same line of the statement
  if (old && L.m !== ymOf(t.d)) txMove([[L.m, L.id, null], [ymOf(t.d), id, t]]); else putTx(id, t);
  const w = noteWords(L.note)[0];
  if (L.k === 'out' && L.c && w && L.c !== guessCat(L.note)) saveMoney({ learn: { [w]: L.c } }); // remember "pret" = Eating out
  closeSheet();
  if (!L.id) toast((L.k === 'in' ? 'Added ' : 'Logged ') + gbpX(p) + (L.k === 'in' ? '' : ' · ' + mcat(c).n), () => dropTx(id, ymOf(t.d)));
}
function openMoneySetup() {
  const m = M(), bal = balanceNow();
  S.lsh = { bal: bal != null ? (bal / 100).toFixed(2).replace(/\.00$/, '') : '', payd: m.pay && m.pay.d > todayStr() ? m.pay.d : '', payp: m.pay && m.pay.p ? (m.pay.p / 100).toFixed(2).replace(/\.00$/, '') : '' };
  openSheet('msetup');
}
function msetupHTML() {
  const L = S.lsh, td = todayStr();
  return `<div class="sh-h"><h2>Your money</h2>${xBtn}</div><p class="sub">Only you can see this. Check your banking app for the exact figure.</p>` +
    `<div class="fld"><label for="ms-bal">How much is in your account right now?</label><div class="amt-in"><span>£</span><input id="ms-bal" class="tin" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.bal)}"></div></div>` +
    `<div class="fld"><label for="ms-payd">When does money next come in?</label>${dateBox('ms-payd', L.payd, { min: V.addDays(td, 1), label: 'When does money next come in?' })}` +
    `<p class="hint2">Student Finance England pays your maintenance loan at the start of each term: late September or early October, January and April. Your exact dates are in your Student Finance account.</p></div>` +
    `<div class="fld"><label for="ms-payp">How much will it be? <span class="muted">Optional</span></label><div class="amt-in"><span>£</span><input id="ms-payp" class="tin tsm" inputmode="decimal" autocomplete="off" placeholder="e.g. 3500" value="${esc(L.payp)}"></div>` +
    `<p class="hint2">If you add it, Dingus adds it to your balance on the day, then asks for the next date.</p></div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="ms-save">Save</button></div>`;
}
function msetupSave() {
  const L = S.lsh, p = pence(L.bal), td = todayStr();
  if (p == null) { toast('Type your balance, like 1234.56'); return; }
  if (L.payd && L.payd <= td) { toast('Pick a date after today for the next payment'); return; }
  const pp = pence(L.payp);
  saveMoney({ bal: { p, d: td, at: Date.now(), im: null, was: null }, pay: L.payd ? { d: L.payd, p: pp && pp > 0 ? pp : null } : null });
  closeSheet(); toast('Saved');
}
const SUBQ = ['Spotify', 'Netflix', 'Amazon Prime', 'Disney+', 'Apple', 'YouTube Premium', 'Phone contract', 'Gym'];
function openSub(s) {
  S.lsh = s ? { id: s.id, n: s.n, amt: ((s.cur && s.cp || s.p) / 100).toFixed(2), cur: s.cur && s.cp ? s.cur : 'GBP', gbp: (s.p / 100).toFixed(2), gbpOwn: true, warn: s.warn, cyc: s.cyc || 'm', next: s.next, trial: !!s.trial }
    : { n: '', amt: '', cur: 'GBP', cyc: 'm', next: '', trial: false };
  openSheet('sub');
  if (!s) setTimeout(() => { const el = $('#sub-n'); if (el) el.focus(); }, 80);
}
function subHTML() {
  const L = S.lsh, td = todayStr();
  return `<div class="sh-h"><h2>${L.id ? 'Subscription' : 'Add a subscription'}</h2>${xBtn}</div>` +
    `<div class="fld"><label for="sub-n">Name</label><input id="sub-n" class="tin tsm" autocomplete="off" maxlength="40" placeholder="e.g. Spotify" value="${esc(L.n)}">` +
    (L.id ? '' : `<div class="chips qchips">${SUBQ.map(n => `<button class="chip" data-act="sub-quick" data-v="${esc(n)}"${/^(Phone|Gym)/.test(n) ? '' : ' translate="no"'}>${esc(n)}</button>`).join('')}</div>`) + '</div>' +
    `<div class="fld"><label for="sub-p">Price${L.trial ? ' after the trial' : ''}</label><div class="amt-in"><span>${BCUR[L.cur] || '£'}</span><input id="sub-p" class="tin" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.amt)}">${billCurHTML(L)}</div></div>` + billGbpHTML(L) +
    `<div class="fld"><span class="lb">How often</span><div class="seg">${Object.entries(CYC).map(([k, c]) => `<button data-act="sub-cyc" data-v="${k}" aria-pressed="${L.cyc === k}">${c[0]}</button>`).join('')}</div></div>` +
    `<label class="tog"><input type="checkbox" id="sub-trial"${L.trial ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>It's a free trial</b><small>Dingus warns you before it ends, so you can cancel in time.</small></span></label>` +
    `<div class="fld"><label for="sub-next">${L.trial ? 'Trial ends (first payment)' : 'Next payment'}</label>${dateBox('sub-next', L.next, { min: td, label: L.trial ? 'Trial ends (first payment)' : 'Next payment' })}</div>` + billWarnHTML(L) +
    `<div class="sh-f">${L.id ? '<button class="btn del" data-act="sub-del">Delete</button>' : ''}${billOut(L)}<span class="sp"></span><button class="btn pri" data-act="sub-save">Save</button></div>`;
}
function subSave() {
  const L = S.lsh, cp = pence(L.amt), cur = L.cur && L.cur !== 'GBP' ? L.cur : null, p = cur ? pence(L.gbp) : cp, td = todayStr();
  if (!L.n.trim()) { toast('Give it a name'); return; }
  if (!cp || cp < 0) { toast('Type the price, like 11.99'); return; }
  if (!p || p < 0) { toast(T2('Type about how much that is in pounds', 'Укажи, сколько это примерно в фунтах')); return; }
  if (!L.next || L.next < td) { toast(L.trial ? 'Pick the day the trial ends' : 'Pick the next payment date (today or later)'); return; }
  const id = L.id || newId(), old = L.id && M().subs[L.id];
  const now = { n: L.n.trim(), p, cyc: L.cyc, day: +L.next.slice(8), next: L.next, trial: !!L.trial, c: old && old.c || 'subs', warn: Number.isInteger(L.warn) ? L.warn : null, cur, cp: cur ? cp : null, at: old ? old.at || Date.now() : Date.now() };
  const was = old && shWas(); if (was) for (const [f, k] of [[['n'], ['n']], [['amt', 'cur', 'gbp'], ['p', 'cur', 'cp']], [['cyc'], ['cyc']], [['next'], ['day', 'next']], [['trial'], ['trial']], [['warn'], ['warn']], [[], ['c', 'at']]]) if (f.every(x => sameAs(was[x], L[x]))) for (const x of k) delete now[x]; // only what you changed here
  if (Object.keys(now).length) saveMoney({ subs: { [id]: now } });
  const t0 = L.task && S.tasks.get(L.task); if (t0) removeTask(t0.id); if (L.from) { clearQA(); S.addCtx = null; qaSync(); }
  closeSheet(); moneyCatchUp();
  if (L.id) toast('Saved');
  else toast(T2(L.n.trim() + ' is in Money and in your calendar', L.n.trim() + ': в «Деньгах» и в календаре'), t0 ? () => { saveMoney({ subs: { [id]: null } }); putTask(clone(t0)); } : () => go('day', L.next), t0 ? undefined : T2('Show', 'Показать'));
}

/* =====================================================================================================
   SHOPPING LIST
   ===================================================================================================== */
const AISLES = [ // in the order you walk round a typical UK supermarket
  ['veg', 'Fruit and veg', 'apple banana orange lemon lime grape berry strawberry blueberry raspberry avocado tomato potato onion garlic carrot broccoli spinach lettuce salad cucumber pepper mushroom courgette sweetcorn pea bean ginger chilli herb coriander basil parsley fruit veg vegetable kale cabbage leek celery mango pear melon kiwi'],
  ['bakery', 'Bakery', 'bread loaf bagel wrap tortilla croissant roll pitta naan crumpet muffin cake bun baguette'],
  ['meat', 'Meat and fish', 'chicken beef mince pork bacon ham sausage lamb turkey steak fish salmon tuna cod prawn'],
  ['dairy', 'Dairy and eggs', 'milk egg cheese butter yoghurt yogurt cream halloumi mozzarella cheddar feta skyr'],
  ['frozen', 'Frozen', 'frozen icecream nugget'],
  ['cupboard', 'Cupboard', 'rice pasta noodle cereal oat porridge flour sugar salt oil spice sauce ketchup mayo pesto soup tin chickpea lentil honey jam stock tea coffee granola'],
  ['snacks', 'Snacks', 'crisp chocolate biscuit sweet popcorn nut bar'],
  ['drinks', 'Drinks', 'water juice coke pepsi lemonade squash beer wine cider vodka energy redbull monster'],
  ['house', 'Household', 'foil clingfilm detergent softener cleaner bleach sponge dishwasher battery bulb'],
  ['care', 'Toiletries', 'shampoo conditioner soap toothpaste toothbrush deodorant razor sunscreen moisturiser tissue plaster paracetamol ibuprofen'],
  ['other', 'Other', ''],
].map(([k, n, w]) => ({ k, n, w: new Set(w.split(' ').filter(Boolean)) }));
const RU_AISLE = { // Russian stems for each aisle: картошка, морковь, молоко, хлеб...
  veg: 'картош картоф помидор томат огур лук чеснок морков капуст свекл кабачк баклажан перец перц гриб шампиньон зелен укроп петрушк кинз базилик салат шпинат брокколи цветн кукуруз горошек фасоль стручк имбир авокадо яблок банан апельсин мандарин лимон лайм груш виноград клубник малин черник ягод персик слив абрикос арбуз дын киви манго ананас гранат фрукт овощ редис',
  bakery: 'хлеб батон булк булоч лаваш багет пирог пирож торт круассан лепешк бублик баранк пончик',
  meat: 'мяс куриц курин курятин бедр крыл филе фарш свинин говядин баранин телятин колбас сосиск сардельк ветчин бекон рыб лосос семг форел тунец треск креветк кальмар индейк котлет печенк',
  dairy: 'молок кефир творог сметан сыр йогурт яйц яйк сливк ряженк простокваш сырок масло масла маслом',
  frozen: 'заморож морожен пельмен вареник',
  cupboard: 'рис греч макарон спагетти лапш хлопь овсянк овсян мук сахар соль специ приправ соус кетчуп майонез горчиц суп консерв горох нут чечевиц мед варень джем чай кофе круп перловк пшен манк уксус бульон какао',
  snacks: 'чипс шоколад печен конфет сладост попкорн орех семечк сухарик батончик вафл зефир пастил мармелад',
  drinks: 'вода воды воду сок кола лимонад пиво вино квас водк энергетик газировк напит минералк',
  house: 'фольг пленк порошок стирал чистящ отбеливат губк батарейк лампочк туалетн салфетк мусор средств',
  care: 'шампун кондиционер мыло зубн дезодорант бритв станк солнцезащит крем пластыр парацетамол ибупрофен прокладк тампон гель',
};
AISLES.forEach(a => { a.r = ruSet(RU_AISLE[a.k] || ''); });
const RU_PHRASE = [[/сливочн\S* масл|масл\S* сливочн/, 'dairy'], [/(подсолнечн|оливков|растительн)\S* масл|масл\S* (подсолнечн|оливков|растительн)/, 'cupboard'],
  [/туалетн\S* бумаг|бумажн\S* полотен|мешк\S* для мусора|мусорн\S* пакет|средств\S* для (посуд|мыть|стирк)|стиральн\S* порош|кондиционер\S* для бель/, 'house'],
  [/гел\S* для душа|зубн\S* (паст|щетк)/, 'care'], [/кокосов\S* молок|соев\S* соус|томатн\S* паст/, 'cupboard'], [/рыбн\S* палоч|заморож/, 'frozen'], [/овсян\S* молок|плавлен\S* сыр/, 'dairy'],
  [/сладк\S* картоф|молод\S* картош/, 'veg'], [/мороженое/, 'frozen'], [/кофе/, 'cupboard']];
const PHRASE = { 'peanut butter': 'cupboard', 'ice cream': 'frozen', 'toilet roll': 'house', 'kitchen roll': 'house', 'bin bag': 'house', 'washing up': 'house', 'shower gel': 'care',
  'sweet potato': 'veg', 'coconut milk': 'cupboard', 'soy sauce': 'cupboard', 'tomato puree': 'cupboard', 'chopped tomato': 'cupboard', 'baked bean': 'cupboard', 'hot chocolate': 'cupboard',
  'cream cheese': 'dairy', 'garlic bread': 'frozen', 'fish finger': 'frozen', 'oven chip': 'frozen', 'energy drink': 'drinks', 'protein bar': 'snacks', 'olive oil': 'cupboard' };
const skey = n => String(n || '').toLowerCase().replace(/[.~*/[\]`]/g, ' ').replace(/\s+/g, ' ').trim(); // also safe as a database key
const sing = w => w.replace(/(ies)$/, 'y').replace(/(oes|ses|xes|shes|ches)$/, m => m.slice(0, -2)).replace(/([^s])s$/, '$1');
function aisleFor(name) {
  const k = skey(name), Sh = S.shop || {};
  if (Sh.cat && Sh.cat[k]) return Sh.cat[k];
  const ks = k.split(' ').map(sing).join(' ');
  for (const p in PHRASE) if (ks.includes(p)) return PHRASE[p];
  const ky = yo(ks);
  for (const [re, a] of RU_PHRASE) if (re.test(ky)) return a;
  const w = ky.split(/[^a-zа-я]+/).filter(Boolean);
  if (w.includes('frozen')) return 'frozen';
  const order = cyr(ky) ? w : w.slice().reverse(); // the main word comes first in Russian ("молоко овсяное"), last in English
  for (const x of order) { const a = AISLES.find(a => a.w.has(x) || (cyr(x) && ruHit(a.r, x))); if (a) return a.k; }
  return 'other';
}
const aisle = k => AISLES.find(a => a.k === k) || AISLES[AISLES.length - 1];
const UNIT = /^(g|kg|ml|l|tbsp|tsp|cups?|cloves?|tins?|cans?|packs?|bags?|slices?|pinch|г|гр|кг|мл|л|шт|штук[аи]?|пач[а-я]*|бан[а-я]*|бутыл[а-я]*|упаков[а-я]*)(?![а-яa-z])/i;
function splitItems(text) {
  let parts = String(text || '').split(/\n|,|;/);
  if (parts.length > 1) { const lastP = parts.pop(); parts = parts.concat(lastP.split(/\s+(?:and|и)\s+/i)); }
  return parts.map(x => x.replace(/^[\s•\-*–·▢☐]+|[\s.]+$/g, '').replace(/^(buy|get|pick up|купить|купи|взять|возьми)\s+/i, '')).filter(x => x && x.length < 80 && !/https?:\/\//.test(x)).map(x => {
    let q = 1, n = x, m = n.match(/^(\d{1,2})\s*(?:x|×)?\s+(.+)$/i);
    if (m && !UNIT.test(m[2])) { q = +m[1]; n = m[2]; } else if ((m = n.match(/^(.+?)\s*(?:x|×)\s*(\d{1,2})$/i)) || (m = n.match(/^(.+?)\s+(\d{1,2})\s*(?:шт|штук[аи]?)\.?$/i))) { n = m[1]; q = +m[2]; }
    n = n.trim();
    return n ? { n: cap(n.slice(0, 60)), q: Math.max(1, Math.min(99, q)) } : null;
  }).filter(Boolean).slice(0, 40);
}
const shopItems = () => kept(S.shop && S.shop.items).map(([id, x]) => Object.assign({}, x, { id })).filter(x => x.n).sort((a, b) => (a.at || 0) - (b.at || 0));
function saveShop(part) { S.shop = deep(S.shop || { items: {}, hist: {}, cat: {} }, part); mergeTo(LS.shop, 'shop', part); scheduleRender(); }
function shopAdd(list) {
  const items = shopItems(), part = {}; let added = 0, back = 0;
  for (const it of list) {
    const k = skey(it.n), ex = items.find(x => skey(x.n) === k);
    if (ex) { if (ex.done) { part[ex.id] = { done: false, at: Date.now() }; back++; } continue; }
    const hh = (S.shop && S.shop.hist && S.shop.hist[k]) || {};
    part[newId()] = { n: it.n, q: it.q || 1, c: aisleFor(it.n), done: false, at: Date.now() + added, p: hh.p || null, st: S.shopSt || hh.st || '' };
    added++;
  }
  if (added || back) saveShop({ items: part });
  return added + back;
}
function clearTicked() {
  const done = shopItems().filter(x => x.done), items = {}, hist = {}, H = (S.shop && S.shop.hist) || {};
  for (const x of done) { const k = skey(x.n); items[x.id] = null; hist[k] = { n: x.n, c: x.c, k: ((H[k] && H[k].k) || 0) + 1, t: Date.now(), p: x.p || (H[k] && H[k].p) || null, st: x.st || '', ts: ((H[k] && H[k].ts) || []).slice(-5).concat(Date.now()) }; }
  if (done.length) saveShop({ items, hist });
  // tidy: once lots of deleted items have built up, take out only those, so anything your other device just added stays
  const all = (S.shop && S.shop.items) || {}, dead = Object.keys(all).filter(k => k && !all[k]);
  if (dead.length > 60 && LS.shop) { S.shop.items = Object.fromEntries(kept(all)); queue('shop', () => LS.shop.put(dead.map(k => [['items', k], undefined]))); }
  return done.length;
}
function shopHTML() {
  const fs = S.shopSt || '', items = shopItems().filter(x => !fs || x.st === fs || !x.st), todo = items.filter(x => !x.done), done = items.filter(x => x.done), again = buyAgain2();
  let h = shopTop();
  if (again.length) h += `<div class="again"><span class="lb">Buy again</span><div class="chips">${again.map(([k, x, due]) => `<button class="chip${due ? ' due' : ''}" data-act="sp-again" data-k="${esc(k)}">${lico('plus')}${esc(x.n)}${due ? ' <small>usually about now</small>' : ''}</button>`).join('')}</div></div>`;
  if (!items.length) h += `<div class="card empty-c"><span class="cap big" style="${tone(COLORS.peach)}">${lico('cart')}</span><h2 class="ch">Your list is empty</h2><p>Type what you need in the box below, separated by commas: <b>milk, 2 bread, eggs</b>. Dingus sorts it into supermarket aisles.</p><p class="muted">You can also share a recipe's ingredients to Dingus from your browser to add them all at once.</p></div>`;
  let list = '';
  for (const a of AISLES) {
    const L = todo.filter(x => (x.c || 'other') === a.k); if (!L.length) continue;
    list += `<h3 class="aisle">${a.n}<span class="n">${L.length}</span></h3>${L.map(shopRow).join('')}`;
  }
  if (list) h += `<div class="card slist">${list}</div>`;
  const tro = done.reduce((a, x) => a + (x.p || 0) * (x.q || 1), 0);
  if (done.length) h += `<div class="card slist trolley"><h3 class="aisle">In the trolley<span class="n">${done.length}${tro ? ' · ' + gbpX(tro) : ''}</span><button class="lnk" data-act="sp-clear">${T2('Clear', 'Убрать')}</button></h3>${done.map(shopRow).join('')}</div>` +
    `<div class="sp-f"><button class="btn pri wide" data-act="sp-done">${lico('pound')}Done shopping, log what I spent</button></div>`;
  return h;
}
function shopRow(x) {
  return `<div class="srow${x.done ? ' done' : ''}" data-iid="${esc(x.id)}"><button class="tick" data-act="sp-tick" aria-label="${x.done ? 'Put back on the list' : 'Got it'}" style="${tone(COLORS.peach)}"><i>${I.check}</i></button>` +
    `<button class="st" data-act="sp-edit"><b translate="no">${esc(x.n)}</b>${x.q > 1 ? `<span class="q num">× ${x.q}</span>` : ''}${x.nt || (x.st && !S.shopSt) ? `<small>${esc([x.nt, S.shopSt ? '' : x.st].filter(Boolean).join(' · '))}</small>` : ''}${x.p ? `<span class="pr num">${gbpX(x.p * (x.q || 1))}</span>` : ''}</button></div>`;
}
function itemHTML() {
  const L = S.lsh;
  return `<div class="sh-h"><h2>Item</h2>${xBtn}</div><div class="fld"><label for="it-n">Name</label><input id="it-n" class="tin tsm" maxlength="60" value="${esc(L.n)}"></div>` +
    `<div class="fld"><span class="lb">How many</span><div class="stepper"><button class="ib" data-act="it-q" data-v="-1" aria-label="Fewer"${L.q <= 1 ? ' disabled' : ''}>${lico('minus')}</button><b class="num">${L.q}</b><button class="ib" data-act="it-q" data-v="1" aria-label="More">${lico('plus')}</button></div></div>` +
    `<div class="fld"><label for="it-p">Price each <span class="muted">Optional</span></label><div class="amt-in sm"><span>£</span><input id="it-p" class="tin tsm" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.p)}"></div></div>` +
    `<div class="fld"><label for="it-nt">Note <span class="muted">Optional</span></label><input id="it-nt" class="tin tsm" maxlength="60" placeholder="e.g. the big pack, or brand" value="${esc(L.nt)}"></div>` +
    `<div class="fld"><span class="lb">Shop <span class="muted">Optional</span></span><div class="chips">${STORES.map(n => `<button class="chip" data-act="it-st" data-v="${esc(n)}" aria-pressed="${L.st === n}">${esc(n)}</button>`).join('')}</div></div>` +
    `<div class="fld"><span class="lb">Aisle</span><div class="seg sm">${AISLES.map(a => `<button data-act="it-aisle" data-v="${a.k}" aria-pressed="${L.c === a.k}">${a.n}</button>`).join('')}</div></div>` +
    `<div class="sh-f"><button class="btn del" data-act="it-del">Remove</button><span class="sp"></span><button class="btn pri" data-act="it-save">Save</button></div>`;
}
function shopDoneHTML() {
  const n = shopItems().filter(x => x.done).length;
  return `<div class="sh-h"><h2>Done shopping</h2>${xBtn}</div><p class="sub">${plural(n, 'item')} in the trolley. Add what you paid and it goes into Money as groceries; the items move to "Buy again".</p>` +
    `<div class="fld"><label for="sp-amt">Total paid</label><div class="amt-in"><span>£</span><input id="sp-amt" class="tin" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(S.lsh.amt)}"></div></div>` +
    `<div class="fld"><label for="sp-store">Shop <span class="muted">Optional</span></label><input id="sp-store" class="tin tsm" maxlength="40" placeholder="e.g. Tesco" value="${esc(S.lsh.store)}"></div>` +
    `<div class="sh-f"><button class="btn" data-act="sp-skip">Just clear the list</button><span class="sp"></span><button class="btn pri" data-act="sp-donesave">Log it</button></div>`;
}

/* =====================================================================================================
   GYM
   ===================================================================================================== */
const EXL = [ // [id, name, muscle group, w = weights / b = body weight, rest in seconds]
  ['bench', 'Bench press', 'Chest', 'w', 180], ['dbbench', 'Dumbbell bench press', 'Chest', 'w', 120], ['incdb', 'Incline dumbbell press', 'Chest', 'w', 120], ['chestpress', 'Chest press machine', 'Chest', 'w', 90],
  ['fly', 'Cable fly', 'Chest', 'w', 60], ['pushup', 'Push-up', 'Chest', 'b', 90], ['dips', 'Dips', 'Chest', 'b', 120],
  ['deadlift', 'Deadlift', 'Back', 'w', 180], ['row', 'Barbell row', 'Back', 'w', 150], ['dbrow', 'Dumbbell row', 'Back', 'w', 90], ['pullup', 'Pull-up', 'Back', 'b', 150], ['chinup', 'Chin-up', 'Back', 'b', 150],
  ['latpd', 'Lat pulldown', 'Back', 'w', 120], ['cablerow', 'Seated cable row', 'Back', 'w', 120], ['facepull', 'Face pull', 'Back', 'w', 60],
  ['squat', 'Back squat', 'Legs', 'w', 180], ['legpress', 'Leg press', 'Legs', 'w', 150], ['rdl', 'Romanian deadlift', 'Legs', 'w', 150], ['goblet', 'Goblet squat', 'Legs', 'w', 90], ['bss', 'Bulgarian split squat', 'Legs', 'w', 90],
  ['lunge', 'Walking lunge', 'Legs', 'w', 90], ['hipthrust', 'Hip thrust', 'Legs', 'w', 120], ['legext', 'Leg extension', 'Legs', 'w', 90], ['legcurl', 'Leg curl', 'Legs', 'w', 90], ['calf', 'Calf raise', 'Legs', 'w', 60],
  ['ohp', 'Overhead press', 'Shoulders', 'w', 180], ['dbohp', 'Dumbbell shoulder press', 'Shoulders', 'w', 120], ['latraise', 'Lateral raise', 'Shoulders', 'w', 60], ['reardelt', 'Rear delt fly', 'Shoulders', 'w', 60], ['shrug', 'Shrug', 'Shoulders', 'w', 60],
  ['curl', 'Barbell curl', 'Arms', 'w', 90], ['dbcurl', 'Dumbbell curl', 'Arms', 'w', 60], ['hammer', 'Hammer curl', 'Arms', 'w', 60], ['pushdown', 'Triceps pushdown', 'Arms', 'w', 60], ['skull', 'Skull crusher', 'Arms', 'w', 90], ['ohext', 'Overhead triceps extension', 'Arms', 'w', 60],
  ['plank', 'Plank (seconds)', 'Core', 'b', 60], ['crunch', 'Crunch', 'Core', 'b', 60], ['legraise', 'Hanging leg raise', 'Core', 'b', 60], ['abwheel', 'Ab wheel', 'Core', 'b', 60], ['cablecrunch', 'Cable crunch', 'Core', 'w', 60],
].map(([id, n, g, k, rest]) => ({ id, n, g, k, rest }));
const GROUPS = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core'];
const exDef = x => { const c = S.gym && S.gym.custom && S.gym.custom[x]; return c ? Object.assign({ id: x }, c) : EXL.find(e => e.id === x) || { id: x, n: 'Exercise', g: 'Other', k: 'w', rest: 120 }; };
const allEx = () => EXL.concat(kept(S.gym && S.gym.custom).map(([id, c]) => Object.assign({ id }, c)));
const kg = w => (Math.round(w * 100) / 100).toString();
const e1 = (w, r) => w > 0 ? w * (1 + r / 30) : r; // estimated one-rep max (Epley); reps alone for body weight
const fmtSet = (x, z) => exDef(x).k === 'b' && !(z.w > 0) ? z.r + (x === 'plank' ? ' s' : ' reps') : kg(z.w) + ' kg × ' + z.r;
function workouts() {
  const out = []; for (const m in S.gwk) for (const [id, w] of kept(S.gwk[m])) if (w.s) out.push(Object.assign({}, w, { id, m }));
  return out.sort((a, b) => b.s - a.s);
}
const exHistory = x => workouts().map(w => ({ w, e: (w.ex || []).find(e => e.x === x) })).filter(o => o.e && o.e.sets && o.e.sets.length);
function exBest(x) { let b = 0, set = null; for (const o of exHistory(x)) for (const z of o.e.sets) { const v = e1(z.w, z.r); if (v > b) { b = v; set = z; } } return { b, set }; }
const prevSets = x => { const h = exHistory(x)[0]; return h ? h.e.sets : []; };
function gymWeek() { const mon = atMin(V.mondayOf(todayStr()), 0), L = workouts().filter(w => w.s >= mon); return { n: L.length, mins: L.reduce((a, w) => a + Math.max(1, Math.round(((w.e || w.s) - w.s) / 60000)), 0) }; }
const gymWeekText = () => { const g = gymWeek(); return g.n ? plural(g.n, 'workout') + ' this week · ' + hm(g.mins) : 'No workouts yet this week'; };
const planList = () => kept(S.gym && S.gym.plans).map(([id, p]) => Object.assign({}, p, { id })).sort((a, b) => (a.at || 0) - (b.at || 0));
function saveGym(part) { S.gym = deep(S.gym || { plans: {}, custom: {} }, part); mergeTo(LS.gym, 'gym', part); scheduleRender(); }
/* A workout in progress is saved set by set, so two devices can tick at once: gym.live holds the workout as it started, and `st` holds
   { exercise's key: { set: { w, r, ok, pr } } } for every set changed since. The list itself is only sent when exercises or sets are added,
   taken out or moved. gym.gone { id, u } says which workout was thrown away, and how new the copy was that you threw away. */
let GSENT = null; // the workout as the account has it
function gOpen(R) { // from the account
  if (!R || !R.id || !Array.isArray(R.ex)) return null; // the last sets of a workout that has ended elsewhere
  const L = clone(R), T = L.st || {}; delete L.st;
  L.ex = L.ex.map((e, i) => { const k = e.k || e.x + '-' + i, t = T[k] || {}; return Object.assign({}, e, { k, sets: (e.sets || []).map((z, j) => t[j] ? Object.assign({}, z, t[j]) : z) }); });
  return L;
}
function gDiff(a, b) { // what to send, or null when nothing changed
  const out = {}, form = L => L.ex.map(e => [e.k, e.x, e.rest, e.sets.length]), st = {};
  for (const k of ['n', 'plan', 's', 're', 'rt', 'u']) if (!sameAs(a[k] ?? null, b[k] ?? null)) out[k] = b[k] ?? null;
  if (!sameAs(form(a), form(b))) out.ex = clone(b.ex);
  for (const e of b.ex) { const o = a.ex.find(x => x.k === e.k); if (o) for (let j = 0; j < Math.max(o.sets.length, e.sets.length); j++) if (!sameAs(o.sets[j], e.sets[j])) (st[e.k] = st[e.k] || {})[j] = e.sets[j] ? clone(e.sets[j]) : null; }
  if (Object.keys(st).length) out.st = st;
  return Object.keys(out).length ? Object.assign(out, { id: b.id }) : null;
}
function saveLive(soon, gone) {
  if (S.glive) for (const e of S.glive.ex) if (!e.k) e.k = newId();
  S.gliveAt = Date.now(); clearTimeout(S.glT); if (S.glive) S.glive.u = Math.max(Date.now(), (S.glive.u || 0) + 1); // u: when it last changed
  const go = () => {
    const now = S.glive && clone(S.glive), was = GSENT; GSENT = now; if (!now) return mergeTo(LS.gym, 'glive', { live: null, gone: gone || null });
    const part = was && was.id === now.id ? gDiff(was, now) : now; if (part) mergeTo(LS.gym, 'glive', { live: part });
  };
  if (soon) S.glT = setTimeout(go, 700); else go();
  restSync();
}
/* The rest timer with the phone locked or another app open: the phone rings by itself when the rest ends (phone app only).
   While Dingus is on screen, gymTick makes the sound instead. */
let RSIG = 0;
function restNext(L) { for (const e of L.ex) { const j = e.sets.findIndex(z => !z.ok); if (j >= 0 && e.sets.some(z => z.ok)) return trS(exDef(e.x).n) + T2(', set ' + (j + 1) + ' of ' + e.sets.length, ', подход ' + (j + 1) + ' из ' + e.sets.length); } return T2('Time for your next set.', 'Пора делать следующий подход.'); }
function restSync() {
  if (!natHas('restAlert')) return;
  const L = S.glive, now = Date.now(), at = L && L.re && L.re > now ? L.re : 0; if (at === RSIG) return;
  const over = !at && RSIG > 0 && RSIG <= now; RSIG = at; if (over) return; // it ended by itself: leave the notification up
  natKeep('restAlert', at ? { at, title: T2('Rest over', 'Отдых окончен'), text: restNext(L) } : { at: 0 }, () => { RSIG = -1; }, restSync, 3000);
}
const blankSet = () => ({ w: '', r: '', ok: false, pr: false });
function gStart(pid) {
  if (S.glive) { lifeGo('gym'); return; }
  const P = pid && S.gym && S.gym.plans[pid];
  const less = P && rdYes('gym') ? 1 : 0, ex = P ? (P.ex || []).map(e => ({ x: e.x, rest: e.rest ?? exDef(e.x).rest, sets: Array.from({ length: Math.max(1, (e.sets || 3) - less) }, blankSet) })) : [];
  S.glive = { id: newId(), n: P ? P.n : 'Workout', plan: P ? pid : null, s: Date.now(), ex, re: null, rt: 0 };
  saveLive(); lifeGo('gym'); if (less) toast(T2('One set fewer on each exercise today', 'Сегодня в каждом упражнении на подход меньше'));
  if (!ex.length) setTimeout(() => openPick('live'), 150);
}
function gymHTML() { return S.glive ? liveHTML() : gymHomeHTML(); }
function gymHomeHTML() {
  const P = planList(), W = workouts(), g = gymWeek(), mon = V.mondayOf(todayStr()), td = todayStr();
  const days = new Set(W.map(w => V.ymd(new Date(w.s))));
  let h = `<div class="card gstart"><button class="btn pri big wide" data-act="g-start">${lico('play')}Start an empty workout</button>` +
    `<div class="gweek">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = V.addDays(mon, i); return `<span class="gd${days.has(d) ? ' on' : ''}${d === td ? ' td' : ''}"><i>${days.has(d) ? I.check : ''}</i>${V.DAY_SHORT[i + 1].slice(0, 1)}</span>`; }).join('')}</div>` +
    `<p class="muted">${g.n ? plural(g.n, 'workout') + ' this week, ' + hm(g.mins) + ' in total.' : 'Nothing yet this week.'}</p></div>`;
  const map = gymMapCard(), wide = isWide(); // on the phone it comes after your workouts, so Start stays near the top
  h += rdBox('gym') + (wide ? map : '') + gymPathHTML() + '<div class="gcols"><div><div class="card"><h2 class="ch">Your workouts</h2>';
  h += P.length ? P.map(p => {
    const names = (p.ex || []).map(e => exDef(e.x).n), last = W.find(w => w.plan === p.id || w.n === p.n);
    return `<div class="gplan"><button class="gp-b" data-act="g-plan-edit" data-pid="${esc(p.id)}"><b translate="no">${esc(p.n)}</b><small>${esc(names.slice(0, 4).join(', ') + (names.length > 4 ? ' +' + (names.length - 4) : '')) || 'No exercises yet'}</small><small class="muted">${last ? 'Last done ' + shortDay(V.ymd(new Date(last.s))) : 'Not done yet'}</small></button>` +
      `<button class="btn pri" data-act="g-start" data-pid="${esc(p.id)}">Start</button></div>`;
  }).join('') : '<p class="muted">Save the workouts you repeat, like Push, Pull and Legs, and start them in one tap with last time’s weights ready.</p>';
  h += `<button class="btn wide" data-act="g-plan-new">${lico('plus')}New workout</button></div>${wide ? '' : map}${progressCard()}</div><div>`;
  if (W.length) {
    h += '<div class="card"><h2 class="ch">Recent</h2>' + W.slice(0, 8).map(w => {
      const sets = (w.ex || []).reduce((a, e) => a + e.sets.length, 0);
      return `<button class="mrow" data-act="g-view" data-wid="${esc(w.id)}" data-m="${esc(w.m)}" style="${tone(COLORS.sky)}"><span class="cap">${lico('gym')}</span><span class="rt"><b>${esc(w.n || 'Workout')}</b><small>${V.fmtDay(V.ymd(new Date(w.s)))} · ${hm(Math.max(1, Math.round((w.e - w.s) / 60000)))} · ${sets ? plural(sets, 'set') : 'no sets logged'}</small></span>${w.pr ? `<span class="prb">${w.pr} PR${w.pr > 1 ? 's' : ''}</span>` : ''}</button>`;
    }).join('') + '</div>';
    const best = [...new Set(W.flatMap(w => (w.ex || []).map(e => e.x)))].map(x => ({ x, b: exBest(x) })).filter(o => o.b.set).slice(0, 6);
    if (best.length) h += '<div class="card"><h2 class="ch">Best sets</h2>' + best.map(o => `<div class="brow"><span>${esc(exDef(o.x).n)}</span><b class="num">${esc(fmtSet(o.x, o.b.set))}</b></div>`).join('') + '<p class="muted">Ranked by estimated one-rep max.</p></div>';
  } else h += '<div class="card"><h2 class="ch">How it works</h2><p class="muted">Tick a set when you finish it. Dingus fills in last time’s weights, starts a rest timer (3 minutes for big lifts, 60–90 seconds for small ones) and tells you when you beat your best.</p></div>';
  return h + '</div></div>';
}
function liveHTML() {
  const L = S.glive, now = Date.now();
  let h = `<div class="glh"><input id="g-name" class="gname" value="${esc(L.n)}" maxlength="40" aria-label="Workout name"><span class="gel num" id="g-el">${mmss(now - L.s)}</span><button class="btn pri" data-act="g-finish">Finish</button></div>`;
  h += `<div class="grest${L.re && L.re > now ? '' : ' off'}" id="g-restbar"><span class="gr-l">Rest</span><b class="num" id="g-rest">${L.re ? mmss(Math.max(0, L.re - now)) : ''}</b><span class="sp"></span><i class="gr-bar"><i id="g-restp" style="transform:scaleX(${L.re ? Math.max(0, Math.min(1, (L.re - now) / 1000 / Math.max(1, L.rt))) : 0})"></i></i>` +
    `<button class="pill" data-act="g-rest" data-v="-15">−15s</button><button class="pill" data-act="g-rest" data-v="15">+15s</button><button class="pill" data-act="g-rest" data-v="skip">Skip</button></div>`;
  L.ex.forEach((e, i) => {
    const D = exDef(e.x), pv = prevSets(e.x), bw = D.k === 'b';
    h += `<div class="card gex"><div class="gx-h"><b>${esc(D.n)}</b><span class="muted">${e.rest ? 'Rest ' + mmss(e.rest * 1000) : 'No rest timer'}</span><button class="ib" data-act="swap" data-i="${i}" aria-label="${T2('Swap ' + esc(D.n), 'Заменить: ' + esc(trS(D.n)))}">${lico('swap')}</button><button class="ib" data-act="g-exm" data-i="${i}" aria-label="Options for ${esc(D.n)}">${lico('more')}</button></div>` +
      gymAimHTML(i) + `<div class="gx-t"><span>Set</span><span>Last time</span><span>${bw ? '+kg' : 'kg'}</span><span>${e.x === 'plank' ? 'Secs' : 'Reps'}</span><span></span></div>`;
    e.sets.forEach((z, j) => {
      const p = pv[j] || pv[pv.length - 1], sg = gSuggest(e.x, j);
      h += `<div class="gx-r${z.ok ? ' ok' : ''}"><span class="sn">${z.pr ? '<b class="prb">PR</b>' : j + 1}</span><span class="gpv num">${p ? esc(fmtSet(e.x, p)) : '–'}</span>` +
        `<input id="gw-${i}-${j}" class="gin num" inputmode="decimal" autocomplete="off" placeholder="${sg && sg.w ? kg(sg.w) : p && p.w ? kg(p.w) : bw ? '0' : ''}" value="${esc(z.w)}" aria-label="Weight, set ${j + 1}">` +
        `<input id="gr-${i}-${j}" class="gin num" inputmode="numeric" autocomplete="off" placeholder="${sg ? sg.r : p ? p.r : ''}" value="${esc(z.r)}" aria-label="Reps, set ${j + 1}">` +
        `<button class="tick" data-act="g-set" data-i="${i}" data-j="${j}" aria-label="${z.ok ? 'Undo this set' : 'Done this set'}" style="${tone(COLORS.sky)}"><i>${I.check}</i></button></div>`;
    });
    h += `<div class="gx-f"><button class="lnk" data-act="g-addset" data-i="${i}">${lico('plus')}Add set</button>${e.sets.length > 1 ? `<button class="lnk" data-act="g-rmset" data-i="${i}">${lico('minus')}Remove set</button>` : ''}</div></div>`;
  });
  h += `<button class="btn wide" data-act="g-addex">${lico('plus')}Add exercise</button><button class="btn del wide" data-act="g-discard">Discard workout</button>`;
  return h;
}
function gSet(i, j) {
  const L = S.glive, e = L && L.ex[i], z = e && e.sets[j]; if (!z) return;
  const D = exDef(e.x), pv = prevSets(e.x), p = pv[j] || pv[pv.length - 1], before = j > 0 ? e.sets[j - 1] : null;
  if (z.ok) { z.ok = false; z.pr = false; saveLive(); render(); return; }
  const num = v => +String(v).replace(',', '.');
  const sg = gSuggest(e.x, j);
  if (z.w === '' || z.w == null) z.w = sg && sg.w ? sg.w : p && p.w ? p.w : before && before.w !== '' ? before.w : D.k === 'b' ? 0 : '';
  if (z.r === '' || z.r == null) z.r = sg ? sg.r : p ? p.r : before && before.r !== '' ? before.r : '';
  if (!(num(z.r) > 0)) { toast(e.x === 'plank' ? 'Type how many seconds first' : 'Type how many reps first'); const el = $('#gr-' + i + '-' + j); if (el) el.focus(); return; }
  if (D.k === 'w' && !(num(z.w) >= 0 && String(z.w) !== '')) { toast('Type the weight first'); const el = $('#gw-' + i + '-' + j); if (el) el.focus(); return; }
  z.w = num(z.w) || 0; z.r = Math.round(num(z.r)); z.ok = true;
  const best = exBest(e.x).b, here = Math.max(0, ...e.sets.filter((y, k) => y.ok && k !== j).map(y => e1(+y.w || 0, +y.r || 0)));
  if (best > 0 && e1(z.w, z.r) > Math.max(best, here) + 0.01) { z.pr = true; chime('work'); toast('New best on ' + D.n + ': ' + fmtSet(e.x, z)); }
  if (e.rest) { L.re = Date.now() + e.rest * 1000; L.rt = e.rest; S.restWarned = false; }
  saveLive(); render();
}
function gymTick() {
  restSync();
  const L = S.glive; if (!L) return;
  const now = Date.now(), el = $('#g-el'); if (el) el.textContent = mmss(now - L.s);
  const hb = $('#hub-gel'); if (hb) hb.textContent = mmss(now - L.s);
  if (L.re) {
    const left = L.re - now, r = $('#g-rest'), pb = $('#g-restp'), bar = $('#g-restbar');
    if (r) r.textContent = mmss(Math.max(0, left));
    if (pb) pb.style.transform = `scaleX(${Math.max(0, Math.min(1, left / 1000 / Math.max(1, L.rt)))})`;
    if (bar) bar.classList.toggle('off', left <= 0);
    if (left <= 0) {
      L.re = null; saveLive(true);
      if (natHas('restAlert') && (document.hidden || left < -4000)) return; // the phone has already told you
      chime('break');
      try { navigator.vibrate && navigator.vibrate([180, 90, 180]); } catch (_) {}
      if (document.visibilityState !== 'visible' && 'Notification' in window && Notification.permission === 'granted') {
        try { navigator.serviceWorker.ready.then(r => r.showNotification('Rest over', { body: 'Time for your next set.', icon: 'icon-192.png', tag: 'vasek-rest' })); } catch (_) {}
      }
      if (S.view === 'life' && S.life === 'gym') toast('Rest over. Next set!');
    }
  }
}
const gNum = v => +String(v ?? '').replace(',', '.') || 0;
const keepSet = z => z.ok || gNum(z.r) > 0; // ticked, or reps typed in but not ticked
function gExSaved(L) { return L.ex.map(e => ({ x: e.x, sets: e.sets.filter(keepSet).map(z => ({ w: gNum(z.w), r: Math.round(gNum(z.r)) })) })); }
function gFinishHTML() {
  const L = S.glive, ex = gExSaved(L), sets = ex.reduce((a, e) => a + e.sets.length, 0);
  const vol = ex.reduce((a, e) => a + e.sets.reduce((b, z) => b + z.w * z.r, 0), 0), prs = L.ex.reduce((a, e) => a + e.sets.filter(z => z.ok && z.pr).length, 0);
  const mins = Math.max(1, Math.round((Date.now() - L.s) / 60000));
  return `<div class="sh-h"><h2>Finish workout?</h2>${xBtn}</div>` +
    `<div class="gsum"><div><b class="num">${hm(mins)}</b><span>time</span></div><div><b class="num">${sets}</b><span>sets</span></div><div><b class="num">${Math.round(vol).toLocaleString('en-GB')}</b><span>kg lifted</span></div><div><b class="num">${prs}</b><span>${prs === 1 ? 'new best' : 'new bests'}</span></div></div>` +
    (sets ? '' : '<p class="sub">No sets logged, but you can still save it and it counts as a workout.</p>') +
    (!L.plan && L.ex.length ? `<label class="tog"><input type="checkbox" id="gd-plan"${S.lsh.saveAs ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Save as a workout</b><small>Start the same exercises next time in one tap.</small></span></label>` +
      (S.lsh.saveAs ? `<div class="fld"><label for="gd-name">Name</label><input id="gd-name" class="tin tsm" maxlength="40" value="${esc(S.lsh.name)}"></div>` : '') : '') +
    `<div class="sh-f"><button class="btn" data-act="close">Keep going</button><span class="sp"></span><button class="btn pri" data-act="gd-save">Save workout</button></div>`;
}
function gSave() {
  const L = S.glive; if (!L) return;
  const ex = gExSaved(L).filter(e => e.sets.length || !L.ex.some(y => y.sets.some(keepSet))); // keep the exercises' names even if nothing was logged
  const v = Math.round(ex.reduce((a, e) => a + e.sets.reduce((b, z) => b + z.w * z.r, 0), 0)), pr = L.ex.reduce((a, e) => a + e.sets.filter(z => z.ok && z.pr).length, 0);
  const W = { n: L.n || 'Workout', s: L.s, e: Date.now(), ex, v, pr, plan: L.plan || null }, m = ymOf(V.ymd(new Date(L.s)));
  S.gwk[m] = Object.assign({}, S.gwk[m], { [L.id]: W });
  mergeTo(LS.gmonths && LS.gmonths.doc(m), 'gm' + m, { w: { [L.id]: W } });
  if (S.lsh && S.lsh.saveAs && !L.plan) { const pid = newId(); saveGym({ plans: { [pid]: { n: (S.lsh.name || L.n || 'Workout').trim().slice(0, 40), ex: L.ex.map(e => ({ x: e.x, sets: e.sets.length, rest: e.rest })), at: Date.now() } } }); }
  S.glive = null; saveLive(); closeSheet();
  // tick off a gym task on today's plan, if there is one
  const td = todayStr(), t = itemsOn(td).find(o => !o.done && (/\b(gym|workout|lift|lifting|weights|training|push day|pull day|leg day|legs)\b/i.test(o.t.title) || /(^|[^а-яё])(спортзал|зал|тренировк|качалк)/i.test(o.t.title)));
  if (t) toggleDone(t.t.id, td);
  const nset = ex.reduce((a, e) => a + e.sets.length, 0);
  toast('Saved' + (nset ? ': ' + plural(nset, 'set') : ' your workout (' + hm(Math.max(1, Math.round((W.e - W.s) / 60000))) + ')') + (pr ? ', ' + pr + ' new best' + (pr > 1 ? 's' : '') : '') + (t ? '. Ticked off “' + t.t.title + '”.' : '.'));
  lifeGo('gym');
}
function openPlan(p) {
  S.lplan = p ? { id: p.id, n: p.n, ex: clone(p.ex || []) } : { n: '', ex: [] };
  openSheet('plan');
  if (!p) setTimeout(() => { const el = $('#pl-n'); if (el) el.focus(); }, 80);
}
function planHTML() {
  const L = S.lplan;
  return `<div class="sh-h"><h2>${L.id ? 'Edit workout' : 'New workout'}</h2>${xBtn}</div><div class="fld"><label for="pl-n">Name</label><input id="pl-n" class="tin tsm" maxlength="40" placeholder="e.g. Push day" value="${esc(L.n)}"></div>` +
    `<div class="fld"><span class="lb">Exercises</span>${L.ex.length ? L.ex.map((e, i) => `<div class="plrow"><span class="pl-n">${esc(exDef(e.x).n)}</span><span class="stepper sm"><button class="ib" data-act="pl-sets" data-i="${i}" data-v="-1" aria-label="Fewer sets"${e.sets <= 1 ? ' disabled' : ''}>${lico('minus')}</button><b class="num">${e.sets}</b><button class="ib" data-act="pl-sets" data-i="${i}" data-v="1" aria-label="More sets">${lico('plus')}</button></span><small>sets</small>` +
      `${i ? `<button class="ib" data-act="pl-up" data-i="${i}" aria-label="Move up">${I.up}</button>` : '<span class="ibs"></span>'}<button class="ib" data-act="pl-rm" data-i="${i}" aria-label="Remove">${I.x}</button></div>`).join('') : '<p class="muted">No exercises yet.</p>'}` +
    `<button class="btn wide" data-act="pl-add">${lico('plus')}Add exercise</button></div>` +
    `<div class="sh-f">${L.id ? '<button class="btn del" data-act="pl-del">Delete</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="pl-save">Save</button></div>`;
}
function openPick(to) { S.lpick = { q: '', g: null, to }; openSheet('expick'); setTimeout(() => { const el = $('#ex-q'); if (el && !isTouch) el.focus(); }, 80); }
function pickList() {
  const P = S.lpick, q = skey(P.q), L = allEx().filter(e => (!P.g || e.g === P.g) && (!q || skey(e.n).includes(q)));
  const exact = q && allEx().some(e => skey(e.n) === q);
  return L.map(e => `<button class="exrow" data-act="ex-pick" data-x="${esc(e.id)}"><b>${esc(e.n)}</b><small>${esc(e.g)}${e.k === 'b' ? ' · body weight' : ''}</small></button>`).join('') +
    (q && !exact ? `<button class="exrow new" data-act="ex-new">${lico('plus')}<b>Create “${esc(cap(P.q.trim()))}”</b></button>` : '') +
    (!L.length && !q ? '<p class="muted">Nothing here yet.</p>' : '');
}
function pickHTML() {
  const P = S.lpick;
  return `<div class="sh-h"><button class="ib" data-act="ex-back" aria-label="Back">${I.left}</button><h2>${P.to === 'swap' ? T2('Swap for', 'Заменить на') : 'Add exercise'}</h2>${xBtn}</div>` +
    `<input id="ex-q" aria-label="${T2('Search exercises', 'Поиск упражнений')}" class="tin tsm" autocomplete="off" placeholder="Search, e.g. bench" value="${esc(P.q)}">` +
    `<div class="seg sm gsel">${['All'].concat(GROUPS).map(g => `<button data-act="ex-g" data-v="${g}" aria-pressed="${(P.g || 'All') === g}">${g}</button>`).join('')}</div>` +
    `<div class="exlist" id="ex-list">${pickList()}</div>`;
}
function pickDone(x) {
  const P = S.lpick; if (!P) return;
  if (P.to === 'swap') { swapTo(x); return; }
  if (P.to === 'live' && S.glive) { S.glive.ex.push({ x, rest: exDef(x).rest, sets: [blankSet(), blankSet(), blankSet()] }); saveLive(); closeSheet(); render(); setTimeout(() => { const c = document.querySelectorAll('.gex'); if (c.length) c[c.length - 1].scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60); }
  else if (S.lplan) { S.lplan.ex.push({ x, sets: 3, rest: exDef(x).rest }); S.lpick = null; openSheet('plan'); }
}
function exmHTML() {
  const L = S.glive, i = S.lsh.i, e = L && L.ex[i]; if (!e) return '';
  const D = exDef(e.x), H = exHistory(e.x).slice(0, 4), B = exBest(e.x), sg = gSuggest(e.x, 0), wu = sg && sg.w ? warmups(e.x, sg.w) : [], pl = sg && BAR.has(e.x) ? plates(sg.w) : null;
  return `<div class="sh-h"><h2>${esc(D.n)}</h2>${xBtn}</div>` + sparkSVG(exTrend(e.x), COLORS.sky) +
    (sg ? `<div class="fld"><span class="lb">Today</span><p class="brow"><span>Aim</span><b class="num">${sg.w ? kg(sg.w) + ' kg × ' : ''}${sg.r}</b></p><p class="note-s">${esc(sg.why)}.</p>${wu.length ? `<p class="brow"><span>Warm-up</span><span class="num">${wu.map(([w, r]) => kg(w) + ' × ' + r).join(', ')}</span></p>` : ''}${pl && pl.length ? `<p class="brow"><span>Plates each side</span><span class="num">${pl.map(kg).join(' + ')}</span></p>` : ''}</div>` : '') +
    `<div class="fld"><span class="lb">Rest after each set</span><div class="seg sm">${[[0, 'Off'], [60, '1:00'], [90, '1:30'], [120, '2:00'], [180, '3:00'], [240, '4:00']].map(([v, l]) => `<button data-act="exm-rest" data-v="${v}" aria-pressed="${(e.rest || 0) === v}">${l}</button>`).join('')}</div></div>` +
    `<div class="fld"><span class="lb">History</span>${B.set ? `<p class="brow"><span>Best</span><b class="num">${esc(fmtSet(e.x, B.set))}</b></p>` : ''}${H.length ? H.map(o => `<p class="brow"><span>${V.fmtDay(V.ymd(new Date(o.w.s)))}</span><span class="num">${o.e.sets.map(z => esc(fmtSet(e.x, z))).join(', ')}</span></p>`).join('') : '<p class="muted">First time doing this one.</p>'}</div>` +
    `<div class="sh-f"><button class="btn del" data-act="exm-rm">Remove exercise</button><span class="sp"></span>${i ? '<button class="btn" data-act="exm-up">Move up</button>' : ''}</div>`;
}
function wviewHTML() {
  const w = S.gwk[S.lsh.m] && S.gwk[S.lsh.m][S.lsh.wid]; if (!w) return `<div class="sh-h"><h2>Workout</h2>${xBtn}</div><p class="muted">This workout was deleted.</p>`;
  return `<div class="sh-h"><h2>${esc(w.n || 'Workout')}</h2>${xBtn}</div><p class="sub">${V.fmtDay(V.ymd(new Date(w.s)))}, ${V.fromMin(new Date(w.s).getHours() * 60 + new Date(w.s).getMinutes())} · ${hm(Math.max(1, Math.round((w.e - w.s) / 60000)))} · ${Math.round(w.v || 0).toLocaleString('en-GB')} kg lifted</p>` +
    ((w.ex || []).map(e => `<div class="fld"><span class="lb">${esc(exDef(e.x).n)}</span><p class="num">${e.sets.length ? e.sets.map(z => esc(fmtSet(e.x, z))).join(' · ') : '<span class="muted">No sets logged</span>'}</p></div>`).join('') || '<p class="muted">No sets logged.</p>') +
    '<div class="sh-f"><button class="btn del" data-act="wv-del">Delete workout</button><span class="sp"></span><button class="btn" data-act="close">Close</button></div>';
}

/* =====================================================================================================
   SLEEP
   ===================================================================================================== */
const SLP = () => Object.assign({ wake: '07:30', need: 480, sound: 'rain', vol: 0.3, timer: 45, caf: '14:00' }, S.settings.sleep || {});
function sleepTimes(s = SLP()) { const w = V.toMin(s.wake), p = payNow(), need = s.need + (p ? p.m : 0), lo = (w - need + 1440) % 1440; return { w, lo, wd: (lo - 60 + 1440) % 1440, need }; } // a few minutes earlier while paying back sleep (evening.js)
function windState() {
  const n = nowMin(), { lo, wd } = sleepTimes(), within = (a, b) => a <= b ? n >= a && n < b : n >= a || n < b;
  return within(wd, lo) ? 'wind' : within(lo, (lo + 240) % 1440) ? 'bed' : 'day';
}
const untilMin = m => { const d = (m - nowMin() + 1440) % 1440; return d < 60 ? d + ' min' : V.fmtDur(Math.round(d / 5) * 5); };
function windText() {
  const t = sleepTimes(), st = windState();
  return st === 'wind' ? 'Wind-down time: lights out in ' + untilMin(t.lo) : st === 'bed' ? 'Past lights out. Phone down, sleep well.' : 'Wind down from ' + V.fromMin(t.wd) + ', in ' + untilMin(t.wd);
}
const soundLabel = k => (SOUNDS.find(s => s[0] === k) || ['', 'Sound'])[1];
function setSleep(part, keep) { S.settings.sleep = Object.assign(SLP(), S.settings.sleep || {}, part); if (!keep) saveSettings(); }
function sleepPlay() {
  const s = SLP(); S.fpreview = false;
  soundStop(true);
  S.ssnd = { kind: s.sound, start: Date.now(), end: s.timer ? Date.now() + s.timer * 60000 : null };
  soundPlay(s.sound, s.vol); sleepFade(); homeLog('br');
  if (!S.settings.sleep) setSleep({});
  render();
}
function sleepFade() { // the fade-out is scheduled on the audio clock, so it still happens with the screen off
  const x = S.ssnd; if (!x || !SND.master || !ac) return;
  const g = SND.master.gain, t0 = ac.currentTime, v = volGain(SLP().vol);
  try {
    g.cancelScheduledValues(t0); g.setValueAtTime(g.value, t0); g.linearRampToValueAtTime(v, t0 + 2);
    if (x.end) {
      const left = Math.max(3, (x.end - Date.now()) / 1000), fade = Math.min(300, left * 0.4);
      g.setValueAtTime(v, t0 + Math.max(2.1, left - fade)); g.linearRampToValueAtTime(0, t0 + left);
      for (const n of SND.nodes) if (n.stop) try { n.stop(t0 + left + 0.3); } catch (_) {}
    }
  } catch (_) {}
}
function sleepStop() { S.ssnd = null; soundStop(); soundSync(); render(); }
function sleepTick() {
  const x = S.ssnd; if (!x) return;
  if (x.end && Date.now() > x.end + 600) { S.ssnd = null; soundStop(true); soundSync(); if (S.view === 'life') render(); return; }
  const el = $('#sl-left'), nl = $('#nt-left'), txt = x.end ? 'Fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Playing until you stop it';
  if (el) el.textContent = txt; if (nl) nl.textContent = txt;
  const nc = $('#nt-clock'); if (nc) nc.textContent = V.fromMin(nowMin());
}
function sleepSetHTML() {
  const L = S.lsh;
  return `<div class="sh-h"><h2>Sleep times</h2>${xBtn}</div><p class="sub">Pick the time you want to get up every day, then how much sleep you need. Dingus works back to a lights-out time.</p>` +
    `<div class="fld"><label for="sl-wake">Get up at</label>${timeBox('sl-wake', L.wake, { label: 'Get up at' })}</div>` +
    `<div class="fld"><span class="lb">Sleep</span><div class="seg">${[[420, '7h'], [450, '7½h'], [480, '8h'], [510, '8½h'], [540, '9h']].concat([420, 450, 480, 510, 540].includes(L.need) ? [] : [[L.need, hm(L.need)]]).map(([v, l]) => `<button data-act="sl-need" data-v="${v}" aria-pressed="${L.need === v}">${l}</button>`).join('')}</div>` +
    '<p class="hint2">Most adults need 7 to 9 hours. Lights out is that long before you get up.</p></div>' +
    `<div class="fld"><label for="sl-caf">Last coffee or tea by</label>${timeBox('sl-caf', L.caf || '14:00', { label: 'Last coffee or tea by' })}<p class="hint2">Caffeine keeps working for hours: a 2023 review found coffee needs about 9 hours before bed to stop cutting your sleep.</p></div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="sl-save">Save</button></div>`;
}
const BREATH = {
  sigh: { n: 'Cyclic sighing', min: 5, why: 'In through the nose, a second top-up breath, then a long breath out. Lifted mood more than meditation in a Stanford study.', ph: [['in', 3, 'Breathe in'], ['top', 1.2, 'Top up'], ['out', 6, 'Slowly out']] },
  box: { n: 'Box breathing', min: 3, why: 'In, hold, out, hold, four seconds each.', ph: [['in', 4, 'Breathe in'], ['holdin', 4, 'Hold'], ['out', 4, 'Breathe out'], ['holdout', 4, 'Hold']] },
  four78: { n: '4-7-8 breathing', min: 3, why: 'In for 4, hold for 7, out for 8. A slow one for falling asleep.', ph: [['in', 4, 'Breathe in'], ['holdin', 7, 'Hold'], ['out', 8, 'Breathe out']] },
};
function brStart(k) {
  const B = BREATH[k]; if (!B) return;
  clearTimeout(S.br && S.br.t);
  S.br = { k, end: Date.now() + B.min * 60000, i: -1, t: 0, done: false };
  openSheet('breathe'); setTimeout(brStep, 400);
}
function brStep() {
  const R = S.br; if (!R || S.sheet !== 'breathe') return;
  const B = BREATH[R.k], c = $('#br-c'), l = $('#br-l'), left = $('#br-left');
  R.i = (R.i + 1) % B.ph.length;
  if (R.i === 0 && Date.now() >= R.end) { R.done = true; homeLog('br'); renderSheet(); return; }
  const [kind, secs, label] = B.ph[R.i];
  if (c) { c.style.transitionDuration = secs + 's'; c.dataset.k = kind; }
  if (l) l.textContent = label;
  if (left) left.textContent = mmss(Math.max(0, R.end - Date.now()));
  R.t = setTimeout(brStep, secs * 1000);
}
function breatheHTML() {
  const R = S.br, B = BREATH[R.k];
  if (R.done) return `<div class="sh-h"><h2>${B.n}</h2>${xBtn}</div><div class="brbox"><div class="brc" data-k="out"></div><p class="brl">Done. Well breathed.</p></div><div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Close</button></div>`;
  return `<div class="sh-h"><h2>${B.n}</h2>${xBtn}</div><div class="brbox"><div class="brc" id="br-c" data-k="out"></div><p class="brl" id="br-l">Get comfortable</p><p class="muted num" id="br-left">${mmss(R.end - Date.now())}</p></div>` +
    `<p class="sub">${B.why}</p><div class="sh-f"><span class="sp"></span><button class="btn" data-act="close">Stop</button></div>`;
}

/* =====================================================================================================
   QUICK ADD: "£4.50 meal deal" logs spending; in Shopping, "milk, 2 bread" adds items
   ===================================================================================================== */
function lifeParse(v) {
  if (S.qaTask === v) return null; // "add as a task instead" was chosen for this text
  const ctx = qctx();
  if (ctx !== 'shop' && ctx !== 'money' && !areaOn('money')) return null;
  if (ctx === 'shop') { const items = splitItems(v); return items.length ? { life: 'shop', items, title: v } : null; }
  const AM = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d{1,7}(?:[.,]\\d{1,2})?)';
  let m = v.match(new RegExp('^(\\+)?\\s*£\\s*' + AM + '\\s*(.*)$')), k, amt, note;
  if (m) { k = m[1] ? 'in' : 'out'; amt = m[2]; note = m[3]; }
  else if ((m = v.match(new RegExp('^(.*?)\\s*(\\+)?£\\s*' + AM + '\\s*(.*)$')))) { k = m[2] ? 'in' : 'out'; amt = m[3]; note = (m[1] + ' ' + m[4]).trim(); }
  else if (ctx === 'money' && (m = v.match(new RegExp('^(\\+)?\\s*' + AM + '\\b\\s*(.*)$')) || v.match(new RegExp('^(.*?)\\s+(\\+)?' + AM + '$')))) {
    if (/^\+?\s*\d/.test(v)) { k = m[1] ? 'in' : 'out'; amt = m[2]; note = m[3]; } else { k = m[2] ? 'in' : 'out'; amt = m[3]; note = m[1]; }
  }
  else if (ctx === 'money') return { life: 'money', title: v, need: true };
  else return null;
  note = String(note || '').replace(/^(spent|paid|on|for|потратил[аи]?|заплатил[аи]?|на|за)\s+/i, '').replace(/^(on|for|на|за)\s+/i, '').trim();
  if (k === 'out' && (/\b(got|received|refund|loan payment|wages|salary|paid me|from mum|from dad)\b/i.test(v) || /(^|[^а-яё])(получил|вернули|возврат|зарплат|стипенди|от мамы|от папы|перевел[аи]? мне)/i.test(v))) k = 'in';
  const p = pence(/,\d{3}/.test(amt) ? amt.replace(/,/g, '') : String(amt).replace(',', '.'));
  return p ? { life: 'money', title: v, k, p, note: cap(note), c: k === 'in' ? 'in' : guessCat(note) } : null;
}
function lifePreview(q, pv) {
  const ok = q.life === 'money' ? !!LS.money && !q.need : !!LS.shop;
  $('#qaadd').disabled = !ok;
  if (q.life === 'shop') {
    pv.innerHTML = `<div class="pv-h"><span class="cap" style="${tone(COLORS.peach)}">${lico('cart')}</span><b>Add ${plural(q.items.length, 'item')} to your list</b></div><div class="chips">` +
      q.items.map(it => `<span class="chip">${esc(it.n)}${it.q > 1 ? ' × ' + it.q : ''}<small class="muted">${aisle(aisleFor(it.n)).n}</small></span>`).join('') + '</div><p>Separate items with commas. Press Add.</p>';
  } else if (q.need) {
    pv.innerHTML = `<div class="pv-h"><span class="cap" style="${tone(COLORS.mint)}">${lico('pound')}</span><b class="empty-t">Add an amount, like 4.50 ${esc(q.title)}</b></div><p>Start with + for money coming in.</p>`;
  } else {
    const c = mcat(q.c);
    pv.innerHTML = `<div class="pv-h"><span class="cap" style="${tone(COLORS[c.c])}">${lico(c.i)}</span><b>${q.k === 'in' ? '+' : ''}${gbpX(q.p)}${q.note ? ' · ' + esc(q.note) : ''}</b></div><div class="chips">` +
      `<button type="button" class="chip" data-act="qa-medit">${lico(q.k === 'in' ? 'pound' : 'bag')}<span>${q.k === 'in' ? 'Money in' : 'Spent'}</span></button>` +
      (q.k === 'in' ? '' : `<button type="button" class="chip" data-act="qa-medit">${lico(c.i)}<span>${c.n}</span></button>`) +
      `<button type="button" class="chip" data-act="qa-medit">${I.cal}<span>Today</span></button></div>` +
      (S.view === 'life' && S.life === 'money' ? '' : '<button type="button" class="chip mkh" data-act="qa-astask">' + I.list + 'Add it as a task instead</button>') + '<p>Tap a detail to change it, or press Add to log it in Money.</p>';
  }
  pv.hidden = false;
}
function lifeTaskChip(q) {
  if (!q || !q.title || !areaOn('shop') || !/^(buy|get|pick up|купить|купи)\s+\S/i.test(q.title) || q.start || q.repeat) return '';
  return '<button type="button" class="chip mkh" data-act="qa-shop">' + lico('cart') + 'Put it on the shopping list instead</button>';
}
function lifeSubmit(q) {
  if (q.life === 'shop') {
    if (!LS.shop) return false;
    const n = shopAdd(q.items);
    toast(n ? 'Added ' + plural(n, 'item') : 'Already on your list');
    return true;
  }
  if (q.need || !LS.money || vlStop()) return false;
  const id = newId(), t = { k: q.k, p: q.p, c: q.c, n: q.note.slice(0, 80), d: todayStr(), at: Date.now() };
  putTx(id, t);
  toast((q.k === 'in' ? 'Added ' : 'Logged ') + gbpX(q.p) + (q.k === 'in' ? '' : ' · ' + mcat(q.c).n), () => dropTx(id, ymOf(t.d)));
  return true;
}

/* =====================================================================================================
   ON TODAY, IN THE BAR ABOVE THE ADD BOX, AND ON THE CLOCK
   ===================================================================================================== */
function alertTile(x) {
  const { s, n } = x, big = n === 0 ? '!' : n;
  const small = s.trial ? (n === 0 ? 'Free trial ends today' : n === 1 ? 'Free trial ends tomorrow' : 'days left of free trial') : n === 0 ? 'Payment today' : n === 1 ? 'Renews tomorrow' : T2('days until it renews', ruN(n, 'день', 'дня', 'дней') + ' до продления');
  return `<button class="due${n <= 1 ? ' hot' : ''}" data-act="sub-edit" data-sid="${esc(s.id)}" style="${tone(COLORS.peri)}"><b class="num">${big}</b><span class="dt"><span class="dl">${small}</span><span class="dn">${esc(s.n)}${mHid() ? '' : ' · ' + gbp(s.p)}</span></span></button>`;
}
function lifeTiles() { return !areaOn('money') ? '' : subAlerts().slice(0, 3).map(alertTile).join(''); }
function lifeBlock() { const A = areaOn('money') ? subAlerts() : []; return A.length ? `<div class="dues"><div class="hab-h"><h2>Payments <span class="n">${A.length}</span></h2></div><div class="due-l">${A.map(alertTile).join('')}</div></div>` : ''; }
function lifeBar(bar) { // the slim bar above the add box: a workout or sleep sound in progress, or wind-down time
  const onLife = S.view === 'life', L = S.glive, x = S.ssnd;
  let html = null, v = null, col = null;
  if (L && !(onLife && S.life === 'gym')) {
    v = 'gym'; col = COLORS.sky;
    html = `<span class="fdot"></span><b>Workout</b><span class="ft">${esc(L.n || '')}${L.re && L.re > Date.now() ? ' · rest' : ''}</span><span class="num">${L.re && L.re > Date.now() ? mmss(L.re - Date.now()) : mmss(Date.now() - L.s)}</span>`;
  } else if (x && !(onLife && S.life === 'sleep')) {
    v = 'sleep'; col = COLORS.lav;
    html = `<span class="fdot"></span><b>${soundLabel(x.kind)}</b><span class="ft">${x.end ? 'fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'playing'}</span><span class="num">${x.end ? mmss(Math.max(0, x.end - Date.now())) : ''}</span>`;
  } else if (S.settings.sleep && areaOn('sleep') && windState() === 'wind' && !(onLife && S.life === 'sleep') && S.view !== 'focus') {
    v = 'sleep'; col = COLORS.lav;
    html = `<span class="fdot"></span><b>Wind-down time</b><span class="ft">Lights out ${V.fromMin(sleepTimes().lo)}</span><span class="num">${untilMin(sleepTimes().lo)}</span>`;
  }
  if (!html) return false;
  bar.hidden = false; bar.dataset.act = 'life-go'; bar.dataset.v = v;
  const st = tone(col); if (bar.getAttribute('style') !== st) bar.setAttribute('style', st);
  if (bar.innerHTML !== html) bar.innerHTML = html;
  return true;
}
const lifeAwake = () => !!(S.glive && S.view === 'life' && S.life === 'gym' && (S.glive.re || Date.now() - USED < 10 * 60000)); // not for a workout you forgot to finish
function lifeDaily() {
  if (S.lastLifeDay !== todayStr()) { S.lastLifeDay = todayStr(); moneyCatchUp(); }
  const ae = document.activeElement;
  if (S.view === 'life' && !S.sheet && !S.glive && !(ae && ae.closest && ae.closest('main input')) && Math.floor(Date.now() / 60000) !== Math.floor((S.drawnAt || 0) / 60000)) render();
}
beat(() => { gymTick(); sleepTick(); nightTick(); keepSync(); }, 1000);

/* =====================================================================================================
   SHARED FROM ANOTHER APP (Android: Share → Dingus)
   ===================================================================================================== */
function lifeShared() { if (SHARED) sharedIn(SHARED); }
function sharedIn(q) { // it's other people's text: cleaned and cut short first, and a link inside the text is found (Android leaves the url empty)
  const { title, text, url } = DR.share(q); if (!title && !text && !url) return;
  const am = (text + ' ' + title).match(/£\s*(\d{1,6}(?:\.\d{1,2})?)/), items = splitItems(text), bad = DR.secret(title, text);
  const make = () => ({ title, text, url, when: 'today', p: am ? pence(am[1]) : null, items, bad, dr: bad ? [] : DR.read([title, text].filter((x, i, a) => x && a.indexOf(x) === i).join('\n') || url, new Date(), { title }) });
  const open = () => { if (store.tasks || Date.now() - t0 > 8000) { S.lsh = make(); openSheet('shared'); } else setTimeout(open, 300); }, t0 = Date.now();
  setTimeout(open, document.getElementById('boot') ? 2400 : 300);
}
function sharedHTML() {
  const L = S.lsh, title = sharedTitle();
  const D = L.dr.filter(e => e.d), many = L.items.length >= 2 && !L.url && !D.length;
  return `<div class="sh-h"><h2>${T2('Save to Dingus', 'Сохранить в Dingus')}</h2>${xBtn}</div>` +
    `<div class="shbox">${L.title ? `<b>${esc(L.title)}</b>` : ''}${L.text ? `<p>${esc(L.text.slice(0, 280))}${L.text.length > 280 ? '…' : ''}</p>` : ''}${L.url ? `<small>${esc(L.url.slice(0, 90))}</small>` : ''}</div>` +
    (L.bad ? `<p class="note-s">${NBAD()}</p>` : L.dr.length ? `<div class="shopt"><div class="sho-t"><span class="cap" style="${tone(COLORS.peach)}">${hico('tray')}</span><span><b>${T2('In the draft inbox', 'В черновики')}</b><small>${D.length ? D.slice(0, 3).map(e => `<span class="ti">${esc(e.t)}</span>: ${draftWhen(e)}`).join('<br>') + (D.length > 3 ? '…' : '') : T2('To give it a day later', 'Чтобы выбрать день позже')}</small></span></div><button class="btn${D.length ? ' pri' : ''} wide" data-act="sh-draft">${D.length > 1 ? T2(`Keep ${D.length} drafts`, `Сохранить: ${D.length} ${ruD(D.length)}`) : T2('Keep as a draft', 'Сохранить черновик')}</button></div>` : '') +
    `<div class="shopt"><div class="sho-t"><span class="cap" style="${tone(COLORS.peri)}">${I.list}</span><span><b>${T2('As a task', 'Как задачу')}</b><small>“${esc(title)}”${L.url ? T2(', with the link in its notes', ', ссылка будет в заметках') : ''}</small></span></div>` +
    `<div class="seg sm">${[['today', T2('Today', 'Сегодня')], ['week', T2('This week', 'На неделе')], ['none', T2('No date', 'Без даты')]].map(([k, l]) => `<button data-act="sh-when" data-v="${k}" aria-pressed="${L.when === k}">${l}</button>`).join('')}</div>` +
    `<button class="btn${many || L.p || D.length ? '' : ' pri'} wide" data-act="sh-task">${T2('Add task', 'Добавить задачу')}</button></div>` +
    (L.items.length ? `<div class="shopt"><div class="sho-t"><span class="cap" style="${tone(COLORS.peach)}">${lico('cart')}</span><span><b>${T2('On the shopping list', 'В список покупок')}</b><small>${esc(L.items.slice(0, 6).map(i => i.n).join(', ') + (L.items.length > 6 ? '…' : ''))}</small></span></div><button class="btn${many && !L.p ? ' pri' : ''} wide" data-act="sh-shop">${T2('Add ', 'Добавить ')}${plural(L.items.length, 'item')}</button></div>` : '') +
    (L.p ? `<div class="shopt"><div class="sho-t"><span class="cap" style="${tone(COLORS.mint)}">${lico('pound')}</span><span><b>${T2('As spending', 'Как трату')}</b><small>${gbpX(L.p)}${T2(', today', ', сегодня')}</small></span></div><button class="btn${D.length ? '' : ' pri'} wide" data-act="sh-spend">${T2('Log ', 'Записать ')}${gbpX(L.p)}</button></div>` : '');
}
function sharedTitle() {
  const L = S.lsh, first = (L.text.split('\n').map(x => x.trim()).find(Boolean) || '');
  let host = ''; try { host = new URL(L.url).hostname.replace(/^www\./, ''); } catch (_) {}
  return (L.title || first || (host ? 'Read: ' + host : 'Shared item')).slice(0, 90);
}

/* =====================================================================================================
   SHEETS, CLICKS, TYPING
   ===================================================================================================== */
function lifeSheet(k) {
  if (!LIFE_SHEETS.has(k)) return '';
  if (k === 'stmt') return stmtHTML();
  if (k === 'expick') return S.lpick ? pickHTML() : '';
  if (k === 'plan') return S.lplan ? planHTML() : '';
  if (k === 'breathe') return S.br ? breatheHTML() : '';
  if (k === 'gdone') return S.glive && S.lsh ? gFinishHTML() : '';
  if (!S.lsh) return '';
  return k === 'spend' ? spendHTML() : k === 'msetup' ? msetupHTML() : k === 'sub' ? subHTML() : k === 'item' ? itemHTML() : k === 'shopdone' ? shopDoneHTML()
    : k === 'exm' ? exmHTML() : k === 'wview' ? wviewHTML() : k === 'sleepset' ? sleepSetHTML() : k === 'shared' ? sharedHTML() : '';
}
function lifeClose(was) {
  if (was === 'mlock') S.lk = null; // a code on screen is forgotten here
  if (was === 'breathe' && S.br) { clearTimeout(S.br.t); S.br = null; }
  if (LIFE_SHEETS.has(was)) { S.lsh = null; S.lpick = null; S.lplan = null; }
  if (was === 'stmt') S.stm = null; // the statement is let go of here
}
function lifeAct(act, b) {
  const v = b && b.dataset ? b.dataset.v : undefined, L = S.lsh, num = x => +x;
  switch (act) {
    case 'life-go': lifeGo(v); break;
    case 'life-back': lifeGo(null); break;
    // money
    case 'm-new': openSpend(null, v === 'in' ? 'in' : 'out'); break;
    case 'm-edit': { const t = allTx().find(x => x.id === b.dataset.tid); if (t) openSpend(t); break; }
    case 'm-k': L.k = v; renderSheet(); break;
    case 'm-cat': L.c = v; renderSheet(); break;
    case 'm-day': L.d = v; renderSheet(); break;
    case 'm-save': spendSave(); break;
    case 'm-del': { const t0 = S.mtx[L.m] && S.mtx[L.m][L.id], id = L.id, m = L.m; closeSheet(); if (t0) { dropTx(id, m); toast('Deleted', () => putTx(id, t0)); } break; }
    case 'm-setup': openMoneySetup(); break;
    case 'ms-save': msetupSave(); break;
    case 'm-more': S.mshow += 30; render(); break;
    case 'qa-astask': { const t = $('#qain').value.trim(); S.qaTask = t; S.qa = V.parse(t, new Date()); renderPreview(); break; }
    case 'qa-medit': { const q = S.qa; if (q && q.life === 'money' && !q.need) { S.lsh = { k: q.k, amt: (q.p / 100).toFixed(2).replace(/\.00$/, ''), note: q.note, c: q.k === 'in' ? null : q.c, d: todayStr() }; clearQA(); openSheet('spend'); } break; }
    case 'qa-shop': { const q = S.qa, items = q && splitItems(q.title); if (items && items.length && LS.shop) { const n = shopAdd(items); clearQA(); toast(n ? 'Added ' + plural(n, 'item') + ' to your shopping list' : 'Already on your list', () => lifeGo('shop'), 'Show'); } break; }
    case 'sub-new': openSub(null); break;
    case 'sub-edit': { const s = subList().find(x => x.id === b.dataset.sid); if (s) openSub(s); break; }
    case 'sub-quick': L.n = v; renderSheet(); { const el = $('#sub-p'); if (el) el.focus(); } break;
    case 'sub-cyc': L.cyc = v; renderSheet(); break;
    case 'sub-save': subSave(); break;
    case 'sub-del': { const s0 = M().subs[L.id], id = L.id; closeSheet(); if (s0) { saveMoney({ subs: { [id]: null } }); toast(s0.n + ' deleted', () => saveMoney({ subs: { [id]: s0 } })); } break; }
    // shopping
    case 'sp-tick': { const id = b.closest('[data-iid]').dataset.iid, x = S.shop.items[id]; if (x) saveShop({ items: { [id]: { done: !x.done, at: x.done ? Date.now() : x.at } } }); break; }
    case 'sp-edit': { const id = b.closest('[data-iid]').dataset.iid, x = S.shop.items[id]; if (x) { S.lsh = { id, n: x.n, q: x.q || 1, c: x.c || 'other', p: x.p ? (x.p / 100).toFixed(2) : '', nt: x.nt || '', st: x.st || '' }; openSheet('item'); } break; }
    case 'sp-again': { const h = S.shop.hist[b.dataset.k]; if (h) shopAdd([{ n: h.n, q: 1 }]); break; }
    case 'sp-clear': { const n = clearTicked(); toast(plural(n, 'item') + ' cleared'); break; }
    case 'sp-done': { const tro = shopItems().filter(x => x.done).reduce((a, x) => a + (x.p || 0) * (x.q || 1), 0); S.lsh = { amt: tro ? (tro / 100).toFixed(2) : '', store: S.shopSt || '' }; } openSheet('shopdone'); setTimeout(() => { const el = $('#sp-amt'); if (el) el.focus(); }, 80); break;
    case 'sp-skip': { const n = clearTicked(); closeSheet(); toast(plural(n, 'item') + ' cleared'); break; }
    case 'sp-donesave': {
      const p = pence(L.amt); if (!p || p < 0) { toast('Type what you paid, like 23.40'); break; }
      if (vlStop()) break;
      const n = clearTicked(), id = newId(), t = { k: 'out', p, c: 'groc', n: (L.store.trim() || 'Food shop') + ' · ' + plural(n, 'item'), d: todayStr(), at: Date.now() };
      putTx(id, t); closeSheet(); toast('Logged ' + gbpX(p) + ' as groceries', () => dropTx(id, ymOf(t.d))); break;
    }
    case 'it-q': L.q = Math.max(1, Math.min(99, L.q + num(v))); renderSheet(); break;
    case 'it-aisle': L.c = v; renderSheet(); break;
    case 'it-save': { if (!L.n.trim()) { toast('Give it a name'); break; } const x = S.shop.items[L.id], pp = pence(L.p), part = { items: { [L.id]: { n: cap(L.n.trim()), q: L.q, c: L.c, p: pp && pp > 0 ? pp : null, nt: (L.nt || '').trim().slice(0, 60), st: L.st || '' } } }; if (pp > 0) part.hist = { [skey(L.n)]: { n: cap(L.n.trim()), c: L.c, p: pp } }; if (x && x.c !== L.c) part.cat = { [skey(L.n)]: L.c }; saveShop(part); closeSheet(); break; }
    case 'it-del': { const id = L.id, x0 = S.shop.items[id]; closeSheet(); saveShop({ items: { [id]: null } }); if (x0) toast(x0.n + ' removed', () => saveShop({ items: { [id]: x0 } })); break; }
    // gym
    case 'g-start': gStart(b.dataset.pid); break;
    case 'g-plan-new': openPlan(null); break;
    case 'g-plan-edit': { const p = planList().find(x => x.id === b.dataset.pid); if (p) openPlan(p); break; }
    case 'pl-sets': { const e = S.lplan.ex[num(b.dataset.i)]; e.sets = Math.max(1, Math.min(10, e.sets + num(v))); renderSheet(); break; }
    case 'pl-rm': S.lplan.ex.splice(num(b.dataset.i), 1); renderSheet(); break;
    case 'pl-up': { const i = num(b.dataset.i), E = S.lplan.ex; [E[i - 1], E[i]] = [E[i], E[i - 1]]; renderSheet(); break; }
    case 'pl-add': openPick('plan'); break;
    case 'pl-save': { const P = S.lplan; if (!P.n.trim()) { toast('Give the workout a name'); const el = $('#pl-n'); if (el) el.focus(); break; } const id = P.id || newId(), old = P.id && S.gym.plans[P.id]; const was = old && shWas(), part = { n: P.n.trim(), ex: P.ex, at: old ? old.at || Date.now() : Date.now() }; if (was) { if (was.n === P.n) delete part.n; if (sameAs(was.ex, P.ex)) delete part.ex; } saveGym({ plans: { [id]: part } }); closeSheet(); toast(P.id ? 'Saved' : P.n.trim() + ' saved'); break; }
    case 'pl-del': { const id = S.lplan.id, p0 = S.gym.plans[id]; closeSheet(); if (p0) { saveGym({ plans: { [id]: null } }); toast(p0.n + ' deleted', () => saveGym({ plans: { [id]: p0 } })); } break; }
    case 'ex-g': S.lpick.g = v === 'All' ? null : v; renderSheet(); break;
    case 'ex-pick': pickDone(b.dataset.x); break;
    case 'ex-new': { const n = cap(S.lpick.q.trim()).slice(0, 40); if (!n) break; const id = 'c' + newId(); saveGym({ custom: { [id]: { n, g: S.lpick.g || 'Other', k: 'w', rest: 120 } } }); pickDone(id); break; }
    case 'ex-back': if (S.lpick && S.lpick.to === 'swap') openSheet('swap'); else if (S.lpick && S.lpick.to === 'plan' && S.lplan) { S.lpick = null; openSheet('plan'); } else closeSheet(); break;
    case 'g-set': gSet(num(b.dataset.i), num(b.dataset.j)); break;
    case 'g-addset': { const e = S.glive.ex[num(b.dataset.i)], last = e.sets[e.sets.length - 1]; e.sets.push(Object.assign(blankSet(), last && last.ok ? { w: last.w, r: last.r } : {})); saveLive(); render(); break; }
    case 'g-rmset': { const e = S.glive.ex[num(b.dataset.i)]; if (e.sets.length > 1) { e.sets.pop(); saveLive(); render(); } break; }
    case 'g-exm': S.lsh = { i: num(b.dataset.i) }; openSheet('exm'); break;
    case 'exm-rest': S.glive.ex[L.i].rest = num(v); saveLive(); renderSheet(); render(); break;
    case 'exm-rm': { const i = L.i, e0 = S.glive.ex[i]; S.glive.ex.splice(i, 1); saveLive(); closeSheet(); render(); toast(exDef(e0.x).n + ' removed', () => { S.glive.ex.splice(i, 0, e0); saveLive(); render(); }); break; }
    case 'exm-up': { const i = L.i, E = S.glive.ex; if (i > 0) { [E[i - 1], E[i]] = [E[i], E[i - 1]]; saveLive(); } closeSheet(); render(); break; }
    case 'g-addex': openPick('live'); break;
    case 'g-rest': { const G = S.glive; if (!G) break; if (v === 'skip') G.re = null; else if (G.re) { G.re = Math.max(Date.now() + 1000, G.re + num(v) * 1000); G.rt = Math.max(G.rt, Math.round((G.re - Date.now()) / 1000)); } saveLive(); render(); break; }
    case 'g-finish': S.lsh = { saveAs: !S.glive.plan && S.glive.ex.length > 0, name: S.glive.n && S.glive.n !== 'Workout' ? S.glive.n : '' }; openSheet('gdone'); break;
    case 'gd-save': gSave(); break;
    case 'g-discard': { const g0 = S.glive; S.glive = null; saveLive(false, { id: g0.id, u: g0.u || 0 }); render(); toast('Workout discarded', () => { S.glive = g0; saveLive(); lifeGo('gym'); }); break; }
    case 'g-view': S.lsh = { wid: b.dataset.wid, m: b.dataset.m }; openSheet('wview'); break;
    case 'wv-del': { const { wid, m } = L, w0 = S.gwk[m] && S.gwk[m][wid]; closeSheet(); if (w0) { S.gwk[m] = Object.assign({}, S.gwk[m], { [wid]: null }); mergeTo(LS.gmonths.doc(m), 'gm' + m, { w: { [wid]: null } }); scheduleRender(); toast('Workout deleted', () => { S.gwk[m] = Object.assign({}, S.gwk[m], { [wid]: w0 }); mergeTo(LS.gmonths.doc(m), 'gm' + m, { w: { [wid]: w0 } }); scheduleRender(); }); } break; }
    // sleep
    case 'sl-sound': setSleep({ sound: v }); if (S.ssnd) { S.ssnd.kind = v; soundPlay(v, SLP().vol); sleepFade(); } render(); break;
    case 'sl-timer': setSleep({ timer: num(v) }); if (S.ssnd) { S.ssnd.end = num(v) ? Date.now() + num(v) * 60000 : null; soundStop(true); soundPlay(S.ssnd.kind, SLP().vol); sleepFade(); } render(); break;
    case 'sl-play': sleepPlay(); break;
    case 'sl-stop': sleepStop(); break;
    case 'sl-night': S.night = true; render(); break;
    case 'sl-nightoff': S.night = false; render(); break;
    case 'sl-set': { const s = SLP(); S.lsh = { wake: s.wake, need: s.need, caf: s.caf || '14:00' }; openSheet('sleepset'); break; }
    case 'sl-need': L.need = num(v); renderSheet(); break;
    case 'sl-save': if (/^\d{2}:\d{2}$/.test(L.wake)) { setSleep({ wake: L.wake, need: L.need, caf: /^\d{2}:\d{2}$/.test(L.caf || '') ? L.caf : '14:00' }); closeSheet(); render(); remindSync(); } else toast('Pick a time to get up'); break;
    case 'br-start': brStart(v); break;
    // shared
    case 'sh-when': L.when = v; renderSheet(); break;
    case 'sh-draft': { const D = L.dr.some(e => e.d) ? L.dr.filter(e => e.d) : L.dr, r = draftsAdd(D, { s: 'share', u: L.url, x: L.text || L.title }); closeSheet(); S.drmsg = r.full ? T2('The inbox is full. Clear some drafts first.', 'Черновиков слишком много. Сначала убери лишние.') : r.n ? '' : T2('You already have that one.', 'Такой черновик уже есть.'); openSheet('drafts'); break; }
    case 'sh-task': {
      const td = todayStr(), t = newTask({ title: sharedTitle(), notes: [L.title && L.text ? L.text : '', L.url].filter(Boolean).join('\n'), date: L.when === 'today' ? td : null, week: L.when === 'week' ? curWeek() : null, start: null, duration: null, repeat: null, priority: 'medium' });
      putTask(t); closeSheet(); addedToast(t); break;
    }
    case 'sh-shop': { const n = shopAdd(L.items); closeSheet(); lifeGo('shop'); toast(n ? 'Added ' + plural(n, 'item') : 'Already on your list'); break; }
    case 'sh-spend': { const p = L.p; S.lsh = { k: 'out', amt: (p / 100).toFixed(2), note: L.title.slice(0, 80), c: null, d: todayStr() }; openSheet('spend'); break; }
  }
}
function lifeInput(e) {
  const t = e.target, id = t.id || '', L = S.lsh;
  if (id === 'm-amt' && L) { L.amt = t.value; return true; }
  if (id === 'm-note' && L) { L.note = t.value; const c = $('#m-cats'); if (c && !L.c) c.innerHTML = catChips(guessCat(L.note)); return true; }
  if (id === 'm-date' && L) { if (t.value) { L.d = t.value; } return true; }
  if ((id === 'ms-bal' || id === 'ms-payp' || id === 'ms-payd') && L) { L[{ 'ms-bal': 'bal', 'ms-payp': 'payp', 'ms-payd': 'payd' }[id]] = t.value; return true; }
  if (id === 'sub-n' && L) { L.n = t.value; return true; }
  if (id === 'sub-p' && L) { L.amt = t.value; if (L.cur !== 'GBP' && !L.gbpOwn) { bRateFill(L); const g = $('#sub-g'); if (g) g.value = L.gbp || ''; } return true; }
  if (id === 'sub-g' && L) { L.gbp = t.value; L.gbpOwn = true; return true; }
  if (id === 'sub-next' && L) { L.next = t.value; return true; }
  if (id === 'it-n' && L) { L.n = t.value; return true; }
  if ((id === 'sp-amt' || id === 'sp-store') && L) { L[id === 'sp-amt' ? 'amt' : 'store'] = t.value; return true; }
  if (id === 'pl-n' && S.lplan) { S.lplan.n = t.value; return true; }
  if (id === 'ex-q' && S.lpick) { S.lpick.q = t.value; const l = $('#ex-list'); if (l) l.innerHTML = pickList(); return true; }
  if (id === 'gd-name' && L) { L.name = t.value; return true; }
  if (id === 'g-name' && S.glive) { S.glive.n = t.value.slice(0, 40); saveLive(true); return true; }
  const g = id.match(/^g([wr])-(\d+)-(\d+)$/);
  if (g && S.glive) { const z = S.glive.ex[+g[2]] && S.glive.ex[+g[2]].sets[+g[3]]; if (z) { z[g[1]] = t.value.replace(/[^\d.,]/g, '').slice(0, 6); saveLive(true); } return true; }
  if (id === 'sl-vol') { setSleep({ vol: +t.value }, true); clearTimeout(S.slvT); S.slvT = setTimeout(saveSettings, 600); if (S.ssnd) sleepFade(); return true; }
  if (id === 'sl-wake' && L) { L.wake = t.value; return true; }
  if (id === 'sl-caf' && L) { L.caf = t.value; return true; }
  return false;
}
function lifeChange(e) {
  const t = e.target, id = t.id || '', L = S.lsh;
  if (id === 'm-date' && L) { if (t.value) { L.d = t.value; renderSheet(); } return true; }
  if (id === 'sub-warn' && L) { L.warn = +t.value; return true; }
  if (id === 'sub-trial' && L) { L.trial = t.checked; renderSheet(); return true; }
  if (id === 'gd-plan' && L) { L.saveAs = t.checked; renderSheet(); return true; }
  if (id === 'sl-wake' && L) { L.wake = t.value; return true; }
  if (id === 'sl-caf' && L) { L.caf = t.value; return true; }
  return ['m-amt', 'm-note', 'ms-bal', 'ms-payp', 'ms-payd', 'sub-n', 'sub-p', 'sub-g', 'sub-next', 'it-n', 'sp-amt', 'sp-store', 'pl-n', 'ex-q', 'gd-name', 'g-name', 'sl-vol'].includes(id) || /^g[wr]-/.test(id);
}
function lifeKey(e) {
  if (e.key !== 'Enter') return false;
  const id = (e.target && e.target.id) || '', next = sel => { e.preventDefault(); const el = $(sel); if (el) el.focus(); return true; };
  const run = f => { e.preventDefault(); f(); return true; };
  if (id === 'm-amt') return next('#m-note');
  if (id === 'm-note') return run(spendSave);
  if (id === 'ms-bal') return next('#ms-payd');
  if (id === 'ms-payp') return run(msetupSave);
  if (id === 'sub-n') return next('#sub-p');
  if (id === 'sub-p') return run(subSave);
  if (id === 'it-n') return run(() => lifeAct('it-save'));
  if (id === 'sp-amt' || id === 'sp-store') return run(() => lifeAct('sp-donesave'));
  if (id === 'pl-n' || id === 'gd-name' || id === 'g-name') return run(() => e.target.blur());
  if (id === 'ex-q') return run(() => { const f = $('#ex-list [data-act]'); if (f) f.click(); });
  const g = id.match(/^g([wr])-(\d+)-(\d+)$/);
  if (g) return g[1] === 'w' ? next('#gr-' + g[2] + '-' + g[3]) : run(() => { e.target.blur(); gSet(+g[2], +g[3]); });
  return false;
}

/* ---------- backup ---------- */
function lifeExport() {
  const sealed = vlOn(); // encrypted: it's only in "docs", still sealed
  return { money: sealed ? undefined : S.money, moneyMonths: sealed ? undefined : S.mtx, shop: S.shop, gym: S.gym ? { plans: S.gym.plans, custom: S.gym.custom } : null, gymMonths: S.gwk };
}
function lifeImport(d) {
  if (!d || typeof d !== 'object') return;
  const obj = x => x && typeof x === 'object' && !Array.isArray(x);
  if (vlMiss()) { if (obj(d.money)) vlStop(); d = Object.assign({}, d, { money: null, moneyMonths: null }); }
  if (obj(d.money)) saveMoney({ bal: d.money.bal || null, pay: d.money.pay || null, subs: d.money.subs || {}, learn: d.money.learn || {}, goals: d.money.goals || {}, buys: d.money.buys || {}, subNo: d.money.subNo || {} });
  if (obj(d.moneyMonths)) for (const m in d.moneyMonths) if (/^\d{4}-\d{2}$/.test(m) && obj(d.moneyMonths[m])) { S.mtx[m] = Object.assign({}, S.mtx[m], d.moneyMonths[m]); txPut(m, d.moneyMonths[m]); }
  if (obj(d.shop)) saveShop({ items: d.shop.items || {}, hist: d.shop.hist || {}, cat: d.shop.cat || {}, cards: d.shop.cards || {}, usual: d.shop.usual || null });
  if (obj(d.gym)) saveGym({ plans: d.gym.plans || {}, custom: d.gym.custom || {} });
  if (obj(d.gymMonths)) for (const m in d.gymMonths) if (/^\d{4}-\d{2}$/.test(m) && obj(d.gymMonths[m])) { S.gwk[m] = Object.assign({}, S.gwk[m], d.gymMonths[m]); mergeTo(LS.gmonths && LS.gmonths.doc(m), 'gm' + m, { w: d.gymMonths[m] }); }
}
