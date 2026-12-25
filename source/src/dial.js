/* =====================================================================================================
   THE DAY DIAL (December 2026): your whole day on one 24-hour ring, and a bedside clock at night.
   Midnight is at the bottom, noon at the top, and the day runs clockwise. It replaced the Day Arc on Home and Sleep.
   - Outer line: daylight, from real sunrise to sunset in your town. The sun (or the moon, once it has set) sits on it
     at the time it is now, with your alarms, and today's tasks and events as small marks just inside.
   - The band: your sleep (from Sleep times), the wind-down hour before it, and your last coffee. A thin line inside it
     is the sleep you logged last night.
   - Inside: the energy forecast from delight.js, lower when you owe sleep.
   - Where it can be dragged (its own sheet, and the Sleep tab), the moon moves lights out, the sun moves getting up
     and the grip between them moves both. Letting go saves it, with Undo. Alarms are never changed.
   - Sunrise and sunset are worked out here (Meeus's short formulas, right to about a minute), so it works
     offline and nothing about where you are leaves Dingus. The town comes from the time zone until you pick one.
   - Nothing is drawn while Dingus is off screen: arcTick and nightTick run from beat() and tick() in app.js.
   ===================================================================================================== */

/* ---------- where you are, and the sun there ---------- */
// town|in Russian|latitude|longitude; the first in each time zone is used until you choose
const TOWNS = {
  'Europe/London': 'London|Лондон|51.51|-0.13;Aberdeen|Абердин|57.15|-2.1;Bath|Бат|51.38|-2.36;Belfast|Белфаст|54.6|-5.93;Birmingham|Бирмингем|52.48|-1.9;Bradford|Брэдфорд|53.79|-1.75;Brighton|Брайтон|50.82|-0.14;Bristol|Бристоль|51.45|-2.59;Cambridge|Кембридж|52.21|0.12;Canterbury|Кентербери|51.28|1.08;Cardiff|Кардифф|51.48|-3.18;Coventry|Ковентри|52.41|-1.51;Derby|Дерби|52.92|-1.47;Dundee|Данди|56.46|-2.97;Durham|Дарем|54.78|-1.57;Edinburgh|Эдинбург|55.95|-3.19;Exeter|Эксетер|50.72|-3.53;Glasgow|Глазго|55.86|-4.25;Hull|Халл|53.74|-0.33;Inverness|Инвернесс|57.48|-4.22;Lancaster|Ланкастер|54.05|-2.8;Leeds|Лидс|53.8|-1.55;Leicester|Лестер|52.64|-1.13;Lincoln|Линкольн|53.23|-0.54;Liverpool|Ливерпуль|53.41|-2.98;Luton|Лутон|51.88|-0.42;Manchester|Манчестер|53.48|-2.24;Milton Keynes|Милтон-Кинс|52.04|-0.76;Newcastle|Ньюкасл|54.98|-1.61;Northampton|Нортгемптон|52.24|-0.9;Norwich|Норидж|52.63|1.3;Nottingham|Ноттингем|52.95|-1.15;Oxford|Оксфорд|51.75|-1.26;Peterborough|Питерборо|52.57|-0.24;Plymouth|Плимут|50.38|-4.14;Portsmouth|Портсмут|50.8|-1.09;Preston|Престон|53.76|-2.7;Reading|Рединг|51.45|-0.97;Sheffield|Шеффилд|53.38|-1.47;Southampton|Саутгемптон|50.9|-1.4;Stoke-on-Trent|Сток-он-Трент|53|-2.18;Sunderland|Сандерленд|54.91|-1.38;Swansea|Суонси|51.62|-3.94;Swindon|Суиндон|51.56|-1.78;Wolverhampton|Вулвергемптон|52.59|-2.13;York|Йорк|53.96|-1.08',
  'Europe/Dublin': 'Dublin|Дублин|53.35|-6.26;Cork|Корк|51.9|-8.47;Galway|Голуэй|53.27|-9.05;Limerick|Лимерик|52.66|-8.63',
  'Europe/Lisbon': 'Lisbon|Лиссабон|38.72|-9.14;Faro|Фару|37.02|-7.93;Porto|Порту|41.15|-8.61',
  'Atlantic/Canary': 'Las Palmas|Лас-Пальмас|28.12|-15.43;Santa Cruz de Tenerife|Санта-Крус-де-Тенерифе|28.46|-16.25', 'Atlantic/Reykjavik': 'Reykjavik|Рейкьявик|64.15|-21.94',
  'Europe/Paris': 'Paris|Париж|48.86|2.35;Bordeaux|Бордо|44.84|-0.58;Lille|Лилль|50.63|3.06;Lyon|Лион|45.76|4.84;Marseille|Марсель|43.3|5.37;Nice|Ницца|43.7|7.27;Strasbourg|Страсбург|48.57|7.75;Toulouse|Тулуза|43.6|1.44',
  'Europe/Madrid': 'Madrid|Мадрид|40.42|-3.7;Alicante|Аликанте|38.35|-0.48;Barcelona|Барселона|41.39|2.17;Malaga|Малага|36.72|-4.42;Palma|Пальма|39.57|2.65;Seville|Севилья|37.39|-5.98;Valencia|Валенсия|39.47|-0.38',
  'Europe/Berlin': 'Berlin|Берлин|52.52|13.41;Cologne|Кёльн|50.94|6.96;Frankfurt|Франкфурт|50.11|8.68;Hamburg|Гамбург|53.55|9.99;Munich|Мюнхен|48.14|11.58;Stuttgart|Штутгарт|48.78|9.18',
  'Europe/Rome': 'Rome|Рим|41.9|12.5;Bologna|Болонья|44.49|11.34;Milan|Милан|45.46|9.19;Naples|Неаполь|40.85|14.27;Palermo|Палермо|38.12|13.36;Turin|Турин|45.07|7.69;Venice|Венеция|45.44|12.32',
  'Europe/Amsterdam': 'Amsterdam|Амстердам|52.37|4.9', 'Europe/Brussels': 'Brussels|Брюссель|50.85|4.35', 'Europe/Luxembourg': 'Luxembourg|Люксембург|49.61|6.13', 'Europe/Zurich': 'Zurich|Цюрих|47.38|8.54;Geneva|Женева|46.2|6.15',
  'Europe/Vienna': 'Vienna|Вена|48.21|16.37;Salzburg|Зальцбург|47.81|13.04', 'Europe/Prague': 'Prague|Прага|50.08|14.44;Brno|Брно|49.2|16.61', 'Europe/Bratislava': 'Bratislava|Братислава|48.15|17.11', 'Europe/Budapest': 'Budapest|Будапешт|47.5|19.04',
  'Europe/Warsaw': 'Warsaw|Варшава|52.23|21.01;Gdansk|Гданьск|54.35|18.65;Krakow|Краков|50.06|19.94;Wroclaw|Вроцлав|51.11|17.04', 'Europe/Copenhagen': 'Copenhagen|Копенгаген|55.68|12.57', 'Europe/Oslo': 'Oslo|Осло|59.91|10.75;Bergen|Берген|60.39|5.32;Tromso|Тромсё|69.65|18.96',
  'Europe/Stockholm': 'Stockholm|Стокгольм|59.33|18.07;Gothenburg|Гётеборг|57.71|11.97;Malmo|Мальмё|55.6|13', 'Europe/Helsinki': 'Helsinki|Хельсинки|60.17|24.94', 'Europe/Tallinn': 'Tallinn|Таллин|59.44|24.75', 'Europe/Riga': 'Riga|Рига|56.95|24.11', 'Europe/Vilnius': 'Vilnius|Вильнюс|54.69|25.28',
  'Europe/Belgrade': 'Belgrade|Белград|44.79|20.45', 'Europe/Zagreb': 'Zagreb|Загреб|45.81|15.98;Split|Сплит|43.51|16.44', 'Europe/Ljubljana': 'Ljubljana|Любляна|46.06|14.51', 'Europe/Podgorica': 'Podgorica|Подгорица|42.44|19.26', 'Europe/Athens': 'Athens|Афины|37.98|23.73;Heraklion|Ираклион|35.34|25.14;Thessaloniki|Салоники|40.64|22.94',
  'Europe/Sofia': 'Sofia|София|42.7|23.32;Varna|Варна|43.21|27.91', 'Europe/Bucharest': 'Bucharest|Бухарест|44.43|26.1', 'Europe/Chisinau': 'Chisinau|Кишинёв|47.01|28.86', 'Europe/Kiev': 'Kyiv|Киев|50.45|30.52;Dnipro|Днепр|48.46|35.05;Kharkiv|Харьков|49.99|36.23;Lviv|Львов|49.84|24.03;Odesa|Одесса|46.48|30.73',
  'Europe/Minsk': 'Minsk|Минск|53.9|27.56;Brest|Брест|52.1|23.7;Gomel|Гомель|52.44|30.98;Grodno|Гродно|53.68|23.83;Vitebsk|Витебск|55.18|30.2', 'Europe/Malta': 'Valletta|Валлетта|35.9|14.51', 'Asia/Nicosia': 'Nicosia|Никосия|35.17|33.36;Limassol|Лимасол|34.68|33.04',
  'Europe/Istanbul': 'Istanbul|Стамбул|41.01|28.98;Ankara|Анкара|39.93|32.86;Antalya|Анталья|36.9|30.71;Izmir|Измир|38.42|27.14', 'Europe/Kaliningrad': 'Kaliningrad|Калининград|54.71|20.51',
  'Europe/Moscow': 'Moscow|Москва|55.75|37.62;Arkhangelsk|Архангельск|64.54|40.54;Kazan|Казань|55.79|49.12;Krasnodar|Краснодар|45.04|38.98;Murmansk|Мурманск|68.97|33.08;Nizhny Novgorod|Нижний Новгород|56.33|44;Rostov-on-Don|Ростов-на-Дону|47.24|39.71;Saint Petersburg|Санкт-Петербург|59.94|30.31;Sochi|Сочи|43.6|39.73;Voronezh|Воронеж|51.67|39.2;Yaroslavl|Ярославль|57.63|39.87',
  'Europe/Samara': 'Samara|Самара|53.2|50.15', 'Europe/Saratov': 'Saratov|Саратов|51.53|46.03', 'Europe/Volgograd': 'Volgograd|Волгоград|48.71|44.51', 'Asia/Yekaterinburg': 'Yekaterinburg|Екатеринбург|56.84|60.61;Chelyabinsk|Челябинск|55.16|61.4;Perm|Пермь|58.01|56.25;Tyumen|Тюмень|57.15|65.53;Ufa|Уфа|54.74|55.97',
  'Asia/Omsk': 'Omsk|Омск|54.99|73.37', 'Asia/Novosibirsk': 'Novosibirsk|Новосибирск|55.03|82.92', 'Asia/Krasnoyarsk': 'Krasnoyarsk|Красноярск|56.01|92.87', 'Asia/Irkutsk': 'Irkutsk|Иркутск|52.29|104.28', 'Asia/Yakutsk': 'Yakutsk|Якутск|62.03|129.73', 'Asia/Vladivostok': 'Vladivostok|Владивосток|43.12|131.89;Khabarovsk|Хабаровск|48.48|135.07',
  'Asia/Tbilisi': 'Tbilisi|Тбилиси|41.72|44.79;Batumi|Батуми|41.65|41.64', 'Asia/Yerevan': 'Yerevan|Ереван|40.18|44.51', 'Asia/Baku': 'Baku|Баку|40.41|49.87', 'Asia/Almaty': 'Almaty|Алматы|43.24|76.95;Astana|Астана|51.17|71.45', 'Asia/Tashkent': 'Tashkent|Ташкент|41.3|69.24', 'Asia/Bishkek': 'Bishkek|Бишкек|42.87|74.59',
  'Asia/Jerusalem': 'Jerusalem|Иерусалим|31.77|35.21;Haifa|Хайфа|32.79|34.99;Tel Aviv|Тель-Авив|32.09|34.78', 'Asia/Dubai': 'Dubai|Дубай|25.2|55.27;Abu Dhabi|Абу-Даби|24.45|54.38', 'Asia/Calcutta': 'Delhi|Дели|28.61|77.21;Bengaluru|Бангалор|12.97|77.59;Goa|Гоа|15.49|73.83;Mumbai|Мумбаи|19.08|72.88',
  'Asia/Bangkok': 'Bangkok|Бангкок|13.76|100.5;Phuket|Пхукет|7.88|98.39', 'Asia/Saigon': 'Ho Chi Minh City|Хошимин|10.82|106.63;Hanoi|Ханой|21.03|105.85', 'Asia/Singapore': 'Singapore|Сингапур|1.35|103.82', 'Asia/Hong_Kong': 'Hong Kong|Гонконг|22.32|114.17', 'Asia/Shanghai': 'Beijing|Пекин|39.9|116.41;Shanghai|Шанхай|31.23|121.47',
  'Asia/Makassar': 'Bali|Бали|-8.65|115.22', 'Asia/Seoul': 'Seoul|Сеул|37.57|126.98', 'Asia/Tokyo': 'Tokyo|Токио|35.68|139.69;Osaka|Осака|34.69|135.5', 'Australia/Melbourne': 'Melbourne|Мельбурн|-37.81|144.96', 'Australia/Sydney': 'Sydney|Сидней|-33.87|151.21', 'Australia/Brisbane': 'Brisbane|Брисбен|-27.47|153.03', 'Australia/Perth': 'Perth|Перт|-31.95|115.86',
  'Pacific/Auckland': 'Auckland|Окленд|-36.85|174.76', 'Africa/Cairo': 'Cairo|Каир|30.04|31.24', 'Africa/Casablanca': 'Marrakesh|Марракеш|31.63|-7.99', 'Africa/Johannesburg': 'Johannesburg|Йоханнесбург|-26.2|28.05;Cape Town|Кейптаун|-33.92|18.42',
  'America/New_York': 'New York|Нью-Йорк|40.71|-74.01;Boston|Бостон|42.36|-71.06;Miami|Майами|25.76|-80.19;Washington|Вашингтон|38.91|-77.04', 'America/Toronto': 'Toronto|Торонто|43.65|-79.38;Montreal|Монреаль|45.5|-73.57', 'America/Chicago': 'Chicago|Чикаго|41.88|-87.63;Austin|Остин|30.27|-97.74', 'America/Denver': 'Denver|Денвер|39.74|-104.99',
  'America/Los_Angeles': 'Los Angeles|Лос-Анджелес|34.05|-118.24;San Francisco|Сан-Франциско|37.77|-122.42;Seattle|Сиэтл|47.61|-122.33', 'America/Vancouver': 'Vancouver|Ванкувер|49.28|-123.12', 'America/Mexico_City': 'Mexico City|Мехико|19.43|-99.13', 'America/Sao_Paulo': 'Sao Paulo|Сан-Паулу|-23.55|-46.63', 'America/Buenos_Aires': 'Buenos Aires|Буэнос-Айрес|-34.6|-58.38',
};
const TZOLD = { 'Europe/Kyiv': 'Europe/Kiev', 'Asia/Kolkata': 'Asia/Calcutta', 'Asia/Ho_Chi_Minh': 'Asia/Saigon', 'America/Argentina/Buenos_Aires': 'America/Buenos_Aires', 'Asia/Famagusta': 'Asia/Nicosia', 'Europe/Belfast': 'Europe/London' };
function townsHere() { // read each time: the time zone changes when you travel, and the town goes with it
  let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (_) {}
  return (TOWNS[TZOLD[z] || z] || '').split(';').filter(Boolean).map(x => { const [n, ru, la, lo] = x.split('|'); return { n, ru, la: +la, lo: +lo }; });
}
function town() { const L = townsHere(), t = SLP().town; return L.find(x => x.n === t) || L[0] || null; }
/* Sunrise, sunset and the ends of twilight on a day, in minutes after midnight on this device's clock.
   up: the sun never sets that day; down: it never rises (Tromsø in winter). */
