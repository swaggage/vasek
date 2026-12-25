/* =====================================================================================================
   FOOD: calories and water (FatSecret, Cal AI, MyFitnessPal), kept simple.
   A daily calorie goal (worked out with the Mifflin-St Jeor formula, or typed in), four meals, a built-in list of
   everyday UK foods, your recent foods for one-tap logging, quick add, an online search of Open Food Facts
   (a barcode is scanned or typed: see scan.js), and glasses of water.
   Data, under data/users/<uid>/ (never shared):
     food                { goal:{kcal,p,c,f,glasses,glass,calc:{sex,age,h,w,act,aim}}, recent:{key:{n,por,kcal,p,c,f,k,t}}, codes: see scan.js }
     food/months/<YYYY-MM> { d:{ 'YYYY-MM-DD': { e:{id:{m:'b'|'l'|'d'|'s', n, por, q, kcal, p, c, f, at, g: grams, ml: g is millilitres}}, w: ml } } }
   ===================================================================================================== */
Object.assign(S, { food: null, fdays: {}, fdLoaded: false, fday: null, fadd: null, fed: null, fg: null });
const FS = { food: null, months: null };
Object.assign(LP, {
  food: 'M7 3v7.5a2 2 0 0 0 4 0V3M9 12.5V21M17 21V3c-2.2 1.2-3.5 4.2-3.5 8.2 0 2 1.5 3.3 3.5 3.3',
  drop: 'M12 3.2s6 6.4 6 10.9a6 6 0 0 1-12 0c0-4.5 6-10.9 6-10.9z',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 8v8M11 8v8M14 8v8M17 8v8',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 9h17M3.5 15h17M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
});
const MEALS = [['b', 'Breakfast'], ['l', 'Lunch'], ['d', 'Dinner'], ['s', 'Snacks']];
const MEALTO = { b: ['breakfast', 'в завтрак', 'завтрак'], l: ['lunch', 'в обед', 'обед'], d: ['dinner', 'в ужин', 'ужин'], s: ['snacks', 'в перекусы', 'перекус'] };
const addTo = k => T2('Add to ' + MEALTO[k][0], 'Добавить ' + MEALTO[k][1]);
const KC = () => T2('kcal', 'ккал'), GR = () => T2('g', 'г');
function mealNow() { const h = new Date().getHours() + new Date().getMinutes() / 60; return h >= 4 && h < 11 ? 'b' : h < 15 ? 'l' : h < 17 ? 's' : h < 22 ? 'd' : 's'; }

