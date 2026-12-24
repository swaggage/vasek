/* =====================================================================================================
   QUESTIONS FOR AN EXAM (the timing is in fsrs.js; off until switched on in Settings)
   Lives inside a countdown that has study hours on it (runway.js). You add questions, or just topics. Each time you say how well
   one came back, and it returns shortly before you'd forget it, never later than the day before the exam.
   New ones are spread over the first half of the days left. The share that should come back on the day is an estimate from
   average learners, because Dingus hasn't measured your memory.
   Data: recall/decks/<the countdown's id> = { cards: { id: { title, notes, at, s, d, last, due, n, miss, first } } }, read only while this is on.
   ===================================================================================================== */
const REC = { col: null, un: null }, RECMAX = 500;
S.decks = {};
function recConnect(db, uid) { try { REC.col = db.doc('data/users/' + uid + '/recall').collection('decks'); } catch (_) { return; } recListen(); }
function recListen() { // called again when the settings arrive and when it's switched on
  if (REC.un || !REC.col || !labOn('srs')) return;
  REC.un = true; listen(REC.col, s => { const o = {}; for (const d of s.docs) { const x = d.data(); if (x && isObj(x.cards)) o[d.id] = x.cards; } S.decks = o; if (S.view === 'home') scheduleRender(); if (S.sheet === 'reclist') renderSheet(); });
}
function recCard(c) { // a damaged card counts as a new one
  const n = v => typeof v === 'number' && isFinite(v) && v > 0 ? v : 0, last = dayOr(c.last), seen = n(c.s) && n(c.d) && last; return { title: c.title, notes: txtOr(c.notes, ''), at: n(c.at), s: seen ? c.s : null, d: seen ? c.d : null, last: seen ? last : null, due: seen ? dayOr(c.due) : null, n: seen ? n(c.n) : 0, miss: seen ? Math.round(n(c.miss)) : 0, first: seen ? dayOr(c.first) : null };
}
const recCards = id => Object.fromEntries(kept(S.decks[id]).filter(([, c]) => isObj(c) && typeof c.title === 'string' && c.title).map(([i, c]) => [i, recCard(c)]));
function recSave(id, cards) { S.decks = deep(S.decks, { [id]: cards }); if (REC.col) mergeTo(REC.col.doc(id), 'rec' + id, { cards }); scheduleRender(); }
function recDue(c) { const Q = recCards(c.id), t = todayStr(), L = Object.values(Q), fresh = L.filter(x => !(x.s > 0) || x.first === t).length; return SRS.due(Q, t, SRS.pace(fresh, t, c.d), c.d); }
const recCd = id => { const c = S.me.cd && S.me.cd[id]; return c && c.d ? Object.assign({ id }, c) : null; };
const recPct = p => Math.round(p * 100 / 5) * 5; // to the nearest 5: it isn't more exact than that

/* ---------- under the trail on Home ---------- */
function recRow(c) {
  if (!labOn('srs') || !(c.h > 0) || c.d <= todayStr()) return ''; const Q = recCards(c.id), n = Object.keys(Q).length, id = esc(c.id), btn = (a, l, pri) => `<button class="btn${pri ? ' pri' : ''}" data-act="${a}" data-v="${id}">${l}</button>`;
  if (!n) return `<div class="recr"><p>${T2('Add questions or topics, and Dingus brings each one back before you forget it.', 'Добавь вопросы или темы, и Dingus вернёт каждый, пока ты его не забыл(а).')}</p><div class="row2">${btn('rec-list', T2('Add questions', 'Добавить вопросы'))}</div></div>`;
  const D = recDue(c), F = SRS.forecast(Q, c.d);
  return `<div class="recr"><p><b>${D.length ? T2(`${plural(D.length, 'question')} to go over today`, `Повторить сегодня: ${D.length}`) : T2('Nothing to go over today', 'Сегодня повторять нечего')}</b>${F.p != null ? `<span>${T2(`About ${recPct(F.p)}% of what you’ve seen should come back on the day, with no more practice.`, `Без повторений в день экзамена вспомнится примерно ${recPct(F.p)}% пройденного.`)}</span>` : ''}</p><div class="row2">${D.length ? btn('rec-go', T2('Go over them', 'Повторить'), true) : ''}${btn('rec-list', T2('Questions', 'Вопросы'))}</div></div>`;
}