function sunTimes(ds, la, lo) {
  const R = Math.PI / 180, DAY = 864e5, Y2K = Date.UTC(2000, 0, 1, 12), n = Math.round((V.toDate(ds).getTime() - Y2K) / DAY + lo / 360); // days since 1 January 2000, counted at noon there
  const sun = j => { // how far north the sun stands, and how early or late it is against the clock
    const M = (357.5291 + .98560028 * j) * R, L = M + (1.9148 * Math.sin(M) + .02 * Math.sin(2 * M) + .0003 * Math.sin(3 * M) + 282.9372 + .0000471 * j) * R;
    return { dec: Math.asin(Math.sin(L) * Math.sin(23.4397 * R)), eq: .0053 * Math.sin(M) - .0069 * Math.sin(2 * L) };
  };
  const noon = j => n - lo / 360 + sun(j).eq, mid = noon(n), at = j => { const d = new Date(Y2K + j * DAY); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
  const turn = (alt, j) => { const d = sun(j).dec; return (Math.sin(alt * R) - Math.sin(la * R) * Math.sin(d)) / (Math.cos(la * R) * Math.cos(d)); };
  const edge = (alt, side) => { let j = mid; for (let i = 0; i < 3; i++) { const c = turn(alt, j); if (Math.abs(c) > 1) return null; j = noon(j) + side * Math.acos(c) / R / 360; } return at(j); };
  const rise = edge(-.833, -1), set = edge(-.833, 1), dawn = edge(-6, -1), dusk = edge(-6, 1), ok = rise != null && set != null, tw = ok && dawn != null && dusk != null, c = turn(-.833, mid);
  return { noon: at(mid), rise: ok ? rise : null, set: ok ? set : null, dawn: tw ? dawn : null, dusk: tw ? dusk : null, up: !ok && c < 0, down: !ok && c >= 0 };
}
let SUNC = {};
function sunToday() {
  const p = town(); if (!p) return null;
  const k = todayStr() + p.n + new Date().getTimezoneOffset(); if (SUNC.k !== k) SUNC = { k, v: sunTimes(todayStr(), p.la, p.lo) };
  return SUNC.v;
}
const within = (m, a, b) => { const n = x => ((x % 1440) + 1440) % 1440; return n(m - a) < n(b - a); };
const sunUp = (n, sun) => !sun ? skyOf(n) !== 'night' : sun.up || (!sun.down && within(n, sun.rise, sun.set));
function dialSky(n, sun) { // the card's colour follows the real sun where you are
  if (!sun || sun.up || sun.down) return skyOf(n);
  if (within(n, sun.dawn ?? sun.rise - 40, sun.rise + 60)) return 'dawn';
  if (within(n, sun.set - 60, sun.dusk ?? sun.set + 40)) return 'dusk';
  return within(n, sun.rise, sun.set) ? 'day' : 'night';
}

/* ---------- what goes on it ---------- */
function dialDay(plan) { // plan: { wake, need } while a handle is being dragged
  const t = sleepTimes(plan ? Object.assign(SLP(), plan) : SLP()), E = energyDay(t), now = Date.now(), td = todayStr(), ln = ((S.sleep && S.sleep.nights) || {})[td];
  const alarms = alarmList().filter(a => a.on).map(a => nextRing(a)).filter(at => at && at - now < 864e5).sort((a, b) => a - b).map(at => ({ at, m: V.toMin(hhmm(at)) }));
  const marks = itemsOn(td).filter(o => o.start).map(o => ({ m: V.toMin(o.start), c: look(o.t).c, done: o.done }))
    .concat(extOn(td).filter(e => !e.all).map(e => ({ m: e.s, c: 'var(--mut)', done: false })));
  return { t, E, sun: sunToday(), n: nowMin(), alarms, marks, caf: V.toMin(cafTime()), last: ln && ln.bed && ln.wake ? [V.toMin(hhmm(ln.bed)), V.toMin(hhmm(ln.wake))] : null };
}
const dialAsleep = D => within(D.n, D.t.lo, D.t.w);
function dialNext(D) { // the line in the middle: the next thing that matters
  const left = m => hm(((m - D.n) % 1440 + 1440) % 1440), a = D.alarms[0];
  if (dialAsleep(D)) return a && (a.at - Date.now()) < 14 * 3600e3 ? [T2('Alarm in', 'Будильник через'), left(a.m)] : [T2('Get up in', 'Подъём через'), left(D.t.w)];
  if (within(D.n, D.t.wd, D.t.lo)) return [T2('Lights out in', 'Отбой через'), left(D.t.lo)];
  return [T2('Wind down in', 'Готовиться ко сну через'), left(D.t.wd)];
}
function dialSays(D) { // for a screen reader
  const s = D.sun, L = [T2('24-hour dial', 'Циферблат на 24 часа'), T2('sleep ', 'сон ') + V.fromMin(D.t.lo) + '–' + D.wake];
  if (s && s.rise != null) L.push(T2('daylight ', 'светло ') + mClock(Math.round(s.rise)) + '–' + mClock(Math.round(s.set)));
  if (D.alarms[0]) L.push(T2('next alarm ', 'будильник ') + V.fromMin(D.alarms[0].m));
  return L.join(', ');
}

/* ---------- drawing it ---------- */
const DL = { C: 160, SUN: 148, MK: 138, BAND: 121, BW: 22, LAST: 106, E0: 66, E1: 32 };
const dlPt = (m, r) => { const a = (m / 1440 * 360 + 90) * Math.PI / 180; return [DL.C + r * Math.cos(a), DL.C + r * Math.sin(a)]; };
const dlXY = (m, r) => dlPt(m, r).map(x => x.toFixed(1)).join(' ');
const dlLen = (a, b) => (((b - a) % 1440) + 1440) % 1440;
const dlArc = (a, b, r) => `M${dlXY(a, r)}A${r} ${r} 0 ${dlLen(a, b) > 720 ? 1 : 0} 1 ${dlXY(b, r)}`;
const dlCap = (a, b, r, w) => { const c = w / 2 / r / Math.PI * 720; return dlLen(a, b) > 2 * c + 1 ? dlArc(a + c, b - c, r) : `M${dlXY((a + dlLen(a, b) / 2), r)}h.01`; }; // round ends that finish exactly on the time
const DGL = { bell: 'M-3.6 2.4h7.2M-2.8 2.2V-.6a2.8 2.8 0 0 1 5.6 0v2.8M-.8 4.2h1.6', cup: 'M-3.6-1.6h5.6v2.6a2.4 2.4 0 0 1-2.4 2.4h-.8a2.4 2.4 0 0 1-2.4-2.4zM2-.8h.8a1.2 1.2 0 0 1 0 2.6H2M-1.8-4.6v1M.4-4.6v1',
  moon: 'M4.4 1.3A4.6 4.6 0 0 1-1.3-4.4a4.6 4.6 0 1 0 5.7 5.7z' };
const dlDot = (m, r, size, cls, g) => { const [x, y] = dlPt(m, r); return `<g class="${cls}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="${size}"/><path d="${DGL[g]}"/></g>`; };
function dialSVG(D, o = {}) {
  const { t, E, sun } = D, id = o.id || 'h', slept = dlLen(t.lo, t.w), mid = t.lo + slept / 2, asleep = dialAsleep(D), watch = !o.night && svOn(); // Paper savanna gives it a watch's face (savanna.js)
  let h = `<svg class="dl-svg" viewBox="0 0 320 320" aria-hidden="true"><defs><radialGradient id="dlg-${id}" gradientUnits="userSpaceOnUse" cx="160" cy="160" r="${DL.E0 + DL.E1}"><stop offset="${(DL.E0 / (DL.E0 + DL.E1)).toFixed(2)}" stop-color="#5CE1C0" stop-opacity=".06"/><stop offset="1" stop-color="#5CE1C0" stop-opacity=".62"/></radialGradient></defs>`;
  // daylight
  if (watch) h += svBezel(D);
  else h += `<circle class="dl-dark" cx="160" cy="160" r="${DL.SUN}"/>`;
  if (watch) ;
  else if (sun && sun.up) h += `<circle class="dl-day" cx="160" cy="160" r="${DL.SUN}"/>`;
  else if (sun && !sun.down) {
    if (sun.dawn != null) h += `<path class="dl-twi" d="${dlArc(sun.dawn, sun.rise, DL.SUN)}"/><path class="dl-twi" d="${dlArc(sun.set, sun.dusk, DL.SUN)}"/>`;
    h += `<path class="dl-day" d="${dlArc(sun.rise, sun.set, DL.SUN)}"/>`;
  }
  // the band: wind-down, then sleep on top of its end
  h += `<circle class="dl-track" cx="160" cy="160" r="${DL.BAND}" stroke-width="${DL.BW}"/>`;
  if (!o.night) h += `<path class="dl-wind" d="${dlCap(t.wd, t.lo + 26, DL.BAND, DL.BW)}" stroke-width="${DL.BW}"/>`;
  const band = dlCap(t.lo, t.w, DL.BAND, DL.BW);
  h += `<path class="dl-gap" d="${band}" stroke-width="${DL.BW + 5}"/><path class="dl-sleep${o.grab ? ' dl-grab' : ''}" d="${band}" stroke-width="${DL.BW}"/>`;
  if (o.night && asleep) h += `<path class="dl-left" d="${dlCap(D.n, t.w, DL.BAND, DL.BW)}" stroke-width="${DL.BW}"/>`; // how much of the night is left
  // 0, 6, 12 and 18 are engraved on the band, unless something sits there
  const busy = (o.night ? [] : [D.caf]).concat(o.grab ? [t.lo, t.w, mid] : [mid]), near = (a, b, d) => Math.min(dlLen(a, b), dlLen(b, a)) < d;
  if (!watch) for (const m of [0, 360, 720, 1080]) {
    if (busy.some(x => near(m, x, 62)) || near(m, t.lo, 34) || near(m, t.w, 34)) continue;
    const [x, y] = dlPt(m, DL.BAND); h += `<text class="dl-num${within(m, t.lo, t.w) ? ' on' : ''}" x="${x.toFixed(1)}" y="${(y + 4.2).toFixed(1)}" text-anchor="middle">${V.pad(m / 60)}</text>`;
  }
  if (!o.grab) h += dlDot(mid, DL.BAND, 0, 'dl-moon', 'moon');
  let tk = ''; for (let k = 0; k < 24; k++) { if (!o.night && D.last && within(k * 60, D.last[0] - 20, D.last[1] + 20)) continue; tk += `M${dlXY(k * 60, 104)}L${dlXY(k * 60, k % 6 ? 101 : 98)}`; }
  h += watch ? svBatons(D) : `<path class="dl-ticks" d="${tk}"/>`;
  if (!o.night) {
    if (D.last) h += `<path class="dl-last" d="${dlArc(D.last[0], D.last[1], DL.LAST)}"/>`;
    // energy: how far the curve stands off the inner circle
    let top = ''; const end = Math.min(E.LO, E.W + 1380), span = end - E.W; for (let i = 0; i <= 96; i++) { const m = E.W + span * i / 96; // after a very late start the forecast can be longer than a day: it stops before it meets itself
      top += (i ? 'L' : 'M') + dlXY(m, DL.E0 + DL.E1 * energyAt(E, m)); }
    h += `<path d="${top}L${dlXY(end, DL.E0)}A${DL.E0} ${DL.E0} 0 ${span > 720 ? 1 : 0} 0 ${dlXY(E.W, DL.E0)}Z" fill="url(#dlg-${id})"/><path class="dl-energy" d="${top}"/>`;
    const nn = arcNow(E); if (nn >= E.W && nn <= end) { const [x, y] = dlPt(nn, DL.E0 + DL.E1 * energyAt(E, nn)); h += `<circle class="dl-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.4"/>`; }
    if (watch) h += svGems(D.marks); else for (const k of D.marks) h += `<path class="dl-mk${k.done ? ' dn' : ''}" d="M${dlXY(k.m, DL.MK - 3)}L${dlXY(k.m, DL.MK + 3)}" stroke="${k.c}"/>`;
    h += dlDot(D.caf, DL.BAND, 8.5, 'dl-caf', 'cup');
  }
  for (const a of D.alarms.slice(0, 4).reverse()) h += a === D.alarms[0] ? dlDot(a.m, DL.SUN, 9.5, 'dl-bell', 'bell') : `<circle class="dl-bell2" cx="${dlPt(a.m, DL.SUN)[0].toFixed(1)}" cy="${dlPt(a.m, DL.SUN)[1].toFixed(1)}" r="4"/>`;
  return h + (watch ? svHand(D.n) : `<path class="dl-now" d="M${dlXY(D.n, DL.BAND - DL.BW / 2 - 3)}L${dlXY(D.n, DL.SUN - 6)}"/>`) + '</svg>';
}
/* The lion and the cat, asleep on each other. The cat is your own companion's colours; the lion keeps the tongue
   from its photo. */
const napCat = (c, st, belly, cl, line = '#3A1E16') => // your cat asleep, also on the safe in Money
  `<g class="nap-c"><path d="M104 64c2-22 20-32 40-31 21 1 32 16 29 33-2 8-9 9-16 9h-38c-9 0-15-3-15-11z" fill="${c}"/><path d="M141 35q2 5 0 10M151 36q1 5-1 10M160 41q0 5-3 9" fill="none" stroke="${st}" stroke-width="2.8" stroke-linecap="round"/>` +
  `<path d="M168 66c6 12-6 20-20 17-6-1-10-4-14-7" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/><path d="M147 87l2-7M156 84.500l0-7" stroke="${st}" stroke-width="2.6" stroke-linecap="round"/>` +
  `<path d="M100 45l1-17 12 9zM131 45l-1-17-12 9z" fill="${c}"/><path d="M102.5 41l.8-9 6.5 5zM128.5 41l-.8-9-6.5 5z" fill="#F29AA6" opacity=".85"/><ellipse cx="115.5" cy="53" rx="19" ry="16" fill="${c}"/><path d="M112 39.500v5.500M116 38.800v6M120 39.500v5.5" stroke="${st}" stroke-width="2.2" stroke-linecap="round"/>` +
  `<path d="M102.5 53q4 3.8 8 0M120.5 53q4 3.8 8 0" fill="none" stroke="${cl}" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="115.5" cy="60" rx="7.5" ry="5" fill="${belly}"/><path d="M113.5 57h4l-2 2.500z" fill="#F29AA6"/><path d="M112.5 61q1.5 1.5 3 0q1.5 1.5 3 0" fill="none" stroke="${line}" stroke-width="1.5" stroke-linecap="round"/>` +
  `<ellipse cx="106" cy="70" rx="8" ry="4.5" fill="${belly}"/><ellipse cx="124" cy="71" rx="8" ry="4.5" fill="${belly}"/></g>`;
function napSVG() {
  const [kind, c, st, belly] = petBeast().fur, dark = kind === 'midnight', L = '#E9A650', M = '#9A5426', M2 = '#7B3F1B', B = '#FFE3BC', line = '#3A1E16', cl = dark ? '#E9E4FF' : line;
  let mane = ''; for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2; mane += `<circle cx="${(62 + 31 * Math.cos(a)).toFixed(1)}" cy="${(74 + 28 * Math.sin(a)).toFixed(1)}" r="11.5"/>`; }
  return `<svg class="nap" viewBox="0 0 200 128" aria-hidden="true"><g class="nap-l"><path d="M172 112c18 0 24-14 15-24" fill="none" stroke="${L}" stroke-width="7" stroke-linecap="round"/><path d="M182 92c-5-9 2-16 8-16 5 6 6 14-1 19z" fill="${M2}"/>` +
    `<path d="M58 118C54 82 88 62 124 62c38 0 58 26 54 48-2 9-10 10-18 10H70c-7 0-11 0-12-2z" fill="${L}"/><path d="M148 120c-14-6-14-26 2-32 18-6 32 8 28 24-2 8-10 9-30 8z" fill="#DD9640"/><ellipse cx="146" cy="117" rx="17" ry="6.5" fill="${B}"/>` +
    `<g fill="${M}">${mane}</g><circle cx="62" cy="74" r="32" fill="${M2}"/><circle cx="38" cy="52" r="8" fill="${L}"/><circle cx="86" cy="52" r="8" fill="${L}"/><circle cx="38" cy="52.5" r="4" fill="#F2B7A0"/><circle cx="86" cy="52.5" r="4" fill="#F2B7A0"/>` +
    `<ellipse cx="62" cy="77" rx="27" ry="24" fill="${L}"/><path d="M57 55q2 5 0 9M62 53.5v10M67 55q-2 5 0 9" fill="none" stroke="${M}" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M41 77q6 5.5 12 0M71 77q6 5.5 12 0" fill="none" stroke="${line}" stroke-width="2.8" stroke-linecap="round"/><ellipse cx="62" cy="89" rx="14" ry="9.5" fill="${B}"/><path d="M60 92.5q3 9 6.5 0z" fill="#F28C9A"/>` +
    `<path d="M57 82h10l-5 5.5z" fill="#7A3B2C"/><path d="M55.5 90.5q3.2 3 6.5 0q3.3 3 6.5 0" fill="none" stroke="${line}" stroke-width="2" stroke-linecap="round"/><ellipse cx="42" cy="114" rx="16" ry="7.5" fill="${B}"/><ellipse cx="80" cy="115" rx="16" ry="7" fill="${B}"/></g>` +
    napCat(c, st, belly, cl) + `<g class="nap-z" fill="currentColor"><text x="140" y="24" font-size="15">z</text><text x="152" y="13" font-size="11">z</text></g></svg>`;
}
const SUNI = '<svg class="i" viewBox="0 0 24 24"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.500M12 19.500V22M2 12h2.500M19.5 12H22M4.9 4.900l1.8 1.800M17.3 17.300l1.8 1.800M4.9 19.100l1.8-1.800M17.3 6.700l1.8-1.8"/></svg>';
const GRIPI = '<svg class="i" viewBox="0 0 24 24"><path d="M9 7v10M15 7v10"/></svg>';
const dlPos = (m, r) => { const [x, y] = dlPt(m, r); return `left:${(x / 3.2).toFixed(2)}%;top:${(y / 3.2).toFixed(2)}%`; };
function dialMid(D, o) { // what the middle of the ring says
  if (o.plan) return `<b class="num">${hm(D.t.need)}</b><small>${T2('of sleep', 'сна')}</small><small class="num dl-pl">${V.fromMin(D.t.lo)}–${D.wake}</small>`;
  const nx = dialNext(D), clock = V.fromMin(D.n);
  if (o.night) return napSVG();
  if (dialAsleep(D) || inBed()) return napSVG() + `<b class="num sm">${clock}</b><small>${nx[0]} <span class="nw">${nx[1]}</span></small>`;
  return `<b class="num">${clock}</b><small>${nx[0]} <span class="nw">${nx[1]}</span></small>`;
}
function dialHandles(D) {
  const lo = V.fromMin(D.t.lo), H = [['lo', D.t.lo + 21, I.moon, T2('Lights out', 'Отбой'), lo, D.t.lo], ['both', D.t.lo + dlLen(D.t.lo, D.t.w) / 2, GRIPI, T2('Move all your sleep', 'Сдвинуть весь сон'), lo + '–' + D.wake, D.t.lo], ['w', D.t.w - 21, SUNI, T2('Get up', 'Подъём'), D.wake, D.t.w]];
  return H.map(([k, m, ic, l, txt, v]) => `<span class="dl-h ${k}" data-k="${k}" role="slider" tabindex="0" aria-label="${l}" aria-valuemin="0" aria-valuemax="1439" aria-valuenow="${v}" aria-valuetext="${txt}" style="${dlPos(m, DL.BAND)}"><i>${ic}</i></span>`).join('');
}
function dialIn(D, o) {
  return dialSVG(D, o) + `<i class="aorb${sunUp(D.n, D.sun) ? '' : ' moon'}"${o.id === 'h' ? ' id="arcOrb"' : ''} style="${dlPos(D.n, DL.SUN)}"></i><span class="dl-c${o.plan ? ' pl' : ''}">${dialMid(D, o)}</span>`;
}
function dialFig(D, o = {}) { // o: id 'h' Home, 's' Sleep, 'b' its sheet, 'n' the bedside clock; grab: it can be dragged
  return `<span class="dl-fig${o.grab ? ' grab' : ''}" data-dl="${o.id}" data-m="${D.n}"><span class="dl-in">${dialIn(D, o)}</span>${o.grab ? dialHandles(D) : ''}</span>`;
}
const dialWake = D => Object.assign(D, { wake: V.fromMin(D.t.w) });
const dialNow = plan => dialWake(dialDay(plan));
// What each mark means, with its times: the key and the table of the dial in one
function dialKey(D, o = {}) {
  const s = D.sun, p = town(), E = D.E, pk = k => { const x = E.P.find(y => y.k === k); return x ? mClock(x.a) + '–' + mClock(x.b) : ''; }, R = [];
  R.push(['sleep', T2('Sleep', 'Сон'), V.fromMin(D.t.lo) + '–' + D.wake]);
  if (D.last) R.push(['last', T2('Last night', 'Прошлая ночь'), V.fromMin(D.last[0]) + '–' + V.fromMin(D.last[1])]);
  R.push(['wind', T2('Wind down', 'Подготовка ко сну'), V.fromMin(D.t.wd) + '–' + V.fromMin(D.t.lo)]);
  const light = !p ? T2('Pick your town', 'Выбери город') : s.up ? T2('all day', 'весь день') : s.down ? T2('none today', 'сегодня нет') : mClock(Math.round(s.rise)) + '–' + mClock(Math.round(s.set));
  if (p || o.town) R.push(['day', T2('Daylight', 'Светло'), light, p && T2(p.n, p.ru)]);
  R.push(['energy', T2('Energy peaks', 'Пики энергии'), [pk('peak'), pk('peak2')].filter(Boolean).join(', ')]);
  R.push(['caf', T2('Last coffee or tea', 'Последний кофе или чай'), V.fromMin(D.caf)]);
  if (D.marks.length) R.push(['mk', T2('Tasks and events today', 'Дела и события сегодня'), String(D.marks.length)]);
  if (D.alarms[0]) R.push(['bell', T2('Next alarm', 'Ближайший будильник'), V.fromMin(D.alarms[0].m)]);
  return '<span class="dl-key">' + R.map(([k, l, v, x]) => { const tap = k === 'day' && o.town && townsHere().length;
    return `<${tap ? 'button data-act="dl-town"' : 'span'} class="dl-kr"><i class="dk k-${k}"></i><span class="dk-l">${l}${x ? ` <em translate="no">${x}</em>` : ''}</span><b class="num">${v.replace(/, /g, '<br>')}</b></${tap ? 'button' : 'span'}>`; }).join('') + '</span>';
}