// Everyday foods: [English, Russian, portion, portion in Russian, kcal, protein g, carbs g, fat g]. Typical values for the
// portion shown (from UK food tables and common packs); the label on the pack is always more exact.
const FOODS = [
  ['Porridge with water', 'Овсянка на воде', '40g oats', '40 г овсянки', 150, 4.4, 24, 3.2],
  ['Porridge with semi-skimmed milk', 'Овсянка на молоке', '40g oats, 200ml milk', '40 г овсянки, 200 мл молока', 244, 11.4, 33, 6.8],
  ['Weetabix', 'Weetabix', '2 biscuits', '2 штуки', 136, 4.5, 26, 0.8],
  ['Cornflakes', 'Кукурузные хлопья', '30g bowl', '30 г', 113, 2.1, 25, 0.3],
  ['Granola', 'Гранола', '45g bowl', '45 г', 200, 4.5, 28, 7.5],
  ['White bread', 'Белый хлеб', '1 slice', '1 ломтик', 94, 3.4, 18, 0.8],
  ['Wholemeal bread', 'Цельнозерновой хлеб', '1 slice', '1 ломтик', 88, 4, 15, 1],
  ['Bagel', 'Бейгл', '1 plain', '1 штука', 230, 9, 45, 1.5],
  ['Butter', 'Сливочное масло', 'thin spread, 7g', 'тонкий слой, 7 г', 52, 0, 0, 5.8],
  ['Peanut butter', 'Арахисовая паста', '1 tbsp, 15g', '1 ст. л., 15 г', 94, 3.8, 2, 7.7],
  ['Jam', 'Джем', '1 tsp, 15g', '1 ч. л., 15 г', 39, 0, 9.6, 0],
  ['Egg, boiled or poached', 'Яйцо варёное', '1 large', '1 крупное', 78, 6.3, 0.6, 5.3],
  ['Egg, fried', 'Яичница из 1 яйца', '1 large', '1 крупное', 90, 6.3, 0.4, 7],
  ['Scrambled eggs', 'Омлет-болтунья', '2 eggs', '2 яйца', 200, 13, 1.5, 15],
  ['Omelette with cheese', 'Омлет с сыром', '2 eggs, 20g cheese', '2 яйца, 20 г сыра', 265, 18, 1, 21],
  ['Bacon, grilled', 'Бекон', '2 rashers', '2 ломтика', 144, 12, 0, 10.5],
  ['Sausage, pork', 'Колбаска свиная', '1 sausage', '1 штука', 120, 6, 4, 9],
  ['Baked beans', 'Фасоль в томате', 'half a 415g tin', 'полбанки (207 г)', 164, 9.7, 26, 0.6],
  ['Beans on toast', 'Фасоль на тостах', '2 slices, half a tin', '2 тоста, полбанки', 404, 16.5, 62, 8],
  ['Cheese toastie', 'Тост с сыром', '2 slices, 40g cheese', '2 ломтика, 40 г сыра', 406, 17, 36, 22],
  ['Croissant', 'Круассан', '1 croissant', '1 штука', 250, 5, 26, 14],
  ['Banana', 'Банан', '1 medium', '1 средний', 105, 1.3, 27, 0.4],
  ['Apple', 'Яблоко', '1 medium', '1 среднее', 75, 0.4, 20, 0.3],
  ['Orange', 'Апельсин', '1 medium', '1 средний', 62, 1.2, 15, 0.2],
  ['Grapes', 'Виноград', 'handful, 80g', 'горсть, 80 г', 53, 0.5, 14, 0.1],
  ['Strawberries', 'Клубника', '80g', '80 г', 26, 0.6, 6, 0.2],
  ['Blueberries', 'Черника', '80g', '80 г', 46, 0.6, 11, 0.3],
  ['Greek yogurt, 0% fat', 'Греческий йогурт 0%', '150g', '150 г', 81, 15.5, 4.5, 0.3],
  ['Fruit yogurt', 'Фруктовый йогурт', '1 pot, 120g', '1 баночка, 120 г', 110, 5, 17, 2.5],
  ['Semi-skimmed milk', 'Молоко 1,7%', '200ml glass', 'стакан 200 мл', 94, 7, 9.4, 3.4],
  ['Orange juice', 'Апельсиновый сок', '150ml glass', 'стакан 150 мл', 65, 1, 15, 0],
  ['Tea or coffee with milk', 'Чай или кофе с молоком', '1 mug', '1 кружка', 15, 1, 1.5, 0.5],
  ['Sugar', 'Сахар', '1 tsp', '1 ч. л.', 16, 0, 4, 0],
  ['Latte', 'Латте', 'medium, semi-skimmed', 'средний', 150, 10, 15, 5.5],
  ['Cappuccino', 'Капучино', 'medium', 'средний', 110, 7, 10, 4],
  ['Hot chocolate', 'Горячий шоколад', '1 mug, with milk', '1 кружка, на молоке', 200, 8, 28, 6],
  ['Sandwich, chicken salad', 'Сэндвич с курицей', 'shop-bought', 'из магазина', 330, 23, 36, 10],
  ['Sandwich, egg mayo', 'Сэндвич с яйцом и майонезом', 'shop-bought', 'из магазина', 350, 14, 33, 17],
  ['Sandwich, tuna mayo', 'Сэндвич с тунцом', 'shop-bought', 'из магазина', 380, 20, 36, 16],
  ['Sandwich, cheese and pickle', 'Сэндвич с сыром', 'shop-bought', 'из магазина', 450, 18, 44, 21],
  ['Wrap, chicken', 'Ролл с курицей', 'shop-bought', 'из магазина', 420, 25, 45, 14],
  ['Crisps', 'Чипсы', '25g bag', 'пачка 25 г', 131, 1.5, 13, 8],
  ['Milk chocolate bar', 'Молочный шоколад', '45g bar', 'плитка 45 г', 240, 3.4, 26, 13.4],
  ['Chocolate wafer bar', 'Вафельный батончик', '4 fingers', '4 палочки', 213, 2.7, 26, 11],
  ['Dark chocolate', 'Тёмный шоколад', '2 squares, 20g', '2 дольки, 20 г', 120, 1.6, 9, 8.4],
  ['Cereal bar', 'Злаковый батончик', '1 bar', '1 батончик', 120, 2, 20, 4],
  ['Protein bar', 'Протеиновый батончик', '1 bar, 60g', '1 батончик, 60 г', 220, 20, 20, 7],
  ['Biscuit, digestive', 'Печенье овсяное', '1 biscuit', '1 штука', 71, 1, 9.5, 3.2],
  ['Biscuit, chocolate digestive', 'Печенье в шоколаде', '1 biscuit', '1 штука', 84, 1, 10.5, 4],
  ['Cookie, large', 'Большое печенье', '1 cookie', '1 штука', 280, 3.5, 36, 13],
  ['Muffin', 'Маффин', '1 large', '1 большой', 400, 5, 50, 20],
  ['Doughnut', 'Пончик', '1 doughnut', '1 штука', 250, 4, 33, 11],
  ['Cake', 'Торт', '1 slice', '1 кусок', 300, 3.5, 40, 14],
  ['Ice cream', 'Мороженое', '2 scoops', '2 шарика', 200, 3.5, 24, 10],
  ['Almonds', 'Миндаль', 'handful, 30g', 'горсть, 30 г', 180, 6.3, 2, 16],
  ['Peanuts', 'Арахис', 'handful, 30g', 'горсть, 30 г', 178, 7.5, 3, 15],
  ['Rice cakes', 'Рисовые хлебцы', '2 cakes', '2 штуки', 60, 1.3, 12.5, 0.4],
  ['Hummus', 'Хумус', '2 tbsp, 50g', '2 ст. л., 50 г', 150, 3.6, 6, 12],
  ['Avocado', 'Авокадо', 'half', 'половина', 110, 1.4, 6, 10],
  ['Cheddar cheese', 'Сыр чеддер', '30g', '30 г', 125, 7.6, 0, 10.4],
  ['Jacket potato', 'Печёный картофель', '1 medium, 200g', '1 средний, 200 г', 185, 5, 42, 0.2],
  ['Tuna', 'Тунец', '1 tin, drained', '1 банка', 120, 27, 0, 1],
  ['Pasta', 'Макароны', '75g dry, cooked', '75 г сухих', 265, 9.5, 53, 1.4],
  ['Rice', 'Рис', '75g dry, cooked', '75 г сухого', 265, 6, 58, 0.7],
  ['Microwave rice', 'Рис быстрого приготовления', 'half a pouch, 125g', 'полпакета, 125 г', 185, 4, 39, 2],
  ['Instant noodle pot', 'Лапша быстрого приготовления', '1 pot', '1 стаканчик', 385, 9, 55, 14],
  ['Instant noodles', 'Лапша в пакете', '1 packet', '1 пачка', 400, 9, 55, 16],
  ['Spaghetti bolognese', 'Спагетти болоньезе', '1 plate', '1 тарелка', 550, 30, 65, 18],
  ['Chilli con carne with rice', 'Чили кон карне с рисом', '1 plate', '1 тарелка', 600, 35, 70, 18],
  ['Chicken stir fry with noodles', 'Курица с лапшой вок', '1 plate', '1 тарелка', 550, 35, 60, 16],
  ['Chicken fajitas', 'Фахитос с курицей', '2 wraps', '2 лепёшки', 600, 40, 60, 18],
  ['Roast dinner', 'Воскресный обед (жаркое)', '1 plate', '1 тарелка', 750, 40, 70, 30],
  ['Lasagne, ready meal', 'Лазанья (готовая)', '400g', '400 г', 540, 28, 50, 24],
  ['Macaroni cheese, ready meal', 'Макароны с сыром (готовые)', '400g', '400 г', 600, 24, 64, 26],
  ['Chicken tikka masala with rice', 'Курица тикка масала с рисом', 'ready meal, 400g', 'готовое, 400 г', 600, 30, 70, 20],
  ['Chicken breast', 'Куриная грудка', '1 cooked, 140g', '1 штука, 140 г', 230, 43, 0, 5],
  ['Salmon fillet', 'Филе лосося', '1 baked, 120g', '1 штука, 120 г', 245, 26, 0, 15.5],
  ['Beef mince, 5% fat', 'Говяжий фарш 5%', '125g', '125 г', 155, 26, 0, 6],
  ['Tofu', 'Тофу', '100g', '100 г', 120, 13, 2, 7],
  ['Lentils', 'Чечевица', '100g cooked', '100 г варёной', 116, 9, 20, 0.4],
  ['Chickpeas', 'Нут', 'half a tin, drained', 'полбанки', 145, 8, 18, 3],
  ['Falafel', 'Фалафель', '3 pieces', '3 штуки', 200, 8, 18, 11],
  ['Soup', 'Суп', 'half a tin, 200g', 'полбанки, 200 г', 115, 2, 14, 5.5],
  ['Side salad', 'Салат', '1 bowl', '1 миска', 20, 1, 3, 0.2],
  ['Broccoli', 'Брокколи', '80g', '80 г', 27, 3, 2, 0.5],
  ['Carrots', 'Морковь', '80g', '80 г', 26, 0.5, 6, 0.2],
  ['Peas', 'Горошек', '80g', '80 г', 56, 4.5, 8, 1],
  ['Sweetcorn', 'Кукуруза', '80g', '80 г', 66, 2.3, 12, 1],
  ['Pizza, takeaway', 'Пицца (доставка)', '1 large slice', '1 большой кусок', 280, 12, 32, 11],
  ['Pizza, frozen', 'Пицца замороженная', 'half a pizza', 'половина', 380, 16, 45, 14],
  ['Burger, fast food', 'Бургер', '1 double burger', '1 двойной', 500, 26, 43, 25],
  ['Fries', 'Картофель фри', 'medium', 'средняя порция', 340, 4, 43, 16],
  ['Chicken nuggets', 'Куриные наггетсы', '6 nuggets', '6 штук', 260, 15, 17, 14],
  ['Oven chips', 'Картофель фри из духовки', '150g', '150 г', 240, 4, 37, 8],
  ['Fish and chips', 'Рыба с картошкой фри', 'chip shop', 'порция', 950, 40, 100, 45],
  ['Sausage roll', 'Сосиска в тесте', '1 roll', '1 штука', 330, 8, 24, 22],
  ['Sushi', 'Суши', 'pack of 8', 'набор из 8', 330, 11, 60, 4],
  ['Tortilla wrap', 'Тортилья', '1 wrap', '1 лепёшка', 190, 5, 32, 4],
  ['Cola', 'Кола', '330ml can', 'банка 330 мл', 139, 0, 35, 0],
  ['Diet cola', 'Кола без сахара', '330ml can', 'банка 330 мл', 1, 0, 0, 0],
  ['Energy drink', 'Энергетик', '500ml can', 'банка 500 мл', 230, 0, 55, 0],
  ['Energy drink, sugar-free', 'Энергетик без сахара', '500ml can', 'банка 500 мл', 10, 0, 1, 0],
  ['Smoothie', 'Смузи', '250ml bottle', 'бутылка 250 мл', 130, 1.5, 30, 0.3],
  ['Protein shake', 'Протеиновый коктейль', '1 scoop with water', '1 мерная ложка на воде', 120, 24, 3, 1.5],
  ['Beer or lager', 'Пиво', '1 pint, 4%', '1 пинта, 4%', 180, 1.5, 13, 0],
  ['Cider', 'Сидр', '1 pint', '1 пинта', 210, 0, 24, 0],
  ['Wine', 'Вино', '175ml glass', 'бокал 175 мл', 160, 0, 4.5, 0],
  ['Spirit', 'Крепкий алкоголь', 'single, 25ml', 'порция 25 мл', 55, 0, 0, 0],
];
const POPULAR = ['Porridge with semi-skimmed milk', 'Banana', 'Sandwich, chicken salad', 'Crisps', 'Pasta', 'Chicken breast', 'Latte', 'Apple', 'Spaghetti bolognese', 'Milk chocolate bar'];
const fRu = () => typeof RUON !== 'undefined' && RUON;
const fnm = x => fRu() ? x[1] : x[0], fpor = x => fRu() ? x[3] : x[2];
const fFromList = x => ({ n: fnm(x), por: fpor(x), kcal: x[4], p: x[5], c: x[6], f: x[7], en: x[0] });

