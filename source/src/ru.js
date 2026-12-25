/* =====================================================================================================
   RUSSIAN: menus and buttons in Russian, switched in Settings → Language.
   How it works: the screens are still built in English, then every piece of text is swapped for its Russian
   version just before it's drawn (a MutationObserver runs before the browser paints, so English never flashes).
   Day and month names, durations ("7 ч 30 мин") and counts ("3 задачи", with Russian plural rules) are made in
   Russian directly. Things you typed yourself (task names, notes, shopping items) are never changed.
   ===================================================================================================== */
let RUON = false;
const ruN = (n, a, b, c) => { const k = Math.abs(n) % 100, j = k % 10; return k > 10 && k < 20 ? c : j > 1 && j < 5 ? b : j === 1 ? a : c; };
const RUW = { draft: ['черновик', 'черновика', 'черновиков'], payment: ['платёж', 'платежа', 'платежей'], task: ['задача', 'задачи', 'задач'], item: ['товар', 'товара', 'товаров'], workout: ['тренировка', 'тренировки', 'тренировок'], thing: ['вещь', 'вещи', 'вещей'],
  habit: ['привычка', 'привычки', 'привычек'], time: ['раз', 'раза', 'раз'], step: ['шаг', 'шага', 'шагов'], snooze: ['откладывание', 'откладывания', 'откладываний'], set: ['подход', 'подхода', 'подходов'],
  night: ['ночь', 'ночи', 'ночей'], 'tagged day': ['отмеченный день', 'отмеченных дня', 'отмеченных дней'], 'priced item': ['товар с ценой', 'товара с ценой', 'товаров с ценой'],
  'new personal best': ['новый личный рекорд', 'новых личных рекорда', 'новых личных рекордов'], 'new best': ['новый рекорд', 'новых рекорда', 'новых рекордов'], exercise: ['упражнение', 'упражнения', 'упражнений'],
  event: ['событие', 'события', 'событий'], pickup: ['разблокировка', 'разблокировки', 'разблокировок'], day: ['день', 'дня', 'дней'], 'calendar event': ['событие в календаре', 'события в календаре', 'событий в календаре'] };
