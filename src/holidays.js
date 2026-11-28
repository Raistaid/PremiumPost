// Праздничные (сезонные) подписки.
// Правила: подписка появляется за неделю до праздника, оформляется только на месяц,
// после праздника уходит в архив и возвращается через год.
const HOLIDAY_MS = 86400000;
const HOLIDAY_WINDOW_DAYS = 7;

const holidayPlans = [
  {id:'knowledge', month:9, day:1, dateLabel:'1 сентября', title:'День знаний', tagline:'Первый звонок',
   description:'Начало учебного года — время новых рюкзаков, тетрадей и тёплых писем. Праздничная подписка к 1 сентября помогает собрать школьные посылки и отправить слова поддержки тем, кто садится за парту.'},
  {id:'teacher', month:10, day:5, dateLabel:'5 октября', title:'День учителя', tagline:'Спасибо за знания',
   description:'Один день, чтобы сказать спасибо тем, кто каждый день ведёт за руку к знаниям. Подписка к 5 октября — для открыток, небольших подарков и посылок любимым педагогам.'},
  {id:'unity', month:11, day:4, dateLabel:'4 ноября', title:'День народного единства', tagline:'Мы рядом',
   description:'Праздник о том, что даже на расстоянии мы вместе. Подписка к 4 ноября — для добрых вестей и подарков тем, кто живёт в другом городе.'},
  {id:'mother', month:11, day:30, dateLabel:'30 ноября', title:'День матери', tagline:'Самый тёплый день',
   description:'В конце ноября есть день, когда особенно хочется обнять маму. Подписка ко Дню матери — чтобы отправить посылку, открытку и несколько слов, которые она будет перечитывать.'},
  {id:'newyear', month:1, day:1, dateLabel:'1 января', title:'Новый год', tagline:'Пора чудес',
   description:'Самый долгожданный праздник — время подарков, встреч и обещаний. Новогодняя подписка помогает отправить поздравления и посылки так, чтобы они успели к бою курантов.'},
  {id:'defender', month:2, day:23, dateLabel:'23 февраля', title:'День защитника Отечества', tagline:'День мужества и заботы',
   description:'День тех, кто защищает и поддерживает. Подписка к 23 февраля — для подарков и тёплых вестей близким, коллегам и тем, кто сейчас далеко от дома.'},
  {id:'women', month:3, day:8, dateLabel:'8 марта', title:'Международный женский день', tagline:'День весны и внимания',
   description:'Первый весенний праздник, когда хочется порадовать дорогих женщин. Подписка к 8 марта — для цветов, открыток и сюрпризов, которые приятно получать.'},
  {id:'labour', month:5, day:1, dateLabel:'1 мая', title:'День труда', tagline:'Праздник тех, кто делает мир удобнее',
   description:'День весны и труда — повод сказать спасибо коллегам и близким за их работу. Подписка к 1 мая — для добрых слов и небольших подарков.'},
  {id:'victory', month:5, day:9, dateLabel:'9 мая', title:'День Победы', tagline:'День памяти и благодарности',
   description:'9 мая — день, когда особенно важны память и внимание. Подписка к Дню Победы — для писем, открыток и посылок ветеранам и тем, кто хранит память о близких.'},
  {id:'children', month:6, day:1, dateLabel:'1 июня', title:'День защиты детей', tagline:'День, когда мир добрее',
   description:'Первый день лета и праздник детства. Подписка к 1 июня — для подарков детям, открыток и посылок с заботой.'},
  {id:'russia', month:6, day:12, dateLabel:'12 июня', title:'День России', tagline:'Праздник страны и людей',
   description:'День России — праздник страны и людей, которые в ней живут. Подписка к 12 июня — для добрых дел и вестей по всей стране.'},
  {id:'post', month:1, day:29, dateLabel:'29 января', title:'День почты', tagline:'День рождения Почты',
   description:'29 января — день, когда открылась первая почта России. Праздничная подписка — для тех, кто хранит традицию писем, открыток и посылок.'}
];