/* ---------- connecting and saving ---------- */
function foodConnect(db, uid) {
  try { FS.food = db.doc('data/users/' + uid + '/food'); FS.months = FS.food.collection('months'); } catch (_) { return; }
  const redraw = () => { if (S.view === 'life' || S.view === 'home') scheduleRender(); if (S.sheet === 'fadd' || S.sheet === 'fgoal') renderSheet(); };
  listen(FS.food, s => { if (notHere(s)) return; const x = s.data() || {}; S.food = { goal: x.goal || null, recent: x.recent || {}, codes: x.codes || {} }; redraw(); });
  listen(FS.months, s => { if (notHere(s)) return; const m = {}; for (const d of s.docs) { const x = d.data(); Object.assign(m, (x && x.d) || {}); } S.fdays = m; S.fdLoaded = true; redraw(); });
}
function saveFood(part) { S.food = deep(S.food || { goal: null, recent: {} }, part); mergeTo(FS.food, 'food', part); scheduleRender(); }
function saveDay(d, part) {
  S.fdays = Object.assign({}, S.fdays, { [d]: deep(S.fdays[d] || {}, part) });
  if (FS.months) mergeTo(FS.months.doc(d.slice(0, 7)), 'fm' + d.slice(0, 7), { d: { [d]: part } });
  scheduleRender();
}
const fEntries = d => kept((S.fdays[d] || {}).e).map(([id, e]) => Object.assign({}, e, { id })).sort((a, b) => (a.at || 0) - (b.at || 0));
const fWater = d => (S.fdays[d] || {}).w || 0;
function fTot(d) {
  const t = { kcal: 0, p: 0, c: 0, f: 0 };
  for (const e of fEntries(d)) { t.kcal += e.kcal || 0; t.p += e.p || 0; t.c += e.c || 0; t.f += e.f || 0; }
  t.kcal = Math.round(t.kcal); return t;
}
function fGoal() {
  const g = (S.food && S.food.goal) || {}, kcal = g.kcal || 0;
  return { kcal, p: g.p || Math.round(kcal * 0.2 / 4), c: g.c || Math.round(kcal * 0.5 / 4), f: g.f || Math.round(kcal * 0.3 / 9), glasses: g.glasses || 8, glass: g.glass || 250, calc: g.calc || null };
}
const r1 = v => Math.round(v * 10) / 10;
const kc = n => Math.round(n).toLocaleString('en-GB');
function logFood(d, m, x, q) {
  const id = newId(), e = { m, n: String(x.n).slice(0, 80), por: String(x.por || '').slice(0, 60), q, kcal: Math.round(x.kcal * q), p: r1((x.p || 0) * q), c: r1((x.c || 0) * q), f: r1((x.f || 0) * q), at: Date.now() };
  if (x.per100) { e.g = Math.round(q * 1000) / 10; if (x.ml) e.ml = true; }
  saveDay(d, { e: { [id]: e } });
  const key = skey(x.n + ' ' + (x.por || '')).slice(0, 90), was = ((S.food && S.food.recent) || {})[key];
  const r = { n: x.n, por: x.por || '', kcal: x.kcal, p: x.p || 0, c: x.c || 0, f: x.f || 0, per100: !!x.per100, sv: x.sv || 0, k: ((was && was.k) || 0) + 1, t: Date.now() };
  if (x.ml) r.ml = true; if (x.pk) r.pk = x.pk; if (x.bc) { r.bc = x.bc; r.own = !!x.own; }
  saveFood(Object.assign({ recent: { [key]: r } }, x.bc ? { codes: scKeep(x) } : {}));
  haptic('light');
  return id;
}
function dropEntry(d, id) { const e = (S.fdays[d] || {}).e || {}, old = e[id]; if (!old) return; saveDay(d, { e: { [id]: null } }); toast(T2('Removed ', 'Удалено: ') + old.n, () => saveDay(d, { e: { [id]: old } })); }