/* ---------- the card on Home and Sleep ---------- */
var ARCT0 = 0, ARCSTART = 0; // var: the start-up screen (in app.js) can call arcBootSync before this line runs
function arcBootSync() { // the start-up screen got longer: keep the dial's opening for when it leaves
  ARCSTART = (window.BOOTEND || Date.now()) - 150;
  const c = document.querySelector('.harc.drawin'); if (c) c.style.setProperty('--ad', Math.round(ARCSTART - Date.now()) + 'ms');
}
function arcCard(cls = 'hc harc') {
  const home = cls.startsWith('hc'), D = dialNow(), now = energyNow(D.E), sky = dialSky(D.n, D.sun);
  // the first time it appears it sweeps open (after the start-up screen, if that's still showing)
  let anim = '', st = '--sky:' + SKYC[sky];
  if (home) {
    const t = Date.now(); if (!ARCT0) ARCT0 = t;
    if (!ARCSTART) ARCSTART = document.getElementById('boot') ? (window.BOOTEND || t + 2300) - 150 : t + 80;
    const left = ARCSTART - t;
    if (!reduceMo() && left > -1400) { anim = ' drawin'; st += ';--ad:' + Math.round(left) + 'ms'; }
  }
  const head = `<span class="arc-h"><span class="arc-ph">${esc(now.name)}</span>${now.b != null ? `<span class="arc-u">until ${mClock(now.b)}</span>` : ''}</span>`, tip = `<span class="arc-tip">${esc(now.tip)}</span>`;
  if (home) return `<button class="${cls}${anim}" style="${st}" data-act="energy" data-sky="${sky}" data-ph="${now.k}" aria-label="${T2('Your day', 'Твой день')}: ${esc(trS(now.name))}. ${dialSays(D)}">` +
    head + dialFig(D, { id: 'h' }) + `<span class="arc-x">${tip}${melChip(D.E, now)}${isWide() ? dialKey(D) : ''}</span></button>`;
  return `<section class="${cls}" style="${st}" data-sky="${sky}" data-ph="${now.k}" aria-label="${dialSays(D)}"><h2 class="ch">${T2('Your day', 'Твой день')}<button class="lnk cn" data-act="energy">Details</button></h2>` +
    dialFig(D, { id: 's', grab: true }) + `<p class="note-s dl-hint">${T2('Drag the moon or the sun to change your sleep times.', 'Перетащи луну или солнце, чтобы изменить время сна.')}</p>` + (isWide() ? dialKey(D, { town: true }) : '') + '</section>'; // on the phone the key is one tap away, in Details
}
// Every minute the dials move along without redrawing the whole page
function arcTick() {
  if (document.hidden || DLG) return;
  const m = nowMin(), L = [...document.querySelectorAll('.dl-fig')].filter(f => +f.dataset.m !== m); if (!L.length) return;
  const D = dialNow(), card = document.querySelector('.harc');
  if (card && card.dataset.ph !== energyNow(D.E).k && !S.sheet && !S.dragging && !S.adding) return render();
  for (const f of L) dialRedraw(f, D);
}
// The sun or moon glides to its new place with a transform, so nothing is laid out again on the way
function orbMove(f, orb, left, top) {
  const a = [parseFloat(orb.style.left), parseFloat(orb.style.top)], b = [parseFloat(left), parseFloat(top)];
  if (DLG || reduceMo()) { orb.style.left = left; orb.style.top = top; return; }
  const w = f.clientWidth, h = f.clientHeight; orb.style.left = left; orb.style.top = top;
  if (!w || (a[0] === b[0] && a[1] === b[1])) return;
  orb.animate([{ transform: `translate(${(a[0] - b[0]) / 100 * w}px,${(a[1] - b[1]) / 100 * h}px)` }, { transform: 'none' }], { duration: 600, easing: EASE.out });
}
function dialRedraw(f, D, plan) {
  const id = f.dataset.dl, o = { id, grab: f.classList.contains('grab'), night: id === 'n', plan }, orb = f.querySelector('.aorb'), tmp = document.createElement('div'); tmp.innerHTML = dialIn(D, o);
  f.dataset.m = D.n; f.querySelector('.dl-svg').replaceWith(tmp.querySelector('.dl-svg'));
  const c = f.querySelector('.dl-c'), c2 = tmp.querySelector('.dl-c'); if (!c.querySelector('.nap') || plan || !c2.querySelector('.nap')) c.replaceWith(c2); else { const b = c.querySelector('b'), s = c.querySelector('small'); if (b) b.textContent = c2.querySelector('b').textContent; if (s) s.innerHTML = c2.querySelector('small').innerHTML; } // the sleepers carry on breathing
  const o2 = tmp.querySelector('.aorb'); orbMove(f, orb, o2.style.left, o2.style.top); orb.classList.toggle('moon', o2.classList.contains('moon'));
  if (o.grab) { const h = document.createElement('div'); h.innerHTML = dialHandles(D); for (const x of h.children) { const y = f.querySelector('.dl-h.' + x.dataset.k); y.style.cssText = x.style.cssText; y.setAttribute('aria-valuenow', x.getAttribute('aria-valuenow')); y.setAttribute('aria-valuetext', x.getAttribute('aria-valuetext')); } }
}

