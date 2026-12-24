/* =====================================================================================================
   BILLS: ONE PAYMENT, IN THE CALENDAR AND IN MONEY
   A subscription is kept once, in money.subs. The calendar draws it from there (Day, Week, Month), so there's
   nothing to keep in step: open it from either side and it's the same entry.
   - "Spotify subscription", or a price that repeats ("rent £650 every month"), asks for the price, how often and
     when to warn you, instead of becoming a task. "Cancel Spotify" stays a task. Every guess can be turned down.
   - More fields on a subscription, all optional: warn (days before; -1 off; none: 1, or 3 for a free trial),
     cur + cp (the price in euros or dollars). p stays the amount in pence, which is what Money counts with.
   ===================================================================================================== */
const BCUR = { GBP: '£', EUR: '€', USD: '$' };
const bWarn = s => Number.isInteger(s.warn) ? s.warn : s.trial ? 3 : 1;
const bWarnName = n => n < 0 ? T2('Off', 'Не напоминать') : n === 0 ? T2('On the day', 'В тот же день') : n === 1 ? T2('The day before', 'За день') : n === 7 ? T2('A week before', 'За неделю') : T2(n + ' days before', 'За ' + n + ' ' + ruN(n, 'день', 'дня', 'дней'));
const bOwn = s => s.cur && s.cp && BCUR[s.cur] ? (mHid() ? BCUR[s.cur] + '•••' : BCUR[s.cur] + (s.cp / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : ''; // "$20.00", only for a price that isn't in pounds
const bCyc = c => T2(CYC[c || 'm'][1], { w: 'в неделю', m: 'в месяц', q: 'раз в 3 месяца', y: 'в год' }[c || 'm']);

/* ---------- what you typed: is it a bill? ---------- */
const BWORD = /(^|[^\p{L}])(subscriptions?|membership|free trial|direct debit|renews|подписк\p{L}*|абонемент\p{L}*|пробн\p{L}* период\p{L}*|автоплат[её]ж\p{L}*)(?!\p{L})/iu;
const BSOFT = /(^|[^\p{L}])(bill|rent|insurance|contract|instalment|счет за|счёт за|аренд\p{L}*|квартплат\p{L}*|страховк\p{L}*)(?!\p{L})/iu;
// "Cancel Spotify subscription" is a job to do, not a payment
const BVERB = /^((cancel|stop|end|quit|pause|unsubscribe|change|check|review|ask|call|phone(?! (bill|contract|plan|insurance))|ring|email|message|text|sort|update|switch|compare|find|look|set|sign|get|try|decide|think|buy|gift|read|write|send|renew|start|remind|remember)(?!\p{L})|отмен|отказ|позвон|провер|узна|напис|смен|найт|найд|оформ|куп|подум|продл|прочит|спрос|отправ|сравн|разобр)/iu;
const BCYC = [['q', /(every (3|three) months|quarterly|раз в (3|три) месяца|каждые (3|три) месяца)/i], ['y', /(every year|each year|yearly|annual(ly)?|(a|per) year|\/ ?(yr|year)|в год|ежегодн\p{L}*|каждый год)/iu],
  ['m', /(every month|each month|monthly|(a|per) month|\/ ?(mo|month)|в месяц|ежемесячн\p{L}*|каждый месяц)/iu], ['w', /(every week|each week|weekly|(a|per) week|\/ ?(wk|week)|в неделю|еженедельн\p{L}*|каждую неделю)/iu]];
const BAMT = /([£€$])\s*(\d{1,6}(?:[.,]\d{1,2})?)(?!\d)|(?<![\d.,])(\d{1,6}(?:[.,]\d{1,2})?)\s*(£|€|\$|(?:gbp|eur|usd|pounds?|euros?|dollars?|фунт\p{L}*|евро|доллар\p{L}*)(?!\p{L}))/iu;
const bCurOf = s => /[€]|^eu|^евро/i.test(s) ? 'EUR' : /[$]|^us|^dol|^долл/i.test(s) ? 'USD' : 'GBP';
function billRead(v) { // everything a line of text says about a payment
  const o = { raw: v, name: '', amt: '', cur: 'GBP', cyc: null, next: '', trial: /free trial|(^|\s)trial(\s|$)|пробн/i.test(v) }; let s = ' ' + v + ' ';
  const a = s.match(BAMT); if (a) { o.amt = (a[2] || a[3]).replace(',', '.'); o.cur = bCurOf(a[1] || a[4]); s = s.replace(a[0], ' '); }
  let q = V.parse(s.trim(), new Date());
  if (q.repeat && q.repeat.type === 'monthly') { o.cyc = 'm'; o.next = q.dated && q.date || ''; s = q.title || ''; }
  for (const [k, re] of BCYC) if (re.test(s)) { if (!o.cyc) o.cyc = k; s = s.replace(re, ' '); break; }
  q = V.parse(s.replace(/\s+/g, ' ').trim(), new Date());
  if (!o.next && q.dated && q.date) o.next = q.date;
  if (!o.next && q.deadline) o.next = q.deadline;
  if (o.next && o.next < todayStr()) o.next = '';
  s = ' ' + (q.title || '') + ' ';
  s = s.replace(/(^|[^\p{L}])(free trial( of| for| with)?|trial|subscriptions?( to| for)?|direct debit( for| to)?|renews( on)?|подписк\p{L}*( на)?|пробн\p{L}* период\p{L}*( на| в)?|автоплат[её]ж\p{L}*( за)?)(?!\p{L})/giu, ' ').replace(/^\s*(my|the|a|for|on|pay|за|на|мо[яй]|оплат\p{L}*|платить|заплатить)\s+/iu, ' ').replace(/\s+(on|from|for|at|с|на|за)\s*$/i, ' ').replace(/\s+/g, ' ').replace(/^[\s,.:;–-]+|[\s,.:;–-]+$/g, '');
  const k = s && subKey(s); o.name = (k && k.known && s.split(' ').length <= 3 ? k.name : cap(s)).slice(0, 40);
  return o;
}
function billLike(v) { // 2: ask straight away, 1: only offer it, 0: no
  v = String(v || '').trim(); if (v.length < 3 || !areaOn('money')) return 0;
  const amt = BAMT.test(v), cyc = BCYC.some(([, re]) => re.test(v)), w = subNorm(v).split(' '), k = subKey(v);
  const yes = BWORD.test(v), maybe = BSOFT.test(v) || (k && k.known && w.length <= 3);
  if (BVERB.test(v)) return yes || (maybe && amt) ? 1 : 0;
  return yes || (amt && cyc) || (maybe && amt && k && k.known) ? 2 : maybe ? 1 : 0;
}
function billParse(v) { // for the add box
  if (S.qaNoBill === v || !LS.money || qctx() === 'shop' || billLike(v) !== 2) return null;
  const o = billRead(v); if (qctx() === 'money' && o.amt && !o.cyc) return null; // on the Money page that's a payment you've made
  return Object.assign(o, { bill: true, title: o.name || v });
}
function billPreview(q, pv) {
  $('#qaadd').disabled = !LS.money;
  const chip = (ic, l, dim) => `<span class="chip${dim ? ' dim' : ''}">${ic}<span>${l}</span></span>`;
  pv.innerHTML = `<div class="pv-h"><span class="cap" style="${tone(COLORS.peri)}">${lico('rep')}</span><b translate="no">${esc(q.name || cap(q.raw))}</b></div><div class="chips">` +
    chip(q.amt ? '' : lico('pound'), q.amt ? BCUR[q.cur] + esc(q.amt) : T2('No price yet', 'Цены пока нет'), !q.amt) + chip(I.rep, T2(CYC[q.cyc || 'm'][0], { w: 'Каждую неделю', m: 'Каждый месяц', q: 'Раз в 3 месяца', y: 'Каждый год' }[q.cyc || 'm']), !q.cyc) + chip(I.cal, q.next ? esc(shortDay(q.next)) : T2('No date yet', 'Даты пока нет'), !q.next) + '</div>' +
    `<button type="button" class="chip mkh" data-act="bl-no">${q.amt ? lico('bag') + T2('Just log it as spending', 'Просто записать как трату') : I.list + T2('Just a task', 'Просто задача')}</button>` +
    `<p>${T2('A payment that comes back. Press Add to set the price and the warning. It shows in Calendar and in Money.', 'Регулярный платёж. Нажми «Добавить», чтобы указать цену и напоминание. Он будет и в календаре, и в «Деньгах».')}</p>`;
  pv.hidden = false;
}
function billAsk(o, more) { // the subscription form, filled in with what's known
  openSub(null); Object.assign(S.lsh, { n: o.name || '', amt: o.amt || '', cur: o.cur || 'GBP', cyc: o.cyc || 'm', next: o.next || '', trial: !!o.trial }, more);
  if (S.lsh.cur !== 'GBP') bRate(); renderSheet();
}
function billSubmit(q) { if (vlStop()) return; billAsk(q, { from: q.raw }); }
const billChip = q => q && q.title && !q.repeat && !q.start && billLike(q.title) === 1 && LS.money && !BVERB.test(q.title) ? `<button type="button" class="chip mkh" data-act="bl-qa">${lico('rep')}${T2('Make it a bill instead', 'Лучше сделать платежом')}</button>` : '';

/* ---------- a task that's really a bill ---------- */
const billFormBtn = f => f.kind !== 'event' && f.title && billLike(f.title) && LS.money ? `<button class="pill mkr" data-act="bl-form">${lico('rep')}${T2('Make it a bill in Money', 'Сделать платежом в «Деньгах»')}</button>` : '';
function billFromTask(t) {
  const o = billRead(t.title), r = t.repeat && t.repeat.type; if (!o.cyc && r) o.cyc = r === 'weekly' ? 'w' : 'm';
  if (!o.next) { const d = t.repeat ? V.nextOccurrence(t, V.addDays(todayStr(), -1)) : t.date || t.deadline; if (d && d >= todayStr()) o.next = d; }
  billAsk(o, { task: t.id || null, from: F && F.fromQA && !t.id ? $('#qain').value.trim() : null });
}
const billTasks = () => { const no = S.settings.bno || {}; return !LS.money || vlMiss() ? [] : [...S.tasks.values()].filter(t => !t.done && !no[t.id] && billLike(t.title) === 2).slice(0, 3); };
function billTaskCard() {
  const L = billTasks(); if (!L.length) return '';
  return `<div class="card sspot"><h2 class="ch">${T2(L.length === 1 ? 'A task that looks like a bill' : 'Tasks that look like bills', L.length === 1 ? 'Задача, похожая на платёж' : 'Задачи, похожие на платежи')}</h2><p class="note-s" style="margin-top:0">${T2('As a bill it comes back by itself, warns you before it’s taken, and counts in what’s safe to spend.', 'Платёж повторяется сам, предупреждает заранее и учитывается в том, сколько можно тратить.')}</p>` +
    L.map(t => `<div class="ssrow"><span class="cap" style="${tone(COLORS.peri)}">${lico('rep')}</span><span class="rt"><b translate="no">${esc(t.title)}</b><small>${t.date ? esc(V.fmtDay(t.date)) : T2('No date', 'Без даты')}</small></span>` +
      `<span class="ss-b"><button class="btn" data-act="bl-keep" data-v="${esc(t.id)}">${T2('Keep', 'Оставить')}</button><button class="btn pri" data-act="bl-task" data-v="${esc(t.id)}">${T2('Make a bill', 'В платежи')}</button></span></div>`).join('') + '</div>';
}

/* ---------- the form: more than the price ---------- */
function bRate() { // about how much that is in pounds. Only the currency's name leaves the device
  const L = S.lsh, c = L && L.cur; if (!c || c === 'GBP') return;
  const put = r => { S.brate = Object.assign({}, S.brate, { [c]: r }); if (S.lsh === L && L.cur === c && !L.gbpOwn) { bRateFill(L); renderSheet(); } };
  if (S.brate && S.brate[c]) { bRateFill(L); return; }
  fJSON('https://api.frankfurter.dev/v2/rate/' + c.toLowerCase() + '/gbp').then(j => { const r = +(j && (j.rate || (j.rates && j.rates.GBP))); if (r > 0.05 && r < 20) put(r); }).catch(() => {});
}
function bRateFill(L) { const r = S.brate && S.brate[L.cur], p = pence(L.amt); if (r && !L.gbpOwn) L.gbp = p ? (Math.round(p * r) / 100).toFixed(2) : ''; }
const billCurHTML = L => `<div class="seg bcur" role="group" aria-label="${T2('Currency', 'Валюта')}">${Object.entries(BCUR).map(([k, s]) => `<button data-act="bl-cur" data-v="${k}" aria-pressed="${(L.cur || 'GBP') === k}" aria-label="${{ GBP: T2('Pounds', 'Фунты'), EUR: T2('Euros', 'Евро'), USD: T2('Dollars', 'Доллары') }[k]}">${s}</button>`).join('')}</div>`;
const billGbpHTML = L => (L.cur || 'GBP') === 'GBP' ? '' : `<div class="fld"><label for="sub-g">${T2('About how much is that in pounds?', 'Сколько это примерно в фунтах?')}</label><div class="amt-in"><span>£</span><input id="sub-g" class="tin tsm" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(L.gbp || '')}"></div>` +
  `<p class="hint2">${S.brate && S.brate[L.cur] && !L.gbpOwn ? T2('Worked out at today’s rate, from <span translate=no>frankfurter.dev</span>. Your bank’s will be slightly different.', 'Посчитано по сегодняшнему курсу с <span translate=no>frankfurter.dev</span>. У банка он немного другой.') : T2('Money counts in pounds, so it uses this amount.', '«Деньги» считают в фунтах, поэтому нужна эта сумма.')}</p></div>`;
const billWarnHTML = L => { const cur = L.warn ?? (L.trial ? 3 : 1); return `<div class="fld"><label for="sub-warn">${T2('Warn me', 'Напомнить')}</label><select class="sel" id="sub-warn">${[-1, 0, 1, 2, 3, 7].map(n => `<option value="${n}"${n === cur ? ' selected' : ''}>${bWarnName(n)}</option>`).join('')}</select></div>`; };
const billOut = L => L.from && !L.id ? `<button class="btn" data-act="bl-astask">${T2('Just a task', 'Просто задача')}</button>` : '';

/* ---------- in the calendar ---------- */
function billsOn(d) { // still to come: from the subscriptions; already taken: from what's been logged
  if (!areaOn('money') || !S.money) return [];
  const td = todayStr(), out = [];
  if (d <= td) for (const [id, t] of kept(S.mtx[ymOf(d)])) if (t.s && t.d === d && t.k === 'out') out.push({ paid: true, id, m: ymOf(d), sid: t.s, n: t.n, p: t.p });
  if (d >= td) for (const x of subsDue(d, V.addDays(d, 1))) if (!out.some(o => o.sid === x.s.id)) out.push({ sid: x.s.id, n: x.s.n, p: x.s.p, s: x.s, trial: x.s.trial && x.d === x.s.next });
  return out;
}
const billRow = b => `<button class="row xrow blrow${b.paid ? ' paid' : ''}" ${b.paid ? `data-act="m-edit" data-tid="${esc(b.id)}" data-m="${esc(b.m)}"` : `data-act="sub-edit" data-sid="${esc(b.sid)}"`} style="${tone(COLORS.peri)}"><span class="xr-t num">${b.s && bOwn(b.s) || gbp(b.p)}</span><span class="rt"><span class="ti">${esc(b.n)}</span>` +
  `<span class="meta"><span>${b.paid ? T2('Paid', 'Оплачено') : b.trial ? T2('Free trial ends', 'Конец пробного периода') : T2('Payment', 'Платёж')}</span></span></span></button>`;
const billRows = d => billsOn(d).map(billRow).join('');
const billMark = d => { const L = billsOn(d); return L.length ? `<span class="mbl${L.every(b => b.paid) ? ' paid' : ''}" style="${tone(COLORS.peri)}"><b>£</b><span translate="no">${esc(L[0].n)}${L.length > 1 ? ' +' + (L.length - 1) : ''}</span></span>` : ''; }; // in Month: a small £, with the name where there's room
const billLabel = d => { const n = billsOn(d).length; return n ? T2(', ' + plural(n, 'payment'), ', платежей: ' + n) : ''; };

/* ---------- reminders ---------- */
function billRems(now) {
  const out = [], td = todayStr(); if (!areaOn('money') || !S.money) return out;
  for (const x of subsDue(td, V.addDays(td, REMDAYS + 7))) {
    const s = x.s, w = bWarn(s), tr = s.trial && x.d === s.next; if (w < 0) continue;
    let at = w ? atMin(V.addDays(x.d, -w), 18 * 60) : atMin(x.d, V.toMin(remDay() || '09:00')); if (inSleepHours(at)) at = wakeAfter(at); if (at <= now) continue;
    const when = w === 0 ? T2('today', 'сегодня') : w === 1 ? T2('tomorrow', 'завтра') : w === 7 ? T2('in a week', 'через неделю') : T2('in ' + w + ' days', 'через ' + w + ' ' + ruN(w, 'день', 'дня', 'дней')), day = shortDay(x.d), own = s.cur && s.cp && BCUR[s.cur] ? BCUR[s.cur] + (s.cp / 100).toFixed(2) : gbpX(s.p);
    out.push({ id: 'b' + s.id + x.d, at, kind: 'task', title: tr ? T2(s.n + ' free trial ends ' + when, s.n + ': пробный период заканчивается ' + when) : T2(s.n + ' renews ' + when, s.n + ': продление ' + when),
      text: tr ? (mlPriv() ? '' : T2('Then ' + own + ' ' + bCyc(s.cyc) + '. ', 'Потом ' + own + ' ' + bCyc(s.cyc) + '. ')) + T2('Cancel before ' + day + ' if you don’t want it.', 'Если не нужно, отмени до ' + day + '.')
        : mlPriv() ? T2('The payment goes out on ' + day + '.', 'Платёж: ' + day + '.') : T2(own + ' will go out on ' + day + '.', own + ' спишут ' + day + '.') });
  }
  return out;
}

/* ---------- clicks ---------- */
function billAct(act, v) {
  const L = S.lsh;
  switch (act) {
    case 'bl-no': S.qaNoBill = $('#qain').value.trim(); reparse(); $('#qain').focus(); break;
    case 'bl-qa': if (S.qa) billSubmit(Object.assign(billRead($('#qain').value.trim()), {})); break;
    case 'bl-form': { const t = formTask(); t.id = F.id || null; if (vlStop()) break; billFromTask(t); break; }
    case 'bl-task': { const t = S.tasks.get(v); if (t && !vlStop()) billFromTask(t); break; }
    case 'bl-keep': { const was = S.settings.bno || {}; S.settings.bno = Object.assign({}, was, { [v]: 1 }); saveSettings(); render(); toast(T2('It stays a task', 'Останется задачей'), () => { S.settings.bno = Object.assign({}, was, { [v]: null }); saveSettings(); render(); }); break; }
    case 'bl-cur': if (L) { L.cur = v; L.gbpOwn = false; L.gbp = ''; bRate(); renderSheet(); } break;
    case 'bl-astask': { const raw = L && L.from; if (!raw || !store.tasks) break; const q = V.parse(raw, new Date()), t = newTask(fromParse(q)); closeSheet(); putTask(t); clearQA(); S.addCtx = null; qaSync(); if (!nqAsk(t)) addedToast(t); break; }
    default: return false;
  }
  return true;
}