/* ---------- going over them ---------- */
function recWait(d) { const n = dayDiff(todayStr(), d || todayStr()); return !d ? T2('done', 'готово') : n <= 0 ? T2('again today', 'ещё сегодня') : n === 1 ? T2('tomorrow', 'завтра') : T2(`${n} days`, `${n} ${ruN(n, 'день', 'дня', 'дней')}`); }
function recGoHTML() {
  const R = S.rec, c = R && recCd(R.id); if (!c) return ''; const D = recDue(c), x = D[0], head = `<div class="sh-h"><h2 id="shTitle"><span translate="no">${esc(c.n)}</span></h2>${xBtn}</div>`;
  const back = R.last ? ` · <button class="lnk" data-act="rec-undo">${T2('Undo the last answer', 'Отменить последний ответ')}</button>` : '';
  if (!x) { const F = SRS.forecast(recCards(c.id), c.d); return head + `<div class="rec-end">${beastSVG(petBeast())}<p class="xp-a">${T2('That’s all for today', 'На сегодня всё')}</p><p>${R.n ? T2(`${plural(R.n, 'answer')} given.`, `Ответов: ${R.n}.`) + ' ' : ''}${F.fresh ? T2(`${F.fresh} new ones are waiting for another day.`, `Новых на другие дни: ${F.fresh}.`) : ''}</p>${back ? `<p>${back.slice(3)}</p>` : ''}</div><div class="sh-f"><button class="btn" data-act="rec-list" data-v="${esc(c.id)}">${T2('Questions', 'Вопросы')}</button><span class="sp"></span><button class="btn pri" data-act="close">${T2('Done', 'Готово')}</button></div>`; }
  const G = [[1, T2('Forgot', 'Не помню')], [2, T2('Hard', 'С трудом')], [3, T2('Good', 'Помню')], [4, T2('Easy', 'Легко')]];
  return head + `<p class="sub">${T2(`${D.length} left today`, `Осталось сегодня: ${D.length}`)}${back}</p><div class="rec-c"><p class="rec-q" translate="no">${esc(x.title)}</p>${R.show ? `<div class="rec-a" translate="no">${x.notes ? esc(x.notes) : ''}</div>${x.notes ? '' : `<p class="note-s">${T2('No answer saved. Say how much you could explain out loud.', 'Ответ не записан. Оцени, сколько получилось бы рассказать вслух.')}</p>`}` : ''}</div>` +
    (R.show ? `<p class="rec-h">${T2('How well did it come back?', 'Насколько хорошо вспомнилось?')}</p><div class="rec-g" role="group">${G.map(([g, l]) => `<button class="btn" data-act="rec-ans" data-v="${g}" data-id="${esc(x.id)}"><b>${l}</b><small>${recWait(SRS.answer(x, g, todayStr(), c.d).due)}</small></button>`).join('')}</div>`
      : `<button class="btn pri wide" data-act="rec-show">${x.notes ? T2('Show the answer', 'Показать ответ') : T2('I’ve tried it', 'Проверить себя')}</button>`);
}

