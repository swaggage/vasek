/* =====================================================================================================
   THE BARCODE SCANNER for Food
   On the phone, Google's own code scanner reads the barcode (FoodScan.java). It opens over Dingus and hands back only the
   number, so Dingus never asks for the camera and never sees a picture. Anywhere else, typing the number does the same.
   The number is looked up in this order:
     1. food.codes in your own data: a barcode you've used before works at once, and offline
     2. Open Food Facts (free, open licence, 15 products a minute)
     3. neither knows it, or it has no calories: you copy them from the pack once, and the barcode is remembered
   Data: food.codes { '<barcode>': { n, por, kcal, p, c, f, per100, ml, sv, pk, own, t } }  own: typed or corrected by you
   S.fadd.sc is what the Add food sheet shows: { opening | fail | code, busy | err | lab }
   ===================================================================================================== */
const scCan = () => NATIVE && natHas('scanCode');
const scU = x => x.ml ? T2('ml', 'мл') : GR();
// the last digit of every barcode checks the others, so a mistyped one is caught before asking anybody
const scOK = c => /^(\d{8}|\d{12,14})$/.test(c) && [...c].reverse().reduce((a, d, i) => a + d * (i % 2 ? 3 : 1), 0) % 10 === 0;

/* ---------- the pack's own barcode, drawn from its number, with your cat behind it ---------- */
const EANL = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'], EANP = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
function eanBits(c) {
  if (c.length === 12) c = '0' + c; if (c.length === 14 && c[0] === '0') c = c.slice(1);
  if (c.length !== 13 && c.length !== 8) return '';
  const R = d => EANL[d].replace(/./g, b => 1 - b), G = d => [...R(d)].reverse().join(''), long = c.length === 13, a = long ? c.slice(1, 7) : c.slice(0, 4), b = c.slice(long ? 7 : 4), p = long ? EANP[c[0]] : 'LLLL';
  return '101' + [...a].map((d, i) => p[i] === 'L' ? EANL[d] : G(d)).join('') + '01010' + [...b].map(R).join('') + '101';
}
function scTag(code) {
  const bits = eanBits(code); let r = '';
  for (let i = 0; i < bits.length;) { let j = i; while (j < bits.length && bits[j] === bits[i]) j++; if (bits[i] === '1') r += `<rect x="${i}" width="${j - i}" height="40"/>`; i = j; }
  const n = code.length === 13 ? code[0] + ' ' + code.slice(1, 7) + ' ' + code.slice(7) : code.length === 8 ? code.slice(0, 4) + ' ' + code.slice(4) : code;
  return `<div class="sc-tag" role="img" aria-label="${T2('Barcode ', 'Штрихкод ')}${esc(code)}">${beastSVG(petBeast(), 'sc-cat')}<span class="sc-lbl">${bits ? `<svg viewBox="0 0 ${bits.length} 40" preserveAspectRatio="none" aria-hidden="true">${r}</svg>` : ''}<span class="num">${esc(n)}</span></span></div>`;
}