/* ---------- the Food page ---------- */
function foodDay() { const td = todayStr(); return S.fday && S.fday <= td ? S.fday : td; }
function foodHead() {
  const d = foodDay(), T = fTot(d), G = fGoal();
  const when = d === todayStr() ? T2(' today', ' сегодня') : T2(' on ', ' · ') + shortDay(d);
  return { h1: 'Food', sub: !S.food ? 'Calories and water' : G.kcal ? (T.kcal <= G.kcal ? T2(kc(G.kcal - T.kcal) + ' kcal left', 'Осталось ' + kc(G.kcal - T.kcal) + ' ккал') : T2(kc(T.kcal - G.kcal) + ' kcal over', 'Больше нормы на ' + kc(T.kcal - G.kcal) + ' ккал')) + when : kc(T.kcal) + ' ' + KC() + when };
}
function foodTile(tile) {
  const td = todayStr(), T = fTot(td), G = fGoal(), gl = Math.floor(fWater(td) / G.glass);
  if (!S.food) return tile('food', '…', 'kcal today', 'Loading…');
  const water = T2('Water ' + gl + ' of ' + G.glasses + ' glasses', 'Вода: ' + gl + ' из ' + G.glasses + ' стаканов');
  if (!G.kcal) return tile('food', kc(T.kcal), 'kcal eaten today', esc(T.kcal ? water : 'Tap to set a daily goal'));
  return tile('food', T.kcal <= G.kcal ? kc(G.kcal - T.kcal) : kc(T.kcal - G.kcal), T.kcal <= G.kcal ? 'kcal left today' : 'kcal over today', esc(kc(T.kcal) + T2(' eaten · ', ' съедено · ') + water));
}
function foodRing(T, G) {
  const R = 54, C = 2 * Math.PI * R, fr = G.kcal ? Math.min(1, T.kcal / G.kcal) : 0, over = G.kcal && T.kcal > G.kcal;
  return `<svg class="fring${over ? ' over' : ''}" viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="${R}" class="fr-bg"/>` +
    (fr > 0 ? `<circle cx="64" cy="64" r="${R}" class="fr-fg" stroke-dasharray="${(C * fr).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 64 64)"/>` : '') + '</svg>';
}
function macroBar(l, v, g, col) {
  return `<div class="fmac" style="--mc:${col}"><span class="fm-l">${l}</span><i class="fm-bar"><i style="width:${g ? Math.min(100, Math.round(v / g * 100)) : 0}%"></i></i><span class="fm-v num">${Math.round(v)}${g ? ' / ' + g : ''} ${GR()}</span></div>`;
}
function foodHTML() {
  if (!S.food) return `<div class="card"><p class="muted ldrow">${LOADER}Loading your food diary…</p></div>`;
  const d = foodDay(), td = todayStr(), T = fTot(d), G = fGoal(), E = fEntries(d);
  let h = `<div class="fdnav"><button class="ib" data-act="fd-nav" data-v="-1" aria-label="Day before">${I.left}</button><b>${d === td ? 'Today' : d === V.addDays(td, -1) ? 'Yesterday' : V.fmtDay(d)}</b>` +
    `<button class="ib" data-act="fd-nav" data-v="1" aria-label="Day after"${d >= td ? ' disabled' : ''}>${I.chev}</button></div>`;
  if (!G.kcal) h += `<div class="card fsetup"><span class="cap" style="${tone(COLORS.sage)}">${lico('food')}</span><h2>Set a daily calorie goal</h2>` +
    '<p>Dingus can work it out from your height, weight, age and how active you are, or you can type your own number.</p>' +
    `<div class="row2"><button class="btn pri" data-act="fg-open" data-v="calc">Work it out</button><button class="btn" data-act="fg-open" data-v="manual">Type a number</button></div>` +
    (T.kcal ? `<p class="note-s">${T2(`So far ${d === td ? 'today' : 'that day'}: ${kc(T.kcal)} kcal.`, `${d === td ? 'Сегодня' : 'В тот день'} пока ${kc(T.kcal)} ккал.`)}</p>` : '') + '</div>';
  else {
    const left = G.kcal - T.kcal;
    h += `<div class="card fhero"><div class="fh-ring">${foodRing(T, G)}<span class="fh-c"><b class="num">${kc(Math.abs(left))}</b><small>${left >= 0 ? 'kcal left' : 'kcal over'}</small></span></div>` +
      `<div class="fh-t"><p class="fh-sum"><span><b class="num">${kc(T.kcal)}</b> eaten</span><span><b class="num">${kc(G.kcal)}</b> goal</span></p>` +
      macroBar('Protein', T.p, G.p, '#FF8F5C') + macroBar('Carbs', T.c, G.c, '#FFD35C') + macroBar('Fat', T.f, G.f, '#5EC4FF') + '</div></div>';
  }
  h += waterCard(d, G);
  h += scPageBtn() + '<div class="card fmeals">' + MEALS.map(([k, l]) => {
    const L = E.filter(e => (e.m || 's') === k), sum = L.reduce((a, e) => a + (e.kcal || 0), 0);
    return `<div class="fmeal"><div class="fm-h"><h3>${l}</h3>${L.length ? `<span class="num">${kc(sum)} ${KC()}</span>` : ''}<button class="ib fm-add" data-act="f-add" data-v="${k}" aria-label="${addTo(k)}">${lico('plus')}</button></div>` +
      (L.length ? L.map(e => `<button class="frow" data-act="f-edit" data-v="${esc(e.id)}"><span class="rt"><b translate="no">${esc(e.n)}</b><small>${esc(porText(e))}</small></span><span class="num">${kc(e.kcal)}</span></button>`).join('')
        : `<button class="fm-empty" data-act="f-add" data-v="${k}">${T2('Add ' + l.toLowerCase(), 'Добавить ' + MEALTO[k][2])}</button>`) + '</div>';
  }).join('') + '</div>';
  h += foodWeek(G);
  return h + `<div class="ffoot"><button class="btn" data-act="fg-open" data-v="${G.calc ? 'calc' : G.kcal ? 'manual' : 'calc'}">${G.kcal ? 'Change goals' : 'Set goals'}</button></div>` +
    '<p class="note-s fnote">Calories are typical values. The label on the pack is more exact. Goals are a rough guide, not medical advice.</p>';
}
function porText(e) {
  const q = e.q || 1;
  if (e.g) return Math.round(e.g) + ' ' + scU(e);
  if (!e.por) return q === 1 ? '' : r1(q) + ' ×';
  return (q === 1 ? '' : (q === 0.5 ? '½' : q === 1.5 ? '1½' : String(r1(q))) + ' × ') + e.por;
}
function waterCard(d, G) {
  const ml = fWater(d), n = Math.floor(ml / G.glass), max = Math.max(G.glasses, n);
  let g = '';
  for (let i = 1; i <= max; i++) g += `<button class="wgl${i <= n ? ' on' : ''}${i > G.glasses ? ' xtra' : ''}" data-act="fw" data-v="${i}" aria-label="${T2(i + ' glass' + (i > 1 ? 'es' : ''), i + ' ' + ruN(i, 'стакан', 'стакана', 'стаканов'))}" aria-pressed="${i <= n}"><svg viewBox="0 0 24 30" aria-hidden="true"><path class="wg-o" d="M3 3h18l-2.2 23a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8z"/><path class="wg-w" d="M4.3 11h15.4l-1.6 15a1.2 1.2 0 0 1-1.2 1H7.1a1.2 1.2 0 0 1-1.2-1z"/></svg></button>`;
  const fL = v => ((v / 1000).toFixed(2).replace(/\.?0+$/, '') || '0').replace('.', RUON ? ',' : '.'), L = fL(ml), GL = fL(G.glasses * G.glass);
  return `<div class="card fwater"><div class="fw-h"><h2 class="ch">${lico('drop')}Water</h2><span class="num">${T2(`${L} L of ${GL} L`, `${L} л из ${GL} л`)}</span></div><div class="wgls">${g}</div>` +
    `<div class="fw-f"><button class="btn" data-act="fw-minus"${ml ? '' : ' disabled'} aria-label="Remove a glass">${lico('minus')}</button><button class="btn pri" data-act="fw-plus">${lico('plus')}${T2(G.glass + ' ml glass', 'Стакан ' + G.glass + ' мл')}</button></div></div>`;
}
function foodWeek(G) {
  const td = todayStr(), mon = V.mondayOf(foodDay()), V7 = Array.from({ length: 7 }, (_, i) => V.addDays(mon, i)), vals = V7.map(d => fTot(d).kcal);
  if (!vals.some(Boolean)) return '';
  const mx = Math.max(G.kcal || 0, ...vals, 500), logged = vals.filter(Boolean), avg = Math.round(logged.reduce((a, b) => a + b, 0) / logged.length);
  const line = G.kcal ? `<div class="mline" style="bottom:${21 + Math.round(G.kcal / mx * 76)}px"><span>${kc(G.kcal)}</span></div>` : '';
  return `<div class="card"><h2 class="ch">This week<span class="cn num">${T2(kc(avg) + ' kcal a day on average', 'в среднем ' + kc(avg) + ' ккал в день')}</span></h2><div class="mweek fweek">${line}<div class="fw-b">` +
    V7.map((d, i) => `<div class="fwd${d === td ? ' td' : ''}${d > td ? ' fut' : ''}"><em class="num">${vals[i] ? kc(vals[i]) : ''}</em><i style="height:${Math.max(3, Math.round(vals[i] / mx * 76))}px"></i><span>${V.DAY_SHORT[V.weekday(d)].slice(0, 2)}</span></div>`).join('') + '</div></div></div>';
}