const EN_DAYS = { DAY_SHORT: V.DAY_SHORT.slice(), DAY_LONG: V.DAY_LONG.slice(), MONTH_LONG: V.MONTH_LONG.slice() };
const RU_DAYS = { DAY_SHORT: ['', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], DAY_LONG: ['', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
  MONTH_LONG: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'] };
const FMTDUR = V.fmtDur;

// "English|Русский". A leading = means: only when it's the whole text (short words that would be wrong inside sentences).
const RUTXT = `Home|Главная
Show ticked habits|Показать отмеченные привычки
=No label|Без метки
Put back on the list|Вернуть в список
Save as routine|Сохранить как распорядок
Remove step|Убрать шаг
=Usual time|Обычное время
You can still drag it to another time after adding it.|После добавления всё равно можно перетащить на другое время.
Back to routines|К распорядкам
Name, e.g. Morning routine|Название, напр. Утро
=Routine name|Название распорядка
Add a step, e.g. drink creatine|Шаг, напр. выпить креатин
=Long break|Длинный перерыв
=after every|каждые
The dots under the timer show where you are. Classic Pomodoro is a 15-minute break after 4 sessions.|Точки под таймером показывают, где ты сейчас. Классический помодоро: перерыв 15 минут после 4 сеансов.
=Daily focus goal|Цель фокуса на день
Start the next focus automatically|Начинать следующий фокус сразу
When a break ends, the next session begins by itself.|После перерыва сеанс начнётся сам.
Notify me when focus or a break ends|Уведомлять о конце фокуса и перерыва
Long break length|Длина длинного перерыва
Sessions before a long break|Сеансов до длинного перерыва
=No goal|Без цели
Phone time is turned off above|Время в телефоне выключено выше
Weather and what to wear|Погода и что надеть
=Music|Музыка
=Weather|Погода
Draft inbox|Черновики
=Steps|Шаги
Morning readiness|Готовность к дню
money is locked|деньги закрыты
Switch it on in the phone app|Включи это в приложении на телефоне
Phone time comes from the Dingus phone app. Switch it on there and it shows here too.|Время в телефоне приходит из приложения Dingus на телефоне. Включи его там, и оно появится здесь.
=Last 30 days|Последние 30 дней
=Week by week|По неделям
=Later today|Позже сегодня
=Moved to tomorrow|Перенесено на завтра
=Moved to this evening|Перенесено на вечер
It’s too late today. Try Tomorrow.|Сегодня уже поздно. Перенеси на завтра.
Tip: swipe a task left to move it to later or tomorrow|Совет: смахни задачу влево, чтобы перенести её на потом или на завтра
=Hats|Шапки
=Neck|Шея
=Glasses|Очки
=Beds|Лежанки
=Backgrounds|Фоны
=Wearing|Надето
=Owned|Куплено
=What to shop for|Что купить
=Bobble hat|Шапка с помпоном
=Ribbon bow|Бантик
=Baseball cap|Кепка
=Flower crown|Венок
=Wizard hat|Шляпа волшебника
=Graduation cap|Шапочка выпускника
=Little crown|Корона
=Santa hat|Шапка Санты
=Reindeer antlers|Оленьи рога
=Witch hat|Шляпа ведьмы
=Cosy scarf|Тёплый шарф
=Bow tie|Бабочка
=Bell collar|Ошейник с колокольчиком
=Festive scarf|Праздничный шарф
=Round glasses|Круглые очки
=Sunglasses|Солнечные очки
=Heart glasses|Очки-сердечки
=Cushion|Подушка
=Basket|Корзинка
=Cardboard box|Коробка
=Cloud|Облако
=Sunset|Закат
=Starry night|Звёздная ночь
=Meadow|Луг
=Library|Библиотека
=Deep space|Космос
=Snowfall|Снегопад
=Pumpkin patch|Тыквенное поле
=Lovehearts|Сердечки
=Lovely|Чудесно
Little paws, big plans.|Маленькие лапки, большие планы.
Ready for school. Well, a small one.|Готов к школе. Ну, к маленькой.
Moody, hungry, very tall.|Капризный, голодный и очень высокий.
All grown up and still napping.|Совсем взрослый, но всё ещё любит поспать.
A legend. It even has a crown now.|Легенда. Теперь даже с короной.
Preparing your week…|Готовлю твою неделю…
=Counting what you ticked off|Считаю, что ты сделал
=Adding up your focus|Складываю время фокуса
=Checking your habits|Проверяю привычки
=Looking at your workouts|Смотрю тренировки
=Adding up your spending|Считаю траты
=Looks like a subscription|Похоже на подписку
From what you’ve spent. Add it to see renewals coming and get a warning the day before.|По твоим тратам. Добавь, чтобы видеть продления и получать напоминание за день.
=Not one|Не подписка
=Phone time|Время в телефоне
How much you use your phone|Сколько ты сидишь в телефоне
=phone time today|в телефоне сегодня
=on your phone today|в телефоне сегодня
=Counting…|Считаю…
Tap to switch on Usage access|Нажми, чтобы включить доступ к статистике
=On your phone today|В телефоне сегодня
Your daily average shows here after a couple of days.|Среднее за день появится через пару дней.
=pickups|разблокировок
=first pickup|первая разблокировка
=longest break|самый долгий перерыв
=Through the day|В течение дня
=Most used today|Больше всего сегодня
No app has had more than a minute yet today.|Пока ни одно приложение не набрало больше минуты.
=Last 7 days|Последние 7 дней
Counted by Android from when apps were open. It stays on this phone.|Считает Android по времени, когда были открыты приложения. Данные остаются на этом телефоне.
=Usage access settings|Настройки доступа к статистике
Counting your phone time…|Считаю время в телефоне…
See how much you use your phone|Узнай, сколько ты сидишь в телефоне
Screen time, how often you pick it up, your first pickup of the day and your longest break, plus which apps take the most time.|Время экрана, сколько раз ты берёшь телефон, первая разблокировка за день и самый долгий перерыв, а ещё какие приложения забирают больше всего времени.
Dingus reads Android’s own record of which apps were open and when. It stays on your phone and is never uploaded.|Dingus читает собственную запись Android о том, какие приложения и когда были открыты. Данные остаются на телефоне и никуда не отправляются.
=Switch on|Включить
=Hide Phone time|Скрыть время в телефоне
Phone time works in the Dingus phone app, which can read how long your phone was in use.|Время в телефоне работает в приложении Dingus для телефона: только оно может узнать, сколько ты пользовался телефоном.
Minutes of phone use in each hour today|Минуты в телефоне по часам за сегодня
=Food|Еда
=Calories and water|Калории и вода
=kcal today|ккал сегодня
=kcal eaten today|ккал съедено сегодня
=kcal left today|ккал осталось сегодня
=kcal over today|ккал сверх нормы сегодня
Tap to set a daily goal|Нажми, чтобы задать цель
Loading your food diary…|Загружаю дневник питания…
=Set a daily calorie goal|Задай дневную норму калорий
Dingus can work it out from your height, weight, age and how active you are, or you can type your own number.|Dingus может рассчитать её по росту, весу, возрасту и активности, или ты можешь ввести своё число.
=Work it out|Рассчитать
=Type a number|Ввести число
=kcal left|ккал осталось
=kcal over|ккал сверх
=eaten|съедено
=goal|цель
=Protein|Белки
=Carbs|Углеводы
=Fat|Жиры
=Water|Вода
=Breakfast|Завтрак
=Lunch|Обед
=Dinner|Ужин
=Day before|Предыдущий день
=Day after|Следующий день
=Remove a glass|Убрать стакан
=Water goal reached|Норма воды выполнена
=Change goals|Изменить цели
=Set goals|Задать цели
Calories are typical values. The label on the pack is more exact. Goals are a rough guide, not medical advice.|Калории указаны примерно. На упаковке точнее. Цели — ориентир, а не медицинский совет.
=Add food|Добавить еду
=Quick add calories|Быстро добавить калории
=Popular|Популярное
=Yours|Твоё
=Everyday foods|Обычные продукты
Not in the everyday list.|Нет в списке обычных продуктов.
=From Open Food Facts|Из Open Food Facts
Searching Open Food Facts…|Ищу в Open Food Facts…
Nothing found online. Try fewer words, or use Quick add.|В интернете ничего не нашлось. Попробуй меньше слов или быстрое добавление.
=Back to everyday foods|Назад к обычным продуктам
Couldn’t reach Open Food Facts. Check your internet, or use Quick add.|Не удалось связаться с Open Food Facts. Проверь интернет или добавь вручную.
Search foods, or type a barcode number|Найди продукт или введи номер штрихкода
=Meal|Приём пищи
=How much|Сколько
=kcal|ккал
=g|г
=Quick add|Быстрое добавление
=What was it?|Что это было?
=Calories|Калории
=Protein, carbs and fat|Белки, углеводы и жиры
=Optional, in grams|Необязательно, в граммах
=e.g. Mum’s curry|напр. мамин борщ
=Number of portions|Количество порций
Type the calories, like 450|Введи калории, например 450
Type how much you had|Введи, сколько ты съел
Type how many grams|Введи, сколько граммов
Type how many portions|Введи, сколько порций
=Grams|Граммы
=Portions|Порции
=Daily goals|Дневные цели
=How to set it|Как задать
=Sex|Пол
=The formula differs slightly|Формула немного отличается
=Female|Женский
=Male|Мужской
=Age|Возраст
=Height|Рост
=Weight|Вес
=cm|см
=How active are you?|Насколько ты активен?
=Mostly sitting|В основном сижу
Lectures, desk, little walking|Лекции, стол, мало хожу
=Lightly active|Немного активен
Walking around campus, exercise 1–3 days a week|Хожу по кампусу, спорт 1–3 дня в неделю
=Active|Активен
Exercise 3–5 days a week|Спорт 3–5 дней в неделю
=Very active|Очень активен
Hard exercise most days, or an on-your-feet job|Тяжёлые тренировки почти каждый день или работа на ногах
=Your aim|Твоя цель
=Lose weight|Похудеть
=Stay the same|Сохранить вес
=Gain weight|Набрать вес
=kcal a day|ккал в день
Fill in the boxes above to see your number.|Заполни поля выше, чтобы увидеть своё число.
=Calories a day|Калорий в день
The NHS guide is about 2,000 kcal a day for women and 2,500 for men, but it depends on your size and how active you are.|По данным NHS, это около 2000 ккал в день для женщин и 2500 для мужчин, но всё зависит от твоего роста, веса и активности.
=Glasses a day|Стаканов в день
=Glass size|Объём стакана
The NHS suggests 6 to 8 glasses of fluid a day, more when it’s hot or you’re exercising.|NHS советует 6–8 стаканов жидкости в день, больше — в жару или при нагрузке.
Fill in sex, age, height and weight|Заполни пол, возраст, рост и вес
Type a daily number between 800 and 6,000|Введи число от 800 до 6000 в день
Calendar|Календарь
Focus|Фокус
Sleep|Сон
Life|Жизнь
Money|Деньги
Shopping|Покупки
Gym|Зал
Review|Обзор
=Day|День
=Week|Неделя
Your alarm can’t show its Stop screen|Будильник не может показать кнопку «Стоп»
Without this, alarms ring with nothing on screen to stop them|Без этого будильник звонит, но на экране нечем его выключить
So the alarm screen shows over the lock screen|Чтобы экран будильника появлялся поверх блокировки
Allow notifications, so your alarm can show its Stop screen|Разреши уведомления, чтобы будильник мог показать кнопку «Стоп»
If Android says it’s a|Если Android пишет, что это
restricted setting|ограниченная настройка
: open|: открой
Settings → Apps → Dingus|Настройки → Приложения → Dingus
, tap the|, нажми
menu at the top right, choose|в правом верхнем углу и выбери
Allow restricted settings|Разрешить ограниченные настройки
, then come back and tap the button again.|, затем вернись и нажми кнопку ещё раз.
=Month|Месяц
=Year|Год
=Today|Сегодня
=Tomorrow|Завтра
=Yesterday|Вчера
This week|Эта неделя
Last week|Прошлая неделя
Next week|Следующая неделя
This month|Этот месяц
This year|Этот год
=Add|Добавить
+ Add|+ Добавить
=Save|Сохранить
=Cancel|Отмена
=Close|Закрыть
=Delete|Удалить
=Done|Готово
=Edit|Изменить
=Change|Изменить
=Undo|Отменить
=Open|Открыть
=Back|Назад
=Next|Далее
=Previous|Назад
=Skip|Пропустить
=Stop|Стоп
=Start|Начать
=Finish|Закончить
=Later|Позже
=Search|Поиск
=Settings|Настройки
=Remove|Убрать
=Optional|Необязательно
=optional|необязательно
=Show more|Показать ещё
=More|Ещё
=Less|Меньше
=Other|Другое
=None|Нет
=Never|Никогда
=Off|Выкл
=Once|Один раз
=OK|Нормально
=Any time|В любое время
=Not set|Не задано
=Try it|Попробовать
=Log it|Записать
=Add it|Добавить
=Ready|Готово
=Free|Свободно
=Notes|Заметки
=Name|Название
=Label|Подпись
=Date|Дата
=Time|Время
=When|Когда
=What|Что
=From|От
=By|К дате
=Amount|Сумма
=Price|Цена
=Target|Цель
=Category|Категория
=Colour|Цвет
=Colours|Цвета
=Icon|Значок
=Sound|Звук
=Volume|Громкость
=Snooze|Отложить
=Repeat|Повтор
=Length|Длительность
=Priority|Приоритет
=High|Высокий
=Medium|Средний
=Low|Низкий
=Subtasks|Подзадачи
=Deadline|Срок
=Task|Задача
=Tasks|Задачи
=Habit|Привычка
=Habits|Привычки
=Alarm|Будильник
=Alarms|Будильники
=Workout|Тренировка
=Spending|Траты
=Spent|Потрачено
=Money in|Поступление
=Recent|Недавние
=Progress|Прогресс
=History|История
=Best|Лучший
=Patterns|Связи
=Tags|Метки
=Countdowns|Обратный отсчёт
=Companion|Питомец
=Routines|Распорядки
=Insight|Наблюдение
=Highlights|Главное
=Leftovers|Остатки
=Areas|Разделы
=Main|Главное
=Legend|Легенда
=Days|Дни
=Hour|Час
=Minutes|Минуты
=Timer|Таймер
=Stopwatch|Секундомер
=Break|Перерыв
=Focus done|Фокус окончен
=Rest|Отдых
=Set|Подход
=Reps|Повторы
=kg|кг
=Weekly|Каждую неделю
=Monthly|Каждый месяц
=Yearly|Каждый год
=Weekdays|По будням
=Every day|Каждый день
=Once a week|Раз в неделю
=2 times a week|2 раза в неделю
=3 times a week|3 раза в неделю
=4 times a week|4 раза в неделю
=5 times a week|5 раз в неделю
=6 times a week|6 раз в неделю
=Every 3 months|Раз в 3 месяца
=Doesn't repeat|Без повтора
=On a day|В определённый день
=At a time|В определённое время
=On chosen weekdays|По выбранным дням
=No date|Без даты
=Unscheduled today|Без времени сегодня
=Unscheduled|Без времени
=This evening|Этим вечером
=Nothing planned|Ничего не запланировано
=Mark done|Отметить выполненным
=Edit task|Изменить задачу
=New task|Новая задача
=Task name|Название задачи
=New subtask|Новая подзадача
=Add a step|Добавить шаг
=Add a task…|Добавить задачу…
=Quick add a task|Быстро добавить задачу
=Add with the full form|Добавить через полную форму
=Close the add box|Закрыть поле добавления
=What to add|Что добавить
=Add to Google Calendar|Добавить в Google Календарь
=Phone reminder|Напоминание на телефоне
=Drag to change length|Потяни, чтобы изменить длительность
=Calendar view|Вид календаря
Next up|Дальше
=Up next:|Дальше:
Nothing else with a time today|Сегодня больше ничего со временем
nothing else at a set time|больше ничего со временем
Press and hold a task, then drag it onto the timeline.|Нажми и удерживай задачу, затем перетащи её на шкалу времени.
Drag a task onto the timeline to give it a time.|Перетащи задачу на шкалу времени, чтобы задать время.
Nothing waiting. Tasks for this day without a time show up here.|Пусто. Здесь появляются задачи на этот день без времени.
Time left on today's tasks, and roughly when you'll finish|Сколько времени осталось на сегодняшние задачи и когда примерно закончишь
Good morning|Доброе утро
Good afternoon|Добрый день
Good evening|Добрый вечер
Good night|Спокойной ночи
Plan your day|Спланируй день
Catch up|Наверстать
Plan done|План готов
Open today|Открыть сегодня
Close the day|Завершить день
Done for the day|День завершён
Here’s how today went|Вот как прошёл день
Move all to today|Перенести всё на сегодня
Move all to tomorrow|Перенести всё на завтра
Choose for each|Выбрать для каждой
See tomorrow|Посмотреть завтра
Nothing left over|Ничего не осталось
Everything for today is done or has a new date|Всё на сегодня сделано или перенесено
Nothing planned for today|На сегодня ничего не запланировано
None at a set time|Ни одной со временем
Tap + to add something|Нажми +, чтобы что-то добавить
A free day so far|Пока свободный день
At a glance|Коротко
Morning and evening|Утро и вечер
Next alarm|Следующий будильник
Next countdown|Ближайший отсчёт
Tasks left today|Осталось задач сегодня
tasks left today|задач осталось сегодня
task left today|задача осталась сегодня
a week|в неделю
a month|в месяц
a year|в год
every 3 months|раз в 3 месяца
all done today|всё сделано сегодня
habits ticked|привычек отмечено
Focus today|Фокус сегодня
focus today|фокуса сегодня
focused today|фокуса сегодня
Money left today|Осталось денег на сегодня
left to spend today|можно потратить сегодня
Spent today|Потрачено сегодня
spent today|потрачено сегодня
spent this week|потрачено за неделю
Workouts this week|Тренировки за неделю
workouts this week|тренировок за неделю
workout this week|тренировка за неделю
things to buy|вещей купить
thing to buy|вещь купить
to buy|купить
Lights out|Отбой
lights out|отбой
Best habit streak|Лучшая серия привычки
best habit streak|лучшая серия привычки
Done this week|Сделано за неделю
tasks done this week|задач сделано за неделю
Companion energy|Энергия питомца
energy today|энергии сегодня
Next payment|Следующий платёж
no alarm set|будильник не установлен
No alarm set|Будильник не установлен
Sleep last night|Сон прошлой ночью
asleep last night|сна прошлой ночью
Edit Home|Настроить главную
Reset layout|Сбросить порядок
Cards on Home|Карточки на главной
Switch cards on or off, and use the arrows to change the order.|Включай и выключай карточки, а стрелками меняй порядок.
Companion’s name|Имя питомца
Turn off what you don’t use. It disappears from Home, Life and the + button. Nothing is deleted, and you can turn it back on here.|Выключи то, чем не пользуешься. Оно пропадёт с главной, из «Жизни» и с кнопки +. Ничего не удаляется, и включить можно здесь же.
Your areas, insights and companion|Твои разделы, наблюдения и питомец
Your companion|Твой питомец
Grows with everything you do|Растёт от всего, что ты делаешь
Your den|Твоё логово
How it grows|Как он растёт
Energy today:|Энергия сегодня:
Energy only ever goes up. Days off are fine: it just rests and waits for you.|Энергия только растёт. Выходные — это нормально: он просто отдыхает и ждёт тебя.
Nothing yet today. Tick off a task or a habit to start.|Сегодня пока ничего. Отметь задачу или привычку, чтобы начать.
Kid|Малыш
Teen|Подросток
Baby|Младенец
Little|Маленький
Growing up|Подрастает
Grown-up|Взрослый
Level|Уровень
Each minute of focus|Каждая минута фокуса
Finish a workout|Закончить тренировку
Tick off a task|Отметить задачу
Tick off a habit|Отметить привычку
Log your night’s sleep|Записать сон
Log spending|Записать трату
Breathing or a sleep sound|Дыхание или звук для сна
Do a weekly review and set goals|Сделать обзор недели и поставить цели
Finish a focus session of 10 minutes or more and its creature moves in here.|Закончи сеанс фокуса от 10 минут, и его зверёк поселится здесь.
Countdowns|Обратный отсчёт
=Countdown|Обратный отсчёт
Add a countdown|Добавить отсчёт
Add an exam, a deadline or a trip, and see the days left here.|Добавь экзамен, дедлайн или поездку и смотри, сколько осталось дней.
From your calendar and deadlines|Из календаря и сроков
days left|дней осталось
day left|день остался
Insights|Наблюдения
All insights|Все наблюдения
Patterns from your last 8 weeks. They show what tends to go together, not what causes what.|Закономерности за последние 8 недель. Они показывают, что обычно идёт вместе, а не что чем вызвано.
What tends to go together|Что обычно идёт вместе
Every day of the year as a square|Каждый день года — квадратик
Every square is a day|Каждый квадрат — день
What the squares show|Что показывают квадраты
Everything|Всё
Your week, patterns between areas, and the year in squares|Твоя неделя, связи между разделами и год в квадратиках
Your weekly review is ready|Обзор недели готов
This week so far|Эта неделя пока
This week’s goals|Цели на неделю
No goals set for this week. The weekly review asks for up to three, and they sit on Home.|Целей на эту неделю нет. В обзоре недели можно поставить до трёх, и они будут на главной.
Do the weekly review|Сделать обзор недели
Do the weekly review again|Сделать обзор недели ещё раз
About 5 minutes: look back, sort what’s left over, then plan next week. Dingus offers it on Sunday from 16:00 and on Monday.|Около 5 минут: оглянись назад, разбери остатки и спланируй следующую неделю. Dingus предлагает это в воскресенье с 16:00 и в понедельник.
Weekly review|Обзор недели
Same as last week|Как на прошлой неделе
tasks done|задач сделано
of focus|фокуса
of daily habits ticked|ежедневных привычек отмечено
asleep a night, on average|сна за ночь в среднем
sleep a night|сна за ночь
Tap anything that happened|Отметь, что было
Dingus compares the nights after these days with your other nights. You can also tag yesterday when you log your sleep.|Dingus сравнивает ночи после таких дней с остальными ночами. Вчерашний день можно отметить, когда записываешь сон.
Caffeine late|Кофеин поздно
Alcohol|Алкоголь
Big meal late|Плотная еда поздно
Evening workout|Вечерняя тренировка
Screens in bed|Экран в кровати
Stressed|Стресс
Napped|Дневной сон
Unwell|Плохое самочувствие
Other nights|Другие ночи
Sleep and the next day|Сон и следующий день
Habit consistency|Постоянство привычек
Workouts each week|Тренировки по неделям
Focus each week|Фокус по неделям
Spending by day|Траты по дням недели
This month so far|Этот месяц пока
Your busiest day|Твой самый продуктивный день
Gym and focus|Зал и фокус
Habits and tasks|Привычки и задачи
Winding down|Подготовка ко сну
Not enough yet|Пока мало данных
Previous year|Предыдущий год
Next year|Следующий год
Tasks and habits ticked each day|Задачи и привычки, отмеченные за день
Bottom bar|Нижняя панель
Language|Язык
Menus and buttons. You can type in either language whichever you choose.|Меню и кнопки. Печатать можно на любом языке, что бы ты ни выбрал.
Evening starts at|Вечер начинается в
From this time, Home switches to evening: what got done, moving what’s left, tomorrow and winding down. Anything you miss shows up the next morning.|С этого времени главная переходит в вечерний режим: что сделано, перенос остатков, завтра и подготовка ко сну. Пропущенное покажется утром.
Hide or reorder cards, choose the numbers at the top, turn off areas you don’t use, and name your companion.|Скрывай и переставляй карточки, выбирай цифры сверху, выключай ненужные разделы и назови питомца.
Today’s timeline shows|Шкала дня показывает
Timeline starts at|Шкала начинается в
Timeline ends at|Шкала заканчивается в
Hours outside this are hidden so your whole day fits on the screen. If a task is earlier or later, the timeline stretches to show it.|Часы вне этого скрыты, чтобы весь день помещался на экран. Если задача раньше или позже, шкала растянется.
Focus timer|Таймер фокуса
These are the starting lengths on the Focus tab. You can also start focus from a task: tap it, then Focus.|Это начальные длительности на вкладке «Фокус». Фокус можно начать и из задачи: нажми на неё, затем «Фокус».
Task reminders|Напоминания о задачах
Reminder while Dingus is open|Напоминание, пока Dingus открыт
At the start time|Во время начала
Sent as phone notifications, even when Dingus is closed.|Приходят уведомлениями на телефон, даже когда Dingus закрыт.
Your data|Твои данные
Saved to your Claude account. Your phone and laptop show the same tasks.|Сохраняется в твоём аккаунте. На телефоне и ноутбуке одни и те же задачи.
Signed in as|Вход выполнен как
Sign out|Выйти
Export all|Экспортировать всё
Import|Импорт
Paste backup text instead|Вставить текст резервной копии
Paste the text of a Dingus backup here|Вставь сюда текст резервной копии Dingus
Import pasted text|Импортировать вставленный текст
Export saves everything (tasks, habits, focus history, settings) as one file. Keep it somewhere safe, like Google Drive.|Экспорт сохраняет всё (задачи, привычки, историю фокуса, настройки) одним файлом. Храни его в надёжном месте, например в Google Диске.
Dingus version|Версия Dingus
Garnet|Гранат
Ginger|Имбирь
Arc|Дуга
Grape|Виноград
Forest|Лес
Notifications|Уведомления
Morning summary|Утренняя сводка
Quiet while you sleep|Тишина, пока ты спишь
No task reminders between lights out and getting up. Alarms still ring.|Никаких напоминаний о задачах между отбоем и подъёмом. Будильники звонят как обычно.
Card payments|Оплаты картой
Offer to log card payments|Предлагать записать оплаты картой
Allow notification access|Разрешить доступ к уведомлениям
Other calendars|Другие календари
Add a calendar|Добавить календарь
Update now|Обновить сейчас
Shows Google Calendar or your uni timetable on Today, Week and Month, read-only. Uses a private calendar link.|Показывает Google Календарь или университетское расписание на «Сегодня», «Неделе» и «Месяце», только для просмотра. Использует личную ссылку на календарь.
Updates when you open the Dingus app on your phone|Обновится, когда откроешь приложение Dingus на телефоне
Updating…|Обновляется…
Which one|Какой
Google Calendar|Google Календарь
Uni timetable|Расписание в универе
Timetable|Расписание
Calendar link|Ссылка на календарь
Paste any calendar link that ends in .ics (it may start with webcal://).|Вставь любую ссылку на календарь, которая заканчивается на .ics (может начинаться с webcal://).
From your calendar|Из твоего календаря
Add a task for it|Добавить задачу
Count down to it|Отсчитывать дни
All day|Весь день
Edit habits|Изменить привычки
Rename habits, choose how often, or delete them. A habit “3 times a week” counts as done for the week once it’s ticked 3 times.|Переименовывай привычки, выбирай частоту или удаляй их. Привычка «3 раза в неделю» считается выполненной за неделю после трёх отметок.
New habit, e.g. drink water, or gym 3 times a week|Новая привычка, напр. пить воду или зал 3 раза в неделю
Habit name|Название привычки
Delete habit|Удалить привычку
How often|Как часто
Today's habits|Привычки на сегодня
Tick what you’ve done. The rest stay on Today.|Отметь, что сделал. Остальное останется на «Сегодня».
All habits done|Все привычки выполнены
Add a daily habit|Добавить ежедневную привычку
+ Daily habit|+ Ежедневная привычка
Daily habit, e.g. drink creatine|Привычка, напр. пить креатин
New habit|Новая привычка
New routine|Новый распорядок
No routines yet|Распорядков пока нет
A routine is a set of steps you add to a day in one tap, like a morning routine. Each time you add it, you get a fresh checklist.|Распорядок — это набор шагов, который добавляется на день одним нажатием, например утренний распорядок. Каждый раз получаешь новый чек-лист.
Make one below, or open a task with steps and tap “Save as routine”.|Создай ниже или открой задачу с шагами и нажми «Сохранить как распорядок».
Search everything|Искать везде
Search tasks, notes, spending, subscriptions, shopping, workouts, exercises and habits. Type a screen’s name, like Sleep or Settings, to jump there.|Ищи задачи, заметки, траты, подписки, покупки, тренировки, упражнения и привычки. Напиши название экрана, например «Сон» или «Настройки», чтобы перейти туда.
Start focus|Начать фокус
Sound while focusing|Звук во время фокуса
Timer or stopwatch|Таймер или секундомер
Timer settings|Настройки таймера
Keep the screen on|Не выключать экран
While a session runs and Dingus is open.|Пока идёт сеанс и Dingus открыт.
The timer works with the screen off too. If this is on, phone time apps count the whole session as time on Dingus.|Таймер работает и с выключенным экраном. Если включить, приложения учёта времени засчитают весь сеанс как время в Dingus.
Daily goal|Цель на день
More focus time|Больше времени фокуса
Less focus time|Меньше времени фокуса
More break time|Больше перерыва
Less break time|Меньше перерыва
What are you focusing on? (optional)|На чём фокусируешься? (необязательно)
What are you focusing on (optional)|На чём фокусируешься (необязательно)
No sessions yet today|Сегодня сеансов пока нет
sessions today|сеансов сегодня
Full screen|Во весь экран
Auto|Авто
Rain|Дождь
Waves|Волны
Fire|Огонь
Brown noise|Коричневый шум
White noise|Белый шум
Pink noise|Розовый шум
Forest night|Ночной лес
Safe to spend|Можно тратить
In your account|На счёте
See what's safe to spend|Узнай, сколько можно тратить
Set it up|Настроить
Just log spending|Просто записывать траты
Add next payment|Дата поступления
Update|Обновить
Spending and subscriptions|Траты и подписки
Left to spend today|Можно потратить сегодня
Over today’s amount by|Сегодня превышено на
Subscriptions|Подписки
Add a subscription|Добавить подписку
Add Spotify, Netflix, your phone contract and any free trials. Dingus adds each payment to your spending on its date, and warns you on Today the day before, or 3 days before a free trial ends.|Добавь Spotify, Netflix, мобильный тариф и пробные периоды. Dingus добавляет каждый платёж в траты в его день и предупреждает накануне, а о конце пробного периода — за 3 дня.
Payments coming up|Скоро платежи
Renews tomorrow|Продлится завтра
Payment today|Платёж сегодня
Spent or received|Потрачено или получено
What for|На что
picked from what you typed|выбрано по тому, что ты написал
Your usual|Твоё обычное
one tap logs it for today|одно нажатие — и записано на сегодня
Use it|Использовать
Last time|В прошлый раз
Groceries|Продукты
Eating out|Еда вне дома
Going out|Развлечения
Transport|Транспорт
Bills and rent|Счета и аренда
Health|Здоровье
Fun|Удовольствия
Your money|Твои деньги
Only you can see this. Check your banking app for the exact figure.|Это видишь только ты. Точную сумму проверь в банковском приложении.
How much is in your account right now?|Сколько сейчас на счёте?
When does money next come in?|Когда следующее поступление денег?
How much will it be?|Сколько придёт?
If you add it, Dingus adds it to your balance on the day, then asks for the next date.|Если укажешь, Dingus в этот день добавит сумму к балансу и спросит следующую дату.
Student Finance England pays your maintenance loan at the start of each term: late September or early October, January and April. Your exact dates are in your Student Finance account.|Student Finance England выплачивает кредит на проживание в начале каждого семестра: в конце сентября или начале октября, в январе и апреле. Точные даты — в твоём аккаунте Student Finance.
Add when money next comes in, and Dingus will show how much you can spend each day until then.|Укажи, когда придут деньги, и Dingus покажет, сколько можно тратить в день до этого.
Add your payday for a daily budget|Укажи день поступления денег, чтобы видеть бюджет на день
Set up your balance for a daily budget|Укажи баланс, чтобы видеть бюджет на день
It's a free trial|Это пробный период
Dingus warns you before it ends, so you can cancel in time.|Dingus предупредит заранее, чтобы ты не пропустил срок отмены.
Phone contract|Мобильный тариф
Savings goals|Цели накоплений
Add a savings goal|Добавить цель накоплений
Saving for something, like a trip or a laptop? Add a goal and tick off what you put aside.|Копишь на что-то, например на поездку или ноутбук? Добавь цель и отмечай, сколько отложил.
Put money aside|Отложить деньги
Other amount|Другая сумма
Take out|Забрать
Dingus works out how much a week that is. Savings goals don’t change your balance: they’re a record of what you’ve put aside.|Dingus посчитает, сколько это в неделю. Цели не меняют баланс: это учёт того, что ты отложил.
Reached. Well done.|Цель достигнута. Молодец.
Card payments to log|Оплаты картой для записи
From your bank’s notifications|Из уведомлений банка
Card payment|Оплата картой
Shopping list|Список покупок
Your list is empty|Список пуст
Type what you need in the box below, separated by commas:|Напиши, что нужно, в поле ниже через запятую:
Dingus sorts it into supermarket aisles.|Dingus разложит по отделам магазина.
You can also share a recipe's ingredients to Dingus from your browser to add them all at once.|Можно также поделиться ингредиентами рецепта из браузера, чтобы добавить всё сразу.
Buy again|Купить снова
usually about now|обычно примерно сейчас
In the trolley|В тележке
Done shopping, log what I spent|Покупки сделаны, записать трату
Done shopping|Покупки сделаны
Total paid|Всего заплачено
Just clear the list|Просто очистить список
All shops|Все магазины
Usual shop|Обычные покупки
Save as usual shop|Сохранить как обычные покупки
Add a loyalty card|Добавить карту лояльности
Share list|Поделиться списком
Which card|Какая карта
Card number|Номер карты
The long number on the card|Длинный номер на карте
Turn your screen brightness up if the scanner struggles.|Прибавь яркость экрана, если сканер не считывает.
Price each|Цена за штуку
Note|Заметка
Shop|Магазин
Aisle|Отдел
How many|Сколько
Fewer|Меньше
Item|Товар
Bakery|Выпечка
Fruit and veg|Фрукты и овощи
Meat and fish|Мясо и рыба
Dairy and eggs|Молочное и яйца
Frozen|Заморозка
Cupboard|Бакалея
Snacks|Перекусы
Drinks|Напитки
Household|Для дома
Toiletries|Гигиена
Start an empty workout|Начать пустую тренировку
Your workouts|Твои тренировки
New workout|Новая тренировка
Edit workout|Изменить тренировку
Save the workouts you repeat, like Push, Pull and Legs, and start them in one tap with last time’s weights ready.|Сохрани повторяющиеся тренировки, например «Жим», «Тяга» и «Ноги», и запускай одним нажатием с весами с прошлого раза.
Nothing yet this week.|На этой неделе пока ничего.
No workouts yet this week|На этой неделе тренировок пока нет
No workouts logged yet|Тренировок пока нет
Workout in progress|Идёт тренировка
workout in progress|идёт тренировка
Best sets|Лучшие подходы
Ranked by estimated one-rep max.|По оценке максимума на один повтор.
How it works|Как это работает
Last 4 weeks|Последние 4 недели
Steady|Без изменений
New|Новое
Change in your best set’s estimated one-rep max. Tap one for its history.|Изменение расчётного максимума лучшего подхода. Нажми, чтобы увидеть историю.
Add exercise|Добавить упражнение
Add set|Добавить подход
Remove set|Убрать подход
Remove exercise|Убрать упражнение
Discard workout|Удалить тренировку
Workout name|Название тренировки
Rest after each set|Отдых после подхода
No rest timer|Без таймера отдыха
Last time|В прошлый раз
Finish workout?|Закончить тренировку?
Keep going|Продолжить
Save workout|Сохранить тренировку
Save as a workout|Сохранить как тренировку
Start the same exercises next time in one tap.|В следующий раз эти упражнения запустятся одним нажатием.
No sets logged, but you can still save it and it counts as a workout.|Подходов нет, но можно сохранить — тренировка засчитается.
kg lifted|кг поднято
new bests|новых рекордов
new best|новый рекорд
Exercises|Упражнения
No exercises yet.|Упражнений пока нет.
Search, e.g. bench|Поиск, напр. жим
Aim|Цель
Next time|В следующий раз
Add weight|Добавь вес
Warm-up|Разминка
Plates each side|Блины с каждой стороны
Best set|Лучший подход
Chest|Грудь
Back|Спина
Legs|Ноги
Shoulders|Плечи
Arms|Руки
Core|Пресс
All|Все
body weight|свой вес
Bench press|Жим лёжа
Dumbbell bench press|Жим гантелей лёжа
Incline dumbbell press|Жим гантелей на наклонной
Chest press machine|Жим в тренажёре
Cable fly|Сведение в кроссовере
Push-up|Отжимания
Dips|Брусья
Deadlift|Становая тяга
Barbell row|Тяга штанги в наклоне
Dumbbell row|Тяга гантели в наклоне
Pull-up|Подтягивания
Chin-up|Подтягивания обратным хватом
Lat pulldown|Тяга верхнего блока
Seated cable row|Тяга нижнего блока
Face pull|Тяга к лицу
Back squat|Приседания со штангой
Leg press|Жим ногами
Romanian deadlift|Румынская тяга
Goblet squat|Гоблет-присед
Bulgarian split squat|Болгарские выпады
Walking lunge|Выпады в ходьбе
Hip thrust|Ягодичный мост
Leg extension|Разгибание ног
Leg curl|Сгибание ног
Calf raise|Подъём на носки
Overhead press|Жим стоя
Dumbbell shoulder press|Жим гантелей сидя
Lateral raise|Махи в стороны
Rear delt fly|Разводка на заднюю дельту
Shrug|Шраги
Barbell curl|Подъём штанги на бицепс
Dumbbell curl|Подъём гантелей на бицепс
Hammer curl|Молотки
Triceps pushdown|Разгибание на трицепс в блоке
Skull crusher|Французский жим
Overhead triceps extension|Разгибание из-за головы
Plank (seconds)|Планка (секунды)
Crunch|Скручивания
Hanging leg raise|Подъём ног в висе
Ab wheel|Ролик для пресса
Cable crunch|Скручивания в блоке
Lights out|Отбой
Going to sleep|Ложусь спать
Change times|Изменить время
Just woke up? Log it|Только проснулся? Запиши
Make sure alarms ring|Чтобы будильники звонили
Allow notifications|Разрешить уведомления
So alarms and bedtime reminders can show up|Чтобы появлялись будильники и напоминания о сне
Allow full-screen alarms|Разрешить будильник на весь экран
So the alarm shows over the lock screen|Чтобы будильник показывался поверх экрана блокировки
Allow alarms and reminders|Разрешить будильники и напоминания
So alarms ring at the exact minute|Чтобы будильники звонили минута в минуту
Let Dingus run in the background|Разрешить Dingus работать в фоне
Samsung can put apps to sleep. Choose “Unrestricted”.|Samsung может усыплять приложения. Выбери «Без ограничений».
Add an alarm|Добавить будильник
New alarm|Новый будильник
Edit alarm|Изменить будильник
Alarm time|Время будильника
Alarms ring from the Dingus app on your phone. You can set them here and they sync.|Будильники звонят из приложения Dingus на телефоне. Здесь их можно настроить — они синхронизируются.
Pick from your phone’s alarm sounds in the Dingus app on your phone.|Выбрать звук из мелодий телефона можно в приложении Dingus на телефоне.
Morning melody|Утренняя мелодия
Use Morning melody|Вернуть утреннюю мелодию
Hear it|Послушать
A tune you can hum, in the key of C at 110 beats a minute. Studies at RMIT found melodic alarms like this leave people less groggy than beeping ones.|Мелодия, которую можно напеть, в до мажоре, 110 ударов в минуту. Исследования RMIT показали, что после таких мелодичных будильников люди меньше «ватные», чем после пищащих.
Start quietly|Начинать тихо
Gets louder over the first minute|Становится громче в течение первой минуты
Vibrate|Вибрация
Snoozes allowed|Сколько раз можно отложить
No limit|Без ограничений
To stop it|Чтобы выключить
Maths|Примеры
Type a sentence|Набрать фразу
Memory|Память
Shake|Потрясти
How hard|Сложность
Easy|Легко
Normal|Обычно
Hard|Сложно
Wake-up check|Проверка подъёма
After you stop the alarm, Dingus asks if you’re up. If you don’t tap “I’m up” within 100 seconds, it rings again.|После выключения будильника Dingus спросит, встал ли ты. Если не нажмёшь «Я встал» за 100 секунд, он зазвонит снова.
Skip next time|Пропустить следующий раз
Test it now|Проверить сейчас
Your sleep|Твой сон
Your sleep day|Твой день для сна
Get daylight|Выйди на свет
Within an hour of getting up: 5–10 min outside if it’s sunny, about 20 if it’s cloudy. It sets your body clock for tonight.|В течение часа после подъёма: 5–10 минут на улице, если солнечно, и около 20, если пасмурно. Это настраивает внутренние часы на ночь.
Last coffee or tea|Последний кофе или чай
Last coffee or tea by|Последний кофе или чай до
Nap window|Время для дневного сна
If you need one: 20–30 min, finished before 15:00. Longer or later naps make it harder to fall asleep.|Если нужно: 20–30 минут и закончить до 15:00. Более долгий или поздний сон мешает уснуть вечером.
Last alcoholic drink|Последний алкоголь
Alcohol helps you drop off but breaks up sleep later in the night. Stop 4 hours before bed, or skip it.|Алкоголь помогает заснуть, но разбивает сон во второй половине ночи. Остановись за 4 часа до сна или обойдись без него.
Last big meal|Последний плотный приём пищи
Finish eating properly 3 hours before lights out. A small snack later is fine.|Плотно поешь за 3 часа до отбоя. Небольшой перекус позже — нормально.
Hard workouts done|Тяжёлые тренировки закончены
Exercise helps you sleep, but hard sessions in the last 2 hours before bed can keep you wired.|Спорт помогает спать, но тяжёлая тренировка за 2 часа до сна может не дать успокоиться.
Wind down|Подготовка ко сну
Dim the lights, put work away, something calm.|Приглуши свет, убери работу, займись чем-то спокойным.
Phone away|Телефон в сторону
Screens off and out of reach of the bed. Set your alarm first.|Экраны выключены и подальше от кровати. Сначала заведи будильник.
Wind-down reminder|Напоминание о подготовке ко сну
Lights-out reminder|Напоминание об отбое
Caffeine cut-off reminder|Напоминание о последнем кофе
Sleep times|Время сна
Pick the time you want to get up every day, then how much sleep you need. Dingus works back to a lights-out time.|Выбери, во сколько хочешь вставать каждый день, и сколько тебе нужно спать. Dingus рассчитает время отбоя.
Get up at|Подъём в
Most adults need 7 to 9 hours. Lights out is that long before you get up.|Большинству взрослых нужно 7–9 часов. Отбой — на столько раньше подъёма.
Caffeine keeps working for hours: a 2023 review found coffee needs about 9 hours before bed to stop cutting your sleep.|Кофеин действует часами: обзор 2023 года показал, что кофе нужно пить примерно за 9 часов до сна, чтобы он не сокращал сон.
Log last night|Записать прошлую ночь
Log a night|Записать ночь
Add a night|Добавить ночь
Sleep log|Дневник сна
Sleep diary|Дневник сна
Last night|Прошлая ночь
About 10 seconds. Best guesses are fine: this is for spotting patterns, not getting it perfect.|Около 10 секунд. Примерные ответы подойдут: это для поиска закономерностей, а не для точности.
Into bed|Лёг
Woke up|Проснулся
How rested do you feel?|Насколько ты отдохнул?
Very tired|Очень устал
Tired|Устал
Rested|Отдохнул
Very rested|Отлично отдохнул
More detail: falling asleep, waking in the night, the day before|Подробнее: засыпание, пробуждения ночью, день накануне
How long did it take to fall asleep?|Сколько засыпал?
Under 10 min|Меньше 10 мин
10–30 min|10–30 мин
30–60 min|30–60 мин
Over an hour|Больше часа
How many times did you wake up in the night?|Сколько раз просыпался ночью?
3 or more|3 и больше
Awake in total|Всего не спал
Under 15 min|Меньше 15 мин
15–30 min|15–30 мин
The day before, did any of these happen?|Было ли что-то из этого накануне?
Delete night|Удалить ночь
in bed|в кровати
asleep, about|сна, примерно
of the time in bed asleep|времени в кровати во сне
asleep a night|сна за ночь
of time in bed spent asleep (aim for 85%+)|времени в кровати во сне (цель — 85%+)
how much your wake-up time varies|насколько меняется время подъёма
to fall asleep|чтобы уснуть
Fairly steady|Довольно стабильно
Varies a lot|Сильно скачет
About the sleep you’re aiming for.|Примерно столько, сколько ты хочешь спать.
To pay back sleep debt, go to bed a little earlier for a few nights rather than sleeping in: getting up at the same time keeps your body clock steady.|Чтобы вернуть недосып, ложись немного раньше несколько ночей, а не отсыпайся утром: подъём в одно время держит внутренние часы стабильными.
Each morning, Dingus asks how you slept. After a few nights you’ll see your patterns here.|Каждое утро Dingus спрашивает, как ты спал. Через несколько ночей здесь появятся закономерности.
When you can’t sleep|Когда не спится
Can’t sleep|Не спится
What to do, and it notes the time you were awake|Что делать — и отметит, сколько ты не спал
Write tomorrow’s to-do list|Записать дела на завтра
Gets it out of your head|Чтобы выбросить из головы
Write down what’s on your mind|Запиши, что крутится в голове
It goes on tomorrow’s list|Это попадёт в список на завтра
Slow breathing|Медленное дыхание
4-7-8, three minutes|4-7-8, три минуты
Cyclic sighing|Циклические вздохи
Box breathing|Квадратное дыхание
4-7-8 breathing|Дыхание 4-7-8
In, hold, out, hold, four seconds each.|Вдох, задержка, выдох, задержка — по четыре секунды.
In for 4, hold for 7, out for 8. A slow one for falling asleep.|Вдох на 4, задержка на 7, выдох на 8. Медленное, для засыпания.
In through the nose, a second top-up breath, then a long breath out. Lifted mood more than meditation in a Stanford study.|Вдох носом, второй короткий довдох, затем долгий выдох. В исследовании Стэнфорда улучшал настроение сильнее медитации.
Get comfortable|Устройся поудобнее
Breathe in|Вдох
Breathe out|Выдох
Hold|Задержка
Top up|Довдох
Slowly out|Медленный выдох
Done. Well breathed.|Готово. Хорошо подышал.
Sleep sounds|Звуки для сна
Turn off after|Выключить через
1 hour|1 час
1½ hours|1,5 часа
Keeps playing with the screen off, then fades out gently.|Играет с выключенным экраном, затем плавно затихает.
Bedside clock|Часы у кровати
Close the bedside clock|Закрыть часы у кровати
Stop sound|Остановить звук
I’m up|Я встал
In bed since|В кровати с
The screen gets brighter in the last 15 minutes before your alarm.|За 15 минут до будильника экран становится ярче.
What helps|Что помогает
Get up at the same time every day, weekends too, even after a bad night. It’s the strongest signal to your body clock.|Вставай в одно и то же время каждый день, и в выходные тоже, даже после плохой ночи. Это самый сильный сигнал для внутренних часов.
Only go to bed when you feel sleepy. If you’re still awake after about 20 minutes, get up and do something calm until you are.|Ложись, только когда хочется спать. Если через 20 минут не уснул, встань и займись чем-то спокойным, пока не захочется спать.
An hour before lights out: dim lights, no work, phone away from the bed.|За час до отбоя: приглушённый свет, никакой работы, телефон подальше от кровати.
If sleep has been hard for a few months or is affecting your days, talk to a GP. Therapy for insomnia (CBT-I) works well, and the NHS offers a free online course called Sleepio in many areas.|Если со сном тяжело уже несколько месяцев или это мешает днём, обратись к GP. Терапия бессонницы (КПТ-И) хорошо работает, и NHS во многих районах бесплатно предлагает онлайн-курс Sleepio.
Anything on your mind for tomorrow?|Что-то на завтра крутится в голове?
One per line. They go on tomorrow’s list, so you can stop holding them in your head.|По одному в строке. Они попадут в список на завтра, и можно перестать держать их в голове.
Writing tomorrow’s to-do list at bedtime helped people fall asleep faster in a sleep-lab study.|В исследовании сомнологов список дел на завтра перед сном помогал засыпать быстрее.
Tomorrow’s list|Список на завтра
Add to tomorrow|Добавить на завтра
Back to bed|Обратно в кровать
Awake for|Не сплю уже
It’s OK.|Это нормально.
Everyone has nights like this, and one bad night won’t hurt you. Try not to check the time.|У всех бывают такие ночи, и одна плохая ночь тебе не навредит. Постарайся не смотреть на время.
Still awake after about 20 minutes?|Не спишь уже минут 20?
Get up and sit somewhere else in dim light. Do something calm: read, gentle stretching, quiet music.|Встань и посиди в другом месте при тусклом свете. Займись чем-то спокойным: чтение, лёгкая растяжка, тихая музыка.
Go back to bed when you feel sleepy|Возвращайся в кровать, когда захочется спать
, not before. Your bed stays a place for sleeping, not lying awake.|, не раньше. Кровать — место для сна, а не для лежания без сна.
Keep tomorrow’s alarm.|Не меняй завтрашний будильник.
Getting up at your usual time, even after a bad night, helps you sleep better the next night.|Подъём в обычное время даже после плохой ночи помогает лучше спать следующей ночью.
Get up at the same time each day, even after a bad night|Вставай в одно время каждый день, даже после плохой ночи
Past lights out. Phone down, sleep well.|Время отбоя прошло. Телефон в сторону, спокойной ночи.
Tap Stop to turn it off.|Нажми «Стоп», чтобы выключить.
Fades out after|Затихнет через
Step 1 of 3|Шаг 1 из 3
Step 2 of 3|Шаг 2 из 3
Step 3 of 3|Шаг 3 из 3
Your week|Твоя неделя
What do you want to do?|Что хочешь сделать?
Same as the week before|Как неделей раньше
Use the arrows|Используй стрелки
Tesco Clubcard|Tesco Clubcard
English|English
Spotify|Spotify
min|мин
=focus|фокус
=habits|привычки
=sets|подходов
=spent|потрачено
=tasks|задачи
=this week|на этой неделе
=time|время
=workouts|тренировки
=and|и
=to|до
=ok|нормально
Back to Life|Назад в «Жизнь»
Done this set|Подход выполнен
Undo this set|Отменить подход
Days of this week|Дни этой недели
A new personal best|Новый личный рекорд
Pick a date|Выбери дату
of 100. Ready when you are. Tick anything off to give it energy.|из 100. Готов, когда ты готов. Отметь что-нибудь, чтобы дать ему энергию.
e.g. Lecture at 9|напр. Лекция в 9
e.g. Spotify|напр. Spotify
e.g. Statistics exam|напр. Экзамен по статистике
e.g. Summer trip|напр. Поездка летом
e.g. Tesco|напр. Tesco
e.g. meal deal|напр. обед
e.g. student loan|напр. студенческий кредит
e.g. £4.50 lunch|напр. £4.50 обед
e.g. Push day|напр. День жима
e.g. the big pack, or brand|напр. большая упаковка или марка
e.g. 3500|напр. 3500
e.g. email tutor about the essay|напр. написать тьютору про эссе
Add milk, eggs…|Добавь молоко, яйца…
Add to the list… e.g. milk, 2 bread, eggs|Добавь в список… напр. молоко, 2 хлеба, яйца
milk, 2 bread, eggs|молоко, 2 хлеба, яйца
Log spending… e.g. £4.50 meal deal, or +£20 from mum|Запиши трату… напр. £4.50 обед или +£20 от мамы
Add a task… e.g. gym mon 18:00 1h every week|Добавь задачу… напр. зал пн 18:00 1ч каждую неделю
Calendar file (.ics)|Файл календаря (.ics)
Google Calendar then reminds you on your phone, even when Dingus is closed.|Тогда Google Календарь напомнит на телефоне, даже когда Dingus закрыт.
A deadline counts down on Today, separate from the day you plan to do it.|Срок отсчитывается на «Сегодня» отдельно от дня, на который ты запланировал задачу.
When you pay by card, Dingus asks “Log £4.50 at Tesco?”, and one tap adds it. Nothing is added until you tap.|Когда ты платишь картой, Dingus спрашивает: «Записать £4.50 в Tesco?», и одно нажатие добавляет трату. Без нажатия ничего не записывается.
Android asks you to switch Dingus on under “Notification access”. It only reads notifications from banking and wallet apps.|Android попросит включить Dingus в разделе «Доступ к уведомлениям». Он читает уведомления только банковских приложений и кошельков.
On your laptop, open|На ноутбуке открой
and sign in.|и войди.
On the left, point at your calendar, tap the|Слева наведи на свой календарь, нажми
three dots|три точки
, then|, затем
Scroll down to|Пролистай до раздела
and copy|и скопируй
(it ends in .ics).|(заканчивается на .ics).
Paste it below. Keep it private: anyone with the link can see your calendar.|Вставь её ниже. Никому не показывай: по ссылке виден весь календарь.
Your timetable is most likely in your uni|Твоё расписание, скорее всего, есть в университетском
. Open|. Открой
on your laptop and sign in with your uni account.|на ноутбуке и войди через университетский аккаунт.
Tap the|Нажми
cog|шестерёнку
(Settings), then|(Settings), затем
, choose|, выбери
Under|В разделе
Copy the|Скопируй ссылку
link and paste it below. If publishing is turned off for students, ask the IT Service Desk, or export the timetable from your university’s app.|и вставь её ниже. Если студентам публикация недоступна, обратись в IT Service Desk или экспортируй расписание из приложения университета.
· one tap logs it for today|· одно нажатие — и записано на сегодня
· picked from what you typed|· выбрано по тому, что ты написал
Week|Неделя
5 more minutes|Ещё 5 минут
Alarm deleted|Будильник удалён
=In 10 min|Через 10 мин
=In 1 hour|Через час
Press Back again to close Dingus|Нажми «Назад» ещё раз, чтобы закрыть Dingus
Break over.|Перерыв окончен.
Calendar removed|Календарь удалён
Card deleted|Карта удалена
Card saved|Карта сохранена
Check the times|Проверь время
Choose a sound in the Dingus app on your phone|Выбери звук в приложении Dingus на телефоне
=Copied|Скопировано
Couldn’t copy|Не получилось скопировать
Countdown deleted|Отсчёт удалён
Countdown saved|Отсчёт сохранён
Day planned · +10 energy|День спланирован · +10 энергии
=Deleted|Удалено
Done for the day · +10 energy. Sleep well.|День закрыт · +10 энергии. Спокойной ночи.
Four places at most. Take one off first.|Не больше четырёх. Сначала убери один.
Give it a name|Дай название
Give the workout a name|Дай тренировке название
Goal deleted|Цель удалена
Goal saved|Цель сохранена
Habit deleted|Привычка удалена
Home layout reset|Главная снова как по умолчанию
=Importing…|Импорт…
Keep at least two places|Оставь хотя бы два
List copied. Paste it into a message.|Список скопирован. Вставь его в сообщение.
=Marked done|Отмечено
Night deleted|Ночь удалена
=Night saved|Ночь сохранена
Notifications weren’t allowed|Уведомления не разрешены
One moment, then try again.|Секунду, потом попробуй снова.
Paste the full link, starting with https:// or webcal://|Вставь полную ссылку, начиная с https:// или webcal://
Pick a date after today for the next payment|Выбери дату после сегодняшней для следующей выплаты
=Pick a time|Выбери время
Pick a time to get up|Выбери время подъёма
Rest over. Next set!|Отдых окончен. Следующий подход!
Routine deleted|Распорядок удалён
Routine saved|Распорядок сохранён
=Saved|Сохранено
Select all and copy|Выдели всё и скопируй
=Stopped|Остановлено
Test alarm in 8 seconds. Lock your phone to see it properly.|Тестовый будильник через 8 секунд. Заблокируй телефон, чтобы увидеть всё как есть.
Type a target, like 500|Введи цель, например 500
=Type an amount|Введи сумму
Type an amount, like 4.50|Введи сумму, например 4.50
Type the name and the card number|Введи название и номер карты
Type the price, like 11.99|Введи цену, например 11.99
Type the weight first|Сначала введи вес
Type what you paid, like 23.40|Введи, сколько заплатил, например 23.40
Type your balance, like 1234.56|Введи баланс, например 1234.56
Up to 6. Turn one off first.|Не больше 6. Сначала выключи одну.
Usual shop cleared|Обычные покупки очищены
Weekly review done · +50 energy|Обзор недели готов · +50 энергии
Workout deleted|Тренировка удалена
Workout discarded|Тренировка отменена
Your browser can’t play this|Браузер не может это воспроизвести
Type how many seconds first|Сначала введи секунды
Type how many reps first|Сначала введи повторы
Pick the day the trial ends|Выбери день окончания пробного периода
Pick the next payment date (today or later)|Выбери дату следующего платежа (сегодня или позже)
Added. Downloading it now…|Добавлено. Загружаю…
Added. It downloads next time you open the Dingus app on your phone.|Добавлено. Загрузится, когда ты в следующий раз откроешь Dingus на телефоне.
Nothing written|Ничего не написано
Your storage is full. Delete some old tasks to add more.|Хранилище заполнено. Удали старые задачи, чтобы добавить новые.
Couldn't save that change. Check your connection and try again.|Не удалось сохранить изменение. Проверь интернет и попробуй снова.
A subscription payment was added to your spending.|Платёж по подписке добавлен в расходы.
Already on your list|Уже в списке
Everything from your usual shop is already on the list|Всё из обычных покупок уже в списке
That file isn't a Dingus backup.|Это не резервная копия Dingus.
=Add date|Добавить дату
=Show|Показать
Time to wind down|Пора готовиться ко сну
Time for bed. Tap to set your alarm and say good night.|Пора спать. Нажми, чтобы поставить будильник и пожелать спокойной ночи.
After a full night|Полная ночь
After a short night|Короткая ночь
Last coffee or tea for today|Последний кофе или чай на сегодня
Not ticked yet today|Сегодня ещё не отмечено
Focus session running|Идёт сессия фокуса
=Break|Перерыв
=Break over|Перерыв окончен
Tap to start the next round|Нажми, чтобы начать следующий раунд
Flow mode: no timer, stop when you’re ready|Режим потока: без таймера, остановись, когда будешь готов
Tap to open Dingus|Нажми, чтобы открыть Dingus
Day complete|Всё сделано
=Waking up|Пробуждение
=Warming up|Разгон
=Morning peak|Утренний пик
=Steady|Ровно
=Afternoon dip|Дневной спад
=Picking up|Подъём
=Evening peak|Вечерний пик
=Evening|Вечер
=Melatonin window|Окно мелатонина
=Melatonin|Мелатонин
=Before your day|До начала дня
=Past lights out|Отбой уже прошёл
Sleep inertia: everyone is slower for about 90 minutes. Daylight, water and moving help.|Инерция сна: первые 90 минут все медленнее. Помогают дневной свет, вода и движение.
Energy is climbing. Good for planning the day and easy starts.|Энергия растёт. Хорошо, чтобы спланировать день и начать с простого.
Your sharpest hours. Do the hardest thing on your list now.|Самые ясные часы. Сделай сейчас самое трудное из списка.
Still good for focused work. A good time for lunch.|Всё ещё хорошо для сосредоточенной работы. Хорошее время для обеда.
A natural slump, not laziness. Keep it for easy tasks or a walk. If you nap, 20 minutes at most.|Естественный спад, а не лень. Оставь это время для лёгких дел или прогулки. Если спать днём, то не больше 20 минут.
Your second wind is on its way.|Скоро откроется второе дыхание.
A second high. Good for the gym, practice or seeing people.|Второй подъём. Хорошо для зала, практики или встреч с людьми.
Energy eases off. Lighter tasks, and getting ready for tomorrow.|Энергия спадает. Лёгкие дела и подготовка к завтрашнему дню.
The easiest time to fall asleep. Start winding down.|Сейчас уснуть легче всего. Начинай готовиться ко сну.
Your body is ready for sleep. Phone down, lights off.|Тело готово ко сну. Телефон в сторону, свет выключить.
Your energy today|Твоя энергия сегодня
=Details|Подробнее
=Peak|Пик
=Dip|Спад
Log a few nights to make this yours|Запиши несколько ночей, и прогноз станет твоим
No sleep debt this week|На этой неделе нет недосыпа
With 3 or more nights logged, sleep debt shapes the curve: less sleep means lower peaks and a deeper dip.|Когда записано 3 ночи или больше, недосып меняет кривую: меньше сна — ниже пики и глубже спад.
Your peaks are at full strength.|Пики в полную силу.
Your peaks are lower and the dip is deeper today. An earlier night or two pays it back.|Сегодня пики ниже, а спад глубже. Пара ранних ночей всё вернёт.
Why it looks like this: two things set your energy. Sleep pressure builds the longer you’re awake, and your body clock pushes back against it, strongest in the late morning and early evening. The dip is when the push briefly eases.|Почему так: энергию задают две вещи. Давление сна растёт, чем дольше ты не спишь, а биологические часы сопротивляются ему, сильнее всего поздним утром и ранним вечером. Спад — это когда их сопротивление ненадолго ослабевает.
Change sleep times|Изменить время сна
Your sharpest hours. A good slot for|Самые ясные часы. Хорошее время для:
Your sharpest hours. Save them for your hardest task.|Самые ясные часы. Оставь их для самого трудного дела.
Day arc and energy|Дуга дня и энергия
Remind me|Напоминать
Add a time|Добавить время
On your phone|На телефоне
Reminder time|Время напоминания
Remove reminder|Убрать напоминание
Rename habits, choose how often, set reminders, or delete them. A habit “3 times a week” counts as done for the week once it’s ticked 3 times.|Переименовывай привычки, выбирай частоту, ставь напоминания или удаляй их. Привычка «3 раза в неделю» считается выполненной за неделю, когда отмечена 3 раза.
Sounds when you tick things off|Звуки, когда отмечаешь дела
A small sound for ticks, holding a habit and finishing your day. Quiet when your phone is on silent or vibrate.|Короткий звук, когда отмечаешь дело, удерживаешь привычку и закрываешь день. Молчит, когда телефон в беззвучном режиме или на вибрации.
=Sounds|Звуки
=Morning|Утро
=Afternoon|День
=Any time|В любое время
=Free|Свободно
Nothing without a time|Ничего без времени
Show as a list|Показать списком
Show as a timeline|Показать шкалой времени
Timeline (or pinch out)|Шкала времени (или разведи пальцы)
List (or pinch in)|Список (или сведи пальцы)
More colours|Больше цветов
Pick any colour|Выбрать любой цвет
=Any colour|Любой цвет
=tasks today|задач на сегодня
Nothing planned. Tap + to add a task.|Ничего не запланировано. Нажми +, чтобы добавить задачу.
Keep ticking tasks and habits, focusing and logging for a couple of weeks. Patterns between areas show up here as soon as there’s enough to compare.|Отмечай задачи и привычки, занимайся и веди записи пару недель. Закономерности появятся здесь, как только будет что сравнить.
After a couple of weeks, patterns between your tasks, habits, focus, gym, sleep and spending show up here.|Через пару недель здесь появятся закономерности между задачами, привычками, фокусом, залом, сном и тратами.
Nothing spent yet this month.|В этом месяце трат пока нет.
Tell Dingus how much is in your account and when money next comes in (like your next student loan payment). It takes off your subscriptions and works out how much you can spend each day until then.|Укажи, сколько у тебя на счёте и когда придут следующие деньги (например, стипендия). Dingus вычтет подписки и посчитает, сколько можно тратить в день до этого.
Nothing logged yet. Type something like|Пока ничего не записано. Напиши, например,
in the box at the bottom, or tap Log spending.|в поле внизу или нажми «Записать трату».
=£4.50 meal deal|£4.50 обед
Tick a set when you finish it. Dingus fills in last time’s weights, starts a rest timer (3 minutes for big lifts, 60–90 seconds for small ones) and tells you when you beat your best.|Отмечай подход, когда закончишь. Dingus подставит веса с прошлого раза, запустит таймер отдыха (3 минуты для базовых упражнений, 60–90 секунд для небольших) и скажет, когда ты побьёшь рекорд.
Ready when you are. Tick anything off to give it energy.|Готов, когда ты готов. Отметь что-нибудь, чтобы дать ему энергию.
=Full of energy. Anything else today is a bonus.|Полон энергии. Всё остальное сегодня — бонус.
=Getting stronger.|Набирается сил.
=Warming up.|Разогревается.
=Left to do|Осталось сделать
=All wrapped up|Всё закончено
Nothing left over from today.|С сегодняшнего дня ничего не осталось.
Fades out gently at the end. Leave Dingus open and turn your screen off.|В конце мягко затихает. Оставь Dingus открытым и выключи экран.
=Emoji|Эмодзи
Type or paste any emoji|Введи или вставь любой эмодзи
=Any emoji|Любой эмодзи
Your sleep range|Твой диапазон сна
Your focus range|Твой диапазон фокуса
Your training range|Твой диапазон тренировок
2 to 4 workouts a week: the NHS suggests strength work at least twice a week, and most people recover well from up to 4.|2–4 тренировки в неделю: NHS советует силовые хотя бы дважды в неделю, а до 4 большинство людей хорошо восстанавливается.
Hours asleep over the last 14 nights, with your range shaded|Часы сна за последние 14 ночей, диапазон закрашен
Minutes of focus over the last 14 days, with your range shaded|Минуты фокуса за последние 14 дней, диапазон закрашен
Workouts a week over the last 8 weeks, with 2 to 4 shaded|Тренировки в неделю за последние 8 недель, от 2 до 4 закрашено
Your phone is blocking reminders|Телефон блокирует напоминания
Your phone could make reminders late|Из-за телефона напоминания могут опаздывать
Without this, reminders never show|Без этого напоминания не появляются
Without this, reminders never show, and alarms ring with nothing on screen to stop them|Без этого напоминания не появляются, а будильник звонит без кнопки на экране
Switch on “Task reminders”|Включи «Напоминания о задачах»
They’re switched off for Dingus in your phone’s settings|Они выключены для Dingus в настройках телефона
So they come at the exact minute, not late|Чтобы приходили минута в минуту, а не с опозданием
=Fix it|Исправить
=Not now|Не сейчас
=Leave them|Не трогать
=Review them|Посмотреть
Did you finish this yesterday?|Вчера удалось закончить?
Did you finish these yesterday?|Вчера удалось всё закончить?
=Finished it|Готово
=Move to today|На сегодня
=Drop it|Убрать
=Save as task|Сохранить как задачу
=Make it a habit|Сделать привычкой
Press Add, then tick it off on Home.|Нажми «Добавить», а потом отмечай на Главной.
=Every day|Каждый день
Habits to sort out|Привычки, которые стоит разобрать
Switch off any you want to keep exactly as they are. Dingus saves a full copy first, and you can undo it.|Выключи те, которые менять не надо. Сначала Dingus сохранит полную копию, и всё можно отменить.
=Later|Позже
Reminders for things with a time|Напоминания о делах со временем
Reminder for things with no time|Напоминание о делах без времени
Tasks with a date but no time remind you then. Deadlines remind you the day before too.|В это время приходят напоминания о задачах с датой, но без времени. О сроках — ещё и накануне.
Reminder check|Проверка напоминаний
Notifications allowed|Уведомления разрешены
Task reminders switched on|Напоминания о задачах включены
Exact times allowed|Точное время разрешено
Runs in the background|Работает в фоне
Send a test reminder|Отправить пробное напоминание
It comes in about 10 seconds. Lock your phone to see it properly.|Придёт примерно через 10 секунд. Заблокируй телефон, чтобы увидеть его как обычно.
If nothing came, check that Do Not Disturb is off and the volume is up.|Если ничего не пришло, проверь, что режим «Не беспокоить» выключен, а звук включён.
Test reminder on its way. Lock your phone to see it.|Пробное напоминание скоро придёт. Заблокируй телефон, чтобы его увидеть.
Edit event|Изменить событие
Type a name for the event|Введи название события
New event|Новое событие
=Event|Событие
=Task|Задача
=All day|Весь день
=On chosen days|По выбранным дням
=Weekdays|Будни
=Weekends|Выходные
=Ring anyway|Всё равно напомнить
=Due today|Срок сегодня
=Due tomorrow|Срок завтра
=For today|На сегодня
=This evening|Сегодня вечером
Pick at least one day|Выбери хотя бы один день
Left as they are|Оставлено как есть
=Put back|Вернуть
=Weekly copy|Копия за неделю
=Before a change|Перед изменением
Save a copy now|Сохранить копию сейчас
Copy saved on this device|Копия сохранена на этом устройстве
Couldn’t save a copy just now|Сейчас не удалось сохранить копию
Couldn’t save a copy first, so nothing was changed|Не удалось сначала сохранить копию, поэтому ничего не изменено
That copy couldn’t be opened|Эту копию не удалось открыть
Collecting everything…|Собираю всё…
=Importing…|Импорт…
Couldn’t read everything just now. Check your connection and try again.|Не удалось всё прочитать. Проверь интернет и попробуй ещё раз.
You’re offline, so this is the copy on this device|Нет интернета, поэтому это копия с этого устройства
=focus|фокус
=sleep|сон
=money|деньги
=gym|зал
=shopping|покупки
=food|еда
=phone time|время в телефоне
=reviews and countdowns|обзоры и обратные отсчёты
=music and hobbies|музыка и увлечения
=Music, hobbies and laptop|Музыка, увлечения и ноутбук
=Spend|Трата
=Shop|Купить
An event starts and ends by itself. There’s nothing to tick, and it’s never overdue.|Событие начинается и заканчивается само. Отмечать ничего не нужно, и просроченным оно не бывает.
Tap a detail to change it, or press Add.|Нажми на деталь, чтобы изменить её, или на «Добавить».
Calendar file (.ics)|Файл календаря (.ics)
Export saves everything (tasks, habits, focus, sleep, money, gym, food, shopping, settings) as one file. Anyone with the file can read it, so keep it somewhere private.|Экспорт сохраняет всё (задачи, привычки, фокус, сон, деньги, зал, еду, покупки, настройки) в один файл. Прочитать его сможет любой, у кого он есть, поэтому храни его в надёжном месте.
For a reminder when Dingus is closed, use the Dingus app on your phone, or open a task with a time and tap Add to Google Calendar.|Чтобы напоминания приходили, когда Dingus закрыт, пользуйся приложением на телефоне или открой задачу со временем и нажми «В Google Календарь».
A task gets ticked off. If you miss it, Dingus asks about it the next morning.|Задачу отмечаешь, когда сделаешь. Если не успеешь, Dingus спросит о ней утром.
Import backup|Вернуть из копии
Everything in the backup is put back. Tasks and habits in both places are replaced by the backup copy. Anything you added since stays, and nothing is deleted.|Всё из копии вернётся на место. Задачи и привычки, которые есть и тут и там, станут такими, как в копии. Всё, что ты добавил позже, останется, и ничего не удалится.
How it stops|Как выключить
How alarms stop|Как выключать будильники
For every alarm, unless you pick another way inside one.|Для всех будильников, если внутри конкретного не выбран другой способ.
The challenge|Какое задание
Tap Stop once.|Один раз нажми «Стоп».
Hold the button for a second and a half. Hard to do half asleep by accident.|Удерживай кнопку полторы секунды. Спросонья случайно не выключишь.
Slide the button across the screen.|Проведи кнопку через весь экран.
Solve 3 sums. Your brain has to wake up to do them.|Реши 3 примера. Для этого мозгу придётся проснуться.
Type a short sentence exactly.|Набери короткую фразу без ошибок.
Remember which squares light up, then tap them. 2 rounds.|Запомни, какие квадраты загорелись, и нажми на них. 2 раунда.
Shake your phone 30 times.|Потряси телефон 30 раз.
Only this alarm.|Только этот будильник.
Pick another for this alarm only.|Для этого будильника можно выбрать другой способ.
=Get it|Скачать
Monday to Friday|С понедельника по пятницу
Different at weekends|По выходным иначе
For alarms on Saturday and Sunday|Для будильников в субботу и воскресенье
Saturday and Sunday|Суббота и воскресенье
Alarms set separately|Настроены отдельно
=Use my usual|Как обычно
Skip the next one|Пропустить следующий
Turn off and delete captured payments|Выключить и удалить оплаты
Turned off, and the payments it had caught are deleted|Выключено, пойманные оплаты удалены
=Today only|Только сегодня
=Tomorrow only|Только завтра
English|English`;
const RUX = new Map(), RUXE = new Set();
for (const line of RUTXT.split('\n')) { const i = line.indexOf('|'); if (i < 1) continue; let en = line.slice(0, i), ru = line.slice(i + 1); if (en[0] === '=') { en = en.slice(1); RUXE.add(en); } RUX.set(en, ru); }
// Whole-text patterns for things with numbers, dates and names in them
const RUP = [
  [/^Up to four places in the order you tap them, two either side of the \+: (.+)\. Tap a place to take it off or put it back\. On your phone, tap the lion picture at the top to go Home\.$/, (m, a) => 'До четырёх разделов в том порядке, в каком ты их нажимаешь, по два с каждой стороны от +: ' + a.split(', ').map(ruT).join(', ') + '. Нажми на раздел, чтобы убрать или вернуть его. На телефоне Главную открывает лев вверху.'],
  [/^(Weekly copy|Before a change) · (.+)$/, (m, a, b) => ruT(a) + ' · ' + b],
  [/^Found (.+) and (.+?)(?:, saved on (.+))?\.$/, (m, a, b, c) => 'Внутри: ' + a + ' и ' + b + (c ? ', сохранено ' + c : '') + '.'],
  [/^(.+) only, then it carries on as normal$/, 'Только $1, дальше как обычно'],
  [/^Look up barcode (\d+)$/, 'Найти штрихкод $1'],
  [/^Habit added: (.+) · ((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Weekdays|Weekends).*)$/, (m, a, b) => 'Привычка добавлена: ' + a + ' · ' + ruT(b).toLowerCase()],
  [/^(\d+) ml$/, '$1 мл'],
  [/^Add to (.+)$/, (m, a) => 'Добавить: ' + ruT(a)],
  [/^Melatonin window (\d\d:\d\d)–(\d\d:\d\d)$/, 'Окно мелатонина $1–$2'],
  [/^Your body is making melatonin fastest now, so this is the easiest hour to fall asleep\. Lights low, screens away, and be in bed by (\d\d:\d\d)\.$/, 'Сейчас мелатонин вырабатывается быстрее всего, поэтому уснуть легче всего. Приглуши свет, убери экраны и ложись до $1.'],
  [/^Stroke (.+) or give them a tap to pet them\.$/, 'Погладь $1: проведи по нему пальцем или просто нажми.'],
  [/^(\d+) of the last 7 weeks inside$/, '$1 из последних 7 недель — в диапазоне'], [/^(\d+) of (.+) inside$/, '$1 из $2 — в диапазоне'],
  [/^The band is (.+) to (.+): around your (.+) goal\. Staying inside it most nights matters more than any single night\.$/, 'Диапазон — от $1 до $2, вокруг твоей цели $3. Быть в нём большинство ночей важнее любой отдельной ночи.'],
  [/^The band is (.+) to (.+) a day, around your (.+) goal\. Rest days below it are fine; a lot of days far above it can mean burning out\.$/, 'Диапазон — от $1 до $2 в день, вокруг твоей цели $3. Дни отдыха ниже него — нормально; много дней сильно выше может означать выгорание.'],
  [/^Colour (#[0-9a-f]{6})$/, 'Цвет: $1'],
  [/^Alarm (\d\d:\d\d) off$/, 'Будильник $1 выключен'],
  [/^(?:(.+) moved into your den\. |Focus done\. )Time for a (long )?(\d+)-minute break\.$/, (m, a, l, n) => (a ? a + ' теперь в твоём логове. ' : 'Фокус окончен. ') + 'Время ' + (l ? 'длинного ' : '') + 'перерыва на ' + n + ' мин.'], [/^Back to it at (\d\d:\d\d)$/, 'Снова за дело в $1'], [/^Break at (\d\d:\d\d)$/, 'Перерыв в $1'],
  [/^Alarm set for (\d\d:\d\d), in (?:(\d+)h(?: (\d+)m)?|(\d+) min)$/, (m, t, h, mm, mi) => 'Будильник на ' + t + ', через ' + (mi ? mi + ' мин' : h + ' ч' + (mm ? ' ' + mm + ' мин' : ''))],
  [/^Bedtime logged at (\d\d:\d\d)$/, 'Отход ко сну записан: $1'], [/^Couldn’t start a test: (.+)$/, 'Не удалось запустить тест: $1'],
  [/^Daily focus goal reached: (.+) today\.$/, 'Дневная цель фокуса выполнена: $1 сегодня.'], [/^Good night · (.+) added for tomorrow$/, 'Спокойной ночи · на завтра: $1'],
  [/^Habit added: (.+) · (once a week|(\d) times a week|every day)$/, (m, a, b, c) => 'Привычка добавлена: ' + a + ' · ' + (b === 'every day' ? 'каждый день' : b === 'once a week' ? 'раз в неделю' : c + ' ' + ruN(+c, 'раз', 'раза', 'раз') + ' в неделю')],
  [/^Imported (.+) and (.+)\.$/, 'Импортировано: $1 и $2.'], [/^Importing… (\d+) of (\d+)$/, 'Импорт… $1 из $2'],
  [/^Logged (£[\d,.]+) as groceries$/, 'Записано $1 на продукты'], [/^Logged (£[\d,.]+) · (.+)$/, (m, a, b) => 'Записано ' + a + ' · ' + ruT(b)],
  [/^Added (£[\d,.]+) · (£[\d,.]+) saved$/, 'Добавлено $1 · накоплено $2'], [/^Added (£[\d,.]+) · (.+)$/, (m, a, b) => 'Добавлено ' + a + ' · ' + ruT(b)],
  [/^Moved (\d.*)$/, 'Перенесено: $1'], [/^New best on (.+): (.+)$/, (m, a, b) => 'Новый рекорд: ' + ruT(a) + ', ' + b],
  [/^Night saved · about (.+) asleep · \+10 energy$/, 'Ночь сохранена · около $1 сна · +10 энергии'], [/^Night saved · \+10 energy$/, 'Ночь сохранена · +10 энергии'],
  [/^Saved as your usual shop: (.+)$/, 'Сохранено как обычные покупки: $1'],
  [/^Saved(?:: (.+?)| your workout \((.+?)\))(?:, (\d+) new bests?)?(?:\. Ticked off “(.+)”\.|\.)?$/, (m, a, b, pr, t) => 'Сохранено' + (a ? ': ' + a : ' (' + b + ')') + (pr ? ', ' + pr + ' ' + ruN(+pr, 'новый рекорд', 'новых рекорда', 'новых рекордов') : '') + (t ? '. Отмечено «' + t + '».' : '.')],
  [/^Saved (\S+\.json)$/, 'Сохранено: $1'],
  [/^Now (every day|once a week|\d+ times a week|.*[а-яё].*)$/, (m, a) => 'Теперь ' + ({ 'every day': 'каждый день', 'once a week': 'раз в неделю' }[a] || (/^(\d+) times a week$/.test(a) ? a.replace(/^(\d+) times a week$/, (x, n) => n + ' ' + ruN(+n, 'раз', 'раза', 'раз') + ' в неделю') : a))],
  [/^Took out (£[\d,.]+)$/, 'Снято $1'], [/^Goal reached! (£[\d,.]+) saved$/, 'Цель достигнута! Накоплено $1'],
  [/^(.+), raised (.+) in (.+) of focus$/, '$1: вырос $2 за $3 фокуса'],
  [/^(?:(.+) moved into your den\. )?You focused (.+)\. Take (\d+) minutes\.$/, (m, a, b, c) => (a ? a + ' теперь в твоём логове. ' : '') + 'Ты был в фокусе ' + b + '. Отдохни ' + c + ' ' + ruN(+c, 'минуту', 'минуты', 'минут') + '.'],
  [/^Routine updated: (.+)$/, 'Распорядок обновлён: $1'], [/^Saved as a routine: (.+)$/, 'Сохранено как распорядок: $1'],
  [/^(.+) added for tomorrow\. Done for tonight\.$/, 'На завтра: $1. На сегодня всё.'],
  [/^(£[\d,.]+) arrived\. When does the next payment come in\?$/, 'Пришло $1. Когда следующая выплата?'],
  [/^(\d+) subscription payments were added to your spending\.$/, (m, a) => a + ' ' + ruN(+a, 'платёж', 'платежа', 'платежей') + ' по подпискам добавлено в расходы.'],
  [/^In (\d+) min · (\d\d:\d\d)$/, 'Через $1 мин · $2'], [/^Starting now · (\d\d:\d\d)$/, 'Начинается сейчас · $1'],
  [/^Lights out at (\d\d:\d\d)\. Dim the lights and put work away\.$/, 'Отбой в $1. Приглуши свет и отложи дела.'],
  [/^After (\d\d:\d\d), caffeine is still in you at lights out \((\d\d:\d\d)\)\.$/, 'Кофеин, выпитый после $1, ещё будет в тебе к отбою ($2).'],
  [/^Good morning · (.+)$/, 'Доброе утро · $1'],
  [/^(.+) free trial ends in 3 days$/, 'Пробный период $1 закончится через 3 дня'], [/^(.+) renews tomorrow$/, '$1: продление завтра'],
  [/^Then (£[\d,.]+) (.+)\. Cancel before (.+) if you don’t want it\.$/, (m, a, b, c) => 'Потом ' + a + ' ' + ({ 'a week': 'в неделю', 'a month': 'в месяц', 'every 3 months': 'каждые 3 месяца', 'a year': 'в год' }[b] || ruT(b)) + '. Отмени до ' + c + ', если не нужно.'],
  [/^(£[\d,.]+) will go out on (.+)\.$/, '$1 спишется $2.'], [/^The payment goes out on (.+)\.$/, 'Платёж спишется $1.'], [/^Cancel before (.+) if you don’t want it\.$/, 'Отмени до $1, если не нужно.'],
  [/^(.+) done\. Enjoy the rest of your day\.$/, '$1 — готово. Отдыхай!'],
  [/^until (\d\d:\d\d)$/, 'до $1'], [/^Your day starts at (\d\d:\d\d)\. Sleep is the best thing you can do now\.$/, 'Твой день начинается в $1. Сейчас лучше всего спать.'],
  [/^Your energy today: (.+)$/, (m, a) => 'Твоя энергия сегодня: ' + ruT(a)],
  [/^A forecast from when you (usually get up|got up today) \((\d\d:\d\d)\) and your lights-out time \((\d\d:\d\d)\)\. Most people share this pattern; yours moves with your sleep\.$/, (m, a, b, c) => 'Прогноз от времени, когда ты ' + (a === 'got up today' ? 'встал сегодня' : 'обычно встаёшь') + ' (' + b + '), и времени отбоя (' + c + '). У большинства людей похожий ритм; твой сдвигается вместе со сном.'],
  [/^Sleep debt: (.+) this week$/, 'Недосып за неделю: $1'], [/^Morning peak (\d\d:\d\d)–(\d\d:\d\d)$/, 'Утренний пик $1–$2'],
  [/^(.+): nothing$/, '$1: ничего'], [/^(.+): no tasks$/, '$1: нет задач'], [/^(.+): (\d+) energy$/, '$1: $2 энергии'], [/^(.+): (\d+) ticked$/, '$1: отмечено $2'],
  [/^Open (.+)$/, (m, a) => 'Открыть ' + a], [/^Move (.+) (up|down)$/, (m, a, b) => 'Переместить «' + ruT(a) + '» ' + (b === 'up' ? 'выше' : 'ниже')],
  [/^(\d+) sessions$/, (m, a) => a + ' ' + ruN(+a, 'сеанс', 'сеанса', 'сеансов')], [/^(\d+) creatures?$/, (m, a) => a + ' ' + ruN(+a, 'существо', 'существа', 'существ')], [/^Ends (\d\d:\d\d)$/, 'До $1'], [/^Alarm (\d\d:\d\d) on or off$/, 'Будильник $1: вкл. или выкл.'],
  [/^Options for (.+)$/, (m, a) => 'Настройки: ' + ruT(a)], [/^Tick (.+)$/, 'Отметить $1'], [/^Untick (.+)$/, 'Снять отметку: $1'],
  [/^(Reps|Weight|Secs), set (\d+)$/, (m, a, b) => ({ Reps: 'Повторы', Weight: 'Вес', Secs: 'Секунды' })[a] + ', подход ' + b], [/^Rest (\d\d:\d\d)$/, 'Отдых $1'],
  [/^Rings (today|tomorrow|.+?), in (.+)$/, (m, a, b) => 'Зазвонит ' + (a === 'today' ? 'сегодня' : a === 'tomorrow' ? 'завтра' : a) + ', через ' + ruDu(b)],
  [/^(\d+) min$/, '$1 мин'], [/^(\d+) min before$/, 'за $1 мин'], [/^After (\d+) min$/, 'Через $1 мин'], [/^±(\d+) min$/, '±$1 мин'],
  [/^\(up to (\d+) minutes a day\)$/, '(до $1 минут в день)'], [/^\(up to (\d+) a day\)$/, '(до $1 в день)'],
  [/^(.+), (\d+) tasks$/, (m, a, b) => a + ', задач: ' + b], [/^(.+): (\d+) to do, (\d+) done(, a deadline)?$/, (m, a, b, c, d) => a + ': ' + b + ' сделать, ' + c + ' сделано' + (d ? ', срок' : '')],
  [/^(.+) · Week (\d+)$/, '$1 · Неделя $2'], [/^Week (\d+): (.+) to (.+), so far\.$/, 'Неделя $1: $2–$3, пока.'], [/^(\d+)\/(\d+) done$/, '$1/$2 сделано'],
  [/^(\d+)% of your (.+) goal · (.+) this week$/, '$1% от цели $2 · $3 за неделю'], [/^(\d+) (fewer|more) than the week before$/, (m, a, b) => a + (b === 'more' ? ' больше' : ' меньше') + ', чем неделей раньше'],
  [/^(.+) (less|more) than the week before$/, (m, a, b) => a + (b === 'more' ? ' больше' : ' меньше') + ', чем неделей раньше'], [/^(\d+) more$/, 'ещё $1'], [/^(.+) by now$/, '$1 к этому дню'],
  [/^No alarms yet\. Set one for your get-up time, (\d\d:\d\d)\.$/, 'Будильников пока нет. Поставь на время подъёма, $1.'],
  [/^(.*?) ?Awake (.+) so far\.$/, (m, a, b) => (a ? ruT(a) + ' ' : '') + 'Уже не спал ' + b + '.'], [/^Colour (\w+)$/, (m, a) => 'Цвет: ' + ({ peri: 'сиреневый', sky: 'голубой', mint: 'мятный', sage: 'оливковый', butter: 'жёлтый', peach: 'персиковый', rose: 'розовый', lav: 'лавандовый' }[a] || a)], [/^Icon (\w+)$/, (m, a) => 'Значок: ' + ({ gym: 'зал', move: 'движение', food: 'еда', shop: 'покупки', study: 'учёба', work: 'работа', social: 'общение', home: 'дом', rest: 'отдых', health: 'здоровье', money: 'деньги', travel: 'поездки', music: 'музыка', spark: 'другое' }[a] || a)],
  [/^Rings in (.+)$/, (m, a) => 'Зазвонит через ' + ruDu(a)], [/^in (.+)$/, (m, a) => 'через ' + ruDu(a)], [/^(\d\d:\d\d) · in (.+)$/, (m, a, b) => a + ' · через ' + ruDu(b)], [/^, in (.+)\.$/, (m, a) => ', через ' + ruDu(a) + '.'], [/^Alarm (\d\d:\d\d)( · in (.+))?$/, (m, a, b, c) => 'Будильник ' + a + (c ? ' · через ' + ruDu(c) : '')],
  [/^alarm in (.+)$/, (m, a) => 'будильник через ' + ruDu(a)], [/^Lights out (\d\d:\d\d) · up (\d\d:\d\d)$/, 'Отбой $1 · подъём $2'], [/^Lights out (\d\d:\d\d) tonight$/, 'Отбой сегодня в $1'],
  [/^For (.+) of sleep before (\d\d:\d\d)\.?$/, 'Чтобы поспать $1 до $2'], [/^for (.+) of sleep\. (.*)$/, (m, a, b) => 'для ' + a + ' сна. ' + ruT(b)], [/^Wind down from (\d\d:\d\d), in (.+)$/, 'Подготовка ко сну с $1, через $2'],
  [/^Wind-down time: lights out in (.+)$/, 'Время готовиться ко сну: отбой через $1'], [/^No alarm set yet\. (.*)$/, (m, a) => 'Будильник ещё не установлен. ' + ruT(a)],
  [/^Last night (.+) asleep$/, 'Прошлой ночью $1 сна'], [/^(.+) a night$/, '$1 за ночь'], [/^Week of (.+)$/, 'Неделя с $1'], [/^Week (\d+)$/, 'Неделя $1'], [/^Wk (\d+)$/, 'Нед. $1'],
  [/^(\d+)% asleep in bed(.*)$/, (m, a, b) => a + '% сна в кровати' + b.split(' · ').map((y, i) => i ? ruT(cap(y.trim())).toLowerCase() : y).join(' · ')],
  [/^Usual times: (.+) to (.+)$/, 'Обычное время: $1–$2'], [/^A notification at (.+)$/, 'Уведомление в $1'], [/^Set (\d\d:\d\d)$/, 'Поставить на $1'],
  [/^No alarm for (tomorrow|this morning)$/, (m, a) => 'Нет будильника на ' + (a === 'tomorrow' ? 'завтра' : 'это утро')], [/^Play (.+)$/, (m, a) => 'Включить: ' + ruT(cap(a)).toLowerCase()],
  [/^Fades out in (.+)$/, 'Затихнет через $1'], [/^Sound fades out in (.+)$/, 'Звук затихнет через $1'], [/^Playing until you stop it$/, 'Играет, пока не остановишь'],
  [/^Caffeine after (\d\d:\d\d)$/, 'Кофеин после $1'], [/^caffeine after (\d\d:\d\d)$/, 'кофеин после $1'], [/^Caffeine after (\d\d:\d\d) and sleep$/, 'Кофеин после $1 и сон'],
  [/^(.+) and sleep$/, (m, a) => ruT(a) + ' и сон'], [/^Caffeine keeps working for hours, so stop by (\d\d:\d\d)\. Energy drinks and pre-workout count too\.$/, 'Кофеин действует часами, поэтому остановись до $1. Энергетики и предтреники тоже считаются.'],
  [/^Last coffee or tea by (\d\d:\d\d)\. .*$/, 'Последний кофе или чай до $1. По обзору 2023 года кофе перестаёт влиять на сон примерно через 9 часов, а предтреник — через 13 с лишним.'],
  [/^Last coffee or tea for today$/, 'Последний кофе или чай на сегодня'],
  [/^Up at$/, 'Подъём в'], [/^sleep debt over the last (.+)$/, (m, a) => 'недосып за последние ' + a], [/^your timing: bedtime ±(\d+) min$/, 'режим: отбой ±$1 мин'], [/^your timing$/, 'режим'],
  [/^About (.+) a night less than your (.+) goal\.$/, 'Примерно на $1 за ночь меньше твоей цели в $2.'], [/^About (.+) a night more than your goal\.$/, 'Примерно на $1 за ночь больше цели.'],
  [/^Last (\d+) (nights|ночей|ночи|ночь)$/, 'Последние $1 ночей'], [/^Last (\d+) (days|дней|дня|день)$/, 'Последние $1 дней'], [/^This week$/, 'Эта неделя'],
  [/^(\d+) tasks? to do today$|^(.+) to do today$/, (m, a, b) => (b || a) + ' на сегодня'], [/^(.+) left over from before$/, '$1 осталось с прошлых дней'], [/^(.+) not finished$/, '$1 не закончено'],
  [/^Tomorrow: nothing planned yet$/, 'Завтра: пока ничего не запланировано'], [/^Tomorrow: (.+)$/, 'Завтра: $1'], [/^First: (.+)$/, 'Первая: $1'], [/^Next: (.+?)( · finish around (.+))?$/, (m, a, b, c) => 'Дальше: ' + a + (c ? ' · закончишь около ' + c : '')],
  [/^finish ~(.+)$/, (m, a) => 'конец ~' + (a === 'after midnight' ? 'после полуночи' : a)], [/^(.+) left, finish around (.+)$/, 'Осталось $1, закончишь около $2'],
  [/^About (.+) planned, (.+) free$/, (m, a, b) => 'Запланировано около ' + a + ', свободно ' + (b === 'almost no time' ? 'почти нет времени' : b.replace(/^about /, 'около '))],
  [/^Before you wind down at (\d\d:\d\d)(, after your calendar)?\. .*$/, (m, a, b) => 'До подготовки ко сну в ' + a + (b ? ', с учётом календаря' : '') + '. Выбери, что можно перенести на другой день, чтобы сегодня было выполнимо.'],
  [/^(.+) calendar events? today$|^(.+) today$/, (m, a, b) => (a || b) + ' сегодня'], [/^Free · (.+)$/, 'Свободно · $1'], [/^(\d+) of (\d+) done$/, '$1 из $2 сделано'], [/^(\d+)\/(\d+) this week$/, '$1/$2 на этой неделе'],
  [/^(\d+)\/(\d+) this week · (\d+) weeks? in a row$/, (m, a, b, c) => a + '/' + b + ' на этой неделе · ' + c + ' ' + ruN(+c, 'неделя', 'недели', 'недель') + ' подряд'],
  [/^(.+) in a row · best (\d+)$/, '$1 подряд · рекорд $2'], [/^New habit$/, 'Новая привычка'],
  [/^Level (\d+) · (.+)$/, (m, a, b) => 'Уровень ' + a + ' · ' + ruT(b)], [/^Your companion · Level (\d+) · (.+)$/, (m, a, b) => 'Твой питомец · Уровень ' + a + ' · ' + ruT(b)],
  [/^Nothing yet in (\d{4})\. Every task, habit, focus session or workout lights up its day here\.$/, 'В $1 году пока пусто. Каждая задача, привычка, сеанс фокуса или тренировка зажжёт здесь свой день.'],
  [/^Energy today: (\d+) of (\d+)$/, 'Энергия сегодня: $1 из $2'], [/^(\d+) energy so far$/, '$1 энергии пока'], [/^(\d+) more energy until (.+)$/, (m, a, b) => 'Ещё ' + a + ' энергии до стадии «' + ruT(b.replace(/\.$/, '')) + '».'],
  [/^Last done (.+)$/, 'Последний раз $1'], [/^Not done yet$/, 'Ещё не делали'], [/^(.+) · (Sun|Mon|Tue|Wed|Thu|Fri|Sat|Пн|Вт|Ср|Чт|Пт|Сб|Вс)(.*)$/, (m, a, b, c) => ruT(a) + ' · ' + b + c],
  [/^Aim: (.+)$/, (m, a) => 'Цель: ' + a.replace('plates each side', 'блины с каждой стороны').replace(/ kg/g, ' кг')], [/^Warm up first: (.+)$/, 'Сначала разминка: $1'],
  [/^You hit (\d+) reps on every set last time, so add (.+) kg and start again at (\d+)\.?$/, 'В прошлый раз во всех подходах было $1 повторов: добавь $2 кг и начни снова с $3.'],
  [/^Same weight, aim for one more rep \((\d+) to (\d+) reps, then add weight\)\.?$/, 'Тот же вес, попробуй на один повтор больше (от $1 до $2 повторов, потом добавляй вес).'],
  [/^Try one more rep than last time\.?$/, 'Попробуй на один повтор больше, чем в прошлый раз.'], [/^Try 5 seconds more than last time\.?$/, 'Попробуй на 5 секунд дольше, чем в прошлый раз.'],
  [/^(.+) kg × (\d+)$/, '$1 кг × $2'], [/^(.+) · body weight$/, (m, a) => ruT(a) + ' · свой вес'], [/^Progress from (.+) to (.+)$/, 'Прогресс с $1 до $2'],
  [/^(.+) to go · (.+) a week to reach it by (.+)$/, 'Осталось $1 · $2 в неделю, чтобы успеть к $3'], [/^(.+) to go( · the date has passed)?$/, (m, a, b) => 'Осталось ' + a + (b ? ' · срок прошёл' : '')], [/^(.+) of (£.+)$/, '$1 из $2'],
  [/^(.+) saved of (.+)\.$/, 'Отложено $1 из $2.'], [/^About (£.+) for (.+?)( \((\d+) without a price\))?$/, (m, a, b, c, d) => 'Около ' + a + ' за ' + b + (d ? ' (' + d + ' без цены)' : '')],
  [/^Last time (£\S+) · (.+?) Use it$|^Last time (£\S+) · (.+)$/, (m, a, b, c, d) => 'В прошлый раз ' + (a || c) + ' · ' + ruT(b || d)],
  [/^(.+?) in the trolley\. .*$/, (m, a) => a + ' в тележке. Укажи, сколько заплатил, и это попадёт в «Деньги» как продукты, а товары — в «Купить снова».'],
  [/^Free trial ends (.+), then (.+)$/, 'Пробный период закончится $1, потом $2'], [/^Renews (.+)$/, 'Продление $1'], [/^Added automatically from your subscriptions\.?$/, 'Добавлено автоматически из подписок.'],
  [/^(£\S+) a day for (.+), until money comes in on (.+)\.(.*)$/, (m, a, b, c, d) => a + ' в день на ' + b + ', до поступления ' + c + '.' + (d ? ' Сумма на завтра пересчитается.' : '')],
  [/^(£\S+) a day$/, '$1 в день'], [/^(£\S+) a day until (.+)$/, '$1 в день до $2'], [/^(\d+) days?$/, (m, a) => a + ' ' + ruN(+a, 'день', 'дня', 'дней')],
  [/^(£\S+) in the bank( · (£\S+) of payments before then)?$/, (m, a, b, c) => a + ' на счёте' + (c ? ' · ' + c + ' платежей до этого' : '')],
  [/^(£\S+) a month · (£\S+) a year$/, '$1 в месяц · $2 в год'], [/^(.+) spent$/, '$1 потрачено'],
  [/^(.+) in (\d{4})\. (.*)$/, (m, a, b, c) => ruT(a) + ' в ' + b + ' году. ' + ruT(c)], [/^energy earned in (\d{4}), across (.+)\. Each square mixes tasks, habits, focus, workouts and more\.$/, 'энергии получено в $1 году, за $2. В каждом квадрате — задачи, привычки, фокус, тренировки и не только.'],
  [/^Home is always first, then up to four places in the order you tap them: (.+)\. Tap a place to take it off or put it back\.$/, (m, a) => 'Главная всегда первая, затем до четырёх разделов в порядке нажатия: ' + a.split(', ').map(ruT).join(', ') + '. Нажми на раздел, чтобы убрать его или вернуть.'],
  [/^One notification 15 minutes after you get up \((\d\d:\d\d)\): .*$/, 'Одно уведомление через 15 минут после подъёма ($1): задачи, события, привычки, счета и отсчёты.'],
  [/^(\d+) events? · updated (.+)$/, (m, a, b) => a + ' ' + ruN(+a, 'событие', 'события', 'событий') + ' · обновлено ' + b.replace('just now', 'только что').replace(/ min ago/, ' мин назад').replace(/h ago/, ' ч назад')],
  [/^Couldn’t update: (.+)$/, 'Не удалось обновить: $1'], [/^From your calendar “(.+)”\. Change it there; Dingus shows a copy\.$/, 'Из календаря «$1». Меняй там — Dingus показывает копию.'],
  [/^Choose up to (\d+) numbers for the row near the top\. (\d+) chosen\.$/, 'Выбери до $1 цифр для строки вверху. Выбрано: $2.'],
  [/^Every week on (.+)$/, 'Каждую неделю: $1'], [/^Every month on the (\d+)\w*$/, 'Каждый месяц $1-го числа'], [/^Every (.+)$/, 'Каждый: $1'],
  [/^(.+) to (.+)$/, (m, a, b) => /^\d\d\/\d\d$/.test(a) ? a + ' – ' + b : null],
  [/^Most steady over the last 30 days: (.+), on (\d+)% of days\.$/, 'Стабильнее всего за 30 дней: «$1» — $2% дней.'],
  [/^You spend the most on (\S+): (.+) on average\. (\S+) are the cheapest \((.+)\)\.$/, (m, a, b, c, d) => 'Больше всего тратишь в ' + ruDay(a) + ': в среднем ' + b + '. Дешевле всего — в ' + ruDay(c) + ' (' + d + ').'],
  [/^You get the most done on (\S+): (.+) tasks on average\. (\S+) are the quietest \((.+)\)\.$/, (m, a, b, c, d) => 'Больше всего успеваешь в ' + ruDay(a) + ': в среднем ' + b + ' задач. Спокойнее всего в ' + ruDay(c) + ' (' + d + ').'],
  [/^After days tagged “(.+)”, you slept (.+) (less|more) on average: (.+), against (.+) after other days\.(.*)$/, (m, a, b, c, d, e, f) => 'После дней с меткой «' + ruT(a).toLowerCase() + '» ты спал в среднем на ' + b + (c === 'less' ? ' меньше' : ' больше') + ': ' + d + ' против ' + e + ' после других дней.' + ruTail(f)],
  [/^After days tagged “(.+)”, you slept about the same as usual \((.+)\)\.(.*)$/, (m, a, b, f) => 'После дней с меткой «' + ruT(a).toLowerCase() + '» ты спал примерно как обычно (' + b + ').' + ruTail(f)],
  [/^On days after a full night \(within 30 min of your (.+)\), you finished (.+) tasks and focused (.+) on average\. After shorter nights: (.+) tasks and (.+)\.$/, 'После полноценной ночи (не меньше чем на 30 мин от твоих $1) ты в среднем закрывал $2 задач и фокусировался $3. После коротких ночей: $4 задач и $5.'],
  [/^(.+) this week so far\. Before this you averaged (.+) a week\.$/, '$1 на этой неделе. До этого в среднем $2 в неделю.'], [/^This week so far: (.+)\. Your weekly average before this: (.+)\.$/, 'На этой неделе пока: $1. До этого в среднем в неделю: $2.'],
  [/^You’ve spent (.+) so far this month, (.+) by this point last month\.(.*)$/, (m, a, b, c) => 'В этом месяце потрачено ' + a + ', ' + b.replace(' less than', ' меньше, чем').replace(' more than', ' больше, чем').replace('the same as', 'столько же, сколько') + ' к этому дню прошлого месяца.' + c.replace(/ Most of it went on (.+) \((.+)\)\./, (x, k, v) => ' Больше всего ушло на «' + ruT(cap(k)).toLowerCase() + '» (' + v + ').')],
  [/^Best day: (.+), with (.+) ticked off\.$/, 'Лучший день: $1, сделано $2.'], [/^Your most productive day so far: (.+), (.+) done\.$/, (m, a, b) => 'Самый продуктивный день пока: ' + ruT(a) + ', сделано ' + b + '.'],
  [/^(\d+ \S+) (more|fewer|less) than (by now )?(last week|the week before)$/, (m, a, b, c, d) => a + ' ' + (b === 'more' ? 'больше' : 'меньше') + (d === 'last week' ? ' прошлой недели' : ' недели до этого')],
  [/^(.+) (more|less) than by now last week$/, (m, a, b) => a + ' ' + (b === 'more' ? 'больше' : 'меньше') + ', чем к этому дню прошлой недели'],
  [/^(\d+) points (higher|lower) than the week before$/, (m, a, b) => 'на ' + a + ' п. ' + (b === 'higher' ? 'выше' : 'ниже') + ', чем неделей раньше'],
  [/^Due today$/, 'Срок сегодня'], [/^Due tomorrow$/, 'Срок завтра'], [/^Due (.+), in (\d+) days$/, (m, a, b) => 'Срок ' + a + ', через ' + b + ' ' + ruN(+b, 'день', 'дня', 'дней')], [/^Was due (.+)$/, 'Срок был $1'],
  [/^Android plays the sound but shows nothing until you allow (this|these):$/, 'Android включает звук, но ничего не показывает, пока ты не разрешишь:'],
  [/^Added (.+) to your shopping list$/, 'В список покупок добавлено: $1'], [/^Added (.+) to the list$/, 'Добавлено в список: $1'],
  [/^(.+) added from your usual shop$/, 'Из обычных покупок добавлено: $1'], [/^(\d.*) cleared$/, 'Очищено: $1'], [/^Added (\d.*)$/, 'Добавлено: $1'],
  [/^(.+) removed$/, (m, a) => 'Убрано: ' + ruT(a)], [/^(.+) deleted$/, 'Удалено: $1'],
  [/^(\d+) of (\d+) this week$/, '$1 из $2 на этой неделе'], [/^(.+) playing$/, (m, a) => ruT(a) + ' играет'], [/^Fades out at (\d\d:\d\d)$/, 'Затихнет в $1'],
  [/^Your most productive day/, null],
  [/^(\d+)$/, null],
  [/^After (.+)$/, (m, a) => 'После: ' + ruT(a).toLowerCase()], [/^Best (.+)$/, 'Рекорд: $1'], [/^(.+) done$/, (m, a) => ruT(a) + ' сделано'],
];
const RUDAYS = { Mondays: 'понедельник', Tuesdays: 'вторник', Wednesdays: 'среду', Thursdays: 'четверг', Fridays: 'пятницу', Saturdays: 'субботу', Sundays: 'воскресенье' };
const ruDay = w => RUDAYS[w] || w;
const ruTail = f => f.replace(/ Falling asleep took about (\d+) min, against (\d+)\./, ' Засыпание заняло около $1 мин против $2.').replace(/ From (.+)\.$/, ' По данным: $1.');
let RUFRE = null;
function ruBuild() {
  const keys = [...RUX.keys()].filter(k => !RUXE.has(k) && /[A-Za-z]/.test(k)).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  RUFRE = new RegExp('(?<![A-Za-z])(?:' + keys.join('|') + ')(?![A-Za-z])', 'g');
}
const ruDu = s => s.replace(/(\d+)h\b/g, '$1 ч').replace(/(\d+)m\b/g, '$1 м').replace(/(\d+) min\b/g, '$1 мин'); // 5h 16m, 40 min; short, as it goes in small places
function ruT(s) {
  if (!s || !/[A-Za-z]/.test(s)) return s;
  const m = String(s).match(/^(\s*)([\s\S]*?)(\s*)$/), core = m[2];
  let r = RUX.get(core);
  if (r == null) for (const [re, to] of RUP) { if (!to) { if (re.test(core)) break; continue; } const x = core.match(re); if (x) { const y = typeof to === 'function' ? to(...x) : core.replace(re, to); if (y != null) { r = y; break; } } }
  if (r == null || /[A-Za-z]{3,}/.test(r)) { if (!RUFRE) ruBuild(); r = (r == null ? core : r).replace(RUFRE, w => RUX.get(w)); }
  return m[1] + r + m[3];
}
/* ---------- swapping text on screen ---------- */
const RUSKIP = 'script,style,textarea,.ti,[translate=no],[contenteditable]';
const RUDONE = new WeakMap();
function ruText(n) {
  const v = n.nodeValue; if (RUDONE.get(n) === v) return;
  const p = n.parentElement; if (!p || p.closest(RUSKIP)) return;
  const t = ruT(v); RUDONE.set(n, t); if (t !== v) n.nodeValue = t;
}
function ruAttrs(el) { for (const a of ['placeholder', 'aria-label', 'title']) { const v = el.getAttribute(a); if (v && /[A-Za-z]/.test(v)) { const t = ruT(v); if (t !== v) el.setAttribute(a, t); } } }
function ruTree(root) {
  if (root.nodeType === 3) return ruText(root);
  if (root.nodeType !== 1 || root.closest(RUSKIP)) return;
  ruAttrs(root); root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(ruAttrs);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) ruText(n);
}
let RUOBS = null;
function ruApply(on) {
  RUON = !!on;
  const src = on ? RU_DAYS : EN_DAYS;
  for (const k of ['DAY_SHORT', 'DAY_LONG', 'MONTH_LONG']) V[k].splice(0, V[k].length, ...src[k]);
  try { DOW.splice(0, DOW.length, ...src.DAY_SHORT); } catch (_) {} // the alarm day names; set again when they load
  V.fmtDur = on ? (n => hm(n)) : FMTDUR;
  document.documentElement.lang = on ? 'ru' : 'en-GB';
  try { localStorage.setItem('vasek.lang', on ? 'ru' : 'en'); } catch (_) {}
  if (on && !RUOBS) {
    RUOBS = new MutationObserver(L => { for (const m of L) { if (m.type === 'characterData') ruText(m.target); else if (m.type === 'attributes') ruAttrs(m.target); else m.addedNodes.forEach(ruTree); } });
    RUOBS.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'aria-label', 'title'] });
  } else if (!on && RUOBS) { RUOBS.disconnect(); RUOBS = null; }
  if (on) ruTree(document.body);
  NAVSIG = ''; XPC = null;
}
function setLang(v) {
  S.settings.lang = v === 'ru' ? 'ru' : 'en'; saveSettings();
  const was = RUON; ruApply(S.settings.lang === 'ru');
  if (was && !RUON) location.reload(); // simplest way back to English everywhere
  else { render(); renderSheet(); remindSync(); widgetSync(); pkRead(); }
}
function ruSync() { const want = (S.settings && S.settings.lang) === 'ru'; if (want !== RUON && S.settingsLoaded) ruApply(want); }
function ruInput() { return false; }
// notification texts made in JavaScript go through the same dictionary
const trS = s => RUON ? ruT(s) : s;
try { if (localStorage.getItem('vasek.lang') === 'ru') ruApply(true); } catch (_) {}