/* ---------- scanning ---------- */
async function scStart() {
  if (!scCan()) return;
  if (S.sheet !== 'fadd' || !S.fadd) foodAdd();
  const A = S.fadd, here = () => S.fadd === A && S.sheet === 'fadd' && A.sc && A.sc.opening; if (A.sc && A.sc.opening) return;
  A.pick = null; A.quick = false; A.web = null; A.q = ''; A.sc = { opening: true }; renderSheet();
  setTimeout(() => { if (here() && !A.sc.slow) { A.sc.slow = true; renderSheet(); } }, 2500);
  let r = null;
  try { r = await nat('scanCode'); if (r && r.why === 'ready' && here()) r = await nat('scanCode'); } catch (_) { r = { why: 'error' }; } // 'ready': Google has just finished setting its scanner up
  if (!here()) return;
  const code = String((r && r.code) || '').replace(/\D/g, '');
  if (code) { haptic('light'); scLook(code); return; }
  A.sc = !r || r.why === 'cancel' ? null : { fail: r.why || 'error', note: String(r.note || '').slice(0, 160) }; renderSheet();
}
const SCFAIL = {
  setup: () => T2('Google is still getting the scanner ready. That happens once and needs the internet. Try again in a minute, or type the number under the barcode.', 'Google ещё готовит сканер. Это нужно один раз и через интернет. Попробуй через минуту или введи номер под штрихкодом.'),
  play: () => T2('The scanner needs a newer Google Play services. Update it in the Play Store, or type the number under the barcode.', 'Сканеру нужна новая версия «Сервисов Google Play». Обнови их в Play Маркете или введи номер под штрихкодом.'),
  error: () => T2('The scanner didn’t open. Try again, or type the number under the barcode.', 'Сканер не открылся. Попробуй ещё раз или введи номер под штрихкодом.'),
};
function scBar(A) { // on the Add food sheet, under the search box
  if (!NATIVE) return '';
  if (!scCan()) return `<p class="note-s stold">${T2('Scanning barcodes needs the newest phone app.', 'Чтобы сканировать штрихкоды, нужна новая версия приложения.')} <button class="lnk" data-act="app-get">${T2('Get it', 'Скачать')}</button></p>`;
  const c = A.sc || {};
  return `<button class="btn wide sc-go" data-act="sc-go"${c.opening ? ' disabled' : ''}>${c.opening ? LOADER : lico('scan')}${c.opening ? T2('Opening the scanner…', 'Открываю сканер…') : T2('Scan a barcode', 'Сканировать штрихкод')}</button>` +
    (c.opening && c.slow ? `<p class="note-s" role="status">${T2('Getting it ready. The first time can take a minute.', 'Готовлю сканер. В первый раз это может занять минуту.')}</p>` : '') +
    (c.fail ? `<p class="note-s sc-no" role="alert">${(SCFAIL[c.fail] || SCFAIL.error)()}${c.note ? ` <small translate="no">${T2('Google’s answer: ', 'Ответ Google: ')}${esc(c.note)}</small>` : ''}</p>` : '');
}
const scPageBtn = () => scCan() ? `<button class="btn wide sc-go sc-pg" data-act="sc-go">${lico('scan')}${T2('Scan a barcode', 'Сканировать штрихкод')}</button>` : '';

/* ---------- looking the number up ---------- */
const SCF = 'code,product_name,product_name_en,generic_name,brands,nutriments,nutrition,nutrition_data_per,serving_size,serving_quantity,serving_quantity_unit,quantity,product_quantity,product_quantity_unit';
async function scFetch(code) { // the product, null when it isn't there, or an error when nobody could be asked
  let miss = false, err = null;
  for (const v of ['v2', 'v3.6']) { // v2 is being retired, so the version that replaces it is asked whenever v2 has no answer
    try { const d = await fJSON(`https://world.openfoodfacts.org/api/${v}/product/${code}.json?fields=${SCF}`); if (d && d.product) return d.product; miss = true; }
    catch (e) { const s = String((e && e.message) || ''); if (/status 404/.test(s)) miss = true; else { err = e; if (/status 429/.test(s) || !/status \d/.test(s)) break; } }
  }
  if (miss) return null;
  throw err;
}
async function scLook(code) {
  const A = S.fadd; if (!A) return;
  A.pick = null; A.quick = false; A.web = null;
  const mine = ((S.food && S.food.codes) || {})[code];
  if (mine) { scPick(A, mine, code); return; }
  A.sc = { code, busy: true }; renderSheet();
  let p = null, err = null;
  try { p = await scFetch(code); } catch (e) { err = e; }
  if (S.fadd !== A || S.sheet !== 'fadd' || !A.sc || A.sc.code !== code || !A.sc.busy) return;
  if (err) { A.sc = { code, err: /429/.test(err.message) ? 'many' : 'net' }; renderSheet(); return; }
  const x = p && offFood(p), good = x && x.kcal <= 900; // nothing has more than 900 kcal in 100 g, so more means kJ was typed in as kcal
  if (good) scPick(A, x, code); else scForm(A, code, p ? 'nums' : 'new', p ? { n: offName(p), ml: offMl(p), sv: Math.round(+p.serving_quantity || 0), per100: true } : null);
}
function scPick(A, x, code) { A.sc = null; A.pick = Object.assign({}, x, { bc: code }); A.mult = x.per100 ? (x.sv || 100) / 100 : 1; renderSheet(); }

