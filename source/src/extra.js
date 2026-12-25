/* =====================================================================================================
   Round 13: swipe a task to replan it, the companion's coins and shop, the cat as the loading screen,
   subscriptions spotted from card payments, and phone time.
   ===================================================================================================== */

const T2 = (en, ru) => RUON ? ru : en; // for sentences built from parts, which the word list can't translate
/* ---------- swipe a task left: Later today / Tomorrow (Structured) ----------
   Only for tasks planned for today or earlier (or with no day). "Later today" gives a timed task a new start an
   hour from now; an untimed one goes to this evening (and an evening one gets a time). Repeating tasks only move
   within the day. */
let SWG = null;
function swOpts(r) {
  const id = r.dataset.id, d = r.dataset.date || null, t = S.tasks.get(id), td = todayStr();
  if (!t || r.classList.contains('done') || (d && d > td)) return [];
  const o = t.repeat ? occ(t, d) : null, timed = !!(o ? o.start : t.start);
  const late = Math.ceil((nowMin() + 60) / 15) * 15 + (t.duration || 30) > 1439;
  const out = [];
  if (!(late && (timed || t.evening))) out.push(['later', 'Later today', COLORS.butter, I.clock || I.moon]);
  if (!t.repeat) out.push(['tom', 'Tomorrow', COLORS.peri, I.cal]);
  if (t.repeat && (!d || d !== td)) return [];
  return out;
}
function swTray(r) {
  let x = r.querySelector('.swx'); if (x) return x;
  const o = swOpts(r);
  r.insertAdjacentHTML('beforeend', `<span class="swx" style="--sw:${o.length * 86 + 6}px">` +
    o.map(([k, l, c, ic]) => `<button data-act="sw" data-v="${k}" style="${tone(c)}">${ic}<span>${l}</span></button>`).join('') + '</span>');
  return r.querySelector('.swx');
}
function swSet(r, rv, anim) {
  r.classList.toggle('swa', !!anim);
  r.dataset.rv = rv;
  for (const c of r.children) if (c.classList.contains('swx')) c.style.clipPath = `inset(0 0 0 calc(100% - ${rv}px) round 14px)`; else c.style.transform = rv || anim ? `translateX(${-rv}px)` : '';
}
function swClose(r) {
  r = r || document.querySelector('main .row.sw'); if (!r) return;
  swSet(r, 0, true);
  setTimeout(() => { if (r.dataset.rv === '0') { delete r.dataset.rv; r.classList.remove('sw', 'swa'); for (const c of r.children) c.style.transform = ''; const x = r.querySelector('.swx'); if (x) x.remove(); } }, 240);
}
document.addEventListener('pointerdown', e => {
  const open = document.querySelector('main .row.sw');
  if (open && !e.target.closest('.swx')) { if (e.target.closest('.row') === open) S.noClick = Date.now() + 400; swClose(open); SWG = null; return; }
  if (e.pointerType !== 'touch' || S.sheet || S.dragging) return;
  const r = e.target.closest('main .row[data-id]:not(.hrow)');
  if (!r || e.target.closest('.tick,.swx') || !swOpts(r).length) return;
  SWG = { r, rid: r.dataset.id, id: e.pointerId, x0: e.clientX, y0: e.clientY, on: false, w: 0 };
}, true);
// A redraw (a change arriving from your account) can replace the row mid-swipe: carry on with the new one
function swLive(G) {
  if (G.r.isConnected) return true;
  const n = document.querySelector(`main .row[data-id="${CSS.escape(G.rid)}"]`); if (!n) return false;
  if (G.on) { n.classList.add('sw'); swTray(n); swSet(n, +G.r.dataset.rv || 0, false); }
  G.r = n; return true;
}
document.addEventListener('pointermove', e => {
  const G = SWG; if (!G || e.pointerId !== G.id) return;
  if (!swLive(G)) { SWG = null; return; }
  const dx = e.clientX - G.x0, dy = e.clientY - G.y0;
  if (!G.on) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { SWG = null; return; }
    if (dx > -14 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    G.on = true; G.r.classList.add('sw'); G.w = parseFloat(swTray(G.r).style.getPropertyValue('--sw')) || 178; TOUCHT = Date.now();
  }
  let rv = Math.max(0, -dx - 14); if (rv > G.w) rv = G.w + (rv - G.w) * 0.25; // a little give past the end
  swSet(G.r, Math.round(rv), false);
  if (!G.buzz && rv >= G.w * 0.5) { G.buzz = true; haptic('light'); }
}, true);
function swEnd(e, cancel) {
  const G = SWG; if (!G || (e && e.pointerId !== G.id)) return; SWG = null;
  if (!G.on || !swLive(G)) return;
  S.noClick = Date.now() + 350; TOUCHT = Date.now();
  const rv = +G.r.dataset.rv || 0;
  if (!cancel && rv >= G.w * 0.45) swSet(G.r, G.w, true); else swClose(G.r);
}
document.addEventListener('pointerup', e => swEnd(e, false), true);
document.addEventListener('pointercancel', e => swEnd(e, true), true);
function swApply(id, d, k) {
  const t0 = S.tasks.get(id); if (!t0) return;
  const t = clone(t0), td = todayStr(), o = occ(t0, d), timed = !!o.start;
  let msg;
  if (k === 'tom') { Object.assign(t, { date: V.addDays(td, 1), week: null }); msg = 'Moved to tomorrow'; }
  else if (!timed && !t.evening && !t.repeat) { Object.assign(t, { date: td, week: null, evening: true }); msg = 'Moved to this evening'; }
  else {
    const s = Math.ceil((nowMin() + 60) / 15) * 15, st = V.fromMin(s), dur = o.dur || null;
    if (s + (dur || 30) > 1439) { toast('It’s too late today. Try Tomorrow.'); return; }
    if (t.repeat) { t.overrides = t.overrides || {}; t.overrides[td] = { start: st, duration: dur }; }
    else Object.assign(t, { date: td, week: null, start: st, evening: false });
    msg = T2('Moved to ' + st, 'Перенесено на ' + st);
  }
  haptic('light'); putTask(t); toast(msg, () => putTask(clone(t0)));
}
// The first time there are tasks to move, say once that rows can be swiped
function swHint() {
  if (!isTouch || S.view !== 'day' && S.view !== 'home') return;
  try { if (localStorage.getItem('vasek.swhint')) return; } catch (_) { return; }
  const r = document.querySelector('main .row[data-id]:not(.done):not(.hrow)'); if (!r || !swOpts(r).length) return;
  try { localStorage.setItem('vasek.swhint', '1'); } catch (_) {}
  setTimeout(() => toast('Tip: swipe a task left to move it to later or tomorrow'), 1200);
}

/* ---------- the companion's coins and shop (Forest, Finch), seasonal items, and growing up ----------
   Coins come from the same energy the companion grows on: 1 coin for every 4 energy, plus 50 to start.
   Nothing is ever taken away; buying just spends coins. Saved in Settings: comp.own {id:1}, comp.wear {slot:id}. */
