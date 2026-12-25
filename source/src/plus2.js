/* =====================================================================================================
   PLUS 2: Money, Shopping and Gym upgrades, the home-screen widget and card payments from bank notifications.
   - Money: "Your usual" one-tap spends and autofill from the last time you typed the same thing (Cashew, Budgy);
     savings goals (Monzo pots, Cashew goals); bill and free-trial notifications the day before (Fineyo).
   - Card payments (opt-in, phone app only): Dingus can read bank app notifications such as "£4.50 at Tesco" and
     offer "Log it?". Nothing is saved until you tap; the notification text stays on the phone.
   - Shopping: prices with a running total (AnyList), shops (Bring!'s lists per store), notes, your usual shop,
     loyalty cards with a barcode (Bring!, Stocard), sharing, and "Buy again" that knows what's due.
   - Gym: suggested weight and reps from last time (double progression: add reps until the top of the range, then
     add weight; Hevy Pro and Strong do the same), warm-up sets and plates per side (Strong's calculators),
     and progress per exercise.
   ===================================================================================================== */

/* ---------- Money: usual spends, autofill, savings goals ---------- */
function usualSpends() {
  const from = V.addDays(todayStr(), -120), by = {};
  for (const t of allTx()) {
    if (t.k !== 'out' || t.s || t.d < from || !t.n || /^\S+ · \d+ items?$/.test(t.n)) continue;
    const k = skey(t.n) + '|' + t.p, o = by[k] || (by[k] = { n: t.n, p: t.p, c: t.c, k: 0, last: '' });
    o.k++; if (t.d > o.last) o.last = t.d;
  }
  return Object.values(by).filter(o => o.k >= 2).sort((a, b) => b.k - a.k || b.last.localeCompare(a.last)).slice(0, 6);
}
function usualChips() {
  const L = mHid() ? [] : usualSpends(); if (!L.length) return '';
  return `<div class="fld"><span class="lb">Your usual <span class="muted">· one tap logs it for today</span></span><div class="chips">${L.map((o, i) => `<button class="chip" data-act="m-usual" data-v="${i}" style="${tone(COLORS[mcat(o.c).c])}">${esc(o.n)} <b class="num">${gbp(o.p)}</b></button>`).join('')}</div></div>`;
}
function lastSpendLike(note) {
  const k = skey(note); if (k.length < 2 || mHid()) return null;
  return allTx().find(t => t.k === 'out' && !t.s && skey(t.n) === k) || null;
}
const goalList = () => kept(M().goals).map(([id, g]) => Object.assign({ id }, g)).sort((a, b) => (a.at || 0) - (b.at || 0));
function goalsCard() {
  const L = goalList();
  let h = `<div class="card"><h2 class="ch">Savings goals${L.length ? `<button class="lnk cn" data-act="gl-new">+ Add</button>` : ''}</h2>`;
  if (!L.length) return h + `<p class="muted">Saving for something, like a trip or a laptop? Add a goal and tick off what you put aside.</p><button class="btn wide" data-act="gl-new">${lico('plus')}Add a savings goal</button></div>`;
  return h + L.map(g => { const pc = Math.min(100, Math.round((g.saved || 0) / Math.max(1, g.target) * 100)), left = Math.max(0, g.target - (g.saved || 0));
    let per = ''; if (g.by && left) { const wks = Math.max(1, Math.ceil(dayDiff(todayStr(), g.by) / 7)); per = dayDiff(todayStr(), g.by) > 0 ? ` · ${gbp(Math.ceil(left / wks), true)} a week to reach it by ${shortDay(g.by)}` : ' · the date has passed'; }
    return `<button class="goal" data-act="gl-edit" data-v="${esc(g.id)}" style="${tone(COLORS.mint)}"><span class="gl-t"><b translate="no">${esc(g.n)}</b><span class="num">${gbp(g.saved || 0, true)} of ${gbp(g.target, true)}</span></span><i class="mc-bar"><i style="width:${Math.max(2, pc)}%"></i></i><small>${pc >= 100 ? 'Reached. Well done.' : gbp(left, true) + ' to go' + per}</small></button>`; }).join('') + '</div>';
}
function openGoal(id) {
  const g = id && M().goals && M().goals[id];
  S.pgl = g ? { id, n: g.n, t: (g.target / 100).toFixed(2).replace(/\.00$/, ''), by: g.by || '', add: '' } : { n: '', t: '', by: '', add: '' };
  openSheet('goal');
}
function goalHTML() {
  const G = S.pgl, g = G.id && M().goals[G.id];
  return `<div class="sh-h"><h2 id="shTitle">${G.id ? esc(g.n) : 'Add a savings goal'}</h2>${xBtn}</div>` +
    (G.id ? `<p class="sub">${gbp(g.saved || 0)} saved of ${gbp(g.target)}.</p><div class="fld"><span class="lb">Put money aside</span><div class="chips">${[500, 1000, 2500, 5000].map(p => `<button class="chip" data-act="gl-add" data-v="${p}">+${gbp(p, true)}</button>`).join('')}</div>` +
      `<div class="amt-in sm"><span>£</span><input id="gl-add" aria-label="${T2('Other amount, in pounds', 'Другая сумма, в фунтах')}" class="tin tsm" inputmode="decimal" placeholder="Other amount" value="${esc(G.add)}"><button class="btn" data-act="gl-addx">Add</button><button class="btn" data-act="gl-take">Take out</button></div></div>` : '') +
    `<div class="fld"><label for="gl-n">Name</label><input id="gl-n" class="tin tsm" maxlength="40" placeholder="e.g. Summer trip" value="${esc(G.n)}"></div>` +
    `<div class="fld"><label for="gl-t">Target</label><div class="amt-in"><span>£</span><input id="gl-t" class="tin" inputmode="decimal" placeholder="0.00" value="${esc(G.t)}"></div></div>` +
    `<div class="fld"><label for="gl-by">By <span class="muted">Optional</span></label>${dateBox('gl-by', G.by, { min: V.addDays(todayStr(), 1), label: T2('By', 'К какому дню') })}<p class="hint2">Dingus works out how much a week that is. Savings goals don’t change your balance: they’re a record of what you’ve put aside.</p></div>` +
    `<div class="sh-f">${G.id ? '<button class="btn del" data-act="gl-del">Delete</button>' : ''}<span class="sp"></span><button class="btn pri" data-act="gl-save">Save</button></div>`;
}