/* ---------- the list ---------- */
function recListHTML() {
  const R = S.rec, c = R && recCd(R.id); if (!c) return ''; const Q = Object.entries(recCards(c.id)).sort((a, b) => (a[1].at || 0) - (b[1].at || 0)), F = SRS.forecast(recCards(c.id), c.d);
  return `<div class="sh-h"><h2 id="shTitle">${T2('Questions', 'Вопросы')}</h2>${xBtn}</div><p class="sub"><span translate="no">${esc(c.n)}</span>${Q.length ? ' · ' + T2(`${Q.length} in all, ${F.fresh} not started`, `всего ${Q.length}, не начато ${F.fresh}`) : ''}</p>` +
    `<div class="fld"><label for="rec-new">${T2('Add, one on each line', 'Добавить, по одному в строке')}</label><textarea class="tin" id="rec-new" rows="4" placeholder="${T2('Price elasticity = % change in Q ÷ % change in P&#10;Why does the LM curve slope up?', 'Эластичность = % изменения Q ÷ % изменения P&#10;Почему кривая LM растёт?')}">${esc(R.text || '')}</textarea><p class="note-s">${T2('Put “ = ” between a question and its answer. The answer is optional.', 'Между вопросом и ответом поставь « = ». Ответ можно не писать.')}</p><button class="btn wide" data-act="rec-add">${T2('Add', 'Добавить')}</button></div>` +
    (Q.length ? `<ul class="rec-l">${Q.map(([id, x]) => { const d = x.s > 0 && x.last ? SRS.dueOn(x, c.d) : null; return `<li><span><b translate="no">${esc(x.title)}</b>${x.notes ? `<small class="rec-la" translate="no">${esc(x.notes)}</small>` : ''}<small>${!(x.s > 0) ? T2('Not started', 'Не начато') : d ? T2('Next: ', 'Дальше: ') + (d <= todayStr() ? T2('today', 'сегодня') : V.ddmm(d)) : T2('Done until the exam', 'Готово до экзамена')}${x.miss ? T2(` · forgotten ${x.miss}×`, ` · забыто: ${x.miss}`) : ''}</small></span><button class="ib" data-act="rec-del" data-v="${esc(id)}" aria-label="${T2('Delete', 'Удалить')}">${I.x}</button></li>`; }).join('')}</ul>` : '') +
    `<p class="note-s">${T2('The timing uses FSRS, a free method built from millions of other people’s reviews. It’s a good guess about you, not a measurement.', 'Сроки считает <span translate="no">FSRS</span> — бесплатный метод, построенный на миллионах чужих повторений. Это хорошая догадка, а не измерение твоей памяти.')}</p><div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="close">${T2('Done', 'Готово')}</button></div>`;
}
const recSheet = k => k === 'recgo' ? recGoHTML() : k === 'reclist' ? recListHTML() : undefined;
function recInput(t) { if (t.id !== 'rec-new' || !S.rec) return false; S.rec.text = t.value; return true; }
function recAct(act, b) {
  const v = b.dataset.v; if (!/^rec-/.test(act)) return false; const R = S.rec;
  switch (act) {
    case 'rec-list': S.rec = { id: v, text: '' }; openSheet('reclist'); break;
    case 'rec-go': S.rec = { id: v, show: false, n: 0 }; openSheet('recgo'); break;
    case 'rec-show': R.show = true; renderSheet(); break;
    case 'rec-ans': { const c = recCd(R.id), id = b.dataset.id, old = recCards(R.id)[id]; if (!c || !old) { renderSheet(); break; } const was = Object.assign({ s: null, d: null, last: null, due: null, n: null, miss: null, first: null }, old); recSave(R.id, { [id]: SRS.answer(old, +v, todayStr(), c.d) }); R.show = false; R.n++; R.last = { id, was }; buzz(8); renderSheet(); break; }
    case 'rec-undo': if (R.last) { recSave(R.id, { [R.last.id]: R.last.was }); R.last = null; R.show = false; R.n--; renderSheet(); } break;
    case 'rec-add': {
      const L = SRS.parse(R.text), have = Object.values(recCards(R.id)), seen = new Set(have.map(x => x.title.toLowerCase())), N = {}, now = Date.now(); let k = 0; for (const x of L) { if (seen.has(x.title.toLowerCase()) || have.length + k >= RECMAX) continue; seen.add(x.title.toLowerCase()); N[newId() + k] = { title: x.title, notes: x.notes, at: now + k++ }; }
      if (!k) { toast(!L.length ? T2('Type a question first', 'Сначала введи вопрос') : have.length >= RECMAX ? T2(`${RECMAX} questions is the most for one exam`, `Для одного экзамена не больше ${RECMAX} вопросов`) : T2('Those are already here', 'Эти уже есть')); break; }
      const id = R.id; R.text = ''; recSave(id, N); renderSheet(); toast(T2(`${plural(k, 'question')} added`, `Добавлено: ${k}`), () => { recSave(id, Object.fromEntries(Object.keys(N).map(x => [x, null]))); if (S.sheet === 'reclist') renderSheet(); }); break; }
    case 'rec-del': { const id = R.id, old = recCards(id)[v]; recSave(id, { [v]: null }); renderSheet(); toast(T2('Question deleted', 'Вопрос удалён'), () => { recSave(id, { [v]: old }); if (S.sheet === 'reclist') renderSheet(); }); break; }
    default: return false;
  }
  return true;
}