const COINI = '<svg class="coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#FFD25A" stroke="#C98A16" stroke-width="2"/><path d="M12 7.5v9" stroke="#C98A16" stroke-width="2.2" stroke-linecap="round"/></svg>';
const SEASONS = {
  xmas: { name: 'Christmas', on: d => d.getMonth() === 11, until: '31/12' },
  hallo: { name: 'Halloween', on: d => d.getMonth() === 9, until: '31/10' },
  love: { name: 'Valentine’s', on: d => d.getMonth() === 1 && d.getDate() <= 14, until: '14/02' },
};
// [slot, id, name, price, drawing in the creature's 120×124 space (or a background name), season]
const SHOP = [
  ['hat', 'beanie', 'Bobble hat', 40, '<path d="M40 51c0-17 9-25 20-25s20 8 20 25z" fill="#5EC4FF"/><path d="M47 33c4-3 9-4 13-4M45 41h30" stroke="#2E8FD0" stroke-width="2.4" stroke-linecap="round"/><rect x="37" y="45" width="46" height="9" rx="4.5" fill="#2E8FD0"/><circle cx="60" cy="24" r="6.5" fill="#FFF6E8"/>'],
  ['hat', 'bow', 'Ribbon bow', 25, '<g transform="rotate(-14 74 40)"><path d="M74 40l-13-8v16zM74 40l13-8v16z" fill="#FF7DB2"/><path d="M74 40l-13-8v6zM74 40l13-8v6z" fill="#FF9FC6"/><circle cx="74" cy="40" r="3.8" fill="#E24E8E"/></g>'],
  ['hat', 'cap', 'Baseball cap', 50, '<path d="M42 50c0-14 8-22 18-22s18 8 18 22z" fill="#FF8F5C"/><path d="M59 47h29c3 0 3 5-1 6H59z" fill="#D9622F"/><path d="M60 28v19" stroke="#D9622F" stroke-width="1.6"/><circle cx="60" cy="28.5" r="2.6" fill="#D9622F"/>'],
  ['hat', 'flowers', 'Flower crown', 60, '<path d="M38 50q22 -8 44 0" fill="none" stroke="#5FA35A" stroke-width="3" stroke-linecap="round"/>' + [[40, 48, '#FF7DB2'], [50, 44.5, '#FFD25A'], [60, 43.5, '#B996FF'], [70, 44.5, '#FFD25A'], [80, 48, '#FF7DB2']].map(([x, y, c]) => `<g transform="translate(${x} ${y})"><circle r="3" cx="0" cy="-3.4" fill="${c}"/><circle r="3" cx="3.3" cy="-1" fill="${c}"/><circle r="3" cx="2" cy="2.9" fill="${c}"/><circle r="3" cx="-2" cy="2.9" fill="${c}"/><circle r="3" cx="-3.3" cy="-1" fill="${c}"/><circle r="1.9" fill="#FFF3C4"/></g>`).join('')],
  ['hat', 'wizard', 'Wizard hat', 90, '<path d="M41 50L64 6l15 44z" fill="#6D5BD8"/><path d="M58 32l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z" fill="#FFD25A"/><circle cx="68" cy="22" r="1.8" fill="#FFD25A"/><ellipse cx="60" cy="50" rx="27" ry="5.5" fill="#5446B8"/>'],
  ['hat', 'grad', 'Graduation cap', 100, '<path d="M44 40v9c10 5 22 5 32 0v-9z" fill="#28294A"/><path d="M28 37l32-12 32 12-32 12z" fill="#3A3C66"/><circle cx="60" cy="37" r="2.4" fill="#FFD25A"/><path d="M60 37l24 5v12" fill="none" stroke="#FFD25A" stroke-width="1.8"/><path d="M81.5 53h5l-1 7h-3z" fill="#FFD25A"/>'],
  ['hat', 'crown', 'Little crown', 140, '<path d="M41 50l-3-19 11 8 11-15 11 15 11-8-3 19z" fill="#FFD25A" stroke="#C98A16" stroke-width="1.5" stroke-linejoin="round"/><circle cx="60" cy="43" r="3" fill="#FF7DB2"/><circle cx="48" cy="45" r="2.2" fill="#5EC4FF"/><circle cx="72" cy="45" r="2.2" fill="#4FE0A8"/>'],
  ['hat', 'santa', 'Santa hat', 35, '<path d="M40 50c1-19 12-28 27-26 11 2 18 11 21 22l-7 3c-3-7-7-11-12-10-7 1-7 9-9 11z" fill="#E8363B"/><rect x="36" y="44" width="48" height="10" rx="5" fill="#FFF8EE"/><circle cx="86" cy="49" r="6" fill="#FFF8EE"/>', 'xmas'],
  ['hat', 'antlers', 'Reindeer antlers', 45, '<g fill="none" stroke="#9A6A3C" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M46 46l-6-18M42 34l-9-6M40 28l-2-9"/><path d="M74 46l6-18M78 34l9-6M80 28l2-9"/></g><circle cx="38" cy="47" r="3" fill="#E8363B"/>', 'xmas'],
  ['hat', 'witch', 'Witch hat', 45, '<path d="M42 50l26-42-4 20 14 22z" fill="#2A2238"/><rect x="45" y="41" width="30" height="6" fill="#9B6BFF"/><ellipse cx="60" cy="50" rx="28" ry="5" fill="#2A2238"/>', 'hallo'],
  ['neck', 'scarf', 'Cosy scarf', 40, '<path d="M23 86c21 9 53 9 74 0l2 9c-23 10-55 10-78 0z" fill="#FF6B6B"/><path d="M34 90v8M46 92v8M58 93v8M70 92v8M82 90v8" stroke="#FFD0C2" stroke-width="2.4"/><path d="M75 92l5 20 9-3-5-19z" fill="#FF6B6B"/><path d="M78 103l8-2" stroke="#FFD0C2" stroke-width="2.4"/>'],
  ['neck', 'bowtie', 'Bow tie', 30, '<path d="M60 90l-12-7v14zM60 90l12-7v14z" fill="#4C6BFF"/><rect x="56.5" y="86.5" width="7" height="7" rx="2" fill="#2F49D0"/>'],
  ['neck', 'bell', 'Bell collar', 30, '<path d="M28 85c19 8 45 8 64 0l1.5 6c-21 9-46 9-67 0z" fill="#E8363B"/><circle cx="60" cy="96" r="5.5" fill="#FFD25A" stroke="#C98A16" stroke-width="1.4"/><path d="M57 97.5h6" stroke="#C98A16" stroke-width="1.4"/>'],
  ['neck', 'xscarf', 'Festive scarf', 35, '<path d="M23 86c21 9 53 9 74 0l2 9c-23 10-55 10-78 0z" fill="#2F9E5B"/><path d="M30 89l4 9M42 91l4 9M54 92l4 9M66 92l4 9M78 90l4 9" stroke="#E8363B" stroke-width="3"/><path d="M75 92l5 20 9-3-5-19z" fill="#2F9E5B"/><path d="M77 99l8-2M79 106l8-2" stroke="#E8363B" stroke-width="3"/>', 'xmas'],
  ['face', 'specs', 'Round glasses', 35, '<g fill="none" stroke="#3A2A20" stroke-width="2.3"><circle cx="47" cy="66" r="8.5"/><circle cx="73" cy="66" r="8.5"/><path d="M55.5 65q4.5-3 9 0M38.5 64l-6-2M81.5 64l6-2"/></g>'],
  ['face', 'shades', 'Sunglasses', 55, '<path d="M36 61h22l-1 7c-1 5-5 7-10 7s-10-3-11-8zM62 61h22l-1 6c-1 5-6 8-11 8s-9-2-10-7z" fill="#1E1A2B"/><path d="M58 63h4M36 61l-4-2M84 61l4-2" stroke="#1E1A2B" stroke-width="2.4" stroke-linecap="round"/><path d="M40 64l5 0M66 64l5 0" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>'],
  ['face', 'hearts', 'Heart glasses', 40, '<g fill="#FF5C9A" stroke="#C2306B" stroke-width="1.3"><path d="M47 74l-9-8c-4-4-1-10 4-10 2 0 4 1 5 3 1-2 3-3 5-3 5 0 8 6 4 10z"/><path d="M73 74l-9-8c-4-4-1-10 4-10 2 0 4 1 5 3 1-2 3-3 5-3 5 0 8 6 4 10z"/></g><path d="M56 63h8" stroke="#C2306B" stroke-width="2"/>', 'love'],
  ['bed', 'cushion', 'Cushion', 50, '<ellipse cx="60" cy="114" rx="57" ry="11" fill="#E2678F"/><ellipse cx="60" cy="111" rx="52" ry="8" fill="#FF8FB0"/><circle cx="16" cy="113" r="3" fill="#FFD25A"/><circle cx="104" cy="113" r="3" fill="#FFD25A"/>'],
  ['bed', 'basket', 'Basket', 70, '<path d="M4 102h112l-9 21H13z" fill="#C98A4B"/><path d="M16 106l4 16M30 106l3 17M45 106l1 17M60 106v17M75 106l-1 17M90 106l-3 17M104 106l-4 16" stroke="#A8703A" stroke-width="2.4"/><path d="M4 102h112" stroke="#8C5A2B" stroke-width="6" stroke-linecap="round"/><path d="M14 104c10-6 22-6 30 0" fill="none" stroke="#E8E1FF" stroke-width="6" stroke-linecap="round"/>'],
  ['bed', 'box', 'Cardboard box', 25, '<path d="M8 98h104v26H8z" fill="#D9A46A"/><path d="M8 98L0 86h22l6 12zM112 98l8-12H98l-6 12z" fill="#C48E55"/><path d="M8 98h104" stroke="#B57D45" stroke-width="2"/><rect x="50" y="104" width="20" height="5" rx="1" fill="#EFD3A6"/>'],
  ['bed', 'cloud', 'Cloud', 90, '<g fill="#F4F1FF"><circle cx="20" cy="112" r="12"/><circle cx="38" cy="106" r="14"/><circle cx="60" cy="104" r="15"/><circle cx="82" cy="106" r="14"/><circle cx="100" cy="112" r="12"/><rect x="18" y="108" width="84" height="16" rx="8"/></g>'],
  ['bg', 'sunset', 'Sunset', 60, 'sunset'],
  ['bg', 'night', 'Starry night', 60, 'night'],
  ['bg', 'meadow', 'Meadow', 60, 'meadow'],
  ['bg', 'library', 'Library', 80, 'library'],
  ['bg', 'space', 'Deep space', 120, 'space'],
  ['bg', 'snow', 'Snowfall', 40, 'snow', 'xmas'],
  ['bg', 'pumpkin', 'Pumpkin patch', 40, 'pumpkin', 'hallo'],
  ['bg', 'blush', 'Lovehearts', 40, 'blush', 'love'],
];
const SLOTS = [['hat', 'Hats'], ['neck', 'Neck'], ['face', 'Glasses'], ['bed', 'Beds'], ['bg', 'Backgrounds']];
const shopItem = id => SHOP.find(x => x[1] === id);
const comp = () => S.settings.comp || {};
const petWorn = slot => { const id = (comp().wear || {})[slot], x = id && shopItem(id); return x && x[0] === slot && (comp().own || {})[id] ? x : null; };
function coins() {
  const own = comp().own || {}; let spent = 0; for (const id in own) { const x = shopItem(id); if (x && own[id]) spent += x[3]; }
  return Math.max(0, 50 + Math.floor(petInfo().tot / 4) - spent);
}
function petDress(svg) { // hats, scarves and glasses go inside the creature's drawing, so they bob along with it
  const add = ['neck', 'face', 'hat'].map(petWorn).filter(Boolean).map(x => `<g class="wear w-${x[1]}">${x[4]}</g>`).join('');
  return add ? svg.replace(/<\/g><\/svg>$/, add + '</g></svg>') : svg;
}
function petBed() { const x = petWorn('bed'); return x ? `<svg class="pbed" viewBox="0 0 120 124" aria-hidden="true">${x[4]}</svg>` : ''; }
function petBgCls() { const x = petWorn('bg'); return x ? ' pbg pbg-' + x[4] : ''; }
function shopVis(x, now = new Date()) { return !x[5] || (comp().own || {})[x[1]] || SEASONS[x[5]].on(now); }
const PREVIEW = { hat: '28 2 64 56', neck: '18 78 84 40', face: '30 52 60 28', bed: '0 82 120 42' };
function shopTile(x) {
  const own = (comp().own || {})[x[1]], on = own && (comp().wear || {})[x[0]] === x[1], c = coins();
  const pic = x[0] === 'bg' ? `<span class="sw-bg pbg pbg-${x[4]}"></span>` : `<svg viewBox="${PREVIEW[x[0]]}" aria-hidden="true">${x[4]}</svg>`;
  const state = on ? '<span class="st on">Wearing</span>' : own ? '<span class="st">Owned</span>' : `<span class="st pr${c < x[3] ? ' short' : ''}">${COINI}${x[3]}</span>`;
  return `<button class="stile${on ? ' on' : ''}${own ? ' own' : ''}" data-act="shop" data-v="${x[1]}" aria-pressed="${!!on}"><span class="sp">${pic}</span><b>${esc(x[2])}</b>${state}</button>`;
}
function petShopHTML() {
  const tab = SLOTS.some(s => s[0] === S.shopTab) ? S.shopTab : 'hat', now = new Date(), c = coins();
  const sea = Object.entries(SEASONS).find(([, s]) => s.on(now)), seaItems = sea ? SHOP.filter(x => x[5] === sea[0]) : [];
  let h = `<div class="card shop"><h2 class="ch">Shop<span class="coins">${COINI}<b class="num">${c.toLocaleString('en-GB')}</b> ${T2('coins', ruN(c, 'монета', 'монеты', 'монет'))}</span></h2>`;
  if (seaItems.length) h += `<div class="sea"><p class="sea-h"><b>${T2(sea[1].name + ' items', { xmas: 'Рождественские вещи', hallo: 'Вещи к Хэллоуину', love: 'Вещи ко Дню святого Валентина' }[sea[0]])}</b><small>${T2(`In the shop until ${sea[1].until}. Keep them forever once bought.`, `В магазине до ${sea[1].until}. Купленное остаётся навсегда.`)}</small></p><div class="sgrid">${seaItems.map(shopTile).join('')}</div></div>`;
  h += `<div class="seg stabs" role="group" aria-label="What to shop for">${SLOTS.map(([k, l]) => `<button data-act="shop-tab" data-v="${k}" aria-pressed="${k === tab}">${l}</button>`).join('')}</div>`;
  h += `<div class="sgrid">${SHOP.filter(x => x[0] === tab && !x[5]).concat(SHOP.filter(x => x[0] === tab && x[5] && !(sea && x[5] === sea[0]) && (comp().own || {})[x[1]])).map(shopTile).join('')}</div>`;
  return h + `<p class="note-s">${T2(`You get 1 coin for every 4 energy you give ${esc(petName())}. Tap something you own to put it on or take it off.`, `За каждые 4 энергии, которые ты даёшь питомцу ${esc(petName())}, ты получаешь 1 монету. Нажми на купленную вещь, чтобы надеть или снять её.`)}</p></div>`;
}
function shopTap(id) {
  const x = shopItem(id); if (!x) return;
  const C = clone(comp()), own = C.own || (C.own = {}), wear = C.wear || (C.wear = {});
  if (own[id]) { if (wear[x[0]] === id) delete wear[x[0]]; else wear[x[0]] = id; S.settings.comp = C; saveSettings(); haptic('light'); render(); return; }
  if (!shopVis(x)) return;
  const c = coins(); if (c < x[3]) { const n = x[3] - c; toast(T2(`You need ${n} more coins. Tick things off or focus to earn more.`, `Нужно ещё ${n} ${ruN(n, 'монета', 'монеты', 'монет')}. Отмечай дела или фокусируйся, чтобы заработать.`)); return; }
  const before = clone(comp());
  own[id] = 1; wear[x[0]] = id; S.settings.comp = C; saveSettings(); haptic('done');
  render();
  const p = document.querySelector('main .pethero .pet'); if (p) { const r = p.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, COLORS.butter, true); }
  toast(T2(`Bought the ${x[2].toLowerCase()}`, 'Куплено: ' + ruT(x[2])), () => { S.settings.comp = before; saveSettings(); render(); });
}