/* ---------- card payments from bank notifications (phone app) ---------- */
async function bankSync(last) {
  if (!NATIVE || !(S.settings.bank || last)) return;
  await bankLogged();
  try { const r = await nat('getCaptures'); const L = (r && r.items) || []; const sig = JSON.stringify(L); if (sig !== S.capSig) { S.capSig = sig; S.caps = L; scheduleRender(); } } catch (_) {}
}
// "Log it" pressed on the notification: the phone kept the payment, and here it joins your spending. Its id makes sure of once.
async function bankLogged() {
  if (!natHas('getBankLog') || !LS.months || S.capBusy || !S.mtxLoaded || vlMiss()) return; // kept on the phone, encrypted, until Money can be opened
  S.capBusy = true;
  try {
    const r = await nat('getBankLog'), L = ((r && r.items) || []).filter(c => c && c.id && c.p > 0), made = [], seen = capSeen(), ref0 = REFN;
    for (const c of L) { const t = capTx(c), id = 'cp' + c.id, m = ymOf(t.d); if (seen.includes(c.id) || (S.mtx[m] || {})[id] || stTwin(t)) continue; putTx(id, t); made.push([id, m, t, c.id]); }
    if (L.length) capSeen(seen.concat(L.map(c => c.id)));
    if (made.length) { const t = made[0][2]; toast(made.length === 1 ? 'Logged ' + gbpX(t.p) + ' · ' + mcat(t.c).n : T2('Logged ' + plural(made.length, 'payment'), 'Записано оплат: ' + made.length), () => made.forEach(([id, m]) => dropTx(id, m))); }
    if (L.length) { // the phone lets go of a payment only once it's safely saved online: offline, it's kept until next time
      await Promise.all(made.map(([, m]) => queues.get('mt' + m)));
      const a = await store.db.settled(), bad = REFN > ref0;
      if (a.ok && !bad) await nat('clearBankLog', { ids: L.map(c => c.id) }); else if (bad) capSeen(capSeen().filter(k => !made.some(x => x[3] === k))); // refused: try them again next time
    }
  } catch (_) {}
  S.capBusy = false;
}
// Which payments have already been added on this phone, so one you undid (or that's still on its way) isn't added twice
function capSeen(L) { try { if (L) localStorage.setItem('vasek.capseen', JSON.stringify([...new Set(L)].slice(-300))); return JSON.parse(localStorage.getItem('vasek.capseen') || '[]'); } catch (_) { return L || []; } }
function capTx(c) { const n = cap(String(c.who || 'Card payment').slice(0, 60)); return { k: 'out', p: c.p, c: guessCat(n), n, d: V.ymd(new Date(c.at)), at: c.at }; }
function bankOff() { // what you already said to log is saved first; everything else caught on the phone is deleted
  bankSync(true).then(() => nat('setBank', { on: false })).then(() => { S.caps = []; S.capSig = ''; scheduleRender(); refreshPerm(); }).catch(() => {});
  S.settings.bank = false; saveSettings(); renderSheet(); scheduleRender();
  toast('Turned off, and the payments it had caught are deleted');
}
function capsCard() {
  const L = (S.caps || []).slice(0, 5); if (!L.length || !S.settings.bank) return '';
  return `<div class="card capc"><h2 class="ch">Card payments to log<span class="cn">From your bank’s notifications</span></h2>` + L.map(c => `<div class="caprow"><span class="rt"><b class="num">${gbp(c.p)}</b><small>${esc(c.who || 'Card payment')} · ${esc(hhmm(c.at))}${V.ymd(new Date(c.at)) !== todayStr() ? ' ' + esc(shortDay(V.ymd(new Date(c.at)))) : ''}</small></span>` +
    `<button class="btn" data-act="cap-no" data-v="${esc(c.id)}">Skip</button><button class="btn pri" data-act="cap-log" data-v="${esc(c.id)}">Log it</button></div>`).join('') + '</div>';
}
function capLog(id) {
  const c = (S.caps || []).find(x => x.id === id); if (!c || vlStop()) return;
  const t = capTx(c), tid = 'cp' + c.id; if (stTwin(t)) { capDrop(id); toast(T2('Already here, from your statement', 'Уже есть, из выписки')); return; }
  putTx(tid, t); capDrop(id); toast('Logged ' + gbpX(c.p) + ' · ' + mcat(t.c).n, () => dropTx(tid, ymOf(t.d)));
}
function capDrop(id) { S.caps = (S.caps || []).filter(x => x.id !== id); S.capSig = ''; nat('dropCapture', { id }).catch(() => {}); scheduleRender(); }
function bankSetHTML() {
  if (!NATIVE || !areaOn('money')) return '';
  const on = !!S.settings.bank, P = S.perm || {};
  return `<div class="fld"><span class="lb">Card payments</span><label class="tog"><input type="checkbox" id="s-bank"${on ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Offer to log card payments</b><small>When you pay by card, Dingus asks “Log £4.50 at Tesco?”, and one tap adds it. Nothing is added until you tap.</small></span></label>` +
    (on && P.bank === false ? '<button class="btn" data-act="cap-perm">Allow notification access</button><p class="note-s">Android asks you to switch Dingus on under “Notification access”. It only reads notifications from banking and wallet apps.</p>' + BANKHELP : '') +
    (on ? `<p class="note-s">${T2('It only looks at notifications from banking and wallet apps:', 'Он смотрит только уведомления банков и кошельков:')} <span translate="no">Revolut, Monzo, Starling, Barclays, HSBC, Lloyds, Halifax, NatWest, RBS, Santander, Nationwide, first direct, TSB, Metro, Chase, Curve, Monese, Google Wallet, Samsung Wallet</span>. ${natHas('getBankLog') ? T2('It keeps the amount, the shop and the time, encrypted on this phone, never your balance or account number.', 'Он хранит только сумму, магазин и время, в зашифрованном виде на этом телефоне. Баланс и номер счёта не сохраняются.') : ''}</p>` +
      (natHas('getBankLog') ? '' : `<p class="note-s stold">${T2('One-tap logging needs the newest phone app.', 'Для записи одним нажатием нужна новая версия приложения.')} <button class="lnk" data-act="app-get">Get it</button></p>`) + '<button class="btn" data-act="cap-off">Turn off and delete captured payments</button>' : '') + '</div>';
}

