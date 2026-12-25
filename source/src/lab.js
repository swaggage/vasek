/* =====================================================================================================
   TRY-OUTS: three things that are off until switched on in Settings (settings.lab)
     exp  two-week experiments      exper.js, sums in exper-core.js
     tp   live buses and trains     transit.js, rules in transit-core.js
     srs  questions for an exam     recall.js, rules in fsrs.js
   While one is off it shows nothing, asks for nothing and saves nothing. Switching it off again hides it and keeps what it saved.
   app.js has one line for each of labConnect, labSheet, labAct, labInput, labChange and labSetHTML; home.js has labHome.
   ===================================================================================================== */
const labOn = k => (S.settings.lab || {})[k] === true;
const labSave = part => { S.settings.lab = Object.assign({}, S.settings.lab, part); saveSettings(); };
function labConnect(db, uid) { recConnect(db, uid); }
const labSheet = k => expSheet(k) ?? tpSheet(k) ?? recSheet(k);
const labAct = (act, b) => expAct(act, b) || tpAct(act, b) || recAct(act, b) || demoAct(act);
const labInput = t => tpInput(t) || recInput(t);
const labHome = () => { const L = [tpCard(), expAsk()].filter(Boolean); return L.length ? `<div class="labh">${L.join('')}</div>` : ''; }; // only when there's something to do right now
function labChange(t) {
  const k = { 'lab-exp': 'exp', 'lab-tp': 'tp', 'lab-srs': 'srs' }[t.id]; if (!k) return expChange(t) || tpChange(t);
  labSave({ [k]: t.checked }); if (k === 'srs') recListen(); render(); renderSheet(); return true;
}
function labSetHTML() {
  const row = (k, b, s, more) => `<label class="tog"><input type="checkbox" id="lab-${k}"${labOn(k) ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${b}</b><small>${s}</small></span></label>${labOn(k) && more ? `<div class="labm">${more}</div>` : ''}`;
  return `<div class="fld labs" id="lab-set"><span class="lb">${T2('Try-outs', 'На пробу')}</span><p class="note-s">${T2('Off until you switch them on. Switching one off again hides it and deletes nothing.', 'Выключено, пока ты не включишь. Если выключить снова, всё спрячется, но ничего не удалится.')}</p>` +
    row('exp', T2('Two-week experiments', 'Эксперименты на две недели'), T2('Change one habit and see whether your nights go with it.', 'Меняешь одну привычку и смотришь, меняется ли с ней сон.'), `<button class="btn" data-act="xp-open">${T2('Open experiments', 'Открыть эксперименты')}</button>`) +
    row('tp', T2('Live buses and trains', 'Автобусы и поезда вживую'), T2('“Leave by” follows the real bus or train. Needs a free key of your own.', '«Выйти до» подстраивается под настоящий автобус или поезд. Нужен твой бесплатный ключ.'), `<button class="btn" data-act="tp-keys">${T2('Keys and an example', 'Ключи и пример')}</button>`) +
    row('srs', T2('Questions for an exam', 'Вопросы к экзамену'), T2('In a countdown with study hours: add questions, and Dingus brings each one back just before you’d forget it.', 'В обратном отсчёте с часами подготовки: добавь вопросы, и Dingus вернёт каждый незадолго до того, как ты его забудешь.')) + '</div>' + demoSetHTML();
}