/* ---------- dragging your sleep ---------- */
let DLG = null, DLK = null;
const SLMIN = 240, SLMAX = 720; // 4 to 12 hours
function dialPlan(k, w, need, by) { // by: minutes to move, in steps of 5
  if (k === 'both') return { wake: V.fromMin(((w + by) % 1440 + 1440) % 1440), need };
  const n = Math.max(SLMIN, Math.min(SLMAX, need + (k === 'lo' ? -by : by)));
  return { wake: V.fromMin(((w + (k === 'w' ? n - need : 0)) % 1440 + 1440) % 1440), need: n };
}
// While you drag, the dial is measured once, not on every step: measuring makes the browser lay the page out at once
function dialAt(f, e) { const r = DLG ? DLG.r || (DLG.r = f.getBoundingClientRect()) : f.getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; return ((a - 90 + 360) % 360) * 4; }
document.addEventListener('pointerdown', e => {
  const f = !e.button && e.target.closest && e.target.closest('.dl-fig.grab'); if (!f || DLG) return;
  const h = e.target.closest('.dl-h'), k = h ? h.dataset.k : e.pointerType === 'mouse' && e.target.closest('.dl-grab') ? 'both' : null; if (!k) return;
  e.stopImmediatePropagation(); dialKeyDone();
  const s = SLP(); DLG = { f, k, w: V.toMin(s.wake), need: s.need, last: dialAt(f, e), moved: 0, p: null, id: e.pointerId };
  S.dragging = true; f.classList.add('drag'); try { f.setPointerCapture(e.pointerId); } catch (_) {}
}, true);
document.addEventListener('pointermove', e => {
  const G = DLG; if (!G || e.pointerId !== G.id) return;
  if (!G.f.isConnected) return dialEnd(false);
  const a = dialAt(G.f, e); let d = a - G.last; if (d > 720) d -= 1440; if (d < -720) d += 1440; G.last = a; G.moved += d; // adds up small turns, so it can go right round
  const p = dialPlan(G.k, G.w, G.need, Math.round(G.moved / 5) * 5);
  if (G.p && G.p.wake === p.wake && G.p.need === p.need) return;
  if (G.p) haptic('light'); G.p = p; dialRedraw(G.f, dialNow(p), p);
}, true);
document.addEventListener('scroll', () => { if (DLG) DLG.r = null; }, { capture: true, passive: true });
function dialEnd(save) {
  const G = DLG; if (!G) return; DLG = null; S.dragging = false; S.noClick = Date.now() + 250; G.f.classList.remove('drag');
  if (save && G.p) dialSave(G.p, G); else if (G.f.isConnected) dialRedraw(G.f, dialNow());
}
document.addEventListener('pointerup', e => { if (DLG && e.pointerId === DLG.id) dialEnd(true); }, true);
document.addEventListener('pointercancel', e => { if (DLG && e.pointerId === DLG.id) dialEnd(false); }, true);
function dialShow() { if (S.sheet) renderSheet(); render(); remindSync(); }
function dialSave(p, was) {
  const old = { wake: V.fromMin(was.w), need: was.need }; if (old.wake === p.wake && old.need === p.need) return dialShow();
  setSleep(p); haptic('tick'); dialShow();
  const lo = V.fromMin(sleepTimes().lo), a = alarmList().filter(x => x.on).map(x => nextRing(x)).filter(at => at && at - Date.now() < 864e5).sort((x, y) => x - y)[0], still = old.wake !== p.wake && a && hhmm(a) !== p.wake;
  toast(T2(`Lights out ${lo}, up ${p.wake}.`, `Отбой ${lo}, подъём ${p.wake}.`) + (still ? ' ' + T2(`Your alarm still rings at ${hhmm(a)}.`, `Будильник по-прежнему в ${hhmm(a)}.`) : ''), () => { setSleep(old); dialShow(); });
}
// With a keyboard: Tab to the moon, the grip or the sun, then the arrow keys. It saves when you pause or leave.
document.addEventListener('keydown', e => {
  const h = e.target.closest && e.target.closest('.dl-h'); if (!h) return;
  const by = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 }[e.key]; if (!by) return;
  e.preventDefault(); e.stopPropagation();
  const f = h.closest('.dl-fig'); if (!DLK) { const s = SLP(); DLK = { f, k: h.dataset.k, w: V.toMin(s.wake), need: s.need, moved: 0 }; }
  DLK.moved += by; DLK.p = dialPlan(DLK.k, DLK.w, DLK.need, DLK.moved); S.dragging = true; dialRedraw(f, dialNow(DLK.p), DLK.p);
  clearTimeout(DLK.t); DLK.t = setTimeout(() => dialKeyDone(true), 1200);
}, true);
document.addEventListener('focusout', e => { if (DLK && e.target.closest && e.target.closest('.dl-h')) dialKeyDone(); }, true);
function dialKeyDone(refocus) {
  const K = DLK; if (!K) return; DLK = null; clearTimeout(K.t); S.dragging = false; dialSave(K.p, K);
  if (refocus) { const x = document.querySelector(`${S.sheet ? '#sheet' : 'main'} .dl-h.${K.k}`); if (x) x.focus(); }
}

