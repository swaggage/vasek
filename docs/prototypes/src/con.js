/* Shared by the three concepts: the same three screens, the same words and the same sample numbers, so only the look differs. */
const ICO = { cal: '<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', focus: '<circle cx="12" cy="13.500" r="7.500"/><path d="M12 13.500V10M10 2.500h4M12 2.500V6"/>', plus: '<path d="M12 5v14M5 12h14"/>', sleep: '<path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z"/>', money: '<path d="M17 7.500A4 4 0 0 0 9.500 9v6c0 2-1 3.500-2.500 4.500h11M6.500 13H14"/>', home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>', tick: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', chev: '<path d="M9 5l7 7-7 7"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500h4"/>' };
const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICO[k]}</svg>`;
const SCR = ['home', 'sleep', 'money']; let scr = (SCR.find(k => location.hash.includes(k))) || 'home', VIEW = {}, after = () => {}, ticked = { creatine: true };
const D = () => { const m = moneyNow(), s = SAMPLE.sleep, n = NIGHTS[27], [t0, t1, t2] = SAMPLE.tasks; return { m, s, n, t0, t1, t2, inNext: hm(t1.m - NOW), inBed: hm(s.lo - NOW), inWind: hm(s.wd - NOW), inAlarm: hm(1440 + s.w - NOW), date: T('Thu 24/12', 'Чт 24/12'), pay: wdm(SAMPLE.money.payday) }; };
const TITLES = () => ({ home: T('Good afternoon', 'Добрый день'), sleep: T('Sleep', 'Сон'), money: T('Money', 'Деньги') });
const NAV = () => [['home', T('Home', 'Главная')], ['cal', T('Calendar', 'Календарь')], ['focus', T('Focus', 'Фокус')], ['plus', T('Add', 'Добавить')], ['sleep', T('Sleep', 'Сон')], ['money', T('Money', 'Деньги')]];
const nav = () => `<nav aria-label="${T('Main', 'Главное меню')}">${NAV().map(([k, l]) => `<button data-nav="${k}" class="n-${k}"${k === scr ? ' aria-current="page"' : ''}${k === 'plus' ? ` aria-label="${l}"` : ''}>${ic(k)}${k === 'plus' ? '' : `<span>${l}</span>`}</button>`).join('')}</nav>`;
const SUBJ = () => ({ gym: T('Gym', 'Зал'), read: T('Read 10 pages', '10 страниц'), creatine: T('Creatine', 'Креатин') });
const habit = (k, cls = 'hab') => `<button class="${cls}" data-tick="${k}" aria-pressed="${!!ticked[k]}"><i>${ic('tick')}</i><span>${SUBJ()[k]}</span></button>`;
const chk = (k, l) => `<button class="chk" data-tick="${k}" aria-pressed="${!!ticked[k]}" aria-label="${T('Tick off ', 'Отметить: ')}${l}"><i>${ic('tick')}</i></button>`;
function paintAll() { const a = $('#app'); a.dataset.s = scr; a.innerHTML = VIEW.frame ? VIEW.frame(VIEW[scr]()) : VIEW[scr]() + nav(); after(); }
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2200); }
document.addEventListener('click', e => {
  const n = e.target.closest('[data-nav]'), t = e.target.closest('[data-tick]'), b = e.target.closest('[data-mock]');
  if (n) { const k = n.dataset.nav; if (!SCR.includes(k)) return toast(T('This mock-up only has Home, Sleep and Money', 'В макете есть только Главная, Сон и Деньги')); scr = k; paintAll(); scrollTo(0, 0); if (parent !== window) parent.postMessage({ dingus: 'at', s: k }, '*'); const x = $(`nav [data-nav=${k}]`); if (x) x.focus({ preventScroll: true }); }
  if (t) { const k = t.dataset.tick; ticked[k] = !ticked[k]; $$(`[data-tick="${k}"]`).forEach(x => x.setAttribute('aria-pressed', ticked[k])); }
  if (b) toast(T('A mock-up: this button would work in Dingus', 'Это макет: в Dingus кнопка будет работать'));
});
let rw = innerWidth; addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; paintAll(); } });
addEventListener('message', e => { if (e.data && e.data.dingus === 'go' && SCR.includes(e.data.s)) { scr = e.data.s; paintAll(); } });