/* ---------- adding food ---------- */
function foodAdd(m) {
  S.fadd = { m: m || mealNow(), q: '', pick: null, mult: 1, quick: false, qn: '', qk: '', qp: '', qc: '', qf: '', web: null, webQ: '', busy: false };
  openSheet('fadd');
  if (isWide()) setTimeout(() => { const el = $('#fa-q'); if (el) el.focus(); }, 80);
}
function fScore(name, q) {
  const n = name.toLowerCase(); if (n.startsWith(q)) return 3; if (n.split(/[\s,]+/).some(w => w.startsWith(q))) return 2; return n.includes(q) ? 1 : 0;
}
function fResults() {
  const q = S.fadd.q.trim().toLowerCase(), rec = kept(S.food && S.food.recent).map(([k, x]) => Object.assign({ key: k, rec: true }, x));
  if (!q) {
    const R = rec.sort((a, b) => (b.k || 0) * 2 + (b.t || 0) / 864e5 / 7 - ((a.k || 0) * 2 + (a.t || 0) / 864e5 / 7)).slice(0, 8);
    const pop = POPULAR.map(n => FOODS.find(x => x[0] === n)).filter(Boolean).map(fFromList).filter(x => !R.some(r => r.n === x.n));
    return { R, P: pop };
  }
  const words = q.split(/\s+/);
  const match = n => words.every(w => fScore(n, w) > 0) ? words.reduce((a, w) => a + fScore(n, w), 0) : 0;
  const R = rec.map(x => [x, match(x.n)]).filter(z => z[1]).sort((a, b) => b[1] - a[1] || (b[0].k || 0) - (a[0].k || 0)).map(z => z[0]).slice(0, 6);
  const P = FOODS.map(x => [x, Math.max(match(x[0]), match(x[1]))]).filter(z => z[1]).sort((a, b) => b[1] - a[1]).map(z => fFromList(z[0])).filter(x => !R.some(r => r.n === x.n)).slice(0, 30);
  return { R, P };
}
const fKey = x => esc(JSON.stringify({ n: x.n, por: x.por, kcal: x.kcal, p: x.p, c: x.c, f: x.f, per100: !!x.per100, sv: x.sv || 0, ml: x.ml || undefined, pk: x.pk || undefined, bc: x.bc, own: x.own || undefined }));
function fRow(x) {
  const per = x.per100 ? T2('per 100 ', 'на 100 ') + scU(x) : x.por;
  return `<div class="farow"><button class="fa-t" data-act="fa-pick" data-x="${fKey(x)}"><b translate="no">${esc(x.n)}</b><small>${esc(per || '')}${per ? ' · ' : ''}<span class="num">${kc(x.kcal)} ${KC()}</span></small></button>` +
    `<button class="ib fa-q" data-act="fa-quick" data-x="${fKey(x)}" aria-label="${T2('Add ', 'Добавить ')}${esc(x.n)}">${lico('plus')}</button></div>`;
}
function fResultsHTML() {
  const A = S.fadd, q = A.q.trim();
  if (A.web) {
    const W = A.web;
    let h = `<p class="fa-sec">${W.busy ? LOADER + 'Searching Open Food Facts…' : W.err ? '' : 'From Open Food Facts'}</p>`;
    if (W.err) h += `<p class="note-s">${esc(W.err)}</p>`;
    if (W.L) h += W.L.length ? W.L.map(fRow).join('') : '<p class="muted">Nothing found online. Try fewer words, or use Quick add.</p>';
    return h + '<button class="lnk" data-act="fa-local">Back to everyday foods</button>';
  }
  const { R, P } = fResults();
  let h = '';
  if (R.length) h += `<p class="fa-sec">${q ? 'Yours' : 'Recent'}</p>` + R.map(fRow).join('');
  if (P.length) h += `<p class="fa-sec">${q ? 'Everyday foods' : 'Popular'}</p>` + P.map(fRow).join('');
  if (q && !R.length && !P.length) h += '<p class="muted">Not in the everyday list.</p>';
  if (q) h += /^\d{8,14}$/.test(q) ? `<button class="btn wide fa-web" data-act="fa-web">${lico('scan')}${T2('Look up barcode ', 'Найти штрихкод ')}${esc(q)}</button>`
    : `<button class="btn wide fa-web" data-act="fa-web">${lico('globe')}${T2(`Search online for “${esc(q)}”`, `Искать в интернете «${esc(q)}»`)}</button>`;
  return h;
}
function faddHTML() {
  const A = S.fadd; if (!A) return '';
  const seg = `<div class="seg fa-meal" role="group" aria-label="Meal">${MEALS.map(([k, l]) => `<button data-act="fa-meal" data-v="${k}" aria-pressed="${A.m === k}">${l}</button>`).join('')}</div>`;
  if (A.pick) return fPickHTML(seg);
  if (A.sc && A.sc.code) return scHTML(A);
  if (A.quick) return `<div class="sh-h"><button class="ib" data-act="fa-back" aria-label="Back">${I.left}</button><h2 id="shTitle">Quick add</h2>${xBtn}</div>${seg}` +
    `<div class="fld"><label for="fq-n">What was it? <span class="muted">Optional</span></label><input id="fq-n" class="tin tsm" maxlength="60" placeholder="e.g. Mum’s curry" value="${esc(A.qn)}"></div>` +
    `<div class="fld"><label for="fq-k">Calories</label><div class="amt-in"><input id="fq-k" class="tin" inputmode="numeric" placeholder="0" value="${esc(A.qk)}"><span>kcal</span></div></div>` +
    `<div class="fld"><span class="lb">Protein, carbs and fat <span class="muted">Optional, in grams</span></span><div class="fq-m"><input id="fq-p" aria-label="${T2('Protein, grams', 'Белки, граммы')}" class="tin tsm" inputmode="decimal" placeholder="Protein" value="${esc(A.qp)}"><input id="fq-c" aria-label="${T2('Carbs, grams', 'Углеводы, граммы')}" class="tin tsm" inputmode="decimal" placeholder="Carbs" value="${esc(A.qc)}"><input id="fq-f" aria-label="${T2('Fat, grams', 'Жиры, граммы')}" class="tin tsm" inputmode="decimal" placeholder="Fat" value="${esc(A.qf)}"></div></div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="fq-save">${addTo(A.m)}</button></div>`;
  return `<div class="sh-h"><h2 id="shTitle">Add food</h2>${xBtn}</div>${seg}` +
    `<div class="fa-s">${I.search.replace('class="i"', 'class="i fa-si"')}<input id="fa-q" aria-label="${T2('Search foods', 'Поиск продуктов')}" class="tin tsm" type="search" autocomplete="off" enterkeyhint="search" placeholder="Search foods, or type a barcode number" value="${esc(A.q)}"></div>` +
    scBar(A) + `<button class="lnk fa-qk" data-act="fa-quickform">Quick add calories</button><div id="fa-res" class="fa-res">${fResultsHTML()}</div>`;
}
function fPickHTML(seg) {
  const A = S.fadd, x = A.pick, q = A.mult;
  const kcal = Math.round(x.kcal * q), mac = ['p', 'c', 'f'].map(k => r1((x[k] || 0) * q));
  let amt;
  if (x.per100) amt = `<div class="fld"><label for="fa-g">How much</label><div class="amt-in"><input id="fa-g" class="tin" inputmode="decimal" value="${esc(String(Math.round(q * 100)))}"><span>${scU(x)}</span></div>` +
    (x.sv || x.pk ? `<div class="chips">${x.sv ? `<button class="chip" data-act="fa-g" data-v="${x.sv}">${T2('1 serving, ', '1 порция, ') + x.sv + ' ' + scU(x)}</button>` : ''}${x.pk && x.pk !== x.sv ? `<button class="chip" data-act="fa-g" data-v="${x.pk}">${T2('Whole pack, ', 'Вся упаковка, ') + x.pk + ' ' + scU(x)}</button>` : ''}${x.sv !== 100 && x.pk !== 100 ? `<button class="chip" data-act="fa-g" data-v="100">100 ${scU(x)}</button>` : ''}</div>` : '') + '</div>';
  else amt = `<div class="fld"><span class="lb">How much <span class="muted">${T2(esc(x.por || '1 portion') + ' each', 'порция: ' + esc(x.por || '1'))}</span></span><div class="chips fa-mult">${[0.5, 1, 1.5, 2, 3].map(m => `<button class="chip" data-act="fa-mult" data-v="${m}" aria-pressed="${q === m}">${m === 0.5 ? '½' : m === 1.5 ? '1½' : m}</button>`).join('')}` +
    `<input id="fa-mx" class="tin tsm" inputmode="decimal" aria-label="Number of portions" placeholder="Other" value="${[0.5, 1, 1.5, 2, 3].includes(q) ? '' : esc(String(q))}"></div></div>`;
  return `<div class="sh-h"><button class="ib" data-act="fa-back" aria-label="Back">${I.left}</button><h2 id="shTitle" translate="no">${esc(x.n)}</h2>${xBtn}</div>${x.bc ? scTag(x.bc) : ''}${seg}${amt}` +
    `<div class="fa-sum"><b class="num" id="fa-kc">${kc(kcal)}</b><span>kcal</span><span class="fa-mac num" id="fa-mac">${macLine(mac)}</span></div>${x.bc ? scNote(x) : ''}` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="fa-add">${addTo(A.m)}</button></div>`;
}
function macLine(m) { return T2(`Protein ${m[0]} g · Carbs ${m[1]} g · Fat ${m[2]} g`, `Белки ${m[0]} г · Углеводы ${m[1]} г · Жиры ${m[2]} г`);
}
function fPickSum() {
  const A = S.fadd, x = A && A.pick; if (!x) return;
  const k = $('#fa-kc'), m = $('#fa-mac'); if (k) k.textContent = kc(x.kcal * A.mult);
  if (m) m.textContent = macLine(['p', 'c', 'f'].map(k => r1((x[k] || 0) * A.mult)));
}
function fAdded(x, q) {
  const A = S.fadd, d = foodDay();
  logFood(d, A.m, x, q);
  toast(T2(`Added to ${MEALTO[A.m][0]} · ${kc(x.kcal * q)} kcal`, `Добавлено ${MEALTO[A.m][1]} · ${kc(x.kcal * q)} ккал`));
}

/* online: Open Food Facts (free, no account). The phone app fetches it directly; the website asks the browser. */
async function fJSON(url) {
  if (inApp()) { const r = await nat('fetchText', { url, ua: 'Dingus/1.0 (personal planner app)' }); if (!r || !r.text) throw new Error('status ' + (r && r.status)); return JSON.parse(r.text); }
  const r = await fetch(url); if (!r.ok) throw new Error('status ' + r.status); return r.json();
}
async function fWeb() {
  const A = S.fadd, q = A.q.trim(); if (!q) return;
  if (/^\d{8,14}$/.test(q)) { if (scOK(q)) scLook(q); else toast(T2('That number isn’t quite right. Check each digit under the barcode.', 'В номере ошибка. Проверь каждую цифру под штрихкодом.')); return; }
  A.web = { busy: true, q }; fResDraw();
  const F = 'code,product_name,product_name_en,generic_name,brands,nutriments,serving_size,serving_quantity', e = encodeURIComponent(q);
  // the newer search service first, then the older one
  const urls = [`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q + ' countries_tags:"en:united-kingdom"')}&page_size=24&langs=en&fields=${F}`, `https://search.openfoodfacts.org/search?q=${e}&page_size=24&langs=en&fields=${F}`, `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${e}&search_simple=1&action=process&json=1&page_size=24&fields=${F}`];
  let P = null, err = null;
  for (const url of urls) {
    try { const d = await fJSON(url); P = (d && (d.hits || d.products)) || []; if (P.length) break; }
    catch (x) { err = x; }
  }
  if (S.fadd !== A || !A.web || A.web.q !== q) return;
  const fail = !P && err;
  A.web = { q, err: fail ? T2('Couldn’t reach Open Food Facts. Check your internet, or use Quick add.', 'Не удалось связаться с Open Food Facts. Проверь интернет или добавь вручную.') : null, L: fail ? null : (P || []).map(offFood).filter(Boolean).slice(0, 20) };
  fResDraw();
}
// Open Food Facts keeps numbers per 100 g or 100 ml: in "nutriments" (version 2) or "nutrition" (version 3)
function offNums(p) {
  const a = p.nutrition && p.nutrition.aggregated_set, N = a && a.nutrients; if (!N || !/^100(g|ml)$/.test(a.per || '')) return p.nutriments || {};
  const v = k => { const x = N[k]; return x ? x.value != null ? x.value : x.value_computed : undefined; };
  return { 'energy-kcal_100g': v('energy-kcal'), energy_100g: v('energy-kj') != null ? v('energy-kj') : v('energy'), proteins_100g: v('proteins'), carbohydrates_100g: v('carbohydrates'), fat_100g: v('fat') };
}
function offName(p) {
  const name = String(p.product_name || p.product_name_en || p.generic_name || '').trim(), brand = String(Array.isArray(p.brands) ? p.brands[0] || '' : p.brands || '').split(',')[0].replace(/^[a-z]{2}:/, '').trim();
  if (!name || !brand) return name;
  const low = brand.toLowerCase(), n = name.split(' - ').filter((x, i) => !i || x.trim().toLowerCase() !== low).join(' - '); // "Rich Tea - McVitie's - McVitie's"
  return (low.split(/\s+/).some(w => w.length > 3 && n.toLowerCase().includes(w)) || n.toLowerCase().includes(low) ? '' : brand + ' ') + n;
}
const offMl = p => { const per = (p.nutrition && p.nutrition.aggregated_set && p.nutrition.aggregated_set.per) || p.nutrition_data_per; return per === '100ml' || (p.serving_quantity_unit ? p.serving_quantity_unit === 'ml' : p.product_quantity_unit ? p.product_quantity_unit === 'ml' : /\d\s*(ml|cl|l)\b/i.test(p.serving_size || p.quantity || '')); };
function offFood(p) {
  const n = offNums(p); let k = parseFloat(n['energy-kcal_100g']); if (!k && n.energy_100g) k = n.energy_100g / 4.184;
  const name = offName(p); if (!name || !(k >= 0) || !isFinite(k)) return null;
  const pk = Math.round(+p.product_quantity || 0), x = { n: name, por: p.serving_size ? '1 serving ' + p.serving_size : '', kcal: Math.round(k), p: r1(+n.proteins_100g || 0), c: r1(+n.carbohydrates_100g || 0), f: r1(+n.fat_100g || 0), per100: true, sv: Math.round(+p.serving_quantity || 0) || 0 };
  if (offMl(p)) x.ml = true; if (pk > 0 && pk <= 3000) x.pk = pk;
  return x;
}
function fResDraw() { const el = $('#fa-res'); if (el && S.sheet === 'fadd') el.innerHTML = fResultsHTML(); else if (S.sheet === 'fadd') renderSheet(); }