function holidayStartOfDay(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}
function holidayParseDate(value) {
  const [y, m, d] = String(value).split('-').map(Number);
  return new Date(y, m - 1, d);
}
function holidayFormatDate(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return date.getFullYear() + '-' + m + '-' + d;
}
function holidayDateText(date) {
  return date.toLocaleDateString('ru-RU', {day:'numeric', month:'long'});
}
function holidayPlural(n) {
  const tail = Math.abs(n) % 100, last = tail % 10;
  if (tail > 10 && tail < 20) return n + ' дней';
  if (last > 1 && last < 5) return n + ' дня';
  if (last === 1) return n + ' день';
  return n + ' дней';
}
// Фаза подписки: live — окно открыто (7 дней до праздника включительно),
// upcoming — праздник ещё впереди, archived — в этом году уже прошёл.
function holidayPhase(plan, now = new Date()) {
  const today = holidayStartOfDay(now);
  const thisYear = new Date(today.getFullYear(), plan.month - 1, plan.day);
  const next = thisYear < today ? new Date(today.getFullYear() + 1, plan.month - 1, plan.day) : thisYear;
  const days = Math.round((next - today) / HOLIDAY_MS);
  if (days <= HOLIDAY_WINDOW_DAYS) return {phase:'live', next, days};
  if (thisYear <= today) return {phase:'archived', next, days};
  return {phase:'upcoming', next, days};
}
function holidayOrders() {
  const list = load('pp_holiday_orders', []);
  return Array.isArray(list) ? list : [];
}
function holidayActiveOrder(planId, now = new Date()) {
  const today = holidayStartOfDay(now);
  return holidayOrders().find(order => order.id === planId && holidayParseDate(order.start) <= today && today < holidayParseDate(order.end));
}
function holidayEndDate(start) {
  return new Date(start.getFullYear(), start.getMonth() + 1, start.getDate());
}
function holidayStatusLine(plan, now = new Date()) {
  const state = holidayPhase(plan, now);
  if (state.phase === 'live') return state.days === 0 ? 'Сегодня' : 'До праздника ' + holidayPlural(state.days);
  if (state.phase === 'upcoming') return 'Откроется за неделю до ' + holidayDateText(state.next) + ' · через ' + holidayPlural(state.days);
  return 'В архиве · вернётся за неделю до ' + holidayDateText(state.next);
}
function holidayCard(plan, now = new Date()) {
  const state = holidayPhase(plan, now);
  const active = holidayActiveOrder(plan.id, now);
  let status, action;
  if (active) {
    status = 'Оформлена · до ' + holidayDateText(holidayParseDate(active.end));
    action = '<span class="holiday-badge active">Активна</span>';
  } else if (state.phase === 'live') {
    status = holidayStatusLine(plan, now);
    action = button('Оформить на месяц', 'holiday-order:' + plan.id);
  } else {
    status = holidayStatusLine(plan, now);
    action = state.phase === 'archived' ? '<span class="holiday-badge">Архив</span>' : '<span class="holiday-badge">Скоро</span>';
  }
  return `<article class="holiday-card${state.phase === 'live' && !active ? ' is-live' : ''}">
    <div class="holiday-date">${escapeHTML(plan.dateLabel)}</div>
    <h3>${escapeHTML(plan.title)}</h3>
    <p class="holiday-tagline">${escapeHTML(plan.tagline)}</p>
    <p>${escapeHTML(plan.description)}</p>
    <div class="holiday-foot"><span class="holiday-status">${escapeHTML(status)}</span>${action}</div>
    <p class="small">Только на один месяц · бонусы уточняются.</p>
  </article>`;
}
function holidaysView() {
  const now = new Date();
  const today = holidayStartOfDay(now);
  const live = [], upcoming = [], archived = [];
  holidayPlans.forEach(plan => {
    const {phase} = holidayPhase(plan, now);
    (phase === 'live' ? live : phase === 'upcoming' ? upcoming : archived).push(plan);
  });
  const active = holidayOrders().filter(order => holidayParseDate(order.start) <= today && today < holidayParseDate(order.end));
  const activeBlock = active.length ? `<h3>Ваши праздничные подписки</h3><div class="modal-box">${active.map(order => {
    const plan = holidayPlans.find(item => item.id === order.id);
    return row(escapeHTML(plan ? plan.title : order.id), 'до ' + holidayDateText(holidayParseDate(order.end)));
  }).join('')}</div>` : '';
  const group = (title, plans) => plans.length ? `<h3>${title} · ${plans.length}</h3><div class="holiday-grid">${plans.map(plan => holidayCard(plan, now)).join('')}</div>` : '';
  display('Праздничные подписки', `<p>Подписки к особым датам. Каждая появляется за неделю до праздника, оформляется только на месяц, после праздника уходит в архив и возвращается через год.</p>${activeBlock}
    ${live.length ? group('Доступны сейчас', live) : '<h3>Доступны сейчас</h3><p>Праздничных подписок сейчас нет. Ближайшая откроется за неделю до праздника.</p>'}
    ${upcoming.length ? `<details class="holiday-archive"><summary>Скоро откроются · ${upcoming.length}</summary><div class="holiday-grid">${upcoming.map(plan => holidayCard(plan, now)).join('')}</div></details>` : ''}
    ${archived.length ? `<details class="holiday-archive"><summary>Архив · ${archived.length}</summary><div class="holiday-grid">${archived.map(plan => holidayCard(plan, now)).join('')}</div></details>` : ''}
    <p class="small">Все праздничные подписки — демонстрационные гипотезы; цены, бонусы и условия уточняются. Реальных платежей нет.</p>`);
}
function orderHoliday(id) {
  const plan = holidayPlans.find(item => item.id === id);
  if (!plan) return holidaysView();
  const state = holidayPhase(plan);
  if (state.phase !== 'live' || holidayActiveOrder(id)) return holidaysView();
  const start = holidayStartOfDay();
  const end = holidayEndDate(start);
  const orders = holidayOrders();
  orders.push({id, start: holidayFormatDate(start), end: holidayFormatDate(end)});
  save('pp_holiday_orders', orders);
  if (typeof record === 'function') record('Праздничная подписка · ' + plan.title + ' · на месяц');
  display('Подписка оформлена', `<p>«${escapeHTML(plan.title)}» оформлена на один месяц — до ${holidayDateText(end)}.</p><div class="modal-box">${row('Праздник', escapeHTML(plan.title))}${row('Период', 'один месяц')}${row('Действует до', holidayDateText(end))}</div><p>После праздника подписка уйдёт в архив и вернётся через год. Это демонстрация: реальных платежей нет.</p><div class="modal-actions">${button('Все праздничные подписки', 'holidays')}${button('В кабинет', 'account', 'outline')}</div>`);
}
