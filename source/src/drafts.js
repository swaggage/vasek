/* =====================================================================================================
   DRAFT INBOX: things that might belong in your calendar, waiting for you to say yes (the rules are in drafts-core.js)
   - They come from text you paste, things you share to Dingus, and (only if you switch each one on) Outlook and Gmail
     notifications on your phone or the Gmail script in docs/gmail-drafts.
   - Nothing gets into the calendar by itself. Each draft waits for Add, Edit or Dismiss.
   - All of it is other people's text: drawn with esc(), links shown as plain words you can't tap, never the whole email.
   Saved at data/users/<uid>/inbox/items/<id>. The id is made from the name, day and time, so the same email from two places
   is one draft. The inbox document itself remembers what you dismissed for 90 days ({ gone: { id: when } }).
   Not in backups: it's other people's email, and it's meant to be empty.
   ===================================================================================================== */
const DRF = { items: null, doc: null, max: 100 };
S.drafts = new Map(); S.dgone = {}; S.dids = [];
function draftsConnect(db, uid) {
  try { DRF.doc = db.doc('data/users/' + uid + '/inbox'); DRF.items = DRF.doc.collection('items'); } catch (_) { return; }
  DRF.doc.onSnapshot(s => { S.dgone = ((s.data() || {}).gone) || {}; draftsDraw(); }, () => {});
  DRF.items.onSnapshot(s => {
    const m = new Map(), raw = []; S.dids = s.docs.map(d => d.id);
    for (const d of s.docs) { const x = DR.check(d.data()); if (!x) continue; if (x.raw) raw.push([d.id, x]); else m.set(d.id, Object.assign(x, { id: d.id })); }
    S.drafts = m; S.draftsLoaded = true; if (raw.length && S.settingsLoaded) draftsRaw(raw); draftsDraw(); draftsPull();
  }, () => {});
}
const draftsDraw = () => { if (S.view === 'home' || S.view === 'life') scheduleRender(); if (S.sheet === 'drafts' && !($('#dr-in') && document.activeElement === $('#dr-in'))) renderSheet(); };
const draftList = () => [...S.drafts.values()].filter(x => !(S.dgone[x.id] >= x.at)).sort((a, b) => (a.d || '9999').localeCompare(b.d || '9999') || (a.st || '').localeCompare(b.st || '') || b.at - a.at);
const INB = () => S.settings.inbox || {}; // { outlook, gmail, script, undated }: every source that isn't you is off until you switch it on
const draftBody = x => ({ t: x.t, x: x.x || '', f: x.f || '', u: x.u || '', s: x.s, d: x.d || null, st: x.st || null, du: x.du || null, k: x.k, at: x.at || Date.now() });
function draftGone(id, on) { // remember it was dismissed, and forget the ones from long ago
  const old = {}; for (const k in S.dgone) if (Date.now() - S.dgone[k] > 90 * 864e5) old[k] = null;
  S.dgone = deep(S.dgone, { ...old, [id]: on ? Date.now() : null }); mergeTo(DRF.doc, 'inbox', { gone: { ...old, [id]: on ? S.dgone[id] : null } });
}
function draftPut(x) { S.drafts.set(x.id, x); const id = x.id; queue('d' + id, () => DRF.items.doc(id).set(draftBody(x))); }
function draftDrop(id) { S.drafts.delete(id); S.dids = S.dids.filter(k => k !== id); queue('d' + id, () => DRF.items.doc(id).delete()); }

/* Put what was read into the inbox. o: { s: source, u, f, x }. Returns { n: how many are new, same: how many you already had, full }. */
function draftsAdd(L, o) {
  let n = 0, same = 0, full = false; const mine = o.s === 'paste' || o.s === 'share';
  for (const e of L) {
    const x = DR.check(Object.assign({ x: o.x || '', f: o.f || '', u: o.u || '', s: o.s, at: o.at || Date.now() }, e)); if (!x) continue;
    x.id = DR.key(x); if (S.drafts.has(x.id) && !(S.dgone[x.id] >= S.drafts.get(x.id).at)) { same++; continue; }
    if (S.dgone[x.id]) { if (!mine) { same++; continue; } draftGone(x.id, false); } // you dismissed it: it only comes back if you add it yourself
    if (S.drafts.size >= DRF.max) { full = true; break; }
    draftPut(x); n++;
  }
  if (n) draftsDraw(); return { n, same, full };
}
function draftsFrom(text, o) { // your own text: { bad } if it's about a code or a password
  if (DR.secret(o.title, text)) return { bad: true }; const L = DR.read(text, new Date(), { title: o.title });
  return Object.assign({ L }, draftsAdd(L, Object.assign({ x: DR.line(text, DR.MAX.x) }, o)));
}
function draftsRaw(R) { // from the Gmail script: it only sends the subject and the first words, and the date is read here
  for (const [id, x] of R) {
    if (INB().script) { const L = DR.read(x.t + '\n' + x.x, new Date(), { title: x.t }).filter(e => e.d || INB().undated); draftsAdd(L, { s: x.s, f: x.f, x: x.x, at: x.at }); }
    queue('d' + id, () => DRF.items.doc(id).delete());
  }
}