/* ---------- its sheets: the big dial, and your town ---------- */
function energyHTML() {
  const D = dialNow(), E = D.E, now = energyNow(E), sky = dialSky(D.n, D.sun);
  let h = `<div class="sh-h"><h2 id="shTitle">${T2('Your day', 'Твой день')}</h2>${xBtn}</div><p class="sub">${T2('Midnight is at the bottom, noon at the top. Drag the moon or the sun to change your sleep times, or the grip to move both.', 'Полночь внизу, полдень вверху. Перетащи луну или солнце, чтобы изменить время сна, или ручку между ними, чтобы сдвинуть всё сразу.')}</p>`;
  h += `<div class="dl-big" data-sky="${sky}" style="--sky:${SKYC[sky]}" role="group" aria-label="${dialSays(D)}">${dialFig(D, { id: 'b', grab: true })}${dialKey(D, { town: true })}</div>`;
  h += `<h3 class="sh-3">${T2('Your energy', 'Твоя энергия')}</h3><p class="sub">A forecast from when you ${E.real ? 'got up today' : 'usually get up'} (${mClock(E.W)}) and your lights-out time (${mClock(E.LO)}). Most people share this pattern; yours moves with your sleep.</p>`;
  h += '<ol class="eph">' + E.P.map(p => `<li class="${p.k === now.k ? 'cur' : now.n >= p.b ? 'past' : ''}"><span class="num">${mClock(p.a)}–${mClock(p.b)}</span><b>${esc(p.name)}</b><small>${esc(p.tip)}</small></li>`).join('') + '</ol>';
  const dm = E.debt == null ? null : Math.round(E.debt / 15) * 15;
  h += `<div class="hm-r eds">${I.moon}<div><b>${dm == null ? 'Log a few nights to make this yours' : dm < 30 ? 'No sleep debt this week' : 'Sleep debt: ' + hm(dm) + ' this week'}</b><small>${dm == null ? 'With 3 or more nights logged, sleep debt shapes the curve: less sleep means lower peaks and a deeper dip.' : dm < 30 ? 'Your peaks are at full strength.' : 'Your peaks are lower and the dip is deeper today. An earlier night or two pays it back.'}</small></div></div>`;
  h += '<p class="note-s">Why it looks like this: two things set your energy. Sleep pressure builds the longer you’re awake, and your body clock pushes back against it, strongest in the late morning and early evening. The dip is when the push briefly eases.</p>';
  return h + `<div class="sh-f"><button class="btn" data-act="sl-set">Change times</button><span class="sp"></span><button class="btn" data-act="dl-bed">${I.moon}Bedside clock</button></div>`;
}
function townHTML() {
  const p = town(), s = sunToday();
  return `<div class="sh-h"><h2 id="shTitle">${T2('Your town', 'Твой город')}</h2>${xBtn}</div><p class="sub">${T2('Dingus works out sunrise and sunset here, on your device. If you travel to another time zone, it switches by itself.', 'Dingus сам считает восход и закат прямо на твоём устройстве. В другом часовом поясе город сменится сам.')}</p>` +
    `<div class="towns">${townsHere().map(x => `<button class="chip" data-act="dl-pick" data-v="${esc(x.n)}" aria-pressed="${!!p && x.n === p.n}" translate="no">${esc(T2(x.n, x.ru))}</button>`).join('')}</div>` +
    `<div class="sh-f"><span class="sp"></span><button class="btn pri" data-act="energy">${T2('Done', 'Готово')}</button></div>`;
}
function dialAct(act, v) {
  switch (act) {
    case 'dl-town': openSheet('town'); break;
    case 'dl-pick': setSleep({ town: v }); renderSheet(); render(); break;
    case 'dl-bed': bedsideOpen(); break;
    default: return false;
  }
  return true;
}