/* growing up: a full-screen moment the first time the companion reaches a new stage */
const T0X = Date.now();
const GROWLINE = ['', 'Little paws, big plans.', 'Ready for school. Well, a small one.', 'Moody, hungry, very tall.', 'All grown up and still napping.', 'A legend. It even has a crown now.'];
// Data arrives in pieces after opening, so the stage is only trusted once energy has stopped changing for 4 seconds;
// after that, a new stage means real growth. The remembered stage never goes down.
const GRW = { tot: -1, at: 0, settled: false, wait: 0 };
function petGrowCheck() {
  if (!S.settingsLoaded || !S.loaded || !S.habitsLoaded || Date.now() - T0X < 8000 || document.querySelector('#boot:not(.gone), .grow') || S.sheet) return;
  const C = comp(), P = petInfo(), now = Date.now();
  if (P.tot !== GRW.tot) { GRW.tot = P.tot; GRW.at = now; }
  if (!GRW.settled) {
    if (now - GRW.at < 4000) { clearTimeout(GRW.wait); GRW.wait = setTimeout(() => { try { petGrowCheck(); } catch (_) {} }, 4100); return; }
    GRW.settled = true;
  }
  if (C.seen == null) { S.settings.comp = Object.assign(clone(C), { seen: P.s }); saveSettings(); return; }
  if (P.s > C.seen) { S.settings.comp = Object.assign(clone(C), { seen: P.s }); saveSettings(); growShow(C.seen, P); }
}
setTimeout(() => { try { petGrowCheck(); } catch (_) {} }, 8600);
function growShow(from, P) {
  const el = document.createElement('div'); el.className = 'grow';
  el.innerHTML = `<div class="gr-in" role="dialog" aria-modal="true" aria-labelledby="grT"><span class="gr-rays" aria-hidden="true"></span>${petSVG(P, true, { k: 'hop', d: 0 })}` +
    `<p class="gr-k num">Level ${P.lvl}</p><h2 id="grT">${T2(esc(petName()) + ' grew up!', esc(petName()) + ' подрос!')}</h2><p class="gr-s"><span>${STAGES[Math.max(0, from)][1]}</span>${I.chev}<b>${P.stage}</b></p>` +
    `<p class="gr-t">${GROWLINE[P.s] || ''}</p><button class="btn pri" data-act="grow-ok">Lovely</button></div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  haptic('celebrate'); try { sfx('done'); } catch (_) {}
  [0, 380, 760].forEach((t, i) => setTimeout(() => { const r = el.querySelector('.pet'); if (!r) return; const b = r.getBoundingClientRect(); burst(b.left + b.width * (0.2 + 0.3 * i), b.top + b.height * 0.4, [COLORS.butter, COLORS.rose, COLORS.sky][i], true); }, 300 + t));
  const btn = el.querySelector('button'); setTimeout(() => btn && btn.focus(), 400);
}
function growClose() { const g = document.querySelector('.grow'); if (!g) return false; g.classList.remove('in'); g.classList.add('out'); setTimeout(() => g.remove(), 320); return true; }

/* ---------- the cat leads the waiting (Opal's "Calculating…") ---------- */
try { const c = localStorage.getItem('vasek.catf'); if (c) document.documentElement.style.setProperty('--catf', c); } catch (_) {}
function catColour() {
  if (!S.uid || catColour.done === S.uid) return; catColour.done = S.uid;
  const c = petBeast().fur[1]; document.documentElement.style.setProperty('--catf', c);
  try { localStorage.setItem('vasek.catf', c); } catch (_) {}
}
// The weekly review builds up for a moment the first time it's opened each week, then reveals
function wrPrepFirst(R) {
  try { if (localStorage.getItem('vasek.wrprep') === R) return 0; localStorage.setItem('vasek.wrprep', R); } catch (_) {}
  return Date.now();
}
function wrPrepHTML() {
  const steps = ['Counting what you ticked off', 'Adding up your focus', 'Checking your habits'].concat(areaOn('gym') ? ['Looking at your workouts'] : [], areaOn('money') ? ['Adding up your spending'] : []);
  return `<div class="sh-h"><h2 id="shTitle">Weekly review</h2>${xBtn}</div><div class="wprep" style="--n:${steps.length}">` +
    `<div class="wp-track" aria-hidden="true"><i class="wp-fill"></i><span class="wp-cat">${petSVG(petInfo(), false, { k: '' })}</span></div>` +
    `<h3 class="wp-h">Preparing your week…</h3><ol class="wp-steps">${steps.map((s, i) => `<li style="--i:${i}"><i>${I.check}</i>${s}</li>`).join('')}</ol>` +
    `<button class="lnk" data-act="wr-skip">Skip</button></div>`;
}

/* ---------- subscriptions spotted from your spending (Rocket Money) ----------
   Looks at the last 4 months of logged spending and the card payments waiting to be logged. A shop that charged
   about the same amount about a month (or a week) apart, or a name that's always a subscription, is offered once.
   "Not a subscription" remembers that name (money.subNo). */
const SUBKNOWN = [['netflix', 'Netflix'], ['spotify', 'Spotify'], ['disney', 'Disney+'], ['amazon prime', 'Amazon Prime'], ['prime video', 'Amazon Prime'], ['audible', 'Audible'], ['icloud', 'iCloud+'],
  ['apple music', 'Apple Music'], ['apple tv', 'Apple TV+'], ['youtube', 'YouTube Premium'], ['google one', 'Google One'], ['google storage', 'Google One'], ['now tv', 'NOW'], ['nowtv', 'NOW'], ['paramount', 'Paramount+'],
  ['crunchyroll', 'Crunchyroll'], ['dazn', 'DAZN'], ['britbox', 'BritBox'], ['tidal', 'Tidal'], ['deezer', 'Deezer'], ['xbox', 'Xbox Game Pass'], ['playstation', 'PlayStation Plus'], ['ps plus', 'PlayStation Plus'],
  ['nintendo', 'Nintendo Switch Online'], ['adobe', 'Adobe'], ['microsoft 365', 'Microsoft 365'], ['office 365', 'Microsoft 365'], ['chatgpt', 'ChatGPT'], ['openai', 'ChatGPT'], ['claude', 'Claude'], ['anthropic', 'Claude'],
  ['duolingo', 'Duolingo'], ['headspace', 'Headspace'], ['strava', 'Strava'], ['puregym', 'PureGym'], ['gym group', 'The Gym Group'], ['david lloyd', 'David Lloyd'], ['nuffield', 'Nuffield Health'],
  ['giffgaff', 'giffgaff'], ['vodafone', 'Vodafone'], ['voxi', 'VOXI'], ['smarty', 'SMARTY'], ['lebara', 'Lebara'], ['tesco mobile', 'Tesco Mobile'], ['id mobile', 'iD Mobile'], ['virgin media', 'Virgin Media'],
  ['tv licen', 'TV Licence'], ['uber one', 'Uber One'], ['deliveroo plus', 'Deliveroo Plus'], ['patreon', 'Patreon'], ['twitch', 'Twitch'], ['discord', 'Discord Nitro'], ['canva', 'Canva'], ['notion', 'Notion'],
  ['grammarly', 'Grammarly'], ['dropbox', 'Dropbox'], ['hellofresh', 'HelloFresh'], ['gousto', 'Gousto'], ['quizlet', 'Quizlet'], ['chegg', 'Chegg']];
const subNorm = s => String(s || '').toLowerCase().replace(/\.(com|co\.uk|net|tv)\b/g, ' ').replace(/[^a-zа-яё0-9+ ]+/gi, ' ').replace(/\s+/g, ' ').trim();
function subKey(n) {
  const s = ' ' + subNorm(n) + ' ', k = SUBKNOWN.find(([w]) => s.includes(' ' + w));
  if (k) return { key: k[1].toLowerCase(), name: k[1], known: true };
  const w = subNorm(n).split(' ').filter(x => x.length > 1 && !/^\d+$/.test(x) && !['ltd', 'uk', 'the', 'payment', 'card', 'www', 'plc', 'limited', 'gb'].includes(x)).slice(0, 2);
  return w.length ? { key: w.join(' '), name: cap(w.join(' ')), known: false } : null;
}
function subSpots() {
  if (!S.money || !S.mtxLoaded) return [];
  const td = todayStr(), from = V.addDays(td, -125), groups = {}, no = M().subNo || {};
  const add = (n, p, d) => { const k = subKey(n); if (!k || !p || p <= 0) return; (groups[k.key] = groups[k.key] || { k, L: [] }).L.push({ p, d }); };
  for (const t of allTx()) if (t.k === 'out' && !t.s && t.d >= from && t.n) add(t.n, t.p, t.d);
  for (const c of S.caps || []) add(c.who, c.p, V.ymd(new Date(c.at)));
  const have = subList().map(s => (subKey(s.n) || {}).key).filter(Boolean), out = [];
  for (const { k, L } of Object.values(groups)) {
    if (no[k.key] || have.some(h => h === k.key || h.includes(k.key) || k.key.includes(h))) continue;
    L.sort((a, b) => a.d.localeCompare(b.d));
    const last = L[L.length - 1], same = L.filter(x => Math.abs(x.p - last.p) <= Math.max(100, last.p * 0.1));
    const gaps = same.slice(1).map((x, i) => dayDiff(same[i].d, x.d)).filter(g => g > 0);
    const monthly = gaps.length && gaps.every(g => g >= 26 && g <= 35), weekly = gaps.length >= 2 && gaps.every(g => g >= 6 && g <= 8);
    if (!monthly && !weekly && !(k.known && last.p < 10000)) continue;
    const cyc = weekly ? 'w' : 'm', step = cyc === 'w' ? 7 : null;
    let next = step ? V.addDays(last.d, 7) : addMonth(last.d);
    while (next < td) next = step ? V.addDays(next, 7) : addMonth(next);
    out.push({ key: k.key, n: k.name, p: last.p, cyc, next, last: last.d, n0: same.length, sure: monthly || weekly });
  }
  return out.sort((a, b) => b.sure - a.sure || b.n0 - a.n0 || b.last.localeCompare(a.last)).slice(0, 3);
}
function addMonth(d) {
  const [y, m, dd] = d.split('-').map(Number), ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  return ny + '-' + V.pad(nm) + '-' + V.pad(Math.min(dd, V.dim(ny, nm)));
}
function subSpotCard() {
  const L = subSpots(); if (!L.length) return '';
  return `<div class="card sspot"><h2 class="ch">Looks like a subscription</h2><p class="note-s" style="margin-top:0">From what you’ve spent. Add it to see renewals coming and get a warning the day before.</p>` +
    L.map(x => `<div class="ssrow" data-key="${esc(x.key)}"><span class="cap" style="${tone(COLORS.peri)}">${lico('rep')}</span><span class="rt"><b translate="no">${esc(x.n)}</b>` +
      `<small>${gbp(x.p)} ${T2(CYC[x.cyc][1], x.cyc === 'w' ? 'в неделю' : 'в месяц')} · ${x.n0 > 1 ? T2('paid ' + plural(x.n0, 'time') + ', last ' + V.ddmm(x.last), 'платежей: ' + x.n0 + ', последний ' + V.ddmm(x.last)) : T2('paid ', 'оплачено ') + V.ddmm(x.last)}</small></span>` +
      `<span class="ss-b"><button class="btn" data-act="ss-no" data-v="${esc(x.key)}">Not one</button><button class="btn pri" data-act="ss-add" data-v="${esc(x.key)}">Add</button></span></div>`).join('') + '</div>';
}
function subSpotAdd(key) {
  const x = subSpots().find(s => s.key === key); if (!x) return;
  openSub(null); Object.assign(S.lsh, { n: x.n, amt: (x.p / 100).toFixed(2), cyc: x.cyc, next: x.next }); renderSheet();
}
function subSpotNo(key) { const x = subSpots().find(s => s.key === key); saveMoney({ subNo: { [key]: 1 } }); toast(T2((x ? x.n : 'It') + ' won’t be suggested again', (x ? x.n : 'Это') + ' больше не будет предлагаться'), () => saveMoney({ subNo: { [key]: null } })); }

/* ---------- phone time (OffScreen, Opal) ----------
   The phone app reads Android's own usage records ("Usage access"). Each day's totals are saved to your account
   so the laptop shows them too and the history keeps growing past the 7 days Android remembers:
     data/users/<uid>/phone/months/<YYYY-MM> { d:{ 'YYYY-MM-DD': { m: minutes, p: pickups, f:'HH:MM' first pickup,
       b: longest break (min), bf/bt:'HH:MM', h:[24 × minutes], a:[{ n: app, m: minutes }…], at, af: 1 when a covers the whole day } } }
   Today is saved in full whenever Dingus is open; the 6 days before get their final totals from Android, and their apps from phonePast().
   The database refuses a list inside a list, so apps are saved as { n, m } and turned into [app, minutes] pairs for use here. */
Object.assign(S, { ptime: null, ptAt: 0, ptSig: '', phist: {}, phLoaded: false, phDay: null });
const PH = { months: null, busy: false, none: new Set() }; // none: days Android had no apps for, asked again when Dingus comes back
Object.assign(LP, { phone: 'M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2zM11 18.5h2' });
const phPack = d => { const o = {}; for (const k in d) o[k] = d[k] && Array.isArray(d[k].a) ? Object.assign({}, d[k], { a: d[k].a.map(x => Array.isArray(x) ? { n: x[0], m: x[1] } : x) }) : d[k]; return o; };
const phOpen = d => { const o = {}; for (const k in d) o[k] = d[k] && Array.isArray(d[k].a) ? Object.assign({}, d[k], { a: d[k].a.map(x => Array.isArray(x) ? x : [x && x.n, x && x.m]).filter(x => x[0] && x[1] > 0) }) : d[k]; return o; };
const phPut = byM => { for (const ym in byM) mergeTo(PH.months.doc(ym), 'ph' + ym, { d: phPack(byM[ym]) }); };
function phoneConnect(db, uid) {
  try { PH.months = db.doc('data/users/' + uid + '/phone').collection('months'); } catch (_) { return; }
  listen(PH.months, s => {
    if (notHere(s)) return;
    const m = {}; for (const d of s.docs) { const x = d.data(); Object.assign(m, phOpen((x && x.d) || {})); }
    S.phist = m; S.phLoaded = true;
    if (S.view === 'home' || S.view === 'life') scheduleRender();
    if (S.ptime && S.ptime.allowed) { phoneSave(S.ptime); phonePast(); }
  });
}
const phoneHasData = () => Object.keys(S.phist).some(d => (S.phist[d] || {}).m > 0);
async function phoneSync(force) {
  if (!inApp() || !areaOn('phone')) return;
  const wait = S.ptime && S.ptime.allowed ? 60000 : 3000;
  if (!force && Date.now() - S.ptAt < wait) return;
  S.ptAt = Date.now();
  try {
    const r = await nat('phoneTime'), T = (r && r.today) || {};
    const sig = JSON.stringify([r.allowed, Math.round((T.ms || 0) / 60000), T.pickups, T.first, (T.apps || []).map(a => a.pkg + Math.round(a.ms / 60000))]);
    S.ptime = r; if (r.allowed) { phoneSave(r); phonePast(); }
    if (sig !== S.ptSig) { S.ptSig = sig; scheduleRender(); }
  } catch (_) {}
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { PH.none.clear(); phoneSync(true); } });
const ptMin = ms => Math.round((ms || 0) / 60000);
function phToday(r) { // today's live reading in the saved shape
  const T = (r && r.today) || {}, big = T.longest >= 60000;
  return { m: ptMin(T.ms), p: T.pickups || 0, f: T.first ? hhmm(T.first) : null, b: big ? ptMin(T.longest) : 0, bf: big ? hhmm(T.longFrom) : null, bt: big ? hhmm(T.longTo) : null,
    h: (T.hours || []).map(ptMin), a: (T.apps || []).slice(0, 6).map(x => [String(x.n).slice(0, 40), ptMin(x.ms)]) };
}
function phoneSave(r) {
  if (!PH.months || !S.phLoaded || !r || !r.allowed) return;
  const td = todayStr(), out = {};
  for (const d of r.days || []) {
    if (!d.d || d.d >= td) continue;
    const m = ptMin(d.ms), had = S.phist[d.d] || {};
    if (had.m === m || (!m && !had.m)) continue;
    out[d.d] = had.f != null ? { m } : { m, p: d.pickups || 0 }; // a day saved in full keeps its unlock count
  }
  const now = phToday(r), had = S.phist[td];
  if (!had || had.m !== now.m || had.p !== now.p || JSON.stringify(had.a) !== JSON.stringify(now.a) && Date.now() - (had.at || 0) > 600000) out[td] = Object.assign(now, { at: Date.now() });
  const byM = {};
  for (const d in out) { (byM[d.slice(0, 7)] = byM[d.slice(0, 7)] || {})[d] = out[d]; S.phist[d] = Object.assign({}, S.phist[d], out[d]); }
  phPut(byM);
}
/* The apps for days that are over. phoneTime only names today's apps, so a day Dingus wasn't opened had none and other days stopped at
   the last look. focusApps (phone build 26) answers for any stretch of up to 24 hours while Honest focus is on, for as long as Android
   remembers, about a week. Each day is asked for once and then kept in the account. */
const phPastOn = () => natHas('focusApps') && !!(S.pp && S.pp.focus && S.pp.focus.on);
const phPastDays = () => S.ptime && S.ptime.allowed ? (S.ptime.days || []).filter(x => x.d && x.d < todayStr() && ptMin(x.ms) > 0).map(x => x.d).reverse() : [];
const phOwn = a => /^(Dingus|Vasek)$/.test(a[0]); // focusApps leaves Dingus itself out, so its time comes from what was saved that day
async function phoneApps(d) {
  const end = atMin(V.addDays(d, 1), 0), sum = {};
  for (let from = atMin(d, 0); from < end; from += 12 * 36e5) { // in halves: the day the clocks go back has 25 hours
    const r = await nat('focusApps', { from, to: Math.min(end, from + 12 * 36e5), pauses: [] });
    for (const x of (r && r.allowed && r.apps) || []) { const o = sum[x.pkg] = sum[x.pkg] || { n: String(x.n).slice(0, 40), ms: 0 }; o.ms += x.ms; }
  }
  return Object.values(sum).filter(x => x.ms >= 60000).map(x => [x.n, ptMin(x.ms)]);
}
async function phonePast() {
  if (PH.busy || !PH.months || !S.phLoaded || !phPastOn()) return;
  PH.busy = true; const all = L => L.reduce((t, x) => t + x[1], 0), byM = {};
  try {
    for (const d of phPastDays().filter(k => !(S.phist[k] || {}).af && !PH.none.has(k))) {
      let L = []; try { L = await phoneApps(d); } catch (_) {}
      const had = (S.phist[d] || {}).a || [], rest = had.filter(x => !phOwn(x));
      if (!L.length || all(L) < all(rest) * .8) { PH.none.add(d); continue; } // Android has forgotten some of that day: what was saved is better
      const now = { a: L.concat(had.filter(phOwn)).sort((x, y) => y[1] - x[1]).slice(0, 10), af: 1 };
      S.phist[d] = Object.assign({}, S.phist[d], now); (byM[d.slice(0, 7)] = byM[d.slice(0, 7)] || {})[d] = now;
    }
  } finally { PH.busy = false; }
  phPut(byM);
  if (S.life === 'phone') scheduleRender();
}
function phonePastOn() {
  nat('setExtra', { what: 'focus', on: true }).then(r => { PH.none.clear(); ppTake(r); scheduleRender(); })
    .catch(() => toast(T2('Couldn’t change that. Try again.', 'Не получилось. Попробуй ещё раз.')));
}
// Every day we know about: saved days, with this phone's live numbers on top
function phAll() {
  const H = {}; for (const d in S.phist) H[d] = Object.assign({}, S.phist[d]);
  const P = S.ptime;
  if (P && P.allowed) {
    const td = todayStr();
    for (const d of P.days || []) if (d.d && d.d < td) H[d.d] = Object.assign({}, H[d.d], { m: ptMin(d.ms) }, H[d.d] && H[d.d].f != null ? {} : { p: d.pickups || 0 });
    H[td] = Object.assign(phToday(P), { live: true });
  }
  return H;
}
const phDates = H => Object.keys(H).filter(d => H[d].m > 0 || H[d].live).sort();
function phAvg(H, before) { // average of up to 7 days with use before a day
  const D = phDates(H).filter(d => d < before && H[d].m > 0).slice(-7).map(d => H[d].m);
  return D.length >= 2 ? Math.round(D.reduce((a, b) => a + b, 0) / D.length) : null;
}
function phWhen(d) { const td = todayStr(); return d === td ? T2('today', 'сегодня') : d === V.addDays(td, -1) ? T2('yesterday', 'вчера') : T2('on ', '') + shortDay(d); }
function phLatest(H) { const L = phDates(H); return L.length ? L[L.length - 1] : null; }
function phoneHead() {
  const H = phAll(), d = phLatest(H), x = d && H[d];
  return { h1: 'Phone time', sub: x ? hm(x.m) + ' ' + phWhen(d) + (x.p ? ' · ' + plural(x.p, 'pickup') : '') : 'How much you use your phone' };
}
function phoneTile(tile) {
  const P = S.ptime, H = phAll(), d = phLatest(H), x = d && H[d];
  if (inApp() && !P && !x) return tile('phone', '…', 'phone time today', 'Counting…');
  if (inApp() && P && !P.allowed && !x) return tile('phone', '–', 'phone time today', 'Tap to switch on Usage access');
  if (!x) return tile('phone', '–', 'phone time today', 'Switch it on in the phone app');
  const avg = phAvg(H, d), sub = plural(x.p || 0, 'pickup') + (avg ? ' · ' + (x.m <= avg ? T2('under your average', 'меньше среднего') : T2('over your average', 'больше среднего')) : '');
  return tile('phone', hm(x.m), d === todayStr() ? 'on your phone today' : T2('on your phone ' + phWhen(d), 'в телефоне ' + phWhen(d)), esc(sub));
}
function phSetupCard() {
  return `<div class="card ptset"><span class="cap" style="${tone(COLORS.rose)}">${lico('phone')}</span><h2>See how much you use your phone</h2>` +
    '<p>Screen time, how often you pick it up, your first pickup of the day and your longest break, plus which apps take the most time.</p>' +
    `<ol class="ptsteps">${T2('<li>Tap <b>Switch on</b>.</li><li>Find <b>Dingus</b> in the list and tap it.</li><li>Turn on <b>Allow permission</b> (some phones call it Permit usage access), then come back.</li>', '<li>Нажми <b>Включить</b>.</li><li>Найди <b>Dingus</b> в списке и нажми на него.</li><li>Включи доступ к истории использования и вернись сюда.</li>')}</ol>` +
    `<p class="note-s">${T2('Dingus reads Android’s own record of which apps were open and when. Each day’s totals are saved to your Dingus account, so you can see them on your laptop too. Nobody else can see them.', 'Dingus читает собственную запись Android о том, какие приложения и когда были открыты. Итоги за день сохраняются в твоём аккаунте Dingus, чтобы видеть их и на ноутбуке. Больше их никто не видит.')}</p>` +
    '<div class="row2"><button class="btn pri" data-act="pt-allow">Switch on</button><button class="btn" data-act="pt-hide">Hide Phone time</button></div>' +
    `<div class="ptrs"><b>${T2('Does Android say “Controlled by Restricted Setting”?', 'Android пишет «Управляется ограниченной настройкой»?')}</b>` +
    `<p>${T2('Android blocks this for apps installed from a file until you allow it once. Tap <b>Open Dingus app info</b>, tap <b>⋮</b> in the top right, choose <b>Allow restricted settings</b> and confirm. Then tap <b>Switch on</b> again.', 'Android блокирует это для приложений, установленных из файла, пока ты один раз не разрешишь. Нажми <b>Открыть сведения о Dingus</b>, затем <b>⋮</b> вверху справа, выбери <b>Разрешить ограниченные настройки</b> и подтверди. Потом снова нажми <b>Включить</b>.')}</p>` +
    `<button class="btn" data-act="pt-info">${T2('Open Dingus app info', 'Открыть сведения о Dingus')}</button></div></div>`;
}
function phBars(H, days, lab) { // a bar per day; empty days stay as stubs
  const td = todayStr(), mx = Math.max(30, ...days.map(d => (H[d] || {}).m || 0)), wide = days.length > 10;
  return `<div class="ptweek${wide ? ' pt30' : ''}">${days.map(d => { const m = (H[d] || {}).m || 0;
    return `<button class="${d === td ? 'td' : ''}${d === S.phDay ? ' sel' : ''}" data-act="pt-day" data-v="${d}" aria-label="${esc(shortDay(d) + ': ' + (m ? hm(m) : '–'))}">${wide ? '' : `<em class="num">${m ? hm(m) : ''}</em>`}<i style="height:${Math.max(3, Math.round(m / mx * (wide ? 64 : 76)))}px"></i><span>${lab(d, days.indexOf(d))}</span></button>`; }).join('')}</div>`;
}
function phAppsHTML(x, d, td) { // which apps took the time on the day you're looking at
  const past = d < td, A = x.a || [], amx = Math.max(1, ...A.map(a => a[1])), T = (S.ptime && S.ptime.today) || {}, icons = {};
  for (const a of T.apps || []) if (a.icon) icons[a.n] = a.icon;
  if (!past && !x.a) return '';
  let h = `<div class="card ptapps"><h2 class="ch">${past ? T2('Most used', 'Больше всего') : 'Most used today'}</h2>` + A.map(a => { const ic = icons[a[0]];
    return `<div class="ptapp">${ic ? `<img src="${ic}" alt="">` : `<span class="cap pa-l">${esc(String(a[0]).slice(0, 1).toUpperCase())}</span>`}<span class="pa-t"><span class="pa-n"><b translate="no">${esc(a[0])}</b><span class="num">${hm(a[1])}</span></span><i class="pa-bar"><i style="width:${Math.round(a[1] / amx * 100)}%"></i></i></span></div>`; }).join('');
  if (!past) return h + (A.length ? '' : '<p class="muted">No app has had more than a minute yet today.</p>') + '</div>';
  const note = t => `<p class="note-s ptpast">${t}</p>`;
  if (x.af) return h + (A.some(phOwn) ? '' : note(T2('Time in Dingus itself isn’t in this list.', 'Времени в самом Dingus в этом списке нет.'))) + '</div>';
  if (A.length && x.at && x.at < atMin(V.addDays(d, 1), 0) - 600000) h += note(T2(`Counted until ${hhmm(x.at)}, when Dingus was last open that day.`, `Посчитано до ${hhmm(x.at)}: тогда Dingus был открыт в последний раз за день.`));
  const recent = d >= V.addDays(td, -6), can = inApp() && phPastDays().includes(d);
  if (can && phPastOn()) h += PH.none.has(d) ? (A.length ? '' : note(T2('Android no longer has the apps for this day.', 'Android уже не помнит приложения за этот день.'))) : `<p class="muted ldrow">${LOADER}${T2('Looking up the apps…', 'Ищу приложения…')}</p>`;
  else if (can && natHas('focusApps') && S.pp) h += `<p class="ptpast">${T2('Your phone still remembers which apps you used in the last few days. Dingus can look them up and keep them.', 'Телефон ещё помнит, какие приложения были открыты в последние дни. Dingus может их найти и сохранить.')}</p>` +
    `<button class="btn pri" data-act="pt-past">${T2('Show apps for past days', 'Показать приложения за прошлые дни')}</button>` +
    note(T2('This switches on <b>Honest focus</b>, which lets Dingus ask your phone. It also shows which other apps were open after a focus session. You can turn it off in Settings.', 'Это включит <b>Честный фокус</b>: с ним Dingus может спросить телефон. После сеанса фокуса он также показывает, какие ещё приложения были открыты. Выключить можно в настройках.'));
  else if (can && !natHas('focusApps')) h += note(T2('Seeing the apps for past days needs the newest phone app.', 'Чтобы видеть приложения за прошлые дни, нужна новая версия приложения на телефоне.'));
  else if (!A.length) h += note(recent && !inApp() ? T2('The apps for this day aren’t saved yet. Open Phone time on your phone and it can look them up.', 'Приложения за этот день ещё не сохранены. Открой «Время в телефоне» на телефоне, и Dingus их найдёт.') : T2('The apps for this day weren’t saved, and Android only remembers them for about a week.', 'Приложения за этот день не сохранились, а Android помнит их только около недели.'));
  return h + '</div>';
}
function phoneHTML() {
  const P = S.ptime, H = phAll(), dates = phDates(H), td = todayStr();
  if (inApp() && !P && !dates.length) return `<div class="card"><p class="muted ldrow">${LOADER}Counting your phone time…</p></div>`;
  let h = inApp() && P && !P.allowed ? phSetupCard() : '';
  if (!dates.length) return h || '<div class="card"><p class="muted">Phone time comes from the Dingus phone app. Switch it on there and it shows here too.</p></div>';
  const d = S.phDay && H[S.phDay] ? S.phDay : dates[dates.length - 1], x = H[d], i = dates.indexOf(d), avg = phAvg(H, d), n = new Date();
  h += `<div class="fdnav"><button class="ib" data-act="pt-day" data-v="${dates[i - 1] || ''}" aria-label="Day before"${i > 0 ? '' : ' disabled'}>${I.left}</button><b>${d === td ? 'Today' : d === V.addDays(td, -1) ? 'Yesterday' : V.fmtDay(d)}</b>` +
    `<button class="ib" data-act="pt-day" data-v="${dates[i + 1] || ''}" aria-label="Day after"${i < dates.length - 1 ? '' : ' disabled'}>${I.chev}</button></div>`;
  const synced = !x.live && x.at && d === td ? `<p class="pt-sync">${T2('Synced from your phone at ' + hhmm(x.at), 'Обновлено с телефона в ' + hhmm(x.at))}</p>` : '';
  h += `<div class="card pthero"><span class="mh-l">${d === td ? 'On your phone today' : T2('On your phone ' + phWhen(d), 'В телефоне ' + phWhen(d))}</span><b class="mh-n num">${hm(x.m)}</b>` +
    `<p>${avg == null ? 'Your daily average shows here after a couple of days.' : x.m <= avg ? T2(hm(avg - x.m) + ' less than your daily average of ' + hm(avg) + (d === td ? ' so far.' : '.'), (d === td ? 'Пока на ' : 'На ') + hm(avg - x.m) + ' меньше, чем обычно (в среднем ' + hm(avg) + ' в день).') : T2(hm(x.m - avg) + ' more than your daily average of ' + hm(avg) + '.', 'На ' + hm(x.m - avg) + ' больше, чем обычно (в среднем ' + hm(avg) + ' в день).')}</p>${synced}</div>`;
  h += `<div class="ptstats"><div><b class="num">${x.p != null ? x.p : '–'}</b><span>pickups</span></div><div><b class="num">${x.f || '–'}</b><span>first pickup</span></div>` +
    `<div><b class="num">${x.b ? hm(x.b) : '–'}</b><span>longest break</span>${x.b && x.bf ? `<small class="num">${x.bf}–${x.bt}</small>` : ''}</div></div>`;
  if (x.h && x.h.length) { const mx = Math.max(10, ...x.h), nowH = d === td ? n.getHours() : 24;
    h += `<div class="card"><h2 class="ch">Through the day</h2><div class="pthours" role="img" aria-label="Minutes of phone use in each hour">${x.h.map((v, k) => `<i class="${k === nowH ? 'ph-now' : k > nowH ? 'ph-fut' : ''}" style="height:${Math.max(2, Math.round(v / mx * 64))}px" title="${V.pad(k)}:00 · ${hm(v)}"></i>`).join('')}</div>` +
      '<div class="pth-ax"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div></div>'; }
  h += phAppsHTML(x, d, td);
  const L7 = Array.from({ length: 7 }, (_, k) => V.addDays(td, k - 6)), a7 = phAvg(H, V.addDays(td, 1));
  h += `<div class="card"><h2 class="ch">Last 7 days${a7 != null ? `<span class="cn">${T2(hm(a7) + ' a day on average', 'в среднем ' + hm(a7) + ' в день')}</span>` : ''}</h2>${phBars(H, L7, k => V.DAY_SHORT[V.weekday(k)].slice(0, 2))}</div>`;
  if (dates[0] < L7[0]) { // more than a week saved: the last 30 days, and week by week
    const L30 = Array.from({ length: 30 }, (_, k) => V.addDays(td, k - 29)), got = L30.filter(k => (H[k] || {}).m > 0), a30 = got.length ? Math.round(got.reduce((s2, k) => s2 + H[k].m, 0) / got.length) : 0;
    h += `<div class="card"><h2 class="ch">Last 30 days<span class="cn">${T2(hm(a30) + ' a day on average', 'в среднем ' + hm(a30) + ' в день')}</span></h2>${phBars(H, L30, (k, j) => (29 - j) % 7 === 0 ? V.ddmm(k) : '')}</div>`;
    const weeks = []; for (let w = V.mondayOf(td), k = 0; k < 12; k++, w = V.addDays(w, -7)) { const ds = Array.from({ length: 7 }, (_, j) => V.addDays(w, j)).filter(q => (H[q] || {}).m > 0); if (ds.length) weeks.push([w, Math.round(ds.reduce((s2, q) => s2 + H[q].m, 0) / ds.length)]); }
    if (weeks.length > 1) { const wm = Math.max(...weeks.map(q => q[1]));
      h += `<div class="card"><h2 class="ch">Week by week<span class="cn">${T2('average a day', 'в среднем в день')}</span></h2>${weeks.map(([w, m], k) => `<div class="ptwk"><span>${k === 0 ? T2('This week', 'Эта неделя') : k === 1 && w === V.addDays(V.mondayOf(td), -7) ? T2('Last week', 'Прошлая неделя') : T2('w/c ', 'с ') + V.ddmm(w)}</span><i class="pa-bar"><i style="width:${Math.round(m / wm * 100)}%"></i></i><b class="num">${hm(m)}</b></div>`).join('')}</div>`; }
  }
  return h + `<p class="note-s ptnote">${T2('Counted by Android from when apps were open. Saved to your account, so it shows on your laptop too.', 'Считает Android по времени, когда были открыты приложения. Сохраняется в твоём аккаунте, поэтому видно и на ноутбуке.')}${inApp() ? ' <button class="lnk" data-act="pt-allow">Usage access settings</button>' : ''}</p>`;
}

/* ---------- this round's taps, typing, Back and after each redraw ---------- */
function extraAct(act, b, v) {
  switch (act) {
    case 'sw': { const r = b.closest('.row'); if (r) swApply(r.dataset.id, r.dataset.date || null, v); break; }
    case 'shop': shopTap(v); break;
    case 'shop-tab': S.shopTab = v; render(); break;
    case 'grow-ok': growClose(); break;
    case 'wr-skip': if (S.wr) { S.wr.prep = 0; S.wr.reveal = 1; renderSheet(); } break;
    case 'ss-add': subSpotAdd(v); break;
    case 'ss-no': subSpotNo(v); break;
    case 'pt-allow': nat('openSettings', { what: 'usage' }).catch(() => {}); S.ptAt = 0; break;
    case 'pt-day': if (v) { S.phDay = v; render(); } break;
    case 'pt-past': phonePastOn(); break;
    case 'pt-info': nat('openSettings', { what: 'app' }).catch(() => {}); S.ptAt = 0; break;
    case 'pt-hide': S.settings.areas = Object.assign({}, S.settings.areas, { phone: false }); saveSettings(); lifeGo(null); break;
    default: return foodAct(act, b, v);
  }
  return true;
}
function extraInput(e) { return foodInput(e); }
function extraChange(e) { return foodChange(e); }
function extraBack() {
  if (growClose()) return true;
  const r = document.querySelector('main .row.sw'); if (r) { swClose(r); return true; }
  return foodBack();
}
function extraAfter() {
  catColour();
  try { petGrowCheck(); } catch (_) {}
  if (S.view === 'home' || (S.view === 'life' && (!S.life || S.life === 'phone'))) phoneSync(S.life === 'phone' && S.ptime && !S.ptime.allowed && Date.now() - S.ptAt > 1500);
  swHint();
}