/* ---------- the phone app: notifications it kept, and things shared to it ---------- */
const drHas = m => { if (!NATIVE) return false; const p = (Capacitor.PluginHeaders || []).find(h => h.name === 'DingusDrafts'); return !!p && (p.methods || []).some(x => x.name === m); };
const drNat = (m, o = {}) => drHas(m) ? Capacitor.nativePromise('DingusDrafts', m, o) : Promise.reject(new Error('Needs a newer phone app'));
async function draftsPull() {
  if (!NATIVE || !DRF.items || !S.settingsLoaded || !S.draftsLoaded || DRF.busy) return; DRF.busy = true;
  try {
    if (drHas('takeShare')) { const q = await drNat('takeShare'); if (q && (q.text || q.title)) sharedIn({ title: String(q.title || ''), text: String(q.text || ''), url: '' }); }
    if (drHas('getDrafts')) {
      const r = await drNat('getDrafts'), L = (r && Array.isArray(r.items) ? r.items : []).slice(0, 200);
      for (const q of L) { const s = q.pkg === 'com.microsoft.office.outlook' ? 'outlook' : q.pkg === 'com.google.android.gm' ? 'gmail' : ''; if (!s || !INB()[s] || DR.secret(q.title, q.text)) continue;
        const text = DR.clean(q.text, 600), subj = DR.line(text.split('\n')[0], DR.MAX.t); // an email notification: the title is who it's from, the text starts with the subject
        draftsAdd(DR.read(text, new Date(num0(q.at) || Date.now()), { title: subj }).filter(e => e.d ? e.d >= todayStr() : INB().undated), { s, f: q.title, x: text, at: num0(q.at) || Date.now() }); }
      if (L.length) await drNat('clearDrafts', { keys: L.map(q => String(q.key)) });
    }
  } catch (_) {}
  DRF.busy = false;
}
const num0 = v => typeof v === 'number' && isFinite(v) ? v : 0;
function mailSync() { if (drHas('setMail')) drNat('setMail', { outlook: !!INB().outlook, gmail: !!INB().gmail, undated: !!INB().undated }).catch(() => {}); }

/* ---------- words ---------- */
const dmy = d => d.slice(8) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);
function draftWhen(x) {
  if (!x.d) return T2('No date found', 'Дата не найдена'); const end = x.st && x.du ? (V.toMin(x.st) + x.du) % 1440 : null, day = V.DAY_SHORT[V.weekday(x.d)] + ' ' + dmy(x.d);
  return (x.k === 'task' ? T2('Due ', 'Срок: ') : '') + day + (x.st ? ', ' + x.st + (end != null ? '–' + V.fromMin(end) : '') : x.k === 'task' ? '' : T2(', all day', ', весь день'));
}
const DSRC = { paste: ['Pasted by you', 'Добавлено тобой'], share: ['Shared by you', 'Отправлено тобой'], gmail: ['Gmail notification', 'Уведомление Gmail'], outlook: ['Outlook notification', 'Уведомление Outlook'], script: ['Gmail script', 'Скрипт Gmail'] };
const NBAD = () => T2('That looks like a code, a password or a sign-in message, so Dingus didn’t keep it.', 'Похоже на код, пароль или вход в аккаунт, поэтому Dingus это не сохранил.');
const ruD = n => ruN(n, 'черновик', 'черновика', 'черновиков');

