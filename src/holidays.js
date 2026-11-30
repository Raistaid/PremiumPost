// Праздничные (сезонные) подписки.
// Правила: подписка появляется за неделю до праздника, оформляется только на месяц,
// после праздника уходит в архив и возвращается через год.
const HOLIDAY_MS = 86400000;
const HOLIDAY_WINDOW_DAYS = 7;
const HOLIDAY_OFFERS = {
  full: {price: 99, label: 'Праздничная'}
};

const holidayPlans = [
  {id:'knowledge', rule:{month:9, day:1}, title:'День знаний', genitive:'Дня знаний', subscription:'К Дню знаний', reminder:'Не забудь поздравить школьников и учителей', tagline:'Первый звонок', icon:'🎒', stamp:'green',
   greeting:'С Днём знаний! Пусть учебный год принесёт много открытий.',
   description:'Начало учебного года — время новых рюкзаков, тетрадей и тёплых писем. Праздничная подписка к 1 сентября помогает собрать школьные посылки и отправить слова поддержки тем, кто садится за парту.'},
  {id:'teacher', rule:{month:10, day:5}, title:'День учителя', genitive:'Дня учителя', subscription:'Ко Дню учителя', reminder:'Не забудь поблагодарить учителя', tagline:'Спасибо за знания', icon:'🍎', stamp:'comfort',
   greeting:'Спасибо за ваши знания и терпение! С Днём учителя.',
   description:'Один день, чтобы сказать спасибо тем, кто каждый день ведёт за руку к знаниям. Подписка к 5 октября — для открыток, небольших подарков и посылок любимым педагогам.'},
  {id:'unity', rule:{month:11, day:4}, title:'День народного единства', genitive:'Дня народного единства', subscription:'Ко Дню народного единства', reminder:'Не забудь поздравить близких', tagline:'Мы рядом', icon:'🤝', stamp:'care',
   greeting:'С Днём народного единства! Мы рядом, даже на расстоянии.',
   description:'Праздник о том, что даже на расстоянии мы вместе. Подписка к 4 ноября — для добрых вестей и подарков тем, кто живёт в другом городе.'},
  {id:'mother', rule:{month:11, weekday:0, nth:-1}, title:'День матери', genitive:'Дня матери', subscription:'Ко Дню матери', reminder:'Не забудь поздравить маму', tagline:'Самый тёплый день', icon:'💐', stamp:'care',
   greeting:'Мама, с Днём матери! Спасибо за твою заботу. Обнимаю.',
   description:'В конце ноября есть день, когда особенно хочется обнять маму. Подписка ко Дню матери — чтобы отправить посылку, открытку и несколько слов, которые она будет перечитывать.'},
  {id:'newyear', rule:{month:1, day:1}, title:'Новый год', genitive:'Нового года', subscription:'Новогодняя', reminder:'Не забудь поздравить близких', tagline:'Пора чудес', icon:'🎄', stamp:'comfort',
   greeting:'С Новым годом! Пусть он будет тёплым и добрым.',
   description:'Самый долгожданный праздник — время подарков, встреч и обещаний. Новогодняя подписка помогает отправить поздравления и посылки так, чтобы они успели к бою курантов.'},
  {id:'defender', rule:{month:2, day:23}, title:'День защитника Отечества', genitive:'Дня защитника Отечества', subscription:'Ко Дню защитника Отечества', reminder:'Не забудь поздравить защитников', tagline:'День мужества и заботы', icon:'🎖️', stamp:'move',
   greeting:'С Днём защитника Отечества! Спасибо за надёжность.',
   description:'День тех, кто защищает и поддерживает. Подписка к 23 февраля — для подарков и тёплых вестей близким, коллегам и тем, кто сейчас далеко от дома.'},
  {id:'women', rule:{month:3, day:8}, title:'Международный женский день', genitive:'Международного женского дня', subscription:'К 8 Марта', reminder:'Не забудь поздравить женщин', tagline:'День весны и внимания', icon:'🌷', stamp:'care',
   greeting:'С 8 Марта! Пусть весна принесёт радость и внимание.',
   description:'Первый весенний праздник, когда хочется порадовать дорогих женщин. Подписка к 8 марта — для цветов, открыток и сюрпризов, которые приятно получать.'},
  {id:'labour', rule:{month:5, day:1}, title:'День труда', genitive:'Дня труда', subscription:'Ко Дню труда', reminder:'Не забудь поблагодарить коллег', tagline:'Праздник тех, кто делает мир удобнее', icon:'🌿', stamp:'green',
   greeting:'С Днём труда! Спасибо за вашу работу.',
   description:'День весны и труда — повод сказать спасибо коллегам и близким за их работу. Подписка к 1 мая — для добрых слов и небольших подарков.'},
  {id:'victory', rule:{month:5, day:9}, title:'День Победы', genitive:'Дня Победы', subscription:'Ко Дню Победы', reminder:'Не забудь вспомнить героев', tagline:'День памяти и благодарности', icon:'🎗️', stamp:'comfort',
   greeting:'С Днём Победы! Спасибо за память и мир.',
   description:'9 мая — день, когда особенно важны память и внимание. Подписка к Дню Победы — для писем, открыток и посылок ветеранам и тем, кто хранит память о близких.'},
  {id:'children', rule:{month:6, day:1}, title:'День защиты детей', genitive:'Дня защиты детей', subscription:'Ко Дню защиты детей', reminder:'Не забудь порадовать детей', tagline:'День, когда мир добрее', icon:'🧸', stamp:'care',
   greeting:'С Днём защиты детей! Пусть детство будет счастливым.',
   description:'Первый день лета и праздник детства. Подписка к 1 июня — для подарков детям, открыток и посылок с заботой.'},
  {id:'russia', rule:{month:6, day:12}, title:'День России', genitive:'Дня России', subscription:'Ко Дню России', reminder:'Не забудь поздравить близких', tagline:'Праздник страны и людей', icon:'🤍', stamp:'move',
   greeting:'С Днём России! Добрых дел и тёплых вестей.',
   description:'День России — праздник страны и людей, которые в ней живут. Подписка к 12 июня — для добрых дел и вестей по всей стране.'},
  {id:'post', rule:{month:1, day:29}, title:'День почты', genitive:'Дня почты', subscription:'К Дню почты', reminder:'Не забудь поздравить почтальонов', tagline:'День рождения Почты', icon:'✉️', stamp:'green',
   greeting:'С Днём почты! Спасибо, что храните традицию писем.',
   description:'29 января — день, когда открылась первая почта России. Праздничная подписка — для тех, кто хранит традицию писем, открыток и посылок.'}
];