/* ---------- the bedside clock ----------
   Black, dim and still: a big time, the night that's left, and the two of them asleep. It moves by a few pixels every
   few minutes so nothing burns into the screen, and gets brighter in the last 15 minutes before your alarm. The screen
   turns off as usual unless you ask it to stay on, on this device only; that's let go of when the battery runs low. */
let BATT = null;
const bedKeep = () => { try { return localStorage.getItem('vasek.bedon') === '1'; } catch (_) { return false; } };
const bedShown = () => !!(S.night && S.view === 'life' && S.life === 'sleep');
const bedAwake = () => bedShown() && bedKeep() && !(BATT && !BATT.charging && BATT.level <= .15);
function bedsideOpen() { closeSheet(); S.night = true; S.view = 'life'; S.life = 'sleep'; render(); }
function nightHTML() {
  const x = S.ssnd, nx = nextAlarm(), D = dialNow();
  if (bedKeep() && !BATT && navigator.getBattery) navigator.getBattery().then(b => { BATT = b; }).catch(() => {});
  return `<div class="night" id="night" data-m="${D.n}" style="${bedShift(D.n)}"><button class="nt-x" data-act="sl-nightoff" aria-label="Close the bedside clock">${I.x}</button><div class="nt-w"><div class="nt-t"><b class="num" id="nt-clock">${V.fromMin(D.n)}</b>` +
    `<span id="nt-alarm">${nx ? 'Alarm ' + hhmm(nx.at) + ' · ' + untilText(nx.at) : 'No alarm set'}</span>` + (x ? `<span id="nt-left">${x.end ? 'Sound fades out in ' + Math.max(1, Math.ceil((x.end - Date.now()) / 60000)) + ' min' : 'Sound playing'}</span>` : '<span id="nt-left"></span>') + '</div>' +
    `<div class="nt-d" role="img" aria-label="${dialSays(D)}">${dialFig(D, { id: 'n', night: true })}</div>` +
    `<div class="nt-f"><div class="nt-b">${x ? '<button class="btn" data-act="sl-stop">Stop sound</button>' : ''}<button class="btn" data-act="cs-open">Can’t sleep</button>${inBed() ? '<button class="btn" data-act="sl-up">I’m up</button>' : ''}</div>` +
    `<label class="tog"><input type="checkbox" id="nt-on"${bedKeep() ? ' checked' : ''}><span class="tg"></span><span class="tl"><b>${T2('Keep the screen on', 'Не гасить экран')}</b><small>${T2('Best while charging. It counts as screen time.', 'Лучше на зарядке. Считается экранным временем.')}</small></span></label>` +
    `<small>The screen gets brighter in the last 15 minutes before your alarm.</small></div></div></div>`;
}
const bedShift = m => { const k = Math.floor(m / 3) % 8; return `--dx:${[0, 5, 8, 5, 0, -5, -8, -5][k]}px;--dy:${[-6, -4, 0, 4, 6, 4, 0, -4][k]}px`; };
function nightTick() { // every second, but it only touches what changed
  const m0 = $('#cs-min'), set = (el, t) => { if (el && el.textContent !== t) el.textContent = t; }; if (m0 && S.cs) set(m0, hm(Math.floor((Date.now() - S.cs.s) / 60000)));
  const el = $('#night'); if (!el || document.hidden) return;
  const nx = nextAlarm(), f = nx ? Math.max(0, Math.min(1, 1 - (nx.at - Date.now()) / 900000)) : 0, sun = f.toFixed(3); if (el.style.getPropertyValue('--sun') !== sun) el.style.setProperty('--sun', sun);
  const n = nowMin(); if (+el.dataset.m === n) return;
  el.dataset.m = n; set($('#nt-clock'), V.fromMin(n)); set($('#nt-alarm'), nx ? 'Alarm ' + hhmm(nx.at) + ' · ' + untilText(nx.at) : 'No alarm set');
  const [dx, dy] = bedShift(n).match(/-?\d+px/g); el.style.setProperty('--dx', dx); el.style.setProperty('--dy', dy);
}