/* ---------- saying yes ---------- */
function draftTask(x) { // what goes in your calendar: an event, or a task with a deadline
  const notes = [x.k === 'task' && x.st ? T2('Due at ', 'Сдать до ') + x.st : '', x.x && DR.line(x.x, 400) !== x.t ? x.x : '', x.u].filter(Boolean).join('\n');
  return x.k === 'task' ? { title: x.t, notes, date: x.d, deadline: x.d, start: null, duration: null, repeat: null, priority: 'medium' } : { title: x.t, notes, date: x.d, start: x.st, duration: x.st ? x.du || 60 : null, repeat: null, priority: 'medium', kind: 'event' };
}
function draftYes(id) {
  const x = S.drafts.get(id); if (!x) return; if (!x.d) return draftEdit(id);
  const t = newTask(draftTask(x)); putTask(t); draftDrop(id); draftGone(id, true); buzz(10); renderSheet(); draftsDraw();
  toast(T2('Added to ', 'Добавлено: ') + dmy(x.d), () => { removeTask(t.id); draftGone(id, false); draftPut(Object.assign(x, { at: Date.now() })); renderSheet(); draftsDraw(); });
}
function draftEdit(id) { const x = S.drafts.get(id); if (!x) return; openForm(draftTask(x)); if (F) { F.draft = id; if (!x.st) F.timed = false; renderSheet(); SHF0 = JSON.stringify(F); } }
function draftSaved(id) { if (S.drafts.has(id)) { draftDrop(id); draftGone(id, true); draftsDraw(); } } // from saveForm
function draftNo(id) {
  const x = S.drafts.get(id); if (!x) return; draftDrop(id); draftGone(id, true); renderSheet(); draftsDraw();
  toast(T2('Dismissed', 'Убрано'), () => { draftGone(id, false); draftPut(x); renderSheet(); draftsDraw(); });
}
function draftsPurge() { // everything, including any the app won't show
  const L = [...S.drafts.values()], ids = [...new Set(S.dids.concat(L.map(x => x.id)))]; if (drHas('clearDrafts')) drNat('clearDrafts', { all: true }).catch(() => {}); if (!ids.length) return;
  ids.forEach(draftDrop); renderSheet(); draftsDraw(); toast(T2('Inbox emptied', 'Входящие очищены'), () => { L.forEach(draftPut); renderSheet(); draftsDraw(); });
}
// Whole-day ones too, which the task form's own Google link and calendar file can't do
function draftGcal(x) {
  const t = Object.assign({ id: x.id }, draftTask(x), { start: x.st, duration: x.st ? x.du || 60 : null }); if (x.st) return gcalUrl(t);
  const d = s => s.replace(/-/g, ''); return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: x.t, dates: d(x.d) + '/' + d(V.addDays(x.d, 1)), details: (t.notes ? t.notes + '\n\n' : '') + 'From Dingus' });
}
function draftIcs(x) {
  const t = Object.assign({ id: x.id }, draftTask(x), { start: x.st || '00:00', duration: x.st ? x.du || 60 : 60, repeat: null }), s = icsFor(t); if (x.st) return s;
  const d = k => k.replace(/-/g, ''); return s.replace(/^DTSTART.*$/m, 'DTSTART;VALUE=DATE:' + d(x.d)).replace(/^DTEND.*$/m, 'DTEND;VALUE=DATE:' + d(V.addDays(x.d, 1))).replace(/BEGIN:VALARM[\s\S]*?END:VALARM\r\n/, '');
}

