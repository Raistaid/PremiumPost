const $ = selector => document.querySelector(selector);
const modal = $('#modal');
const content = $('#modalContent');
const profiles = ['Комфорт'];
const care = 'Забота';
const money = value => new Intl.NumberFormat('ru-RU', {maximumFractionDigits:2}).format(value) + ' ₽';
const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Демо работает в памяти текущей вкладки. */ }
}
const customers = {
  regular: {name:'Анна', age:34, gender:'женский', count:4, price:650, plan:'Комфорт', habit:'отправления близким', partner:'упаковка'},
  rare: {name:'Павел', age:57, gender:'мужской', count:1, price:400, plan:'Комфорт', habit:'подарки к праздникам', partner:'открытки'},
  gifts: {name:'Вера', age:42, gender:'женский', count:4, price:700, plan:'Комфорт', habit:'подарки семье и друзьям', partner:'открытки и подарочная упаковка'},
  seller: {name:'Илья', age:31, gender:'мужской', count:9, price:380, plan:'Комфорт', habit:'регулярные отправления заказов', partner:'упаковка для небольших заказов'},
  online: {name:'Саша', age:26, gender:'не указан', count:6, price:500, plan:'Комфорт', habit:'предварительное онлайн-оформление', partner:'многоразовая упаковка'}
};
const oldPlan = load('pp_profile', profiles[0]);
let state = load('pp_account_v3', {
  status:load('pp_v2_status','inactive'), plan:profiles.includes(oldPlan) ? oldPlan : profiles[0],
  month:1, used:0, booked:'', customer:'regular', history:load('pp_v2_history',[])
});
if (state.postConnected && state.postDemoVersion !== 3) { state.postOrders = loadPostDemo().orders; state.postDemoVersion = 3; save('pp_account_v3', state); }
if (!customers[state.customer]) state.customer = 'regular';
if (!Array.isArray(state.history)) state.history = [];
if (!Number.isFinite(state.used)) state.used = 0;
if (!Number.isFinite(state.wbUsedKop)) state.wbUsedKop = 0;
if (!Array.isArray(state.printOrders)) state.printOrders = [];
if (![...profiles, care].includes(state.plan)) state.plan = profiles[0];
let company = load('pp_v2_company', {active:false, members:1, used:0, invoice:false});
const businessFee = 299;
const businessCreditKop = spend => Math.min(60000, Math.round(spend * 5 / 100));
let count = 4;
let selected = profiles[0];
const funnel = load('pp_funnel', {});
function mark(stage) { funnel[stage]=true; save('pp_funnel',funnel); }
mark('visit');
const fee = plan => plan === care ? 199 : 99;
const wbPercent = 5;
const wbCapKop = 30000;
const wbDiscountKop = spendKop => Math.min(wbCapKop, Math.round(spendKop * wbPercent / 100));
const grossFor = (volume, price) => retailCredit(volume * inKopecks(price)) / 100;
function record(event) {
  state.history.unshift('Месяц ' + state.month + ' · ' + event);
  save('pp_account_v3',state);
}
function row(label, value) { return `<div class="row"><span>${label}</span><b>${value}</b></div>`; }
function button(label, action, style='btn') { return `<button class="${style}" data-action="${action}">${label}</button>`; }
function display(title, body) {
  const headTitle = document.getElementById('modal-head-title');
  if (headTitle) headTitle.textContent = title;
  content.innerHTML = `<div class="modal-content">${body}</div>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  if (headTitle) headTitle.focus({preventScroll:true});
}
function renderPlanProgress() {
  const host = document.getElementById('plan-progress');
  if (!host) return;
  const steps = ['Комфорт', 'Забота', 'Дело в конверте'];
  const privateActive = ['active','pause_scheduled','cancel_scheduled'].includes(state.status);
  const paused = state.status === 'paused';
  let index = -1, label = 'Без спешки', price = 0, badge = 'Бесплатно', on = false;
  if ((privateActive || paused) && state.plan === care) { index = 1; label = 'Забота'; price = 199; badge = paused ? 'На паузе' : 'Оформлена'; on = !paused; }
  else if ((privateActive || paused) && state.plan !== care) { index = 0; label = 'Комфорт'; price = 99; badge = paused ? 'На паузе' : 'Оформлена'; on = !paused; }
  else if (typeof company !== 'undefined' && company.active) { index = 2; label = 'Дело в конверте'; price = 299; badge = 'Оформлена'; on = true; }
  const fill = index < 0 ? 0 : Math.round((index + 1) / steps.length * 100);
  host.innerHTML = `<div class="plan-progress-head"><span>${label}</span><span class="plan-progress-badge${on ? ' is-on' : ''}">${badge}</span></div>
    <div class="plan-progress-track" role="progressbar" aria-label="Текущая подписка" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${fill}"><span style="width:${fill}%"></span></div>
    <div class="plan-progress-steps">${steps.map((step, i) => `<span class="${i === index ? 'is-current' : i < index ? 'is-done' : ''}">${step}</span>`).join('')}</div>`;
  renderPlanCards();
}
function renderPlanCards() {
  const active = ['active','pause_scheduled','cancel_scheduled'].includes(state.status);
  const apply = (id, subscribed) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (!el.dataset.original) el.dataset.original = el.innerHTML;
    el.classList.toggle('is-subscribed', subscribed);
    el.innerHTML = subscribed ? '<span class="plan-subscribed">Оформлена</span>' : el.dataset.original;
  };
  apply('comfort-periods', active && state.plan === profiles[0]);
  apply('care-periods', active && state.plan === care);
  apply('biz-periods', typeof company !== 'undefined' && company.active);
}
function calculate() {
  const input = $('#price');
  const valid = input.value !== '' && input.validity.valid;
  $('#minus').disabled = count === 0;
  $('#plus').disabled = count === 1000;
  $('#countDisplay').textContent = count;
  $('#joinCalc').disabled = !valid;
  if (!valid) {
    $('#payback').textContent = $('#gross').textContent = $('#net').textContent = '—';
    $('#resultLabel').textContent = 'Уточните стоимость';
    $('#resultText').textContent = 'Введите сумму от 0 до 100 000 ₽ с точностью до копейки.';
    $('#joinCalc').textContent = 'Введите цену';
    $('.calc-result').classList.remove('result-bad');
    return;
  }
  const gross = grossFor(count, Number(input.value));
  const net = Math.round((gross - retailPriceKop / 100) * 100) / 100;
  // Окупаемость: скидка 10% с лимитом 200 ₽ покрывает 99 ₽ при расходах от 990 ₽.
  const threshold = Math.ceil(retailBreakEvenKop / inKopecks(input.value));
  $('#payback').textContent = !Number.isFinite(threshold) ? 'Недостижима при 0 ₽' : threshold <= count ? 'На операции № ' + threshold : 'Ещё операций: ' + (threshold-count);
  $('#gross').textContent = money(gross);
  $('#net').textContent = (net > 0 ? '+' : '') + money(net);
  $('.calc-result').classList.toggle('result-bad', net < 0);
  $('#resultLabel').textContent = net > 0 ? 'Ваша экономия за месяц' : net < 0 ? 'Подписка пока невыгодна' : 'Скидка покрывает подписку';
  $('#resultText').textContent = net > 0 ? 'Столько у вас останется после оплаты подписки при таких отправлениях.' : net < 0 ? 'В этом месяце вам лучше без подписки. Оставьте эти деньги на что-нибудь приятное.' : 'С подпиской и без неё расходы одинаковые. Можно остаться на бесплатном профиле.';
  $('#joinCalc').textContent = net > 0 ? 'Посмотреть «Комфорт»' : 'Остаться на «Без спешки»';
  $('#joinCalc').onclick = () => net > 0 ? selectPlan(profiles[0]) : show('free');
}
const comfortBenefits = '<ul class="plan-benefits"><li>Скидка 10% на отправления и упаковку</li><li>До 200 ₽ скидки за месяц</li><li>Скидка 5% на заказы Wildberries в ПВЗ, до 300 ₽</li><li>Тематическая открытка каждый месяц</li></ul>';
const careBenefits = '<ul class="plan-benefits"><li>Доставка лекарств и продуктов — 2 в месяц</li><li>Помощь с Госуслугами и печатью</li><li>Измерение здоровья в отделении</li><li>Пресса или «Дерево Добра»</li><li>Скидка 5% на заказы Wildberries в ПВЗ</li><li>Куратор-почтальон и запись без очереди</li></ul>';
let selectedTerm = 1;
const termPrice = (monthly, months) => monthly * months * (months === 12 ? 0.8 : months === 6 ? 0.9 : 1);
function termOptions(monthly) { return [1,6,12].map(months => `<option value="${months}" ${months === selectedTerm ? 'selected' : ''}>${months === 1 ? '1 месяц' : months === 6 ? '6 месяцев · скидка 10%' : '12 месяцев · скидка 20%'} — ${money(termPrice(monthly, months))}</option>`).join(''); }

function selectPlan(name) {
  selected = name;
  mark('conditions');
  if (state.status !== 'inactive') {
    display('У вас уже есть подписка', `<div class="purchase"><div class="purchase-head"><div><span class="purchase-kicker">Активная подписка</span><strong>${escapeHTML(state.plan)}</strong></div></div><p class="purchase-lead">Управлять подпиской и завершением периода можно в кабинете.</p><div class="modal-actions">${button('В мой кабинет','account')}</div></div>`);
    return;
  }
  const isCare = name === care;
  display('Подключение', `<div class="purchase">
    <div class="purchase-head"><div><span class="purchase-kicker">${isCare ? 'Забота о близких' : 'Для регулярных отправлений'}</span><strong>${escapeHTML(name)}</strong></div><div class="purchase-price"><b>${money(fee(name))}</b><span>/ месяц</span></div></div>
    <p class="purchase-lead">${isCare ? 'Помощь родителям и близким: доставки, Госуслуги, здоровье, пресса и куратор.' : 'Скидка на отправления и упаковку, открытка и честный итог перед продлением.'}</p>
    <div class="purchase-benefits">${isCare ? careBenefits : comfortBenefits}</div>
    <label class="purchase-term">Срок подписки<select class="field" id="retail-term">${termOptions(fee(name))}</select></label>
    <div class="purchase-total"><span>К оплате в демо</span><strong id="purchase-total">${money(fee(name))}</strong></div>
    <p class="small">Оплата за выбранный срок целиком. Продление и пауза доступны после окончания оплаченного срока. Реальная оплата не проводится.</p>
    <div class="modal-actions">${button('Оплатить в демо','pay')}</div>
  </div>`);
  const term = document.getElementById('retail-term');
  if (term) term.onchange = () => { document.getElementById('purchase-total').textContent = money(termPrice(fee(name), Number(term.value))); };
}
const statuses = {inactive:'Бесплатно',active:'Активна',pause_scheduled:'Пауза со следующего месяца',cancel_scheduled:'Отмена со следующего месяца',paused:'На паузе'};
if (!statuses[state.status]) state.status = 'inactive';
restorePeriods(state);
function startPaidPeriod() {
  state.status='active';
  state.used=0;
  state.wbUsedKop=0;
  state.booked='';
  state.lastChargeKop=state.termMonthlyKop || inKopecks(fee(state.plan));
  state.period=newPeriod(state.month,state.plan,state.lastChargeKop);
  state.period.person=customers[state.customer].name;
}
function syncDemoOrders() {
  if (!state.postConnected || !state.period || state.plan === care || !['active','pause_scheduled','cancel_scheduled'].includes(state.status)) return;
  const orders = state.postOrders || loadPostDemo().orders;
  if (!Array.isArray(state.importedPostOrders)) state.importedPostOrders = [];
  let changed = false;
  orders.forEach(order => {
    if (state.importedPostOrders.includes(order.tracking)) return;
    applyShipments(state.period, 1, order.priceKop);
    state.importedPostOrders.push(order.tracking);
    changed = true;
  });
  if (changed) { state.used = state.period.creditKop / 100; save('pp_account_v3', state); }
}
function account() {
  syncDemoOrders();
  if (window.refreshAccountLetter) window.refreshAccountLetter();
  const customer = customers[state.customer];
  const personal = state.personal || (state.postConnected ? loadPostDemo().profile : {});
  const postOrders = state.postConnected ? (state.postOrders || loadPostDemo().orders) : [];
  const active = ['active','pause_scheduled','cancel_scheduled'].includes(state.status);
  let choices;
  if (active) {
    choices = state.termRemaining > 1 ? '' : state.status === 'active'
      ? button('Пауза','pause','outline') + button('Отменить','cancel','outline')
      : button('Сохранить подписку','retain','outline');
    choices += button('Следующий демо-месяц','next','outline');
  } else if (state.status === 'paused') {
    choices = button('Возобновить за ' + money(fee(state.plan)),'resume') + button('Завершить подписку','end','outline');
  } else {
    choices = button('Посмотреть подписки','plans');
  }

  let current = '';
  if (active && state.plan === care) {
    current = `<div class="benefit-panel"><h4>Что входит</h4><ul class="benefit-list"><li>Доставки лекарств и продуктов <b>2 из 2</b></li><li>Помощь с Госуслугами <b>демо-оператор</b></li><li>Здоровье <b>измерение в отделении</b></li><li>Куратор <b>демо-почтальон</b></li></ul>${button('Открыть «Заботу»','care','textbtn')}</div>`;
  } else if (active) {
    current = monthLetter(state.period, state.period.person || customer.name, `Месяц ${state.month}`) + retailAccountTools();
  }
  const nextCharge = state.status === 'active' && !(state.termRemaining > 1) ? fee(state.plan) : 0;
  const accountStatus = `<div class="account-status"><div class="account-status-head"><div><span class="account-status-label">Название</span><strong>${state.status === 'inactive' ? 'Без спешки' : escapeHTML(state.plan)}</strong></div><span class="account-status-price">${state.status === 'inactive' ? '0 ₽' : money(fee(state.plan)) + ' / мес'}</span></div><div class="account-status-badge-row"><span class="account-status-badge${active ? ' is-on' : ''}">${statuses[state.status]}</span></div><div class="account-status-rows">${state.termRemaining > 1 ? row('Оплачено месяцев, включая текущий',state.termRemaining) : ''}${row('Списание при переходе в следующий месяц',money(nextCharge))}${!active && state.lastChargeKop === 0 ? row('Списано за месяц '+state.month,'0 ₽') : ''}</div></div>`;
  const planSwitch = `<div class="plan-switch" role="group" aria-label="Сменить подписку"><div class="plan-switch-head"><span>Сменить тариф</span><small>Текущий выделен</small></div><div class="plan-switch-grid">
    <button type="button" class="switch-card ${state.status !== 'inactive' && state.plan === profiles[0] ? 'is-active' : ''}" data-action="switch-plan:${profiles[0]}"><span class="switch-name">Комфорт</span><span class="switch-desc">Скидка на отправления</span><b>99 ₽ / мес</b></button>
    <button type="button" class="switch-card ${state.status !== 'inactive' && state.plan === care ? 'is-active' : ''}" data-action="switch-plan:${care}"><span class="switch-name">Забота</span><span class="switch-desc">Помощь близким</span><b>199 ₽ / мес</b></button>
  </div></div>`;
  const postAccount = `<div class="modal-box post-account">${state.postConnected ? '<p><b>Демо-аккаунт подключён</b> · данные не загружаются</p><div class="modal-actions">' + button('Обновить','post-refresh','outline') + button('Отключить','post-disconnect','outline') + '</div>' : '<p>Свяжите демо-аккаунт с Премиум, чтобы посмотреть подключение.</p>' + button('Подключить аккаунт Почты','post-connect')}</div>`;
  const personalForm = `<form id="personal-form"><label>ФИО<input class="field" name="name" maxlength="100" required value="${escapeHTML(personal.name || customer.name)}"></label><label>Телефон<input class="field" name="phone" type="tel" maxlength="40" value="${escapeHTML(personal.phone || '')}"></label><label>Электронная почта<input class="field" name="email" type="email" maxlength="254" value="${escapeHTML(personal.email || '')}"></label><label>Адрес<input class="field" name="address" maxlength="250" value="${escapeHTML(personal.address || '')}"></label><button class="btn" type="submit">Сохранить данные</button><p id="personal-status" role="status"></p></form>`;
  const orderItems = `${postOrders.length ? postOrders.map(order => `<article class="order-compact"><div class="order-compact-head"><b>${escapeHTML(order.description)}</b><strong>${formatKop(order.priceKop)}</strong></div><div class="order-compact-meta"><span>${escapeHTML(order.tracking)} · ${escapeHTML(order.date)}</span><span>${escapeHTML(order.status)}</span></div></article>`).join('') : ''}${(state.orders || []).length ? '<p class="small">Отправления, добавленные через форму применения скидки.</p>' : ''}${(state.orders || []).length ? state.orders.slice().reverse().map(order => `<article class="order-compact"><div class="order-compact-head"><b>Месяц ${order.month} · ${order.count} шт. × ${formatKop(order.unitKop)}</b><strong>${formatKop(order.count * order.unitKop)}</strong></div><div class="order-compact-meta">Скидка ${formatKop(order.creditKop)}</div></article>`).join('') : (postOrders.length ? '' : '<p>Отправлений пока нет.</p>')}`;

  display('Мой кабинет', `<section class="account-subscription" aria-labelledby="subscription-heading"><h3 id="subscription-heading">Моя подписка</h3>${accountStatus}${current}${planSwitch}<div class="modal-actions">${choices}</div>${pastLetters(customer.name)}${typeof holidayAccountBlock === 'function' ? holidayAccountBlock() : ''}</section>
    ${wbAccountTools()}
    <details class="cabinet-section"><summary>Аккаунт и личные данные</summary>${postAccount}${personalForm}</details>
    <details class="cabinet-section"><summary>История заказов · ${postOrders.length + (state.orders || []).length}</summary>${orderItems}</details>
    <details class="cabinet-section"><summary>Печатные открытки · ${(state.printOrders || []).length}</summary>${(state.printOrders || []).length ? state.printOrders.map(order => `<article class="order-compact"><div class="order-compact-head"><b>${escapeHTML(order.title)}</b><strong>${money(order.price)}</strong></div><div class="order-compact-meta"><span>${order.format === 'a6' ? 'A6' : '10×15'} · ${order.delivery === 'pickup' ? 'самовывоз' : 'доставка'} · ${escapeHTML(order.date)}</span><span>${escapeHTML(order.status)}</span></div></article>`).join('') : '<p>Печатных открыток пока нет.</p>'}</details>
    <details class="cabinet-section"><summary>История действий</summary>${state.history.length ? state.history.slice(0,12).map(item=>`<div class="row">${escapeHTML(item)}</div>`).join('') : '<p>Здесь появятся подключение и использованные льготы.</p>'}</details>
    <div class="modal-actions cabinet-actions">${button('Для вас · подобрать профиль','recommend','outline')}${button('Праздничные подписки','holidays','outline')}</div>`);
  $('#personal-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = form.elements.name.value.trim();
    if (!name) { form.elements.name.setCustomValidity('Введите имя'); form.elements.name.reportValidity(); form.elements.name.setCustomValidity(''); return; }
    state.personal = {name, phone:form.elements.phone.value.trim(), email:form.elements.email.value.trim(), address:form.elements.address.value.trim()};
    save('pp_account_v3', state);
    $('#personal-status').textContent = 'Данные сохранены на этом устройстве.';
    if (window.refreshAccountLetter) window.refreshAccountLetter();
  });
  bindRetailOperation();
  bindWbOperation();
}
function choosePlan(plan) {
  if (![profiles[0], care].includes(plan)) return;
  if (state.status !== 'inactive') {
    if (state.plan === plan && state.status === 'active') return account();
    state.plan = plan;
    startPaidPeriod();
    record('Смена подписки · ' + plan + ' · ' + money(fee(plan)));
    save('pp_account_v3', state);
    renderPlanProgress();
    return account();
  }
  return selectPlan(plan);
}
function wbAccountTools() {
  if (!['active','pause_scheduled','cancel_scheduled'].includes(state.status)) return '';
  if (![profiles[0], care].includes(state.plan)) return '';
  const used = Math.min(wbCapKop, Math.max(0, Math.round(state.wbUsedKop || 0)));
  const pct = Math.min(100, Math.round(used / wbCapKop * 100));
  return `<section class="wb-block"><div class="wb-head"><div><span class="wb-kicker">Партнёрская скидка</span><h3>Wildberries в ПВЗ Почты</h3></div><span class="wb-badge">до ${money(wbCapKop / 100)}</span></div>
    <p>Скидка ${wbPercent}% на заказы Wildberries при получении в ПВЗ Почты.</p>
    <div class="wb-meter"><i style="width:${pct}%"></i></div>
    <p class="small">Использовано: <span id="wb-used">${money(used / 100)}</span> из ${money(wbCapKop / 100)}.</p>
    <form id="wb-form" class="wb-form"><label>Сумма заказа, ₽<input class="field" name="amount" type="number" min="1" max="100000" step="0.01" value="3000" required></label><button class="btn" type="submit">Рассчитать скидку</button></form>
    <div id="wb-result" aria-live="polite"></div>
    <p class="small">Гипотеза: скидка действует при наличии договора с Wildberries. Демо не связано с реальными заказами.</p></section>`;
}
function bindWbOperation() {
  const form = document.getElementById('wb-form');
  if (!form) return;
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const amountKop = inKopecks(form.elements.amount.value);
    const used = Math.max(0, Math.round(state.wbUsedKop || 0));
    const discount = Math.min(Math.max(0, wbCapKop - used), wbDiscountKop(amountKop));
    const result = $('#wb-result');
    if (discount <= 0) { result.textContent = 'Лимит скидки на этот месяц исчерпан.'; return; }
    state.wbUsedKop = used + discount;
    save('pp_account_v3', state);
    record('Wildberries в ПВЗ · заказ ' + formatKop(amountKop) + ' · скидка ' + formatKop(discount));
    $('#wb-used').textContent = money(state.wbUsedKop / 100);
    const meter = document.querySelector('.wb-meter i'); if (meter) meter.style.width = Math.min(100, Math.round(state.wbUsedKop / wbCapKop * 100)) + '%';
    result.innerHTML = `<div class="modal-box">${row('Заказ', formatKop(amountKop))}${row('Скидка', formatKop(discount))}${row('Остаток лимита', formatKop(wbCapKop - state.wbUsedKop))}</div>`;
  });
}
let quizStep = 0;
let quizAnswers = {services: [], who: 'self', frequency: 'monthly', priority: 'discount'};
const quizQuestions = [
  {key:'services', title:'Какими сервисами пользуетесь чаще?', multi:true, options:[['post','📦 Посылки и письма'],['wb','🛍️ Заказы Wildberries и Ozon'],['gov','🏛️ ЖКХ и Госуслуги'],['health','💊 Лекарства и здоровье'],['press','📰 Газеты и журналы'],['seller','📦 Отправляю заказы как продавец']]},
  {key:'who', title:'Для кого подписка?', options:[['self','Для себя'],['family','Для родителей и близких'],['team','Для команды или бизнеса'],['browse','Пока просто смотрю']]},
  {key:'frequency', title:'Как часто отправляете?', options:[['weekly','Каждую неделю'],['monthly','Несколько раз в месяц'],['rare','Редко'],['never','Не отправляю']]},
  {key:'priority', title:'Что для вас важнее?', options:[['discount','Скидка на отправления'],['care','Забота о близких'],['speed','Скорость и приоритет'],['digital','Цифровые сервисы и пресса']]}
];
function quizView() {
  quizStep = 0;
  quizAnswers = {services: [], who: 'self', frequency: 'monthly', priority: 'discount'};
  renderQuizStep();
}
function renderQuizStep() {
  const question = quizQuestions[quizStep];
  const total = quizQuestions.length;
  const options = question.options.map(([value, label]) => {
    const checked = question.multi ? quizAnswers[question.key].includes(value) : quizAnswers[question.key] === value;
    return `<label><input type="${question.multi ? 'checkbox' : 'radio'}" name="${question.key}" value="${value}" ${checked ? 'checked' : ''}> ${label}</label>`;
  }).join('');
  const back = quizStep > 0 ? '<button class="outline" type="button" data-quiz="back">← Назад</button>' : '';
  const next = quizStep < total - 1
    ? '<button class="btn" type="button" data-quiz="next">Далее →</button>'
    : '<button class="btn" type="button" data-quiz="result">Подобрать подписку</button>';
  display('Подберём подписку', `<p>Ответьте на несколько вопросов — соберём персональную подписку под ваши привычки.</p>
    <div class="quiz-progress"><span>Шаг ${quizStep + 1} из ${total}</span><div class="quiz-progress-track"><i style="width:${Math.round((quizStep + 1) / total * 100)}%"></i></div></div>
    <fieldset class="quiz-field"><legend>${question.title}</legend>${options}</fieldset>
    <div class="modal-actions">${back}${next}<button class="textbtn" type="button" data-quiz="skip">Пропустить →</button></div>
    <div id="quiz-result" aria-live="polite"></div>`);
  content.querySelectorAll('[data-quiz]').forEach(buttonEl => buttonEl.onclick = () => {
    const action = buttonEl.dataset.quiz;
    if (action === 'skip') { save('pp_quiz_done', true); modal.close(); return; }
    if (action === 'back') { quizStep = Math.max(0, quizStep - 1); renderQuizStep(); return; }
    const current = quizQuestions[quizStep];
    if (current.multi) quizAnswers[current.key] = [...document.querySelectorAll(`[name="${current.key}"]:checked`)].map(input => input.value);
    else quizAnswers[current.key] = document.querySelector(`[name="${current.key}"]:checked`)?.value || quizAnswers[current.key];
    if (action === 'next') { quizStep = Math.min(quizQuestions.length - 1, quizStep + 1); renderQuizStep(); return; }
    if (action === 'result') quizResult(quizAnswers);
  });
}
function quizResult(answers) {
  const business = answers.who === 'team' || answers.services.includes('seller');
  const carePlan = answers.who === 'family' || answers.priority === 'care' || answers.services.includes('health') || answers.services.includes('gov');
  const active = answers.services.includes('post') || answers.services.includes('wb') || answers.frequency !== 'never';
  let title, price, benefits, cta;
  if (business) {
    title = 'Дело в конверте'; price = 299;
    benefits = ['До 5 участников', 'Скидка 5% на отправления, до 600 ₽', 'Общий реестр и счёт'];
    cta = button('Открыть кабинет компании','business');
  } else if (carePlan) {
    title = 'Забота'; price = 199;
    benefits = ['Доставки лекарств и продуктов', 'Помощь с Госуслугами', 'Здоровье и пресса', 'Скидка 5% на Wildberries в ПВЗ'];
    cta = button('Посмотреть «Забота»','care');
  } else if (active) {
    title = 'Комфорт'; price = 99;
    benefits = ['Скидка 10% на отправления, до 200 ₽', 'Скидка 5% на Wildberries в ПВЗ', 'Тематическая открытка каждый месяц'];
    cta = '<button class="btn" data-profile="Комфорт">Посмотреть «Комфорт»</button>';
  } else {
    title = 'Без спешки'; price = 0;
    benefits = ['Отслеживание посылок', 'Поиск отделений', 'Открытки в почтовом клубе'];
    cta = button('Открыть «Без спешки»','free');
  }
  save('pp_quiz', {answers, plan: title});
  save('pp_quiz_done', true);
  $('#quiz-result').innerHTML = `<div class="quiz-result"><span class="quiz-result-kicker">Готово</span><h3>Вам выделена особая подписка «${escapeHTML(title)}»</h3><p class="quiz-price">${price === 0 ? 'Бесплатно' : money(price) + ' / мес'}</p><ul class="plan-benefits">${benefits.map(item => `<li>${escapeHTML(item)}</li>`).join('')}</ul><div class="modal-actions">${cta}</div></div>`;
  $('#quiz-result').scrollIntoView({block:'nearest'});
}
function recommend() {
  display('Для вас', `<p>Посмотрим на обычный месяц в вашем демо-кабинете. При редких отправлениях предложим бесплатный профиль.</p><label for="customer">История из кабинета</label><select class="field" id="customer" ${state.status === 'inactive' ? '' : 'disabled'}>${Object.entries(customers).map(([key,c])=>`<option value="${key}" ${state.customer===key?'selected':''}>${c.name} · ${c.count} отправл. по ${money(c.price)}</option>`).join('')}</select><p class="small">В анкете есть возраст и пол. Для подбора используем расходы и привычки, цена одинакова для всех.</p><label><input type="checkbox" id="consent"> Учесть выбранную демо-историю</label><div class="modal-actions">${button('Посмотреть рекомендацию','suggest')}</div><div id="suggestion" aria-live="polite"></div>`);
  $('#customer').onchange = () => { $('#suggestion').replaceChildren(); $('#consent').checked=false; };
}
function suggest() {
  if (!$('#consent').checked) { $('#suggestion').textContent = 'Подтвердите использование демо-истории или воспользуйтесь калькулятором без неё.'; return; }
  state.customer = $('#customer').value;
  save('pp_account_v3',state);
  const c = customers[state.customer], gain = grossFor(c.count,c.price), positive = gain > retailPriceKop / 100;
  $('#suggestion').innerHTML = `<div class="modal-box"><b>${positive ? c.plan : 'Без спешки'}</b><p>${c.count} × ${money(c.price)} за месяц дают скидку ${money(gain)}. После оплаты подписки ${money(gain - retailPriceKop / 100)}.</p><p>${positive ? 'Профиль соответствует вашей привычке — '+c.habit+'. Категория для партнёрского предложения — '+c.partner+'. Это пример подбора без передачи анкеты партнёрам.' : 'Вам выгоднее пользоваться бесплатными сервисами.'}</p>${positive ? `<button class="btn" data-profile="${c.plan}">Посмотреть условия</button>` : button('Открыть бесплатный профиль','free')}</div>`;
}
function careView() {
  const subscribed = state.plan === care && ['active','pause_scheduled','cancel_scheduled'].includes(state.status);
  display('Забота', `<div class="purchase">
    <div class="purchase-head"><div><span class="purchase-kicker">Подписка-забота</span><strong>Забота</strong></div><div class="purchase-price"><b>199 ₽</b><span>/ месяц</span></div></div>
    <p class="purchase-lead">Помощь родителям и близким: доставки, Госуслуги, здоровье, пресса и куратор-почтальон.</p>
    <div class="purchase-benefits">${careBenefits}</div>
    <div class="purchase-note"><b>Семейный тариф — 299 ₽</b><span>на 2–3 близких</span></div>
    <p class="small">Демо: реальных платежей и доставок нет.</p>
    <div class="modal-actions">${subscribed ? button('В кабинет','account','outline') : button('Подключить в демо · 199 ₽','join-care')}</div>
  </div>`);
}
function postcard(holidayId, presetMessage, presetArt) {
  const holiday = (holidayId && typeof holidayPlans !== 'undefined') ? holidayPlans.find(plan => plan.id === holidayId) : null;
  const art = presetArt || (holiday ? holiday.stamp : 'care');
  const message = presetMessage || (holiday ? holiday.greeting : 'Просто хочу сказать, что скучаю.');
  const heading = holiday ? 'Открытка · ' + holiday.title : 'Открытка для близких';
  const artOptions = [['care','Ласточки'],['comfort','Чай у окна'],['green','Хвойная ветка'],['move','Почтовый поезд']]
    .map(([value, label]) => `<option value="${value}" ${value === art ? 'selected' : ''}>${label}</option>`).join('');
  display(heading, `<label>Марка<select class="field" id="art">${artOptions}</select></label><label>Пара строк <textarea id="message" maxlength="80" rows="2">${escapeHTML(message)}</textarea></label><canvas class="post-preview" id="card" width="960" height="540" aria-label="Предпросмотр открытки"></canvas><div class="modal-actions"><button class="btn" id="download">Сохранить PNG</button><button class="outline" id="print-card">Напечатать и отправить</button></div><p class="small">Текст остаётся в этой вкладке.</p>`);
  const canvas=$('#card'), ctx=canvas.getContext('2d');
  let seq=0;
  async function draw() {
    const current=++seq, art=new Image(); art.src='assets/'+$('#art').value+'.webp'; await art.decode();
    if(current!==seq) return;
    ctx.fillStyle='#fff4dd'; ctx.fillRect(0,0,960,540);
    ctx.fillStyle='#273da0'; ctx.font='bold 26px Golos, sans-serif';ctx.fillText('ПОЧТОВАЯ ОТКРЫТКА',48,70);
    ctx.drawImage(art,730,38,170,170);ctx.strokeStyle='#ada38d';
    [324,391,458].forEach(y=>{ctx.beginPath();ctx.moveTo(48,y);ctx.lineTo(904,y);ctx.stroke();});
    ctx.fillStyle='#263568';ctx.font='italic 36px Georgia, serif';
    const lines=['']; for (const char of Array.from($('#message').value)) {
      const i=lines.length-1;
      if(char==='\n' || ctx.measureText(lines[i]+char).width>840) lines.push(char==='\n'?'':char);
      else lines[i]+=char;
    }
    lines.slice(0,3).forEach((line,i)=>ctx.fillText(line,54,310+i*67));
  }
  $('#art').onchange=draw; $('#message').oninput=draw;
  $('#download').onclick=async()=>{await draw(); const link=document.createElement('a');link.href=canvas.toDataURL('image/png');link.download='Почтовая открытка.png';link.click();};
  $('#print-card').onclick=()=>printView(holidayId, canvas.toDataURL('image/png'), $('#message').value, $('#art').value);
  draw();
}
function printView(holidayId, imageData, message, art) {
  const plan = (holidayId && typeof holidayPlans !== 'undefined') ? holidayPlans.find(p => p.id === holidayId) : null;
  const today = holidayStartOfDay();
  const holidayDate = plan ? holidayPhase(plan, new Date()).next : null;
  const pickupCut = holidayDate ? new Date(holidayDate.getFullYear(), holidayDate.getMonth(), holidayDate.getDate()) : null;
  const deliveryCut = holidayDate ? new Date(holidayDate.getFullYear(), holidayDate.getMonth(), holidayDate.getDate() - 3) : null;
  const pickupOk = !pickupCut || today <= pickupCut;
  const deliveryOk = !deliveryCut || today <= deliveryCut;
  const subscribed = ['active','pause_scheduled','cancel_scheduled'].includes(state.status);
  const pickupPrice = subscribed ? 119 : 149;
  const deliveryPrice = subscribed ? 199 : 249;
  const title = plan ? (plan.subscription || plan.title) : 'Открытка';
  const defaultDelivery = pickupOk ? 'pickup' : 'delivery';
  display('Печать и отправка', `<p>Печатная открытка с вашим макетом${plan ? ' — успейте к празднику' : ''}.</p>
    ${imageData ? `<img class="print-preview" src="${imageData}" alt="Предпросмотр открытки">` : ''}
    <form id="print-form">
      <fieldset class="quiz-field"><legend>Формат</legend>
        <label><input type="radio" name="format" value="10x15" checked> 10×15 см — открытка</label>
        <label><input type="radio" name="format" value="a6"> A6 10,5×14,8 см — премиум (+40 ₽)</label>
      </fieldset>
      <fieldset class="quiz-field"><legend>Как получить</legend>
        <label><input type="radio" name="delivery" value="pickup" ${defaultDelivery === 'pickup' ? 'checked' : ''}> Самовывоз в отделении — ${money(pickupPrice)} · 1–2 дня${pickupOk ? '' : ' · к празднику не успеваем'}</label>
        <label><input type="radio" name="delivery" value="delivery" ${defaultDelivery === 'delivery' ? 'checked' : ''}> Доставка до двери — ${money(deliveryPrice)} · 3–5 дней${deliveryOk ? '' : ' · к празднику не успеваем'}</label>
      </fieldset>
      <label>Кому (демо)<input class="field" name="recipient" maxlength="60" value="Близкий человек" required></label>
      <label>Куда (демо)<input class="field" name="address" maxlength="120" value="Отделение Сосновое" required></label>
      <div class="modal-box" id="print-total" aria-live="polite"></div>
      <div class="modal-actions"><button class="btn" type="submit">Оформить печать в демо</button><button class="textbtn" type="button" id="print-back">← Назад к открытке</button></div>
    </form>
    <p class="small">${plan ? 'К празднику: ' + holidayDateText(holidayDate) + '. ' : ''}Демо: реальная печать и доставка не выполняются. Партнёр — гипотеза netPrint.</p>`);
  const form = $('#print-form');
  function updateTotal() {
    const format = form.querySelector('[name="format"]:checked').value;
    const delivery = form.querySelector('[name="delivery"]:checked').value;
    const base = delivery === 'pickup' ? pickupPrice : deliveryPrice;
    const extra = format === 'a6' ? 40 : 0;
    const warning = (delivery === 'pickup' && !pickupOk) || (delivery === 'delivery' && !deliveryOk) ? '<p class="small">К празднику не успеваем — открытка придёт после.</p>' : '';
    $('#print-total').innerHTML = row('Печать и конверт', money(base + extra)) + row('Получение', delivery === 'pickup' ? 'Самовывоз' : 'Доставка') + `<p class="small"><b>Итого: ${money(base + extra)}</b>${subscribed ? ' · скидка подписчика учтена' : ''}</p>${warning}`;
  }
  form.addEventListener('change', updateTotal);
  updateTotal();
  $('#print-back').onclick = () => postcard(holidayId, message, art);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const format = form.querySelector('[name="format"]:checked').value;
    const delivery = form.querySelector('[name="delivery"]:checked').value;
    const price = (delivery === 'pickup' ? pickupPrice : deliveryPrice) + (format === 'a6' ? 40 : 0);
    if (!Array.isArray(state.printOrders)) state.printOrders = [];
    state.printOrders.unshift({id: Date.now(), holidayId: plan ? plan.id : null, title, format, delivery, recipient: form.elements.recipient.value.trim(), address: form.elements.address.value.trim(), price, status: 'Печать', date: holidayFormatDate(today)});
    save('pp_account_v3', state);
    record('Печать открытки · ' + title + ' · ' + money(price));
    display('Заказ печати оформлен', `<p>«${escapeHTML(title)}» — ${format === 'a6' ? 'A6' : '10×15'}, ${delivery === 'pickup' ? 'самовывоз' : 'доставка'}.</p><div class="modal-box">${row('Сумма', money(price))}${row('Статус', 'Печать')}${plan ? row('К празднику', holidayDateText(holidayDate)) : ''}</div><p>Демо: реальная печать и доставка не выполняются. Заказ виден в кабинете.</p><div class="modal-actions">${button('В кабинет','account')}</div>`);
  });
}
function show(type) {
  if(type==='account') return account();
  if(type==='recommend') return recommend();
  if(type==='care') return careView();
  if(type==='quiz') return quizView();
  if(type==='postcard') return postcard();
  if(type==='business') return businessView();
  if(type==='economics') return economicsView();
  if(type==='holidays') return holidaysView();
  if(type==='free') return display('Без спешки',`<p class="plan-rate">Бесплатно</p><ul class="plan-benefits"><li>Отслеживание посылок</li><li>Поиск отделений</li><li>Открытки в почтовом клубе</li></ul><div class="modal-actions">${button('В почтовый клуб','postcard')}${button('К сервисам Почты','services','outline')}</div>`);
  if(type==='game') {
    display('Сто добрых движений', '<p>Нажмите на конверт или смахните его в сторону. Соберите 100 движений и подпишите открытку.</p><div class="game-score" id="score">0 / 100</div><button class="game-button" id="gameButton">✉ Отправить тепло</button><p id="finish" aria-live="polite"></p>');
    let score=0, start=null;
    function play(){score=Math.min(100,score+1); $('#score').textContent=score+' / 100'; if(score===100){$('#gameButton').disabled=true;$('#finish').innerHTML=button('Подписать открытку','postcard');}}
    const b=$('#gameButton');b.style.touchAction='pan-y';b.onclick=e=>{if(e.detail===0)play();};
    b.onpointerdown=e=>{start=e.clientX;b.setPointerCapture(e.pointerId);};b.onpointercancel=()=>{start=null;};
    b.onpointerup=()=>{if(start!==null)play();start=null;};
  }
}
function action(name) {
  if (name.startsWith('holiday-order:')) {
    const parts = name.split(':');
    return orderHoliday(parts[1], parts[2]);
  }
  if (name.startsWith('holiday-card:')) return postcard(name.slice(13));
  if (name.startsWith('switch-plan:')) return choosePlan(name.slice(12));
  if (['account','free','care','recommend','postcard','holidays','quiz'].includes(name)) return show(name);
  if (['plans','services'].includes(name)) {
    modal.close();location.hash=name;document.getElementById(name).scrollIntoView();return;
  }
  if (name === 'post-connect') return display('Подключение аккаунта Почты', `<p>Это демонстрация подключения. Вход в настоящий аккаунт и обмен данными с Почтой России не выполняются.</p><div class="modal-box"><b>Демо-аккаунт</b><p>Подключение будет сохранено только в этом браузере. Пример профиля и отправлений загрузится из локальной демо-базы и заменит текущие данные профиля.</p></div><div class="modal-actions">${button('Подтвердить демо-подключение','post-confirm')}${button('Назад','account','outline')}</div>`);
  if (name === 'post-confirm' || name === 'post-refresh') { const data = loadPostDemo(); state.postConnected = true; state.personal = data.profile; state.postOrders = data.orders; state.postDemoVersion = 3; save('pp_account_v3', state); return account(); }
  if (name === 'post-disconnect') { state.postConnected = false; delete state.postOrders; save('pp_account_v3', state); return account(); }
  if (name === 'benefit') return; // The shipment form validates and submits with either mouse or keyboard.
  if (name === 'suggest') return suggest();
  if (name === 'join-care') return selectPlan(care);
  if (name === 'pay' && state.status === 'inactive') {
    mark('paid');
    state.plan = selected;
    const months = Number($('#retail-term')?.value || 1);
    state.termRemaining = months;
    state.termMonthlyKop = Math.round(inKopecks(termPrice(fee(selected), months)) / months);
    startPaidPeriod();
    record('Демо-оплата · '+selected+' · '+months+' мес. · '+money(termPrice(fee(selected), months)));
  } else if ((name === 'pause' || name === 'cancel') && !(state.termRemaining > 1)) {

    state.status = name === 'pause' ? 'pause_scheduled' : 'cancel_scheduled';
    record(name === 'pause' ? 'Пауза с конца периода' : 'Отмена с конца периода');
  } else if (name === 'next') {
    closePeriod(state);
    state.month++;
    state.used=0;
    state.booked='';
    if (state.status === 'cancel_scheduled') state.status='inactive';
    if (state.status === 'pause_scheduled') state.status='paused';
    if (state.termRemaining > 1) state.termRemaining--; else { state.termRemaining = 1; state.termMonthlyKop = inKopecks(fee(state.plan)); }
    if (state.status === 'active') startPaidPeriod();
    else state.lastChargeKop=0;
    record(state.status === 'active' ? (state.termRemaining > 1 ? 'Начат оплаченный демо-месяц · списано 0 ₽' : 'Следующий демо-месяц') : 'Наступил новый период · списано 0 ₽');
  } else if (name === 'resume' && state.status === 'paused') {
    startPaidPeriod();
    record('Возобновлена · демо-оплата '+money(fee(state.plan)));
  } else if (name === 'retain') {
    state.status='active';
    record('Подписка сохранена');
  } else if (name === 'end') {
    state.status='inactive';
    record('Подписка завершена');
  }
  account();
  renderPlanProgress();
}
document.addEventListener('click', event=>{
  const b=event.target.closest('[data-open],[data-profile],[data-action]');
  if (!b) return;
  if(b.dataset.open) show(b.dataset.open);
  if(b.dataset.profile) selectPlan(b.dataset.profile);
  if(b.dataset.action) action(b.dataset.action);
});
$('#minus').onclick=()=>{count=Math.max(0,count-1);mark('calculator');calculate();};
$('#plus').onclick=()=>{count=Math.min(1000,count+1);mark('calculator');calculate();};
$('#service').onchange=()=>{$('#price').value=$('#service').value;mark('calculator');calculate();};
$('#price').oninput=()=>{mark('calculator');calculate();};
$('#close').onclick=()=>modal.close();
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();}});
$('#waitlist').onclick=()=>{
  display('Демо-предзапись','<p>Оставьте отметку об интересе на этом устройстве. Телефон и почту вводить не нужно.</p><label><input id="feedback" type="checkbox"> Согласен на обратную связь в рамках демо</label><div class="modal-actions"><button class="btn" id="register">Мне интересно</button></div><p id="registration" role="status"></p>');
  const registered=()=>{$('#register').disabled=true;$('#registration').textContent='Ваш интерес отмечен в этом браузере. Спасибо!';};
  if(load('pp_interest',false)) registered();
  $('#register').onclick=()=>{if(!$('#feedback').checked){$('#registration').textContent='Для демо-предзаписи отметьте согласие.';return;}mark('interest');save('pp_interest',true);registered();};
};
calculate();
renderPlanProgress();
initLetterExample();
if (typeof initHolidayBanner === 'function') initHolidayBanner();
if (!load('pp_quiz_done', false) && !new URLSearchParams(location.search).get('view')) {
  setTimeout(() => { if (!modal.open) quizView(); }, 600);
}
function downloadFile(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], {type}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function businessView() {
  const total = company.spend ?? Math.round(company.used / .05);
  const team = workshopTeam.slice(0,company.members).map((name,i)=>name+(i ? ' · отправитель' : ' · владелец'));
  const admin = company.role !== 'member';
  display('Дело в конверте', `<p class="plan-rate">299 ₽ в месяц за команду</p><ul class="plan-benefits"><li>До 5 участников</li><li>Скидка 5% на отправления, до 600 ₽ за период на команду</li><li>Общий реестр и счёт</li></ul>
    <label>Режим демо<select id="role" class="field"><option value="admin">Владелец команды</option><option value="member" ${admin?'':'selected'}>Участник команды</option></select></label>
    ${company.active ? '<div class="dispatch-entry"><b>Одна сдача для мастерской</b><p>Выберите день, отделение и ответственного за готовые заказы.</p><button class="btn" data-biz="dispatch">План визитов</button></div>' : ''}
    <div class="modal-box">${row('Компания','Мастерская «Бумага»')}${row('Подписка',company.active?'Активна':'Не подключена')}${company.active ? row('Оплаченный срок', (company.termMonths || 1)+' мес. · '+money(company.termTotal || businessFee)) : ''}${row('Участники',company.members+' из 5')}${row('Расходы на отправления',money(total))}${row('Использовано льгот',money(company.used)+' из 600 ₽')}${row('Выгода после платы',money(company.active?company.used-(company.termTotal || businessFee)/(company.termMonths || 1):0))}${row('Счёт',company.invoice?'Д-001 · '+money(company.termTotal || businessFee):'Ещё не выставлен')}</div>
    <details><summary>Состав команды · ${company.members}</summary><ul>${team.map(person=>`<li>${person}</li>`).join('')}</ul></details><div class="modal-actions">${admin&&company.invoice?'<button class="outline" data-biz="document">Скачать демо-счёт</button>':''}${admin&&!company.active?`<label>Срок подписки<select id="business-term" class="field">${termOptions(businessFee)}</select></label><button class="btn" data-biz="connect">Подключить в демо</button>`:''}${company.active?'<button class="btn" data-biz="operation">Отправление на 1 000 ₽</button>':''}${admin&&company.active?'<button class="outline" data-biz="member">Добавить участника</button><button class="outline" data-biz="invoice">Выставить счёт</button><button class="outline" data-biz="export">Скачать отчёт CSV</button>':''}</div><p class="small" id="biz-message" role="status">${admin?'Владелец управляет составом команды и отчётами.':'Участник может регистрировать отправления. Финансовыми документами управляет владелец.'}</p>`);
  $('#role').onchange=()=>{company.role=$('#role').value;save('pp_v2_company',company);businessView();};
  content.querySelectorAll('[data-biz]').forEach(b=>b.onclick=()=>{
    const a=b.dataset.biz;
    if(a==='dispatch') return dispatchView();
    if(a==='connect') { company.termMonths = Number($('#business-term').value); company.termTotal = termPrice(businessFee, company.termMonths); company.active=true; }
    if(a==='member') {
      if(company.members>=5){$('#biz-message').textContent='Все пять мест в команде заняты.';return;}
      company.members++;
    }
    if(a==='operation') {company.spend=total+1000;company.used=businessCreditKop(inKopecks(company.spend))/100;}
    if(a==='invoice') company.invoice=true;
    if(a==='document') {
      const invoice = ['ДЕМОНСТРАЦИОННЫЙ СЧЁТ Д-001', 'Получатель услуги: мастерская «Бумага»', 'Тариф: Дело в конверте', 'Период: '+(company.termMonths || 1)+' мес.', 'Количество: 1', 'К оплате в демо: '+money(company.termTotal || businessFee), 'Платёжные реквизиты отсутствуют.'].join('\n');
      downloadFile('Счёт-Д-001.txt',invoice,'text/plain;charset=utf-8');
      return;
    }
    if(a==='export') {
      const csv=['Компания;Участники;Расходы;Скидка;Чистая выгода;Счёт;Запланированные визиты',['Мастерская Бумага',company.members,total,company.used,company.used-(company.termTotal || businessFee)/(company.termMonths || 1),company.invoice?'Д-001':'—',(company.visits || []).length].join(';')].join('\n');
      downloadFile('Команда-отчёт.csv','\ufeff'+csv,'text/csv;charset=utf-8');
      return;
    }
    save('pp_v2_company',company);businessView();renderPlanProgress();
  });
}
function economicsView() {
  const inputs=[['users','Платящих клиентов',1000],['benefit','Затраты на льготы, ₽/чел.',120],['margin','Дополнительная маржа, ₽/чел.',60],['cost','Обслуживание, ₽/чел.',15],['churn','Отток в месяц, %',5],['cac','Привлечение клиента, ₽',150]];
  display('Экономика подписки',`${basketModelView()}<h3>Модель когорты</h3><p>Розничная подписка «Комфорт» за 99 ₽: скидка 10% с лимитом 200 ₽. Здесь стоимость льгот задаётся в среднем по всем платящим клиентам.</p><div class="economics-fields">${inputs.map(([key,label,v])=>`<label>${label}<input class="field" type="number" min="0" id="eco-${key}" value="${v}" ${key==='churn'?'max="100"':''}></label>`).join('')}</div><div id="eco-result" class="modal-box" aria-live="polite"></div><p class="small">MRR — месячная выручка. Маржа до постоянных расходов и привлечения. LTV без дисконтирования, при постоянном оттоке. Партнёрские возмещения в расчёт не включены.</p>${typeof holidayEconomicsView === 'function' ? holidayEconomicsView() : ''}<h3>Воронка на этом устройстве</h3><p class="small">Отмечаются уникальные этапы в этом браузере. Для пилота конверсия = число участников этапа / число посетителей той же когорты.</p><div class="modal-box">${Object.entries({visit:'Посещение',calculator:'Ввод в калькуляторе',conditions:'Условия подписки',interest:'Предзапись',paid:'Демо-оплата',benefit:'Первая скидка'}).map(([k,label])=>row(label,funnel[k]?'1':'0')).join('')}</div><div class="modal-actions"><a class="outline" href="docs/business-case.pdf">Обоснование · PDF</a><a class="outline" href="docs/pitch.pdf">Презентация · PDF</a><a class="outline" href="docs/demo.mp4">Демонстрация · видео</a><button class="outline" id="export-events">Скачать этапы воронки</button></div>`);
  bindBasket();
  if (typeof bindHolidayEconomics === 'function') bindHolidayEconomics();
  function update() {
    const n=id=>Math.max(0,Number($('#eco-'+id).value)||0);
    const churn=Math.min(100,n('churn'))/100, unit=99+n('margin')-n('benefit')-n('cost');
    $('#eco-result').innerHTML=row('MRR',money(n('users')*99))+row('Маржа на клиента',money(unit))+row('Маржа за месяц',money(unit*n('users')))+row('LTV после привлечения',churn?money(unit/churn-n('cac')):'Нет оценки')+row('LTV / CAC',churn&&n('cac')?(unit/churn/n('cac')).toFixed(2):'Нет оценки');
  }
  $('#export-events').onclick = () => downloadFile('Этапы-воронки.json',JSON.stringify({version:1, scope:'single_demo_browser', stages:funnel},null,2),'application/json');
  content.querySelectorAll('.economics-fields input').forEach(el=>el.oninput=update);update();
}

const entryView = new URLSearchParams(location.search).get('view');
if (['economics','business','account'].includes(entryView)) {
  show(entryView);
  modal.addEventListener('close', () => {
    const url = new URL(location.href);
    url.searchParams.delete('view');
    window.history.replaceState(null,'',url);
  }, {once:true});
}

window.addEventListener('storage',event=>{
  const screen = modal.open && document.getElementById('modal-head-title')?.textContent;
  if (event.key === 'pp_v2_company') {
    company = load('pp_v2_company',company);
    if (screen === 'Дело в конверте') businessView();
    if (screen === 'Одна сдача для мастерской') dispatchView();
    renderPlanProgress();
  }
  if (event.key === 'pp_account_v3') {
    state = load('pp_account_v3',state);
    restorePeriods(state);
    if (window.refreshAccountLetter) window.refreshAccountLetter();
    restorePeriods(state);
    if (screen === 'Мой кабинет' || (screen && state.status !== 'inactive' && document.querySelector('[data-action="pay"]'))) account();
    renderPlanProgress();
  }
});

const termButtons = document.querySelectorAll('[data-term]');
function updateTermDisplay() {
  termButtons.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.term) === selectedTerm)));
  document.querySelectorAll('.plan-periods').forEach(periods => {
    periods.querySelectorAll(':scope > span').forEach((item, index) => { item.hidden = [1, 6, 12][index] !== selectedTerm; });
  });
}
termButtons.forEach(button => button.addEventListener('click', () => { selectedTerm = Number(button.dataset.term); updateTermDisplay(); }));
updateTermDisplay();