let holidayDemo = null;

function holidayStartOfDay(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}
function holidayNow() {
  return holidayDemo ? new Date(holidayDemo) : new Date();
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
function holidayDateText(date, withYear = false) {
  const text = date.toLocaleDateString('ru-RU', {day:'numeric', month:'long'});
  return withYear ? text + ' ' + date.getFullYear() : text;
}
function holidayPlural(n) {
  const tail = Math.abs(n) % 100, last = tail % 10;
  if (tail > 10 && tail < 20) return n + ' дней';
  if (last > 1 && last < 5) return n + ' дня';
  if (last === 1) return n + ' день';
  return n + ' дней';
}
// N-й день недели месяца: nth > 0 — с начала, nth < 0 — с конца.
function nthWeekdayOfMonth(year, month, weekday, nth) {
  if (nth > 0) {
    const first = new Date(year, month - 1, 1);
    const offset = (weekday - first.getDay() + 7) % 7;
    return new Date(year, month - 1, 1 + offset + (nth - 1) * 7);
  }
  const last = new Date(year, month, 0);
  const offset = (last.getDay() - weekday + 7) % 7;
  return new Date(year, month - 1, last.getDate() - offset);
}
function holidayThisYear(plan, year) {
  return plan.rule.day
    ? new Date(year, plan.rule.month - 1, plan.rule.day)
    : nthWeekdayOfMonth(year, plan.rule.month, plan.rule.weekday, plan.rule.nth);
}
// live — окно открыто (7 дней до праздника включительно),
// upcoming — праздник ещё впереди, archived — в этом году уже прошёл.
function holidayPhase(plan, now = holidayNow()) {
  const today = holidayStartOfDay(now);
  const thisYear = holidayThisYear(plan, today.getFullYear());
  const next = thisYear < today ? holidayThisYear(plan, today.getFullYear() + 1) : thisYear;
  const days = Math.round((next - today) / HOLIDAY_MS);
  if (days <= HOLIDAY_WINDOW_DAYS) return {phase:'live', next, days};
  if (thisYear <= today) return {phase:'archived', next, days};
  return {phase:'upcoming', next, days};
}
function holidayOrders() {
  const list = load('pp_holiday_orders', []);
  return Array.isArray(list) ? list : [];
}
function holidayActiveOrder(planId, now = holidayNow()) {
  const today = holidayStartOfDay(now);
  return holidayOrders().find(order => order.id === planId && holidayParseDate(order.start) <= today && today < holidayParseDate(order.end));
}
function holidayEndDate(start) {
  return new Date(start.getFullYear(), start.getMonth() + 1, start.getDate());
}
function holidayStatusLine(plan, now = holidayNow()) {
  const state = holidayPhase(plan, now);
  const withYear = state.next.getFullYear() !== holidayStartOfDay(now).getFullYear();
  if (state.phase === 'live') return state.days === 0 ? 'Сегодня' : 'До праздника ' + holidayPlural(state.days);
  if (state.phase === 'upcoming') return 'Откроется за неделю до ' + holidayDateText(state.next, withYear) + ' · через ' + holidayPlural(state.days);
  return 'В архиве · вернётся за неделю до ' + holidayDateText(state.next, withYear);
}
function holidayCard(plan, now = holidayNow()) {
  const state = holidayPhase(plan, now);
  const active = holidayActiveOrder(plan.id, now);
  const withYear = state.next.getFullYear() !== holidayStartOfDay(now).getFullYear();
  let foot, actions;
  if (active) {
    const offer = HOLIDAY_OFFERS[active.tier] || HOLIDAY_OFFERS.full;
    foot = 'Оформлена · ' + offer.label + ' · до ' + holidayDateText(holidayParseDate(active.end));
    actions = '<span class="holiday-badge active">Активна</span>';
  } else if (state.phase === 'live') {
    foot = holidayStatusLine(plan, now);
    actions = button('Оформить · ' + HOLIDAY_OFFERS.full.price + ' ₽', 'holiday-order:' + plan.id + ':full');
  } else {
    foot = holidayStatusLine(plan, now);
    actions = state.phase === 'archived' ? '<span class="holiday-badge">Архив</span>' : '<span class="holiday-badge">Скоро</span>';
  }
  return `<article class="holiday-card${state.phase === 'live' && !active ? ' is-live' : ''}">
    <div class="holiday-head"><span class="holiday-icon" aria-hidden="true">${plan.icon}</span><span class="holiday-date">${escapeHTML(holidayDateText(state.next, withYear))}</span></div>
    <h3>${escapeHTML(plan.subscription || plan.title)}</h3>
    <p class="holiday-tagline">${escapeHTML(plan.tagline)}</p>
    <p>${escapeHTML(plan.description)}</p>
    <details class="holiday-offer"><summary>Что входит</summary>
      <ul>
        <li><b>Праздничная · ${HOLIDAY_OFFERS.full.price} ₽ / месяц</b>: скидка 10% на праздничные отправления (до 200 ₽), тематическая открытка.</li>
      </ul>
      <p class="small">Гипотеза: цены и бонусы демонстрационные. Продления нет.</p>
    </details>
    <div class="holiday-foot"><span class="holiday-status">${escapeHTML(foot)}</span>${actions}</div>
    ${button('Подписать открытку →', 'holiday-card:' + plan.id, 'textbtn')}
  </article>`;
}
function holidayDemoOptions(now) {
  const real = new Date();
  const today = holidayStartOfDay(real);
  const current = holidayDemo ? holidayFormatDate(holidayDemo) : '';
  let html = `<option value="" ${current ? '' : 'selected'}>Сегодня · ${escapeHTML(holidayDateText(today))}</option>`;
  html += holidayPlans.map(plan => {
    const occurrence = holidayPhase(plan, real).next;
    const start = new Date(occurrence.getFullYear(), occurrence.getMonth(), occurrence.getDate() - HOLIDAY_WINDOW_DAYS);
    const value = holidayFormatDate(start);
    return `<option value="${value}" ${current === value ? 'selected' : ''}>${escapeHTML(plan.title)} · окно с ${escapeHTML(holidayDateText(start))}</option>`;
  }).join('');
  return html;
}
function holidaysView() {
  const now = holidayNow();
  const today = holidayStartOfDay(now);
  const live = [], upcoming = [], archived = [];
  holidayPlans.forEach(plan => {
    const {phase} = holidayPhase(plan, now);
    (phase === 'live' ? live : phase === 'upcoming' ? upcoming : archived).push(plan);
  });
  const nearest = holidayPlans
    .map(plan => ({ plan, state: holidayPhase(plan, now) }))
    .sort((a, b) => a.state.days - b.state.days)[0];
  let emptyText = 'Сейчас подписок нет.';
  if (nearest) {
    const openDate = new Date(nearest.state.next);
    openDate.setDate(openDate.getDate() - HOLIDAY_WINDOW_DAYS);
    const withYear = openDate.getFullYear() !== today.getFullYear();
    emptyText = 'Сейчас подписок нет. Ближайшая откроется за неделю до ' + (nearest.plan.genitive || nearest.plan.title) + ' — ' + holidayDateText(openDate, withYear) + '.';
  }
  const active = holidayOrders().filter(order => holidayParseDate(order.start) <= today && today < holidayParseDate(order.end));
  const activeBlock = active.length ? `<section class="holiday-active"><h3>Ваши подписки</h3>${active.map(order => {
    const plan = holidayPlans.find(item => item.id === order.id);
    const offer = HOLIDAY_OFFERS[order.tier] || HOLIDAY_OFFERS.full;
    return row(escapeHTML(plan ? (plan.subscription || plan.title) : order.id) + ' · ' + offer.label, 'до ' + holidayDateText(holidayParseDate(order.end)));
  }).join('')}</section>` : '';
  const group = (title, plans) => plans.length ? `<section class="holiday-group"><h3>${title} <span>${plans.length}</span></h3><div class="holiday-grid">${plans.map(plan => holidayCard(plan, now)).join('')}</div></section>` : '';
  display('Праздничные подписки', `<p class="holiday-lead">Открытка и скидка к празднику. Один месяц, без продления.</p>
    <div class="holiday-summary"><div class="holiday-summary-price"><b>99 ₽</b><span>за месяц</span></div><ul class="holiday-facts"><li>Открытка</li><li>Скидка 10%</li><li>Без продления</li></ul></div>
    ${activeBlock}
    ${live.length ? group('Доступны сейчас', live) : `<p class="holiday-empty">${emptyText}</p>`}
    ${upcoming.length ? `<details class="holiday-archive"><summary>Скоро откроются · ${upcoming.length}</summary><div class="holiday-grid">${upcoming.map(plan => holidayCard(plan, now)).join('')}</div></details>` : ''}
    ${archived.length ? `<details class="holiday-archive"><summary>Архив · ${archived.length}</summary><div class="holiday-grid">${archived.map(plan => holidayCard(plan, now)).join('')}</div></details>` : ''}
    <details class="holiday-demo"><summary>Демо-режим даты</summary><label>Показать окно праздника<select class="field" id="holiday-demo">${holidayDemoOptions(now)}</select></label><p class="small">Показывает, как работает окно подписки. Заказы в демо не влияют на реальные даты.</p></details>`);
  const select = $('#holiday-demo');
  if (select) select.onchange = () => {
    holidayDemo = select.value ? holidayParseDate(select.value) : null;
    holidaysView();
  };
}
function orderHoliday(id, tier = 'full') {
  const plan = holidayPlans.find(item => item.id === id);
  if (!plan) return holidaysView();
  const offer = HOLIDAY_OFFERS[tier] || HOLIDAY_OFFERS.full;
  const key = HOLIDAY_OFFERS[tier] ? tier : 'full';
  const state = holidayPhase(plan, holidayNow());
  if (state.phase !== 'live' || holidayActiveOrder(id, holidayNow())) return holidaysView();
  const start = holidayStartOfDay(holidayNow());
  const end = holidayEndDate(start);
  const orders = holidayOrders();
  orders.push({id, tier: key, start: holidayFormatDate(start), end: holidayFormatDate(end)});
  save('pp_holiday_orders', orders);
  if (typeof record === 'function') record('Праздничная подписка · ' + (plan.subscription || plan.title) + ' · ' + offer.label + ' · на месяц');
  display('Подписка оформлена', `<p>«${escapeHTML(plan.subscription || plan.title)}» · ${offer.label} — на один месяц, до ${holidayDateText(end)}.</p><div class="modal-box">${row('Праздник', escapeHTML(plan.title))}${row('Вариант', offer.label + ' · ' + money(offer.price))}${row('Период', 'один месяц')}${row('Действует до', holidayDateText(end))}</div><p>После праздника подписка уйдёт в архив и вернётся через год. Продления нет. Это демонстрация: реальных платежей нет.</p><div class="modal-actions">${button('Все праздничные подписки', 'holidays')}${button('Подписать открытку', 'holiday-card:' + plan.id, 'outline')}${button('В кабинет', 'account', 'outline')}</div>`);
}
function holidayAccountBlock() {
  const orders = holidayOrders();
  if (!orders.length) return '';
  const today = holidayStartOfDay();
  const active = orders.filter(order => holidayParseDate(order.start) <= today && today < holidayParseDate(order.end));
  const passed = orders.filter(order => holidayParseDate(order.end) <= today).slice().reverse();
  const label = tier => (HOLIDAY_OFFERS[tier] || HOLIDAY_OFFERS.full).label;
  const activeHtml = active.length ? `<div class="modal-box">${active.map(order => {
    const plan = holidayPlans.find(item => item.id === order.id);
    return row(escapeHTML(plan ? (plan.subscription || plan.title) : order.id) + ' · ' + label(order.tier), 'до ' + holidayDateText(holidayParseDate(order.end)));
  }).join('')}</div>` : '<p>Активных праздничных подписок нет.</p>';
  const passedHtml = passed.length ? `<details class="holiday-archive"><summary>Праздничные открытки · ${passed.length}</summary><div class="holiday-grid">${passed.map(order => {
    const plan = holidayPlans.find(item => item.id === order.id);
    return `<article class="holiday-card"><div class="holiday-head"><span class="holiday-icon" aria-hidden="true">${plan ? plan.icon : '✉'}</span><span class="holiday-date">${escapeHTML(holidayDateText(holidayParseDate(order.start), true))}</span></div><h3>${escapeHTML(plan ? (plan.subscription || plan.title) : order.id)}</h3><p class="holiday-tagline">${escapeHTML(label(order.tier))} · открытка сохранена</p><p class="small">Подписка завершилась ${escapeHTML(holidayDateText(holidayParseDate(order.end)))}. Продления не было.</p></article>`;
  }).join('')}</div></details>` : '';
  return `<h3>Праздничные подписки</h3>${activeHtml}${passedHtml}`;
}
function initHolidayBanner() {
  const now = new Date();
  const nearestAny = holidayPlans
    .map(plan => ({plan, state: holidayPhase(plan, now)}))
    .sort((a, b) => a.state.days - b.state.days)[0];
  const nameEl = document.getElementById('holiday-plan-name');
  if (nameEl && nearestAny) nameEl.textContent = nearestAny.plan.subscription || nearestAny.plan.title;
  const host = document.getElementById('holiday-banner');
  if (!host) return;
  const nearest = holidayPlans
    .map(plan => ({plan, state: holidayPhase(plan, now)}))
    .filter(item => item.state.phase === 'live')
    .sort((a, b) => a.state.days - b.state.days)[0];
  if (!nearest) { host.hidden = true; return; }
  const {plan, state} = nearest;
  host.hidden = false;
  host.innerHTML = `<button class="holiday-banner" data-open="holidays">
    <span class="holiday-banner-icon" aria-hidden="true">${plan.icon}</span>
    <span class="holiday-banner-text"><b>${state.days === 0 ? 'Сегодня' : 'Через ' + holidayPlural(state.days)} — «${escapeHTML(plan.title)}»</b><small>Праздничная подписка</small>${plan.reminder ? `<em>${escapeHTML(plan.reminder)}</em>` : ''}</span>
    <i>Открыть →</i>
  </button>`;
}
function holidayEconomicsView() {
  return `<section class="holiday-economics"><h3>Праздничная подписка: экономика заказа</h3>
    <p class="small">Сезонная подписка живёт один месяц и не продлевается — отток 100% по дизайну. Считаем маржу одного заказа, а не LTV.</p>
    <div class="compact-fields">
      <label>Цена, ₽<input class="field" id="he-price" type="number" min="0" step="0.01" value="99"></label>
      <label>Средние расходы, ₽<input class="field" id="he-spend" type="number" min="0" step="0.01" value="2000"></label>
      <label>Стоимость открытки, ₽<input class="field" id="he-card" type="number" min="0" step="0.01" value="20"></label>
      <label>Переменные расходы, ₽<input class="field" id="he-cost" type="number" min="0" step="0.01" value="15"></label>
    </div>
    <div id="he-result" class="modal-box" aria-live="polite"></div></section>`;
}
function bindHolidayEconomics() {
  const price = $('#he-price'), spend = $('#he-spend'), card = $('#he-card'), cost = $('#he-cost');
  if (!price) return;
  function update() {
    const p = Math.max(0, price.valueAsNumber || 0);
    const s = Math.max(0, spend.valueAsNumber || 0);
    const c = Math.max(0, card.valueAsNumber || 0);
    const v = Math.max(0, cost.valueAsNumber || 0);
    const discount = Math.min(200, Math.round(s * 10) / 100);
    const margin = p - discount - c - v;
    $('#he-result').innerHTML = row('Скидка за месяц', money(discount)) + row('Открытка и переменные', money(c + v)) + row('Маржа заказа', money(margin)) +
      `<p class="small">${margin >= 0 ? 'Заказ окупается при этих допущениях.' : 'Заказ убыточен: цена ниже скидки и расходов.'} Продления нет, поэтому LTV не считается.</p>`;
  }
  [price, spend, card, cost].forEach(el => el.oninput = update);
  update();
}