/* ---------- copying it from the pack ---------- */
function scForm(A, code, why, x, from) {
  const s = v => v || v === 0 ? String(v) : '';
  A.pick = null; A.sc = { code, lab: { why, from: from || null, n: (x && x.n) || '', per: x && !x.per100 ? 'one' : x && x.ml ? 'ml' : 'g', k: s(x && x.kcal), p: s(x && x.p), c: s(x && x.c), f: s(x && x.f), s: x && x.sv ? String(x.sv) : '' } }; renderSheet();
}
function scHTML(A) {
  const c = A.sc, head = t => `<div class="sh-h"><button class="ib" data-act="fa-back" aria-label="${T2('Back', 'Назад')}">${I.left}</button><h2 id="shTitle">${t}</h2>${xBtn}</div>${scTag(c.code)}`;
  if (c.busy) return head(T2('Looking it up', 'Ищу продукт')) + `<p class="muted ldrow sc-wait" role="status">${LOADER}${T2('Asking Open Food Facts…', 'Спрашиваю у Open Food Facts…')}</p>`;
  if (c.err) return head(T2('Couldn’t look it up', 'Не получилось найти')) + `<p class="sc-p">${c.err === 'many' ? T2('Open Food Facts allows 15 lookups a minute. Wait a moment, then try again.', 'База Open Food Facts разрешает 15 запросов в минуту. Подожди немного и попробуй ещё раз.') : T2('Open Food Facts didn’t answer. Check your internet and try again, or copy the numbers from the pack.', 'База Open Food Facts не отвечает. Проверь интернет и попробуй ещё раз или перепиши числа с упаковки.')}</p>` +
    `<div class="sh-f"><button class="btn" data-act="sc-type">${T2('Copy from the pack', 'Переписать с упаковки')}</button><span class="sp"></span><button class="btn pri" data-act="sc-again">${T2('Try again', 'Ещё раз')}</button></div>`;
  const L = c.lab, u = L.per === 'ml' ? T2('ml', 'мл') : GR();
  return head(L.why === 'fix' ? T2('Correct the numbers', 'Исправить числа') : T2('Copy it from the pack', 'Перепиши с упаковки')) +
    `<p class="sc-p">${L.why === 'fix' ? T2('Change what doesn’t match your pack. Dingus will use your numbers for this barcode from now on.', 'Исправь то, что не совпадает с упаковкой. Дальше для этого штрихкода Dingus возьмёт твои числа.') : L.why === 'nums' ? T2('Open Food Facts knows this one, but not its calories. Type them once and Dingus will remember.', 'База Open Food Facts знает этот продукт, но не его калории. Введи их один раз, и Dingus запомнит.') : L.why === 'net' ? T2('Type it in once, and this barcode will work next time, even offline.', 'Введи один раз, и в следующий раз этот штрихкод сработает даже без интернета.') : T2('Open Food Facts doesn’t have this one. Type it in once and Dingus will remember the barcode.', 'В Open Food Facts этого продукта нет. Введи его один раз, и Dingus запомнит штрихкод.')}</p>` +
    `<div class="fld"><label for="sl-n">${T2('What is it?', 'Что это?')}</label><input id="sl-n" class="tin tsm" maxlength="80" autocomplete="off" placeholder="${T2('e.g. Tomato soup', 'напр. Томатный суп')}" value="${esc(L.n)}"></div>` +
    `<div class="fld"><span class="lb">${T2('The numbers are for', 'Числа указаны на')}</span><div class="seg sc-per" role="group" aria-label="${T2('The numbers are for', 'Числа указаны на')}">${[['g', T2('100 g', '100 г')], ['ml', T2('100 ml', '100 мл')], ['one', T2('One item', 'Одну штуку')]].map(([k, l]) => `<button data-act="sc-per" data-v="${k}" aria-pressed="${L.per === k}">${l}</button>`).join('')}</div></div>` +
    `<div class="fld"><label for="sl-k">${T2('Calories', 'Калории')}</label><div class="amt-in"><input id="sl-k" class="tin" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(L.k)}"><span>${KC()}</span></div>` +
    `<p class="sc-kj" aria-label="${T2('On the pack, use the number marked kcal, not kJ', 'На упаковке возьми число с пометкой ккал, а не кДж')}"><span>${T2('e.g.', 'напр.')}</span><span class="num">1534 ${T2('kJ', 'кДж')} / <b>365 ${KC()}</b></span><span>${T2('use this one', 'нужно это')}</span></p></div>` +
    `<div class="fld"><span class="lb">${T2('Protein, carbs and fat', 'Белки, углеводы и жиры')} <span class="muted">${T2('Optional, in grams', 'Необязательно, в граммах')}</span></span><div class="fq-m">${[['p', T2('Protein', 'Белки')], ['c', T2('Carbs', 'Углеводы')], ['f', T2('Fat', 'Жиры')]].map(([k, l]) => `<input id="sl-${k}" class="tin tsm" inputmode="decimal" autocomplete="off" aria-label="${l}" placeholder="${l}" value="${esc(L[k])}">`).join('')}</div></div>` +
    (L.per === 'one' ? '' : `<div class="fld"><label for="sl-s">${T2('One serving', 'Одна порция')} <span class="muted">${T2('Optional', 'Необязательно')}</span></label><div class="amt-in sc-sv"><input id="sl-s" class="tin tsm" inputmode="decimal" autocomplete="off" placeholder="${T2('e.g. 30', 'напр. 30')}" value="${esc(L.s)}"><span>${u}</span></div></div>`) +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="sc-save">${T2('Save', 'Сохранить')}</button></div>`;
}
function scSave() {
  const A = S.fadd, L = A && A.sc && A.sc.lab; if (!L) return;
  const code = A.sc.code, num = s => { const v = parseFloat(String(s).replace(',', '.').replace(/[^\d.]/g, '')); return v >= 0 ? v : NaN; }, n = cap(L.n.trim()), k = num(L.k), one = L.per === 'one', say = (t, id) => { toast(t); const el = $('#' + id); if (el) el.focus(); };
  if (!n) return say(T2('Type what it is', 'Напиши, что это'), 'sl-n');
  if (!(k >= 0)) return say(T2('Type the calories, like 365', 'Введи калории, например 365'), 'sl-k');
  if (k > (one ? 5000 : 900)) return say(T2('That looks like kJ. Use the smaller number, marked kcal.', 'Похоже на кДж. Возьми число поменьше, с пометкой ккал.'), 'sl-k');
  const m = ['p', 'c', 'f'].map(z => r1(num(L[z]) || 0));
  if (!one && m[0] + m[1] + m[2] > 105) return say(T2('Protein, carbs and fat can’t add up to more than 100 g', 'Белки, жиры и углеводы вместе не могут быть больше 100 г'), 'sl-p');
  const sv = one ? 0 : Math.round(num(L.s) || 0), was = L.from || {}, u = L.per === 'ml' ? T2('ml', 'мл') : GR();
  const x = { n, por: one ? T2('1 item', '1 штука') : sv ? T2(`1 serving ${sv} ${u}`, `1 порция ${sv} ${u}`) : '', kcal: Math.round(k), p: m[0], c: m[1], f: m[2], per100: !one, ml: L.per === 'ml', sv, pk: one ? 0 : was.pk || 0, own: true };
  const old = {}; for (const [key, r] of kept(S.food && S.food.recent)) if (r.bc === code) old[key] = null; // the same food with the old numbers
  saveFood({ codes: { [code]: Object.assign({ t: Date.now() }, x) }, recent: old });
  scPick(A, x, code); toast(T2('Saved with this barcode', 'Сохранено для этого штрихкода'));
}
// under the amount, for food that came from a barcode
const scNote = x => `<p class="note-s sc-src">${x.own ? T2('Your own numbers, saved with this barcode.', 'Твои числа, сохранены для этого штрихкода.') : T2('Numbers from Open Food Facts, typed in by shoppers.', 'Числа из Open Food Facts, их вводят покупатели.')} <button class="lnk" data-act="sc-fix">${T2('Not what’s on the pack?', 'На упаковке не так?')}</button></p>`;
const scKeep = x => ({ [x.bc]: { n: x.n, por: x.por || '', kcal: x.kcal, p: x.p || 0, c: x.c || 0, f: x.f || 0, per100: !!x.per100, ml: !!x.ml, sv: x.sv || 0, pk: x.pk || 0, own: !!x.own, t: Date.now() } });

/* ---------- taps, typing, back ---------- */
function scBack() { // true when there was something to go back from
  const A = S.fadd; if (!A || !A.sc) return false;
  const from = A.sc.lab && A.sc.lab.from, code = A.sc.code; if (from) scPick(A, from, code); else { A.sc = null; renderSheet(); }
  return true;
}
function scAct(act, v) {
  const A = S.fadd, c = A && A.sc;
  switch (act) {
    case 'sc-go': scStart(); break;
    case 'sc-again': if (c) scLook(c.code); break;
    case 'sc-type': if (c) scForm(A, c.code, 'net', null); break;
    case 'sc-fix': if (A && A.pick && A.pick.bc) scForm(A, A.pick.bc, 'fix', A.pick, A.pick); break;
    case 'sc-per': if (c && c.lab) { c.lab.per = v; renderSheet(); } break;
    case 'sc-save': scSave(); break;
    default: return false;
  }
  return true;
}
function scInput(t) { const A = S.fadd, L = A && A.sc && A.sc.lab; if (!L || !/^sl-[nkpcfs]$/.test(t.id)) return false; L[t.id.slice(3)] = t.value; return true; }