/* ---------- editing an entry ---------- */
function fEdit(id) {
  const d = foodDay(), e = ((S.fdays[d] || {}).e || {})[id]; if (!e) return;
  S.fed = { d, id, m: e.m || 's', q: e.g ? e.g : e.q || 1, g: !!e.g };
  openSheet('fedit');
}
function feditHTML() {
  const E = S.fed, e = E && ((S.fdays[E.d] || {}).e || {})[E.id]; if (!e) return '';
  const base = e.g ? e.kcal / e.g : e.kcal / (e.q || 1), now = Math.round(base * E.q);
  return `<div class="sh-h"><h2 id="shTitle" translate="no">${esc(e.n)}</h2>${xBtn}</div>` +
    `<div class="seg fa-meal" role="group" aria-label="Meal">${MEALS.map(([k, l]) => `<button data-act="fe-meal" data-v="${k}" aria-pressed="${E.m === k}">${l}</button>`).join('')}</div>` +
    `<div class="fld"><label for="fe-q">${E.g ? (e.ml ? T2('Millilitres', 'Миллилитры') : 'Grams') : 'Portions'} <span class="muted">${esc(E.g ? '' : e.por || '')}</span></label><div class="amt-in"><input id="fe-q" class="tin" inputmode="decimal" value="${esc(String(E.q))}"><span>${E.g ? scU(e) : '×'}</span></div></div>` +
    `<div class="fa-sum"><b class="num" id="fe-kc">${kc(now)}</b><span>kcal</span></div>` +
    `<div class="sh-f"><button class="btn del" data-act="fe-del">Remove</button><span class="sp"></span><button class="btn pri" data-act="fe-save">Save</button></div>`;
}
function feSave() {
  const E = S.fed, e = E && ((S.fdays[E.d] || {}).e || {})[E.id]; if (!e) return;
  const q = +E.q; if (!(q > 0)) { toast(E.g ? (e.ml ? T2('Type how many ml', 'Введи, сколько мл') : 'Type how many grams') : 'Type how many portions'); return; }
  const was = e.g || e.q || 1, f = q / was;
  const n = Object.assign({}, e, { m: E.m, kcal: Math.round(e.kcal * f), p: r1((e.p || 0) * f), c: r1((e.c || 0) * f), f: r1((e.f || 0) * f) });
  if (E.g) n.g = q; else n.q = q;
  saveDay(E.d, { e: { [E.id]: n } }); closeSheet(); toast('Saved');
}

