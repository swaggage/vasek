/* =====================================================================================================
   A BANK STATEMENT, READ ON THIS DEVICE
   The bank gives a statement as Excel (or CSV) with ten columns: Type, Product, Started Date, Completed Date,
   Description, Amount, Fee, Currency, State, Balance. Dingus opens the file here, shows what it would add, and
   adds it only when you say so. The file itself is never saved or sent, and account numbers are taken out of names.
   - Nothing twice: every line has a fingerprint (time, amount, words) kept inside its entry as rv. The same line in
     another file is skipped, and one you'd already logged (by hand, from a card notification, or as a subscription)
     is matched and marked instead of added.
   - Undo: entries carry the import they came from (im), matched ones the import that marked them (rm).
   ===================================================================================================== */
const STH = { type: ['type'], prod: ['product'], start: ['started date'], done: ['completed date'], desc: ['description'], amt: ['amount'], fee: ['fee'], cur: ['currency'], state: ['state'], bal: ['balance'] };
const STORD = ['type', 'prod', 'start', 'done', 'desc', 'amt', 'fee', 'cur', 'state', 'bal']; // the order, for a statement with headings in another language
const stErr = code => Object.assign(new Error(code), { st: code });

/* ---------- opening the file ---------- */
async function zipRead(buf, want) { // the parts of an .xlsx we need, as text
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), out = {}; let e = buf.length - 22;
  while (e >= 0 && e > buf.length - 66000 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0 || v.getUint32(e, true) !== 0x06054b50) throw stErr('file');
  let n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true), total = 0;
  while (n-- > 0 && v.getUint32(p, true) === 0x02014b50) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), big = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl)), at = v.getUint32(p + 42, true);
    if (want(name)) {
      if ((total += big) > 6e7) throw stErr('big');
      const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = buf.subarray(s, s + size);
      out[name] = new TextDecoder().decode(how === 8 ? await cpPipe(raw, new DecompressionStream('deflate-raw')) : raw);
    }
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}
async function xlsxRows(buf) { // every sheet, as rows of text and numbers
  const F = await zipRead(buf, n => /^xl\/(sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(n)), X = s => { const d = new DOMParser().parseFromString(s, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw stErr('file'); return d; };
  const T = el => [...el.getElementsByTagNameNS('*', 't')].filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const S0 = F['xl/sharedStrings.xml'] ? [...X(F['xl/sharedStrings.xml']).getElementsByTagNameNS('*', 'si')].map(T) : [];
  return Object.keys(F).filter(k => /worksheets/.test(k)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map(k => [...X(F[k]).getElementsByTagNameNS('*', 'row')].map(r => {
    const out = []; let i = 0;
    for (const c of r.children) {
      const ref = (c.getAttribute('r') || '').match(/^[A-Z]+/); if (ref) i = [...ref[0]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const t = c.getAttribute('t'), w = [...c.children].find(x => x.localName === 'v'), val = w ? w.textContent : '';
      out[i++] = t === 's' ? S0[+val] || '' : t === 'inlineStr' ? T(c) : t === 'str' || t === 'd' || t === 'b' || t === 'e' ? val : val === '' ? '' : +val;
    }
    return Array.from(out, x => x === undefined ? '' : x);
  }));
}
function csvRows(txt) {
  txt = txt.replace(/^\uFEFF/, ''); const first = txt.slice(0, (txt.indexOf('\n') + 1 || txt.length + 1) - 1), sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const out = []; let row = [], cur = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"' && !cur.trim()) { q = true; cur = ''; } else if (c === sep) { row.push(cur); cur = ''; } else if (c === '\n') { row.push(cur.replace(/\r$/, '')); out.push(row); row = []; cur = ''; } else cur += c;
  }
  if (q) throw stErr('file'); // it ends inside quotes: cut off, so some of it is missing
  if (cur || row.length) { row.push(cur); out.push(row); }
  return out.filter(r => r.some(x => x.trim()));
}

/* ---------- understanding it ---------- */
const stReal = w => w && V.ymd(V.toDate(w.d)) === w.d && /^([01]\d|2[0-3]):[0-5]\d$/.test(w.t) ? w : null; // a month 13 or a 31 February would be saved where nothing shows it
function stWhen(v) { // "2026-12-03 18:22:10", an Excel day number, or "03/12/2026 18:22"
  if (typeof v === 'number') { if (v < 36526 || v > 73050) return null; const d = new Date(Math.round(v * 86400) * 1000 - 25569 * 864e5); return { d: d.toISOString().slice(0, 10), t: d.toISOString().slice(11, 16) }; }
  let m = String(v || '').trim().match(/^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d))?/); if (m) return stReal({ d: m[1] + '-' + m[2] + '-' + m[3], t: m[4] ? m[4] + ':' + m[5] : '12:00' });
  m = String(v || '').trim().match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:,? (\d{1,2}):(\d\d))?/); return m ? stReal({ d: m[3] + '-' + V.pad(+m[2]) + '-' + V.pad(+m[1]), t: m[4] ? V.pad(+m[4]) + ':' + m[5] : '12:00' }) : null;
}
function stPence(v) { // −12.5, "1,204.10", "1.204,10"
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) : null;
  let s = String(v ?? '').replace(/[\s\u00a0£€$]/g, '').replace(/[−–]/g, '-'); if (!s) return null;
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, '');
  return /^[-+]?\d+(\.\d+)?$/.test(s) ? Math.round(+s * 100) : null;
}
// Account numbers, sort codes, card endings and long references have no business in a spending log
const stSafe = s => String(s || '').replace(/\b[A-Z]{2}\d{2}(?:[ -]?[A-Z0-9]{4}){2,7}(?:[ -]?[A-Z0-9]{1,3})?\b/g, ' ').replace(/\b\d{2}-\d{2}-\d{2}\b/g, ' ').replace(/[*•x]{1,4}\s?\d{4}\b/gi, ' ').replace(/(?:\d[ -]?){6,}/g, ' ').replace(/\s+/g, ' ').replace(/\b(by|to|from|ref|iban|account)\s*$/i, '').replace(/^[\s,.:;*–-]+|[\s,.:;*–-]+$/g, '');
function stName(s) { s = stSafe(s).replace(/\s#?\d{2,5}$/, '').replace(/^(payment from|платёж от) (?=\S)/i, ''); return cap(s === s.toUpperCase() && /[A-Z]{4}/.test(s) ? s.toLowerCase().replace(/(^|[\s.&-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : s).slice(0, 60); }
const STOWN = /^(to|from) (pocket|gbp|eur|usd|my |.*(savings|vault|pocket|flexible cash))|pocket (withdrawal|transfer)|(savings|vault) (top.?up|transfer|withdrawal)|^exchanged? |^balance migration|^(в|из) (карман|накоп)/i;
const STCAT = [['groc', 'sainsbury|marks (&|and) spencer|m&s|co-?op|spar|londis|budgens|costco|farmfoods|ocado|nisa|one stop|premier store'], ['eat', 'pret|greggs|caff[eè] nero|black sheep|gail.?s|itsu|wasabi|leon|popeyes|five guys|taco bell|tim hortons|tortilla|wagamama|german doner|just eat|uber ?eats|deliveroo|domino|papa john|burger king|wingstop|pho|bakery|coffee|kitchen|restaurant|grill|cafe'],
  ['out', 'wetherspoon|spoons|tavern|the .* arms|brewery|nightclub|students.? union'], ['trans', 'tfl|transport for|buses|railway|great western|gwr|south western|lner|avanti|trainline|national express|megabus|flixbus|ryanair|easyjet|wizz|british airways|uber|bolt|lime|voi|shell|esso|bp '],
  ['subs', 'apple\\.com|google (one|play|youtube)|openai|patreon'], ['shop', 'amzn|amazon|uniqlo|jd sports|tk ?maxx|shein|temu|etsy|h&m|decathlon|sports direct|currys|argos|ikea|wilko|flying tiger|b&m|poundland|home bargains'], ['fun', 'odeon|vue|cineworld|showcase|ticketmaster|dice\\.fm|fixr|eventbrite|waterstones|nintendo|epic games'],
  ['health', 'superdrug|holland (&|and) barrett|savers|specsavers|pharmacy|puregym|the gym|barber|nhs|dent'], ['bills', 'octopus energy|british gas|edf|thames water|vodafone|ee limited|o2|giffgaff|voxi|three|lebara|council|tv licen|landlord|letting|unite students']].map(([k, w]) => [k, new RegExp('(^|[^a-z])(' + w + ')', 'i')]);
function stCat(name) { const g = guessCat(name); if (g !== 'other') return g; const c = STCAT.find(([, re]) => re.test(name)); return c ? c[0] : 'other'; }
function stRead(sheets) { // { rows, skip, bal }
  let R = null, C = null, other = false;
  for (const L of sheets) {
    for (let i = 0; i < Math.min(L.length, 40) && !C; i++) {
      const h = L[i].map(x => String(x).trim().toLowerCase()), c = {}; for (const k in STH) { const j = h.findIndex(x => STH[k].includes(x)); if (j >= 0) c[k] = j; }
      if (['start', 'desc', 'amt'].every(k => k in c)) { C = c; R = L.slice(i + 1); }
      else if (h.length >= 10 && L[i + 1] && stWhen(L[i + 1][2]) && /^[A-Z]{3}$/.test(String(L[i + 1][7]).trim()) && stPence(L[i + 1][5]) != null) { C = {}; STORD.forEach((k, j) => { C[k] = j; }); R = L.slice(stWhen(L[i][2]) ? i : i + 1); other = true; } // no headings at all: the first line is a payment too
    }
    if (C) break;
  }
  if (!C) throw stErr('kind');
  const most = k => { const n = {}; let best = ''; for (const r of R) { const v = String(r[C[k]] ?? '').trim().toUpperCase(); n[v] = (n[v] || 0) + 1; if (n[v] > (n[best] || 0)) best = v; } return best; }; // in another language, the usual word is the one for "finished" or "current account"
  const DONE = other ? most('state') : 'COMPLETED', CUR = other ? most('prod') : 'CURRENT';
  const out = [], skip = { wait: 0, cur: {}, pot: 0, bad: 0 }, seen = {}; let bal = null, bt = '';
  for (const r of R) {
    const g = k => C[k] == null ? '' : r[C[k]] ?? '', w = stWhen(g('start')) || stWhen(g('done')), a0 = stPence(g('amt')), raw = String(g('desc')).trim(); if (!w && !raw) continue;
    if (!w || a0 == null) { skip.bad++; continue; }
    const cur = String(g('cur') || 'GBP').trim().toUpperCase(), st = String(g('state')).trim().toUpperCase(), dn = stWhen(g('done'));
    if (cur !== 'GBP') { skip.cur[cur] = (skip.cur[cur] || 0) + 1; continue; }
    if (g('prod') && String(g('prod')).trim().toUpperCase() !== CUR) { skip.pot++; continue; }
    if ((st && st !== DONE) || (C.done != null && !dn)) { skip.wait++; continue; }
    const fee = Math.abs(stPence(g('fee')) || 0), net = a0 - fee, b = stPence(g('bal'));
    if (b != null && dn && dn.d + dn.t >= bt) { bt = dn.d + dn.t; bal = { p: b, d: dn.d, at: atMin(dn.d, V.toMin(dn.t)) }; }
    if (!net) continue;
    const key = w.d + ' ' + w.t + '|' + net + '|' + raw.toLowerCase(), n = seen[key] = (seen[key] || 0) + 1, type = String(g('type')).toLowerCase().replace(/_/g, ' ');
    const own = /exchange/.test(type) || STOWN.test(raw), name = stName(raw) || (net < 0 ? T2('Payment', 'Платёж') : T2('Money in', 'Поступление'));
    out.push({ rv: hash32(key + '|' + n).toString(36) + hash32('dingus' + key + '|' + n).toString(36), k: net < 0 ? 'out' : 'in', p: Math.abs(net), n: name, c: net < 0 ? stCat(name) : 'in', d: w.d, at: atMin(w.d, V.toMin(w.t)), own });
  }
  return { rows: out.sort((a, b) => a.at - b.at), skip, bal };
}

/* ---------- what's already here ---------- */
const stLike = (a, b) => { const x = subKey(a), y = subKey(b); return !!x && !!y && (x.key === y.key || (x.key.length > 3 && y.key.length > 3 && (x.key.includes(y.key.split(' ')[0]) || y.key.includes(x.key.split(' ')[0])))); };
const stNear = (p, s) => Math.abs(p - s.p) <= Math.max(50, s.p * (s.cur ? .2 : .1));
const billFor = (n, p) => subList().find(s => stNear(p, s) && stLike(n, s.n)); // which subscription is this payment for?
function stMatch(rows) { // marks each line: new, seen (in an earlier import) or had (you'd logged it already)
  const tx = allTx(), RV = new Set(tx.map(t => t.rv).filter(Boolean)), pairs = [], used = new Set();
  for (const r of rows) { r.st = RV.has(r.rv) ? 'seen' : 'new'; r.hit = null; r.sub = null; }
  const free = {}; for (const t of tx) if (!t.rv) (free[t.k] = free[t.k] || []).push(t);
  for (const r of rows) if (r.st === 'new') for (const t of free[r.k] || []) {
    const n = Math.abs(dayDiff(t.d, r.d)); if (n > 5) continue;
    const like = stLike(t.n, r.n), v = t.s && like && stNear(r.p, t) ? 5 - n / 10 : t.p !== r.p ? 0 : n <= 1 ? 2 + (like ? 2 : 0) + (n ? 0 : 1) : like ? 1 : 0;
    if (v) pairs.push([v, r, t]);
  }
  for (const [, r, t] of pairs.sort((a, b) => b[0] - a[0])) if (r.st === 'new' && !used.has(t.m + t.id)) { used.add(t.m + t.id); r.st = 'had'; r.hit = t; }
  for (const r of rows) if (r.st === 'new' && r.k === 'out' && !r.own) { const s = billFor(r.n, r.p); if (s) r.sub = s.id; }
  return rows;
}
const stGroups = Z => { // one line per shop, biggest first
  const G = {}; for (const r of Z.rows) if (r.st === 'new') { const k = r.own ? '~own' : r.k + '|' + r.n.toLowerCase(); (G[k] = G[k] || { k, n: r.own ? T2('Between your own accounts', 'Между своими счетами') : r.n, kind: r.k, own: r.own, L: [] }).L.push(r); }
  return Object.values(G).map(g => Object.assign(g, { p: g.L.reduce((a, r) => a + r.p, 0), on: g.k in Z.on ? Z.on[g.k] : !g.own, c: Z.cat[g.k] || g.L[0].c, sub: g.L.some(r => r.sub) })).sort((a, b) => a.own - b.own || (a.kind === b.kind ? b.p - a.p : a.kind === 'out' ? -1 : 1));
};

/* ---------- adding and undoing ---------- */
function txMany(part) { for (const m in part) { S.mtx[m] = Object.assign({}, S.mtx[m], part[m]); txPut(m, part[m]); } scheduleRender(); }
async function stSave() {
  const Z = S.stm; if (!Z || Z.busy || vlStop()) return; Z.busy = true; renderSheet();
  if (!await copyKeep('before')) { Z.busy = false; renderSheet(); toast(T2('Couldn’t save a safety copy first, so nothing was added', 'Не удалось сначала сохранить копию, поэтому ничего не добавлено')); return; }
  stMatch(Z.rows); // something may have arrived from the other device meanwhile
  const im = 'i' + Date.now().toString(36), part = {}, subs = {}, put = (m, id, t) => { (part[m] = part[m] || {})[id] = t; }; let n = 0;
  for (const g of stGroups(Z)) if (g.on) for (const r of g.L) {
    const t = { k: r.k, p: r.p, c: r.k === 'in' ? 'in' : g.c, n: r.n, d: r.d, at: r.at, rv: r.rv, im };
    if (r.sub) { t.s = r.sub; const s = M().subs[r.sub], nx = subs[r.sub] ? subs[r.sub].next : s.next, gap = dayDiff(r.d, nx); if (gap >= 0 && gap <= (s.cyc === 'w' ? 2 : 6)) { t.sp = nx; subs[r.sub] = { next: nextCycle(nx, s), trial: false }; } } // this month's payment: the bill moves on, so it isn't counted again
    put(ymOf(r.d), newId(), t); n++; stCapDrop(r);
  }
  for (const r of Z.rows) if (r.st === 'had') { const { id, m, ...t } = r.hit; put(m, id, Object.assign(t, { rv: r.rv, rm: im })); stCapDrop(r); }
  txMany(part);
  const mon = {}; if (Object.keys(subs).length) mon.subs = subs;
  if (Z.setBal && Z.bal) mon.bal = Object.assign({}, Z.bal, { im, was: M().bal ? { p: M().bal.p, d: M().bal.d, at: M().bal.at } : null });
  const learn = {}; for (const k in Z.cat) { const g = stGroups(Z).find(x => x.k === k), w = g && noteWords(g.n)[0]; if (w && guessCat(g.n) !== Z.cat[k]) learn[w] = Z.cat[k]; } if (Object.keys(learn).length) mon.learn = learn;
  if (Object.keys(mon).length) saveMoney(mon);
  S.stm = null; closeSheet(); if (S.life !== 'money' || S.view !== 'life') lifeGo('money');
  toast(n ? T2(plural(n, 'payment') + ' added', 'Добавлено платежей: ' + n) : T2('Nothing new to add', 'Нового ничего нет'), () => stUndo(im));
}
function stCapDrop(r) { const c = (S.caps || []).find(x => x.p === r.p && Math.abs(x.at - r.at) < 36e5 * 26); if (c && r.k === 'out') capDrop(c.id); } // the same payment, still waiting for "Log it"
function stUndo(im) {
  if (vlStop()) return; const part = {}, subs = {}, b = M().bal; let n = 0;
  for (const t of allTx()) {
    const { id, m, ...x } = t;
    if (x.im === im) { (part[m] = part[m] || {})[id] = null; n++; const s = x.sp && M().subs[x.s]; if (s && s.next === nextCycle(x.sp, s)) subs[x.s] = { next: x.sp }; }
    else if (x.rm === im) (part[m] = part[m] || {})[id] = Object.assign(x, { rv: null, rm: null });
  }
  txMany(part); const mon = {}; if (Object.keys(subs).length) mon.subs = subs; if (b && b.im === im) mon.bal = b.was ? Object.assign({ im: null, was: null }, b.was) : null; if (Object.keys(mon).length) saveMoney(mon);
  toast(T2('Import undone: ' + plural(n, 'payment') + ' taken out', 'Импорт отменён, убрано платежей: ' + n)); if (S.sheet === 'stmt') renderSheet();
}
function stPast() { const G = {}; for (const t of allTx()) if (t.im) { const g = G[t.im] = G[t.im] || { im: t.im, n: 0, a: t.d, b: t.d }; g.n++; if (t.d < g.a) g.a = t.d; if (t.d > g.b) g.b = t.d; } return Object.values(G).sort((a, b) => b.im.localeCompare(a.im)).slice(0, 6); }
const stTwin = t => allTx().find(x => x.rv && x.k === 'out' && x.p === t.p && Math.abs((x.at || 0) - t.at) < 36e5 * 26 && !String(x.id).startsWith('cp')); // a card notification for something the statement already brought in

/* ---------- the sheet ---------- */
function stOpen() { S.stm = { step: 'pick', on: {}, cat: {}, all: false }; openSheet('stmt'); }
async function stFile(f) {
  const Z = S.stm; if (!Z || !f) return; Z.step = 'read'; Z.err = null; renderSheet();
  try {
    if (f.size > 1.5e7) throw stErr('big');
    const b = new Uint8Array(await f.arrayBuffer()), h = String.fromCharCode(...b.subarray(0, 4));
    if (h === '%PDF') throw stErr('pdf'); if (b[0] === 0xD0 && b[1] === 0xCF) throw stErr('old');
    const R = stRead(h.startsWith('PK') ? await xlsxRows(b) : [csvRows(new TextDecoder().decode(b))]);
    if (S.stm !== Z) return;
    if (!R.rows.length) throw stErr(Object.keys(R.skip.cur).length ? 'cur' : 'empty');
    if (!S.mtxLoaded) throw stErr('wait');
    const mb = M().bal; Object.assign(Z, R, { step: 'check' }); stMatch(Z.rows); if (Z.bal && mb && (mb.at || 0) >= Z.bal.at) Z.bal = null; Z.setBal = !!Z.bal && !mb;
  } catch (e) { if (S.stm !== Z) return; if (!e.st) console.warn('Dingus statement', e); Z.step = 'pick'; Z.err = e.st || 'file'; }
  renderSheet();
}
const stMsg = c => ({ pdf: T2('That’s the PDF. In your bank’s app, choose Excel and download it again.', 'Это PDF. Выбери в приложении банка формат Excel и скачай ещё раз.'), old: T2('That’s an older kind of Excel file. Open it in Excel and save it as .xlsx or .csv.', 'Это старый формат Excel. Открой файл в Excel и сохрани как .xlsx или .csv.'),
  kind: T2('This doesn’t look like an account statement Dingus can read. Choose the one called Statement, for your pounds account.', 'Это не похоже на выписку, которую Dingus умеет читать. Нужна выписка (Statement) по счёту в фунтах.'), big: T2('That file is too big. Pick a shorter time.', 'Файл слишком большой. Выбери период короче.'),
  cur: T2('This statement isn’t in pounds. Choose your pounds account in your bank’s app.', 'Эта выписка не в фунтах. Выбери в приложении банка счёт в фунтах.'), empty: T2('There are no finished payments in this statement.', 'В этой выписке нет завершённых платежей.'), wait: T2('Money is still loading. Try again in a moment.', '«Деньги» ещё загружаются. Попробуй чуть позже.') }[c]
  || T2('Dingus couldn’t open that file. Download it again and try once more.', 'Не удалось открыть файл. Скачай его ещё раз и попробуй снова.'));
const stRange = L => { const a = L[0].d, b = L[L.length - 1].d; return a === b ? V.ddmm(a) : V.ddmm(a) + '–' + V.ddmm(b); };
function stmtHTML() {
  const Z = S.stm; if (!Z) return '';
  const head = `<div class="sh-h"><h2 id="shTitle">${T2('Bank statement', 'Выписка из банка')}</h2>${xBtn}</div>`;
  if (Z.step === 'read') return head + `<p class="muted ldrow">${LOADER}${T2('Reading the file…', 'Читаю файл…')}</p>`;
  if (Z.step === 'pick') {
    const P = stPast();
    return head + `<ol class="steps lks"><li>${T2('In your bank’s app, open', 'В приложении банка открой')} <b translate="no">Home</b>, ${T2('tap', 'нажми')} <b translate="no">Accounts</b> ${T2('under your balance, and choose your pounds account.', 'под балансом и выбери счёт в фунтах.')}</li><li>${T2('Tap', 'Нажми')} <b translate="no">More (…)</b>, ${T2('then', 'потом')} <b translate="no">Statement</b>.</li><li>${T2('Choose', 'Выбери')} <b translate="no">Excel</b> ${T2('and the dates, then tap', 'и даты, потом нажми')} <b translate="no">Generate</b>.</li><li>${T2('Save the file, then choose it here.', 'Сохрани файл и выбери его здесь.')}</li></ol>` +
      (Z.err ? `<p class="lkerr" role="alert">${esc(stMsg(Z.err))}</p>` : '') +
      `<p class="note-s">${T2('Dingus reads the file on this device and doesn’t keep it. You see everything before it’s added, and account numbers are left out.', 'Dingus читает файл на этом устройстве и не хранит его. Сначала ты всё увидишь, а номера счетов не попадут в записи.')}</p>` +
      (P.length ? `<div class="fld"><span class="lb">${T2('Earlier imports', 'Прошлые импорты')}</span>${P.map(g => `<div class="rxrow"><span class="rt"><b>${plural(g.n, 'payment')}</b><small class="num">${V.ddmm(g.a)}–${V.ddmm(g.b)} · ${T2('added', 'добавлено')} ${V.ddmm(V.ymd(new Date(parseInt(g.im.slice(1), 36))))}</small></span><button class="btn" data-act="rx-undo" data-v="${esc(g.im)}">${T2('Undo', 'Отменить')}</button></div>`).join('')}</div>` : '') +
      `<div class="sh-f"><span class="sp"></span><label class="btn pri filebtn" for="rx-file">${T2('Choose the file', 'Выбрать файл')}<input type="file" id="rx-file" hidden></label></div>`;
  }
  const G = stGroups(Z), on = G.filter(g => g.on), n = on.reduce((a, g) => a + g.L.length, 0), out = on.filter(g => g.kind === 'out').reduce((a, g) => a + g.p, 0), inn = on.filter(g => g.kind === 'in').reduce((a, g) => a + g.p, 0), had = Z.rows.filter(r => r.st === 'had'), seen = Z.rows.filter(r => r.st === 'seen').length, W = Z.skip, show = Z.all ? G : G.slice(0, 12);
  const left = [W.wait && T2(W.wait + ' not finished yet, or returned', 'не завершено или возвращено: ' + W.wait), ...Object.entries(W.cur).map(([c, k]) => T2(k + ' in ', 'в ') + `<span translate="no">${esc(c)}</span>` + T2('', ': ' + k)), W.pot && T2(W.pot + ' in savings or pockets', 'в накоплениях и копилках: ' + W.pot), W.bad && T2(W.bad + ' that couldn’t be read', 'не удалось прочитать: ' + W.bad)].filter(Boolean);
  return head + (n || G.some(g => !g.own) ? `<p class="rxsum"><b class="num">${T2(plural(n, 'new payment'), 'Новых платежей: ' + n)}</b><span class="num">${stRange(Z.rows)}</span></p><p class="sub">${T2('Spent', 'Потрачено')} <b class="num">${gbp(out)}</b>${inn ? ` · ${T2('money in', 'поступило')} <b class="num">${gbp(inn)}</b>` : ''}</p>` : `<p class="rxsum"><b>${T2('Nothing new here', 'Здесь нет ничего нового')}</b><span class="num">${stRange(Z.rows)}</span></p>`) +
    (had.length || seen ? `<details class="nd rxhad"><summary>${I.chev}${T2('Already in Dingus', 'Уже есть в Dingus')} <span class="n">${had.length + seen}</span></summary><p class="note-s">${had.length ? T2('You’d logged these, so they won’t be added twice.', 'Эти платежи уже записаны, второй раз они не добавятся.') : T2('They came with an earlier import.', 'Они пришли с прошлым импортом.')}</p>${had.slice(0, 40).map(r => `<p class="brow"><span><span translate="no">${esc(r.n)}</span> · ${V.ddmm(r.d)}</span><b class="num">${gbp(r.p)}</b></p>`).join('')}</details>` : '') +
    `<div class="rxl">${show.map((g, i) => `<div class="rxg${g.on ? '' : ' off'}"><label class="tog"><input type="checkbox" data-stg="${esc(g.k)}"${g.on ? ' checked' : ''} aria-label="${T2('Add', 'Добавить')} ${esc(g.n)}"><span class="tg"></span></label><b class="rxn"${g.own ? '' : ' translate="no"'}>${esc(g.n)}</b><small class="num">${g.L.length > 1 ? g.L.length + ' × · ' : ''}${stRange(g.L)}${g.sub ? ' · ' + T2('subscription', 'подписка') : ''}</small>` +
      `<b class="amt num${g.kind === 'in' ? ' in' : ''}">${g.kind === 'in' ? '+' : ''}${gbp(g.p)}</b>${g.kind === 'out' && !g.own ? `<select class="sel rxc" data-stc="${esc(g.k)}" aria-label="${T2('Category for', 'Категория:')} ${esc(g.n)}">${MCAT.map(c => `<option value="${c.k}"${c.k === g.c ? ' selected' : ''}>${c.n}</option>`).join('')}</select>` : ''}</div>`).join('')}</div>` +
    (G.length > show.length ? `<button class="btn wide" data-act="rx-all">${T2('Show all ' + G.length, 'Показать все: ' + G.length)}</button>` : '') +
    (G.some(g => g.own) ? `<p class="note-s">${T2('Money you moved between your own accounts isn’t spending, so it’s left out unless you switch it on.', 'Переводы между своими счетами не траты, поэтому они выключены.')}</p>` : '') +
    (Z.bal ? `<label class="tog rxb"><input type="checkbox" id="rx-bal"${Z.setBal ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${T2('Set my balance to ', 'Поставить баланс ')}<span class="num">${gbp(Z.bal.p)}</span></b><small>${T2('What the statement says was in this account on ', 'Столько было на счёте по выписке ')}${V.ddmm(Z.bal.d)}</small></span></label>` : '') +
    (left.length ? `<p class="note-s">${T2('Left out: ', 'Пропущено: ')}${left.join(', ')}.</p>` : '') +
    `<div class="sh-f"><button class="btn" data-act="rx-back">${T2('Another file', 'Другой файл')}</button><span class="sp"></span><button class="btn pri" data-act="${n || (Z.setBal && Z.bal) || had.length ? 'rx-add' : 'close'}"${Z.busy ? ' disabled' : ''}>${Z.busy ? T2('Adding…', 'Добавляю…') : n ? T2('Add ' + n, 'Добавить ' + n) : T2('Done', 'Готово')}</button></div>`;
}
LP.imp = 'M12 3v11M7.500 9.500L12 14l4.500-4.500M4 15v5h16v-5';
const stBtn = cls => `<button class="btn${cls || ''}" data-act="rx-open">${lico('imp')}${T2('Import a bank statement', 'Загрузить выписку из банка')}</button>`;
function stAct(act, v) {
  const Z = S.stm;
  switch (act) {
    case 'rx-open': if (!vlStop()) stOpen(); break;
    case 'rx-back': stOpen(); break;
    case 'rx-all': if (Z) { Z.all = true; renderSheet(); } break;
    case 'rx-add': stSave(); break;
    case 'rx-undo': stUndo(v); break;
    default: return false;
  }
  return true;
}
function stChange(t) {
  const Z = S.stm; if (t.id === 'rx-file') { const f = t.files && t.files[0]; t.value = ''; stFile(f); return true; }
  if (!Z) return false;
  if (t.dataset && t.dataset.stg) { Z.on[t.dataset.stg] = t.checked; renderSheet(); return true; }
  if (t.dataset && t.dataset.stc) { Z.cat[t.dataset.stc] = t.value; return true; }
  if (t.id === 'rx-bal') { Z.setBal = t.checked; renderSheet(); return true; }
  return false;
}