/* ---------- its page ---------- */
function draftRow(x) {
  const say = x.x && x.x !== x.t ? x.x : '';
  return `<li class="drc" data-id="${esc(x.id)}"><div class="drd" aria-hidden="true">${x.d ? `<b class="num">${+x.d.slice(8)}</b><small>${V.MONTH_LONG[+x.d.slice(5, 7) - 1].slice(0, 3)}</small>` : '<b>?</b>'}</div><div class="drb"><b class="drt ti">${esc(x.t)}</b><span class="drw">${draftWhen(x)}</span>` +
    `<small class="drs">${T2(...DSRC[x.s])}${x.f ? `: <span class="ti">${esc(x.f)}</span>` : ''}</small>` + (say ? `<p class="drx ti">${esc(say)}</p>` : '') + (x.u ? `<p class="dru ti">${esc(x.u)}</p>` : '') +
    `<div class="dra"><button class="btn pri" data-act="dr-yes">${x.d ? T2('Add to calendar', 'В календарь') : T2('Pick a day', 'Выбрать день')}</button><button class="btn" data-act="dr-edit">${T2('Edit', 'Изменить')}</button><button class="btn" data-act="dr-no">${T2('Dismiss', 'Убрать')}</button></div>` +
    (x.d ? `<div class="dra2"><button class="lnk" data-act="dr-kind">${x.k === 'task' ? T2('Make it an event', 'Сделать событием') : T2('Make it a deadline', 'Сделать дедлайном')}</button><a class="lnk" data-act="dr-gcal" href="${esc(draftGcal(x))}" target="_blank" rel="noopener noreferrer">Google Calendar</a><button class="lnk" data-act="dr-ics">${T2('Calendar file', 'Файл календаря')}</button></div>` : '') + '</div></li>';
}
function draftsHTML() {
  const L = draftList();
  return `<div class="sh-h"><h2 id="shTitle">${T2('Draft inbox', 'Черновики')}</h2>${xBtn}</div><p class="sub">${T2('Paste an email or a deadline and Dingus finds the dates. Nothing goes in your calendar until you add it.', 'Вставь письмо или дедлайн, и Dingus найдёт даты. В календарь ничего не попадёт, пока ты не добавишь.')}</p>` +
    `<div class="fld drin"><label for="dr-in">${T2('Text to look through', 'Текст для разбора')}</label><textarea class="tin" id="dr-in" rows="3" maxlength="${DR.MAX.paste}" placeholder="${T2('Coursework 2 due 14/01/2027 23:59', 'Сдать курсовую до 14.01.2027 23:59')}">${esc(S.drin || '')}</textarea><button class="btn${L.length ? '' : ' pri'}" data-act="dr-read">${T2('Find dates', 'Найти даты')}</button><p class="drm" role="status">${S.drmsg || ''}</p></div>` +
    (L.length ? `<ul class="drl">${L.map(draftRow).join('')}</ul><div class="sh-f"><button class="btn del" data-act="dr-purge">${T2(`Delete all ${plural(L.length, 'draft')}`, `Удалить все: ${L.length} ${ruD(L.length)}`)}</button></div>` : `<p class="hc-e dre">${T2('Nothing waiting. You can also share text to Dingus from any app.', 'Пока пусто. Текст можно отправить в Dingus и из других приложений через «Поделиться».')}</p>`) +
    `<button class="lnk" data-act="dr-set">${T2('Where drafts come from', 'Откуда берутся черновики')}</button>`;
}
function draftsCard() { // on Home, only while something is waiting
  const L = draftList(); if (!L.length) return '';
  return `<section class="hc hdr"><div class="hc-h"><h2>${T2('Is this for your calendar?', 'Это в календарь?')}</h2><button class="lnk" data-act="dr-open">${T2('Open inbox', 'Открыть')}${L.length > 2 ? ' (' + L.length + ')' : ''}</button></div>` +
    L.slice(0, 2).map(x => `<div class="hdrr" data-id="${esc(x.id)}"><div class="drb"><b class="drt ti">${esc(x.t)}</b><span class="drw">${draftWhen(x)}</span></div><button class="btn" data-act="dr-yes">${x.d ? T2('Add', 'Добавить') : T2('Pick a day', 'Выбрать день')}</button><button class="ib" data-act="dr-no" aria-label="${T2('Dismiss', 'Убрать')}">${I.x}</button></div>`).join('') + '</section>';
}
function draftsSetHTML() {
  const o = INB(), can = drHas('setMail'), perm = !S.perm || S.perm.bank !== false, tog = (k, l, s, on = o[k], dis = false) => `<label class="tog"><input type="checkbox" data-inb="${k}"${on ? ' checked' : ''}${dis ? ' disabled' : ''}><span class="tg"></span><span class="tl"><b>${l}</b><small>${s}</small></span></label>`;
  const later = NATIVE ? T2('Needs the next version of the phone app.', 'Нужна следующая версия приложения на телефоне.') : T2('Switched on in the phone app. This is the same switch.', 'Работает в приложении на телефоне. Переключатель общий.');
  return `<div class="fld" id="inb-set"><span class="lb">${T2('Draft inbox', 'Черновики')}</span>` +
    tog('outlook', T2('Outlook emails', 'Письма из Outlook'), T2('Emails with a date in them become drafts.', 'Письма с датой становятся черновиками.') + (can ? '' : ' ' + later), o.outlook, NATIVE && !can) +
    tog('gmail', T2('Gmail emails', 'Письма из Gmail'), T2('The same, from Gmail notifications.', 'То же самое, из уведомлений Gmail.') + (can ? '' : ' ' + later), o.gmail, NATIVE && !can) +
    ((o.outlook || o.gmail) && can && !perm ? `<button class="btn" data-act="cap-perm">${T2('Allow reading notifications', 'Разрешить чтение уведомлений')}</button>` : '') +
    tog('script', T2('Gmail script', 'Скрипт Gmail'), T2('For the script you set up yourself in your own Google account.', 'Для скрипта, который ты ставишь в своём аккаунте Google.')) +
    tog('undated', T2('Keep emails with no date', 'Сохранять письма без даты'), T2('Otherwise they’re skipped.', 'Иначе они пропускаются.')) +
    `<p class="note-s">${T2('Dingus keeps the sender, the subject and up to 240 characters, never the whole email. Anything about a code, a password or a sign-in is dropped before it’s saved. Your university can block this for Outlook in a work profile, a Secure Folder stays hidden, and Android can bundle or hide notifications, so it helps but isn’t a guarantee.', 'Dingus хранит отправителя, тему и до 240 символов, но не всё письмо. Всё про коды, пароли и вход удаляется ещё до сохранения. Университет может запретить это для Outlook в рабочем профиле, защищённая папка всегда скрыта, а Android может группировать или прятать уведомления, поэтому это помощь, а не гарантия.')}</p>` +
    `<div class="line"><button class="btn" data-act="dr-open">${T2('Open the inbox', 'Открыть черновики')}</button>${S.dids.length ? `<button class="btn del" data-act="dr-purge">${T2('Delete all drafts', 'Удалить все черновики')}</button>` : ''}</div>` +
    (drHas('addTile') ? `<button class="btn" data-act="dr-tile" style="margin-top:8px">${T2('Add “Add to Dingus” to Quick Settings', 'Добавить кнопку в быстрые настройки')}</button>` : '') + '</div>';
}
const draftsSheet = k => k === 'drafts' ? draftsHTML() : undefined;
function draftsChange(t) {
  if (!t.dataset || !t.dataset.inb) return false; const k = t.dataset.inb; S.settings.inbox = Object.assign({}, INB(), { [k]: t.checked }); saveSettings(); mailSync();
  if ((k === 'outlook' || k === 'gmail') && t.checked && drHas('setMail') && S.perm && S.perm.bank === false) nat('openSettings', { what: 'listener' }).catch(() => {}); renderSheet(); return true;
}
function draftsInput(t) { if (t.id !== 'dr-in') return false; S.drin = t.value; return true; }
function draftsAct(act, b) {
  const box = b.closest && b.closest('[data-id]'), id = box ? box.dataset.id : null, x = id && S.drafts.get(id);
  switch (act) {
    case 'dr-open': S.drmsg = ''; openSheet('drafts'); break;
    case 'dr-read': {
      const text = (S.drin || '').trim(); if (!text) { const el = $('#dr-in'); if (el) el.focus(); break; }
      const r = draftsFrom(text, { s: 'paste', u: DR.link(text) }), no = r.L && r.L.every(e => !e.d);
      S.drmsg = r.bad ? NBAD() : r.full ? T2('The inbox is full. Clear some drafts first.', 'Черновиков слишком много. Сначала убери лишние.') : !r.L.length ? T2('There’s nothing to read in that.', 'Здесь нечего разбирать.') : r.n ? (no ? T2('No date in that. It’s in the inbox, so you can pick a day.', 'Даты нет. Черновик сохранён, день можно выбрать.') : T2(`Found ${plural(r.n, 'date')}. Check ${r.n === 1 ? 'it' : 'them'} below.`, `Найдено дат: ${r.n}. Проверь ниже.`)) : T2('You already have that one.', 'Такой черновик уже есть.');
      if (r.n) S.drin = ''; renderSheet(); break; }
    case 'dr-yes': draftYes(id); break;
    case 'dr-edit': draftEdit(id); break;
    case 'dr-no': draftNo(id); break;
    case 'dr-kind': if (x) { draftPut(Object.assign(x, { k: x.k === 'task' ? 'event' : 'task' })); renderSheet(); } break;
    case 'dr-gcal': setTimeout(() => toast(T2('Done with this draft?', 'Черновик больше не нужен?'), () => draftNo(id), T2('Dismiss', 'Убрать')), 600); break; // the link opens by itself; nothing is saved there until you press Save
    case 'dr-ics': if (x) saveFile(fileName(x.t) + '.ics', draftIcs(x), T2('Calendar file', 'Файл календаря')); break;
    case 'dr-purge': draftsPurge(); if (S.sheet === 'settings') renderSheet(); break;
    case 'dr-set': openSheet('settings'); setTimeout(() => { const el = $('#inb-set'); if (el) el.scrollIntoView({ block: 'start' }); }, 60); break;
    case 'dr-tile': drNat('addTile').then(r => toast(r && r.ok ? T2('It’s in your Quick Settings', 'Кнопка добавлена') : T2('Pull down Quick Settings, tap the pencil, and drag “Add to Dingus” in.', 'Открой быстрые настройки, нажми карандаш и перетащи «Add to Dingus».'))).catch(() => {}); break;
    default: return false;
  }
  return true;
}