/* ---------- goals: Mifflin-St Jeor (the formula most apps use) ---------- */
const ACTS = [[1.2, 'Mostly sitting', 'Lectures, desk, little walking'], [1.375, 'Lightly active', 'Walking around campus, exercise 1–3 days a week'], [1.55, 'Active', 'Exercise 3–5 days a week'], [1.725, 'Very active', 'Hard exercise most days, or an on-your-feet job']];
const AIMS = [['lose', 'Lose weight', -500], ['keep', 'Stay the same', 0], ['gain', 'Gain weight', 300]];
function fgOpen(mode) {
  const G = fGoal(), c = G.calc || {};
  S.fg = { mode, sex: c.sex || '', age: c.age || '', h: c.h || '', w: c.w || '', act: c.act || 1.375, aim: c.aim || 'keep', kcal: G.kcal ? String(G.kcal) : '', glasses: G.glasses, glass: G.glass };
  openSheet('fgoal');
}
function fgCalc() {
  const F = S.fg, age = +F.age, h = +F.h, w = +F.w;
  if (!F.sex || !(age >= 14 && age <= 100) || !(h >= 120 && h <= 230) || !(w >= 30 && w <= 300)) return null;
  const bmr = 10 * w + 6.25 * h - 5 * age + (F.sex === 'm' ? 5 : -161), keep = bmr * F.act, aim = AIMS.find(a => a[0] === F.aim) || AIMS[1];
  const floor = F.sex === 'm' ? 1500 : 1200, kcal = Math.max(aim[2] < 0 ? floor : 0, Math.round((keep + aim[2]) / 10) * 10);
  return { bmr: Math.round(bmr), keep: Math.round(keep / 10) * 10, kcal };
}
function fgoalHTML() {
  const F = S.fg; if (!F) return '';
  let h = `<div class="sh-h"><h2 id="shTitle">Daily goals</h2>${xBtn}</div><div class="seg" role="group" aria-label="How to set it"><button data-act="fg-mode" data-v="calc" aria-pressed="${F.mode === 'calc'}">Work it out</button><button data-act="fg-mode" data-v="manual" aria-pressed="${F.mode === 'manual'}">Type a number</button></div>`;
  if (F.mode === 'calc') {
    const R = fgCalc();
    h += `<div class="fld"><span class="lb">Sex <span class="muted">The formula differs slightly</span></span><div class="seg"><button data-act="fg-sex" data-v="f" aria-pressed="${F.sex === 'f'}">Female</button><button data-act="fg-sex" data-v="m" aria-pressed="${F.sex === 'm'}">Male</button></div></div>` +
      `<div class="fg-3"><div class="fld"><label for="fg-age">Age</label><input id="fg-age" class="tin tsm" inputmode="numeric" value="${esc(String(F.age))}" placeholder="20"></div>` +
      `<div class="fld"><label for="fg-h">Height</label><div class="amt-in sm"><input id="fg-h" class="tin tsm" inputmode="numeric" value="${esc(String(F.h))}" placeholder="170"><span>cm</span></div></div>` +
      `<div class="fld"><label for="fg-w">Weight</label><div class="amt-in sm"><input id="fg-w" class="tin tsm" inputmode="decimal" value="${esc(String(F.w))}" placeholder="65"><span>kg</span></div></div></div>` +
      `<div class="fld"><span class="lb">How active are you?</span><div class="fg-acts">${ACTS.map(([v, l, s]) => `<button class="fg-act" data-act="fg-act" data-v="${v}" aria-pressed="${+F.act === v}"><b>${l}</b><small>${s}</small></button>`).join('')}</div></div>` +
      `<div class="fld"><span class="lb">Your aim</span><div class="seg">${AIMS.map(([k, l]) => `<button data-act="fg-aim" data-v="${k}" aria-pressed="${F.aim === k}">${l}</button>`).join('')}</div></div>` +
      `<div class="fg-res" id="fg-res">${fgResHTML(R)}</div>`;
  } else h += `<div class="fld"><label for="fg-k">Calories a day</label><div class="amt-in"><input id="fg-k" class="tin" inputmode="numeric" value="${esc(F.kcal)}" placeholder="2000"><span>kcal</span></div><p class="hint2">The NHS guide is about 2,000 kcal a day for women and 2,500 for men, but it depends on your size and how active you are.</p></div>`;
  h += `<div class="fld"><span class="lb">Water</span><div class="fg-w"><label class="fg-wl">Glasses a day<select id="fg-gl" class="tin tsm">${[4, 5, 6, 7, 8, 9, 10, 12].map(n => `<option value="${n}"${+F.glasses === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` +
    `<label class="fg-wl">Glass size<select id="fg-gs" class="tin tsm">${[200, 250, 300, 330, 500].map(n => `<option value="${n}"${+F.glass === n ? ' selected' : ''}>${n} ml</option>`).join('')}</select></label></div><p class="hint2">The NHS suggests 6 to 8 glasses of fluid a day, more when it’s hot or you’re exercising.</p></div>`;
  return h + '<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="fg-save">Save</button></div>';
}
function fgResHTML(R) {
  if (!R) return '<p class="note-s">Fill in the boxes above to see your number.</p>';
  const F = S.fg, aim = F.aim;
  return `<b class="num">${kc(R.kcal)}</b><span>kcal a day</span><small>${T2(`Your body uses about ${kc(R.keep)} kcal a day${aim === 'lose' ? '. About 500 less a day is roughly 0.5 kg a week, the pace the NHS suggests.' : aim === 'gain' ? ', so this adds about 300 a day for slow, steady gain.' : '.'}`,
    `Твоё тело тратит около ${kc(R.keep)} ккал в день${aim === 'lose' ? '. На 500 меньше в день — это примерно 0,5 кг в неделю, такой темп советует NHS.' : aim === 'gain' ? ', здесь добавлено около 300 в день для медленного, ровного набора.' : '.'}`)}</small>`;
}
function fgSave() {
  const F = S.fg; let kcal, calc = null;
  if (F.mode === 'calc') { const R = fgCalc(); if (!R) { toast('Fill in sex, age, height and weight'); return; } kcal = R.kcal; calc = { sex: F.sex, age: +F.age, h: +F.h, w: +F.w, act: +F.act, aim: F.aim }; }
  else { kcal = Math.round(+String(F.kcal).replace(/[^\d.]/g, '')); if (!(kcal >= 800 && kcal <= 6000)) { toast('Type a daily number between 800 and 6,000'); return; } }
  saveFood({ goal: { kcal, glasses: +F.glasses || 8, glass: +F.glass || 250, calc } });
  closeSheet(); toast(T2('Goal saved: ' + kc(kcal) + ' kcal a day', 'Цель сохранена: ' + kc(kcal) + ' ккал в день'));
}

/* ---------- sheets, taps and typing ---------- */
function foodSheet(k) {
  if (k === 'fadd') return faddHTML();
  if (k === 'fedit') return feditHTML();
  if (k === 'fgoal') return fgoalHTML();
  return null;
}
function foodAct(act, b, v) {
  const A = S.fadd, td = todayStr();
  switch (act) {
    case 'fd-nav': { const d = V.addDays(foodDay(), +v); S.fday = d > td ? td : d; render(); break; }
    case 'f-add': foodAdd(v); break;
    case 'f-edit': fEdit(v); break;
    case 'fw': { const G = fGoal(), d = foodDay(), n = Math.floor(fWater(d) / G.glass), i = +v; saveDay(d, { w: (i === n ? i - 1 : i) * G.glass }); haptic('light'); break; }
    case 'fw-plus': { const G = fGoal(), d = foodDay(); saveDay(d, { w: fWater(d) + G.glass }); haptic('light'); if (Math.floor((fWater(d)) / G.glass) === G.glasses) { const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top, COLORS.sky, true); toast('Water goal reached'); } break; }
    case 'fw-minus': { const G = fGoal(), d = foodDay(); saveDay(d, { w: Math.max(0, fWater(d) - G.glass) }); break; }
    case 'fa-meal': if (A) { A.m = v; renderSheet(); } break;
    case 'fa-pick': if (A) { A.pick = JSON.parse(b.dataset.x); A.mult = A.pick.per100 ? (A.pick.sv || 100) / 100 : 1; renderSheet(); } break;
    case 'fa-quick': if (A) { const x = JSON.parse(b.dataset.x); fAdded(x, x.per100 ? (x.sv || 100) / 100 : 1); closeSheet(); } break;
    case 'fa-mult': if (A) { A.mult = +v; renderSheet(); } break;
    case 'fa-g': if (A) { A.mult = +v / 100; renderSheet(); } break;
    case 'fa-add': if (A && A.pick) { if (!(A.mult > 0)) { toast('Type how much you had'); return true; } fAdded(A.pick, A.mult); closeSheet(); } break;
    case 'fa-back': if (A && (A.pick || !scBack())) { A.pick = null; A.quick = false; renderSheet(); } break;
    case 'fa-quickform': if (A) { A.quick = true; A.qn = A.q; renderSheet(); setTimeout(() => { const el = $('#fq-k'); if (el) el.focus(); }, 60); } break;
    case 'fq-save': if (A) {
      const k = Math.round(+String(A.qk).replace(/[^\d.]/g, '')); if (!(k > 0 && k < 10000)) { toast('Type the calories, like 450'); return true; }
      const num = s => r1(+String(s).replace(/[^\d.]/g, '') || 0);
      fAdded({ n: cap(A.qn.trim()) || T2('Quick add', 'Быстрое добавление'), por: '', kcal: k, p: num(A.qp), c: num(A.qc), f: num(A.qf) }, 1); closeSheet();
    } break;
    case 'fa-web': fWeb(); break;
    case 'fa-local': if (A) { A.web = null; fResDraw(); } break;
    case 'fe-meal': if (S.fed) { S.fed.m = v; renderSheet(); } break;
    case 'fe-save': feSave(); break;
    case 'fe-del': if (S.fed) { const E = S.fed; closeSheet(); dropEntry(E.d, E.id); } break;
    case 'fg-open': fgOpen(v); break;
    case 'fg-mode': if (S.fg) { S.fg.mode = v; renderSheet(); } break;
    case 'fg-sex': if (S.fg) { S.fg.sex = v; renderSheet(); } break;
    case 'fg-act': if (S.fg) { S.fg.act = +v; renderSheet(); } break;
    case 'fg-aim': if (S.fg) { S.fg.aim = v; renderSheet(); } break;
    case 'fg-save': fgSave(); break;
    default: return scAct(act, v);
  }
  return true;
}
function foodInput(e) {
  const t = e.target, A = S.fadd;
  if (scInput(t)) return true;
  if (t.id === 'fa-q' && A) { A.q = t.value; if (A.web && A.web.q !== t.value.trim()) A.web = null; fResDraw(); return true; }
  if (t.id === 'fa-g' && A) { A.mult = (+t.value.replace(',', '.') || 0) / 100; fPickSum(); return true; }
  if (t.id === 'fa-mx' && A) { const m = +t.value.replace(',', '.'); if (m > 0) { A.mult = m; fPickSum(); document.querySelectorAll('.fa-mult .chip').forEach(c => c.setAttribute('aria-pressed', 'false')); } return true; }
  if (A && /^fq-[nkpcf]$/.test(t.id)) { A['q' + t.id.slice(3)] = t.value; return true; }
  if (t.id === 'fe-q' && S.fed) {
    S.fed.q = +t.value.replace(',', '.') || 0; const E = S.fed, en = ((S.fdays[E.d] || {}).e || {})[E.id], k = $('#fe-kc');
    if (en && k) k.textContent = kc((en.g ? en.kcal / en.g : en.kcal / (en.q || 1)) * E.q); return true;
  }
  if (S.fg && ['fg-age', 'fg-h', 'fg-w', 'fg-k'].includes(t.id)) {
    S.fg[{ 'fg-age': 'age', 'fg-h': 'h', 'fg-w': 'w', 'fg-k': 'kcal' }[t.id]] = t.value.replace(',', '.');
    const r = $('#fg-res'); if (r) r.innerHTML = fgResHTML(fgCalc()); return true;
  }
  return false;
}
function foodChange(e) {
  const t = e.target;
  if (S.fg && (t.id === 'fg-gl' || t.id === 'fg-gs')) { S.fg[t.id === 'fg-gl' ? 'glasses' : 'glass'] = +t.value; return true; }
  return false;
}
function foodBack() {
  if (S.sheet === 'fadd' && S.fadd && !S.fadd.pick && S.fadd.sc && scBack()) return true;
  if (S.sheet === 'fadd' && S.fadd && (S.fadd.pick || S.fadd.quick || S.fadd.web)) { if (S.fadd.web && !S.fadd.pick && !S.fadd.quick) S.fadd.web = null; S.fadd.pick = null; S.fadd.quick = false; renderSheet(); return true; }
  return false;
}
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  const t = e.target;
  if (t.id === 'fa-q' && S.fadd && t.value.trim()) { e.preventDefault(); e.stopPropagation(); const first = document.querySelector('#fa-res .fa-t'); if (first && !S.fadd.web) first.click(); else fWeb(); }
  else if (/^sl-/.test(t.id) && S.fadd) { e.preventDefault(); e.stopPropagation(); scSave(); }
  else if (/^fq-/.test(t.id) && S.fadd) { e.preventDefault(); e.stopPropagation(); foodAct('fq-save'); }
  else if (t.id === 'fa-g' || t.id === 'fa-mx') { e.preventDefault(); e.stopPropagation(); foodAct('fa-add'); }
  else if (t.id === 'fe-q') { e.preventDefault(); e.stopPropagation(); feSave(); }
}, true);