/* ---------- Shopping ---------- */
const STORES = ['Tesco', 'Sainsbury’s', 'Aldi', 'Lidl', 'Asda', 'Waitrose', 'M&S', 'Co-op', 'Boots', 'Superdrug'];
const usedStores = () => [...new Set(shopItems().map(x => x.st).filter(Boolean))];
function shopTop() {
  const items = shopItems(), todo = items.filter(x => !x.done), st = usedStores(), Sh = S.shop || {}, cards = kept(Sh.cards), usual = kept(Sh.usual);
  const sum = L => L.reduce((a, x) => a + (x.p || 0) * (x.q || 1), 0), priced = todo.filter(x => x.p).length;
  let h = '<div class="shtop">';
  if (st.length) h += `<div class="chips stf" role="group" aria-label="Shop">${['', ...st].map(s => `<button class="chip" data-act="sp-st" data-v="${esc(s)}" aria-pressed="${(S.shopSt || '') === s}">${s ? esc(s) : 'All shops'}</button>`).join('')}</div>`;
  h += '<div class="chips shact">' +
    (usual.length ? `<button class="chip" data-act="sp-usual">${lico('plus')}Usual shop</button>` : todo.length >= 3 ? `<button class="chip" data-act="sp-usave">Save as usual shop</button>` : '') +
    (cards.length ? cards.map(([id, c]) => `<button class="chip" data-act="lc-show" data-v="${esc(id)}">${lico('ticket')}${esc(c.n)}</button>`).join('') : '') +
    `<button class="chip" data-act="lc-new">${lico('ticket')}${cards.length ? '+' : 'Add a loyalty card'}</button>` +
    (todo.length ? `<button class="chip" data-act="sp-share">${lico('share')}Share list</button>` : '') + '</div>';
  if (priced) h += `<p class="shsum num">About ${gbpX(sum(todo))} for ${plural(priced, 'priced item')}${priced < todo.length ? ` (${todo.length - priced} without a price)` : ''}</p>${shopFits(sum(todo))}`;
  return h + '</div>';
}
function buyAgain2() { // what's usually bought again around now comes first
  const on = new Set(shopItems().map(x => skey(x.n))), now = Date.now();
  return kept(S.shop && S.shop.hist).filter(([k]) => !on.has(k)).map(([k, x]) => {
    const ts = (x.ts || []).filter(Boolean).sort(), gaps = ts.slice(1).map((t, i) => t - ts[i]), every = gaps.length >= 1 ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null;
    const due = every && x.t && now - x.t >= every * 0.85;
    return [k, x, due, every];
  }).sort((a, b) => (b[2] - a[2]) || ((b[1].k || 0) - (a[1].k || 0)) || ((b[1].t || 0) - (a[1].t || 0))).slice(0, 12);
}
function shareList() {
  const todo = shopItems().filter(x => !x.done && (!S.shopSt || x.st === S.shopSt));
  const txt = 'Shopping list\n' + AISLES.map(a => todo.filter(x => (x.c || 'other') === a.k)).filter(L => L.length).flat().map(x => '• ' + x.n + (x.q > 1 ? ' × ' + x.q : '') + (x.nt ? ' (' + x.nt + ')' : '')).join('\n');
  if (navigator.share) navigator.share({ text: txt }).catch(() => {});
  else navigator.clipboard.writeText(txt).then(() => toast('List copied. Paste it into a message.')).catch(() => toast('Couldn’t copy'));
}
// Loyalty cards: the number shown as a Code 128 barcode (what Tesco Clubcard, Nectar and Boots use at the till)
function code128(txt) {
  const P = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
  const digits = /^\d+$/.test(txt) && txt.length % 2 === 0;
  const codes = digits ? [105].concat(txt.match(/\d\d/g).map(Number)) : [104].concat([...txt].map(c => Math.max(0, Math.min(94, c.charCodeAt(0) - 32))));
  let sum = codes[0]; for (let i = 1; i < codes.length; i++) sum += codes[i] * i;
  codes.push(sum % 103, 106);
  let x = 10, bars = ''; const W = codes.reduce((a, c) => a + P[c].split('').reduce((s, n) => s + +n, 0), 0) + 20;
  for (const c of codes) P[c].split('').forEach((n, i) => { if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${n}" height="60"/>`; x += +n; });
  return `<svg class="bcode" viewBox="0 0 ${W} 60" preserveAspectRatio="none" role="img" aria-label="Barcode ${esc(txt)}">${bars}</svg>`;
}
function lcHTML() {
  const C = S.plc;
  if (C.show) { const c = S.shop.cards[C.show]; if (!c) return '';
    return `<div class="sh-h"><h2 id="shTitle">${esc(c.n)}</h2>${xBtn}</div><div class="lcard">${code128(String(c.num).replace(/\s+/g, ''))}<b class="num">${esc(c.num)}</b></div><p class="note-s">Turn your screen brightness up if the scanner struggles.</p>` +
      `<div class="sh-f"><button class="btn del" data-act="lc-del">Delete</button><span class="sp"></span><button class="btn pri" data-act="close">Done</button></div>`; }
  return `<div class="sh-h"><h2 id="shTitle">Add a loyalty card</h2>${xBtn}</div><div class="fld"><span class="lb">Which card</span><div class="chips">${['Tesco Clubcard', 'Nectar', 'Boots Advantage', 'Lidl Plus', 'Co-op', 'Waitrose'].map(n => `<button class="chip" data-act="lc-name" data-v="${esc(n)}" aria-pressed="${C.n === n}">${esc(n)}</button>`).join('')}</div></div>` +
    `<div class="fld"><label for="lc-n">Name</label><input id="lc-n" class="tin tsm" maxlength="30" value="${esc(C.n)}"></div><div class="fld"><label for="lc-num">Card number</label><input id="lc-num" class="tin tsm num" inputmode="numeric" autocomplete="off" maxlength="40" placeholder="The long number on the card" value="${esc(C.num)}"></div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="lc-save">Save</button></div>`;
}

/* ---------- Gym: what to lift next time ---------- */
const BIG = new Set(['bench', 'squat', 'deadlift', 'ohp', 'row']), LEGBIG = new Set(['squat', 'deadlift', 'legpress', 'rdl', 'hipthrust']);
const DB = new Set(['dbbench', 'incdb', 'dbrow', 'goblet', 'bss', 'lunge', 'dbohp', 'latraise', 'reardelt', 'shrug', 'dbcurl', 'hammer', 'ohext']);
const BAR = new Set(['bench', 'squat', 'deadlift', 'ohp', 'row', 'rdl', 'hipthrust', 'curl', 'skull']);
const repRange = x => x === 'plank' ? [30, 60] : BIG.has(x) ? [5, 8] : [8, 12];
const wStep = (x, w = 0) => LEGBIG.has(x) ? 5 : ['latraise', 'reardelt', 'fly'].includes(x) || (DB.has(x) && w < 10) ? 1 : DB.has(x) ? 2 : 2.5;
function gSuggest(x, j) {
  const D = exDef(x), pv = prevSets(x); if (!pv.length) return null;
  const work = pv.filter(z => z.r > 0), [lo, hi] = repRange(x), p = pv[j] || pv[pv.length - 1];
  if (!work.length || !p) return null;
  if (D.k === 'b' && !(p.w > 0)) { const top = x === 'plank' ? 5 : 1; return { w: 0, r: p.r + top, why: x === 'plank' ? 'Try 5 seconds more than last time' : 'Try one more rep than last time' }; }
  const allTop = work.every(z => z.r >= hi), w = Math.max(...work.map(z => z.w || 0));
  if (allTop) return { w: Math.round((w + wStep(x, w)) * 100) / 100, r: lo, up: true, why: `You hit ${hi} reps on every set last time, so add ${kg(wStep(x, w))} kg and start again at ${lo}` };
  return { w: p.w, r: Math.min(hi, p.r + 1), why: `Same weight, aim for one more rep (${lo} to ${hi} reps, then add weight)` };
}
const roundTo = (v, s) => Math.round(v / s) * s;
function warmups(x, w) {
  if (!(w > 0) || !(BIG.has(x) || LEGBIG.has(x) || ['dbbench', 'incdb', 'dbohp', 'goblet'].includes(x))) return [];
  const bar = BAR.has(x), base = bar ? 20 : 0, st = bar ? 2.5 : wStep(x, w);
  if (w <= base + 5) return [];
  return [[0.5, 5], [0.7, 3], [0.85, 1]].map(([f, r]) => [Math.max(base, roundTo(w * f, st)), r]).filter(([v], i, A) => v < w && (!i || v > A[i - 1][0]));
}
function plates(w) { // per side on a 20 kg bar
  let side = (w - 20) / 2; if (side <= 0) return null;
  const out = []; for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (side >= p - 1e-6) { out.push(p); side -= p; }
  return side > 0.01 ? null : out;
}
function exTrend(x) { // best estimated one-rep max per workout, oldest first
  return exHistory(x).slice(0, 16).reverse().map(o => ({ d: V.ymd(new Date(o.w.s)), v: Math.max(...o.e.sets.map(z => e1(z.w, z.r))) }));
}
function sparkSVG(P, col) {
  if (P.length < 2) return '';
  const mn = Math.min(...P.map(p => p.v)), mx = Math.max(...P.map(p => p.v)), r = mx - mn || 1, W = 280, H = 70;
  const pts = P.map((p, i) => [8 + i / (P.length - 1) * (W - 16), H - 10 - (p.v - mn) / r * (H - 22)]);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" style="${tone(col)}" role="img" aria-label="Progress from ${esc(one(P[0].v))} to ${esc(one(P[P.length - 1].v))}"><polyline points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}"/>${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length - 1 ? 4 : 2.5}"/>`).join('')}</svg>`;
}
function progressCard() {
  const W = workouts(); if (W.length < 2) return '';
  const cnt = {}; for (const w of W.slice(0, 40)) for (const e of w.ex || []) if (e.sets && e.sets.length) cnt[e.x] = (cnt[e.x] || 0) + 1;
  const L = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([x]) => x), cut = Date.now() - 28 * 864e5;
  if (!L.length) return '';
  return '<div class="card"><h2 class="ch">Progress<span class="cn">Last 4 weeks</span></h2>' + L.map(x => {
    const H = exHistory(x), now = H[0], old = H.find(o => o.w.s < cut) || H[H.length - 1], v = o => Math.max(...o.e.sets.map(z => e1(z.w, z.r))), d = now && old && now !== old ? v(now) - v(old) : 0, D = exDef(x);
    return `<button class="brow prow" data-act="ex-hist" data-v="${esc(x)}"><span>${esc(D.n)}</span><b class="num${d > 0.5 ? ' up' : ''}">${d > 0.5 ? '+' + (D.k === 'b' && !(now.e.sets[0].w > 0) ? Math.round(d) + ' reps' : kg(Math.round(d * 10) / 10) + ' kg') : now === old ? 'New' : 'Steady'}</b>${I.chev}</button>`;
  }).join('') + '<p class="muted">Change in your best set’s estimated one-rep max. Tap one for its history.</p></div>';
}
function exHistHTML() {
  const x = S.pexh, D = exDef(x), T = exTrend(x), B = exBest(x), H = exHistory(x).slice(0, 12), sg = gSuggest(x, 0);
  return `<div class="sh-h"><h2 id="shTitle">${esc(D.n)}</h2>${xBtn}</div>` + sparkSVG(T, COLORS.sky) +
    (B.set ? `<p class="brow"><span>Best set</span><b class="num">${esc(fmtSet(x, B.set))}</b></p>` : '') +
    (sg ? `<p class="brow"><span>Next time</span><b class="num">${sg.w ? kg(sg.w) + ' kg × ' : ''}${sg.r}${x === 'plank' ? 's' : ''}</b></p><p class="note-s">${esc(sg.why)}.</p>` : '') +
    (H.length ? H.map(o => `<p class="brow"><span>${esc(V.fmtDay(V.ymd(new Date(o.w.s))))}</span><span class="num">${o.e.sets.map(z => esc(fmtSet(x, z))).join(', ')}</span></p>`).join('') : '<p class="muted">No sets yet.</p>') +
    '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">Close</button></div>';
}
function gymAimHTML(i) { // the line under an exercise's name in a workout
  const e = S.glive.ex[i], sg = gSuggest(e.x, 0); if (!sg) return '';
  const pl = BAR.has(e.x) && sg.w > 20 ? plates(sg.w) : null, wu = sg.w ? warmups(e.x, sg.w) : [];
  return `<p class="gaim">${sg.up ? '<b class="upb">Add weight</b> ' : ''}Aim: ${sg.w ? kg(sg.w) + ' kg × ' : ''}${sg.r}${e.x === 'plank' ? ' s' : ''}${pl && pl.length ? ` · plates each side: ${pl.map(kg).join(' + ')}` : ''}` +
    (wu.length && !e.sets.some(z => z.ok) ? `<br><span class="muted">Warm up first: ${wu.map(([w, r]) => kg(w) + '×' + r).join(', ')}</span>` : '') + '</p>';
}

/* ---------- the home-screen widget (phone app) ---------- */
let WGT = 0, WGS = '';
function widgetSync() {
  if (!NATIVE || !S.loaded) return;
  clearTimeout(WGT);
  WGT = setTimeout(() => {
    const td = todayStr(), items = itemsOn(td), ev = extOn(td).filter(e => !e.all && e.e > nowMin()), nx = typeof nextAlarm === 'function' ? nextAlarm() : null;
    const rows = items.filter(o => !o.done).slice(0, 6).map(o => ({ t: o.t.title, at: o.start || '' })).concat(ev.slice(0, 3).map(e => ({ t: e.t, at: V.fromMin(e.s), ev: 1 }))).sort((a, b) => (a.at || '99').localeCompare(b.at || '99')).slice(0, 6);
    const data = { d: td, day: V.DAY_LONG[V.weekday(td)] + ' ' + V.ddmm(td), left: items.filter(o => !o.done).length, done: items.filter(o => o.done).length, rows,
      alarm: nx && nx.at - Date.now() < 24 * 3600e3 ? 'Alarm ' + hhmm(nx.at) : '', lo: areaOn('sleep') ? 'Lights out ' + V.fromMin(sleepTimes().lo) : '', ru: S.settings.lang === 'ru' ? 1 : 0, arc: arcWidgetData() };
    const sig = JSON.stringify(data); if (sig === WGS) return; WGS = sig;
    natKeep('setWidget', { json: sig }, () => { WGS = ''; }, widgetSync);
  }, 2500);
}

/* ---------- Settings: the new parts ---------- */
function plusSetHTML() {
  return tabsSetHTML() +
    `<div class="fld"><span class="lb">Language</span><div class="seg">${[['en', 'English'], ['ru', 'Русский']].map(([k, l]) => `<button data-act="lang" data-v="${k}" aria-pressed="${(S.settings.lang || 'en') === k}" lang="${k}">${l}</button>`).join('')}</div><p class="note-s">Menus and buttons. You can type in either language whichever you choose.</p></div>` +
    calSetHTML() + soundSetHTML() +
    (NATIVE ? `<div class="fld"><span class="lb">Notifications</span><label class="tog"><input type="checkbox" id="s-msum"${S.settings.msum !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Morning summary</b><small>One notification 15 minutes after you get up (${esc(V.fromMin((V.toMin(SLP().wake) + 15) % 1440))}): tasks, events, habits, bills and countdowns.</small></span></label>` +
      (areaOn('sleep') ? `<label class="tog"><input type="checkbox" id="s-quiet"${S.settings.quiet !== false ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>Quiet while you sleep</b><small>No task reminders between lights out and getting up. Alarms still ring.</small></span></label>` : '') + '</div>' : '') +
    bankSetHTML() + draftsSetHTML() + hobbySetHTML() + ppSetHTML() + lockSetHTML();
}

/* ---------- clicks and typing ---------- */
function plusAct2(act, b, v) {
  if (calAct(act, b, v) || ppAct(act, v)) return true;
  const L = S.lsh;
  switch (act) {
    case 'lang': setLang(v); break;
    case 'm-usual': { const o = usualSpends()[+v]; if (!o) break; const id = newId(), t = { k: 'out', p: o.p, c: o.c, n: o.n, d: (L && L.d) || todayStr(), at: Date.now() }; putTx(id, t); closeSheet(); buzz(10); toast('Logged ' + gbp(o.p) + ' · ' + o.n, () => dropTx(id, ymOf(t.d))); break; }
    case 'm-fill': { const t = L && lastSpendLike(L.note); if (!t) break; L.amt = (t.p / 100).toFixed(2).replace(/\.00$/, ''); L.c = t.c; renderSheet(); break; }
    case 'gl-new': openGoal(null); setTimeout(() => { const el = $('#gl-n'); if (el && !isTouch) el.focus(); }, 80); break;
    case 'gl-edit': openGoal(v); break;
    case 'gl-save': { const G = S.pgl, t = pence(G.t); if (!G.n.trim()) { toast('Give it a name'); break; } if (!t || t <= 0) { toast('Type a target, like 500'); break; }
      saveMoney({ goals: { [G.id || newId()]: Object.assign({ n: G.n.trim().slice(0, 40), target: t, by: G.by || null }, G.id ? {} : { saved: 0, at: Date.now() }) } }); closeSheet(); toast('Goal saved'); break; }
    case 'gl-add': case 'gl-addx': case 'gl-take': { const G = S.pgl, g = M().goals[G.id], p = act === 'gl-add' ? +v : pence(G.add); if (!g || !p || p <= 0) { toast('Type an amount'); break; }
      const nv = Math.max(0, (g.saved || 0) + (act === 'gl-take' ? -p : p)); saveMoney({ goals: { [G.id]: { saved: nv } } }); G.add = ''; renderSheet(); buzz(10);
      toast(act === 'gl-take' ? 'Took out ' + gbp(p) : nv >= g.target && (g.saved || 0) < g.target ? 'Goal reached! ' + gbp(nv) + ' saved' : 'Added ' + gbp(p) + ' · ' + gbp(nv) + ' saved'); break; }
    case 'gl-del': { const id = S.pgl.id, old = M().goals[id]; saveMoney({ goals: { [id]: null } }); closeSheet(); toast('Goal deleted', () => saveMoney({ goals: { [id]: old } })); break; }
    case 'cap-log': capLog(v); break;
    case 'cap-no': capDrop(v); break;
    case 'cap-off': bankOff(); break;
    case 'cap-perm': nat('openSettings', { what: 'listener' }).catch(() => {}); setTimeout(refreshPerm, 4000); break;
    case 'sp-st': S.shopSt = v || ''; render(); break;
    case 'sp-share': shareList(); break;
    case 'sp-usave': { const u = {}; for (const x of shopItems().filter(x => !x.done)) u[skey(x.n)] = { n: x.n, q: x.q || 1 }; saveShop({ usual: u }); toast('Saved as your usual shop: ' + plural(Object.keys(u).length, 'item')); break; }
    case 'sp-usual': { const n = shopAdd(kept(S.shop.usual).map(([, x]) => ({ n: x.n, q: x.q || 1 }))); toast(n ? plural(n, 'item') + ' added from your usual shop' : 'Everything from your usual shop is already on the list', () => {}, 'OK'); break; }
    case 'it-st': L.st = L.st === v ? '' : v; renderSheet(); break;
    case 'lc-new': S.plc = { n: '', num: '' }; openSheet('lcard'); break;
    case 'lc-name': S.plc.n = v; renderSheet(); break;
    case 'lc-show': S.plc = { show: v }; openSheet('lcard'); break;
    case 'lc-save': { const C = S.plc, num = String(C.num || '').trim(); if (!C.n.trim() || !/^[\w -]{4,40}$/.test(num)) { toast('Type the name and the card number'); break; } saveShop({ cards: { [newId()]: { n: C.n.trim().slice(0, 30), num } } }); closeSheet(); toast('Card saved'); break; }
    case 'lc-del': { const id = S.plc.show, old = S.shop.cards[id]; saveShop({ cards: { [id]: null } }); closeSheet(); toast('Card deleted', () => saveShop({ cards: { [id]: old } })); break; }
    case 'ex-hist': S.pexh = v; openSheet('exh'); break;
    default: return delightAct(act, b, v);
  }
  return true;
}
function plusInput2(e) {
  const t = e.target, id = t.id || '', L = S.lsh;
  if (id === 'm-note' && L && !L.id) { const h = $('#m-hint'); if (h) { const x = lastSpendLike(t.value); h.innerHTML = x ? `Last time ${gbp(x.p)} · ${esc(mcat(x.c).n)} <button class="lnk" data-act="m-fill">Use it</button>` : ''; } return false; }
  if (S.pgl && ['gl-n', 'gl-t', 'gl-by', 'gl-add'].includes(id)) { S.pgl[{ 'gl-n': 'n', 'gl-t': 't', 'gl-by': 'by', 'gl-add': 'add' }[id]] = t.value; return true; }
  if (S.pcal && (id === 'cal-n' || id === 'cal-u')) { S.pcal[id === 'cal-n' ? 'n' : 'u'] = t.value; return true; }
  if (S.plc && (id === 'lc-n' || id === 'lc-num')) { S.plc[id === 'lc-n' ? 'n' : 'num'] = t.value; return true; }
  if (L && (id === 'it-p' || id === 'it-nt')) { L[id === 'it-p' ? 'p' : 'nt'] = t.value; return true; }
  return delight3Input(e) || ruInput(e);
}
function plusChange2(e) {
  const t = e.target, id = t.id || '';
  if (ppChange(t)) return true;
  if (id === 'gl-by' && S.pgl) { S.pgl.by = t.value; return true; }
  if (t.dataset && t.dataset.cal) { const part = { cals: { [t.dataset.cal]: { on: t.checked } } }; S.ext = deep(S.ext || {}, part); EXI = null; mergeTo(PX.ext, 'ext', part); render(); return true; }
  if (id === 's-msum') { S.settings.msum = t.checked; saveSettings(); remindSync(); return true; }
  if (id === 's-quiet') { S.settings.quiet = t.checked; saveSettings(); remindSync(); return true; }
  if (id === 's-bank') { if (!t.checked) { bankOff(); return true; } S.settings.bank = true; saveSettings(); nat('setBank', { on: true }).then(refreshPerm).catch(() => {}); if (t.checked && (S.perm || {}).bank === false) nat('openSettings', { what: 'listener' }).catch(() => {}); renderSheet(); return true; }
  return delightChange(e) || ['gl-n', 'gl-t', 'gl-add', 'cal-n', 'cal-u', 'lc-n', 'lc-num', 'it-p', 'it-nt', 'cd-n', 'cd-t'].includes(id);
}
function plusSheet2(k) {
  if (k === 'goal') return S.pgl ? goalHTML() : '';
  if (k === 'calimp') return S.pcal ? calImpHTML() : '';
  if (k === 'extinfo') return extInfoHTML();
  if (k === 'lcard') return S.plc ? lcHTML() : '';
  if (k === 'exh') return S.pexh ? exHistHTML() : '';
  return delightSheet(k);
}
// Android 13+ blocks "notification access" for apps installed outside the Play Store until you allow it once.
const BANKHELP = '<p class="note-s">If Android says it’s a <b>restricted setting</b>: open <b>Settings → Apps → Dingus</b>, tap the <b>⋮</b> menu at the top right, choose <b>Allow restricted settings</b>, then come back and tap the button again.</p>';
