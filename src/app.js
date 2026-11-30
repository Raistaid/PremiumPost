const $ = selector => document.querySelector(selector);
const modal = $('#modal');
const content = $('#modalContent');
const care = 'Забота';
const profiles = [PRODUCT.retail.name, care];
const money = value => new Intl.NumberFormat('ru-RU', {maximumFractionDigits:2}).format(value) + ' ₽';
const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Демо работает в памяти текущей вкладки. */ }
}
const resetLegacyDemo = load('pp_schema',null) !== PRODUCT.version;
if (resetLegacyDemo) {
  try { Object.keys(localStorage).filter(key=>key.startsWith('pp_')).forEach(key=>localStorage.removeItem(key)); } catch {}
  save('pp_schema',PRODUCT.version);
}
const customers = {
  regular: {name:'Анна', age:34, gender:'женский', count:4, price:650, plan:'Комфорт', habit:'отправления близким', partner:'упаковка'},
  rare: {name:'Павел', age:57, gender:'мужской', count:1, price:400, plan:'Комфорт', habit:'подарки к праздникам', partner:'открытки'},
  gifts: {name:'Вера', age:42, gender:'женский', count:4, price:700, plan:'Комфорт', habit:'подарки семье и друзьям', partner:'открытки и подарочная упаковка'},
  seller: {name:'Илья', age:31, gender:'мужской', count:9, price:380, plan:'Комфорт', habit:'регулярные отправления заказов', partner:'упаковка для небольших заказов'},
  online: {name:'Саша', age:26, gender:'не указан', count:6, price:500, plan:'Комфорт', habit:'предварительное онлайн-оформление', partner:'многоразовая упаковка'}
};

let state = load('pp_v5_account', {
  status:'inactive', plan:profiles[0],
  month:1, used:0, booked:'', customer:'regular', history:[], lastChargeKop:0
});
if (!customers[state.customer]) state.customer = 'regular';
if (!Array.isArray(state.history)) state.history = [];
if (!Number.isFinite(state.used)) state.used = 0;
if (!Number.isFinite(state.wbUsedKop)) state.wbUsedKop = 0;
if (!profiles.includes(state.plan)) state.plan = profiles[0];
let company = load('pp_v5_company', {active:false, role:'admin', members:1, month:1, spend:0, used:0, invoice:false, periods:[], operations:[], visits:[]});
const businessFee = PRODUCT.business.feeKop / 100;
const businessCreditKop = spend => PremiumModel.discount(spend,PRODUCT.business);
let count = PRODUCT.examples.regular.count;
let selected = profiles[0];
const funnel = load('pp_funnel', {});
const eventLog = load('pp_events',[]);
function mark(stage) { funnel[stage]=true; save('pp_funnel',funnel); eventLog.push({stage,timestamp:new Date().toISOString(),scope:'synthetic_local_demo',version:PRODUCT.version}); if(eventLog.length>500)eventLog.shift(); save('pp_events',eventLog); }
mark('visit');
const careFee = 199;
const fee = plan => plan === care ? careFee : PRODUCT.retail.feeKop / 100;
const wbPercent = 5;
const wbCapKop = 30000;
const wbDiscountKop = spendKop => Math.min(wbCapKop, Math.round(spendKop * wbPercent / 100));
const grossFor = (volume, price) => retailCredit(volume * inKopecks(price)) / 100;
function record(event) {
  state.history.unshift('Месяц ' + state.month + ' · ' + event);
  save('pp_v5_account',state);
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
  const host=$('#plan-progress'); if(!host)return;
  const steps=['Комфорт','Забота','Дело в конверте'];
  const active=['active','pause_scheduled','cancel_scheduled'].includes(state.status);
  const paused=state.status==='paused';
  let index=-1,label='Без спешки',price=0,badge='Бесплатно',on=false;
  if((active||paused)&&state.plan===care){index=1;label='Забота';price=199;badge=paused?'На паузе':'Оформлена';on=!paused;}
  else if((active||paused)&&state.plan===profiles[0]){index=0;label='Комфорт';price=99;badge=paused?'На паузе':'Оформлена';on=!paused;}
  else if(typeof company!=='undefined'&&company.active){index=2;label='Дело в конверте';price=299;badge='Оформлена';on=true;}
  const fill=index<0?0:Math.round((index+1)/steps.length*100);
  host.innerHTML=`<div class="plan-progress-head"><span>${label}${price?' · '+price+' ₽':''}</span><span class="plan-progress-badge${on?' is-on':''}">${badge}</span></div>
    <div class="plan-progress-track" role="progressbar" aria-label="Текущая подписка" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${fill}"><span style="width:${fill}%"></span></div>
    <div class="plan-progress-steps">${steps.map((step,i)=>`<span class="${i===index?'is-current':i<index?'is-done':''}">${step}</span>`).join('')}</div>`;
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
  $('#joinCalc').textContent = net > 0 ? 'Посмотреть «Комфорт»' : 'Остаться на «Без спешки»';
  $('#joinCalc').onclick = () => net > 0 ? selectPlan(profiles[0]) : show('free');
}
const comfortBenefits = `<ul class="plan-benefits"><li>${PRODUCT.retail.percent}% на отправления и упаковку</li><li>До ${formatKop(PRODUCT.retail.capKop)} за месяц</li><li>Итог фактических скидок перед продлением</li><li>Электронная открытка без печати и доставки</li></ul>`;
const careBenefits = `<ul class="plan-benefits"><li>Доставка лекарств и продуктов — 2 в месяц</li><li>Помощь с Госуслугами и печатью</li><li>Измерение здоровья в отделении</li><li>Пресса или «Дерево Добра»</li><li>Скидка 5% на заказы Wildberries в ПВЗ</li><li>Куратор-почтальон и запись без очереди</li></ul>`;
let selectedTerm=1;
const termPrice=(monthly,months=1)=>Math.round(monthly*months*(months===12?0.8:months===6?0.9:1)*100)/100;
function termOptions(monthly){return [1,6,12].map(months=>`<option value="${months}" ${months===selectedTerm?'selected':''}>${months===1?'1 месяц':months===6?'6 месяцев · −10%':'12 месяцев · −20%'} — ${money(termPrice(monthly,months))}</option>`).join('');}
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
    <div class="purchase-total"><span>К оплате в демо</span><strong id="purchase-total">${money(termPrice(fee(name),selectedTerm))}</strong></div>
    <p class="small">Ежемесячная плата. Следующее списание — в начале нового демо-месяца. Пауза и отмена отключают продление, льготы сохраняются до конца оплаченного периода. Платёж имитируется.</p>
    <label class="consent-row"><input id="payment-consent" type="checkbox"> Понимаю цену и ежемесячное продление в демо</label><p id="payment-message" role="status"></p><div class="modal-actions">${button('Оплатить в демо','pay')}</div>
  </div>`);
  const term = document.getElementById('retail-term');
  if (term) term.onchange = () => {
    selectedTerm = Number(term.value);
    document.getElementById('purchase-total').textContent = money(termPrice(fee(name), selectedTerm));
    updateTermDisplay();
  };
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
function account() {
  if (window.refreshAccountLetter) window.refreshAccountLetter();
  const customer = customers[state.customer];

  const postOrders = [];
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
    choices = '';
  }

  let current = '';
  if (active) current = retailAccountTools();
  const nextCharge = state.status === 'active' && !(state.termRemaining > 1) ? fee(state.plan) : 0;
  const accountStatus = `<div class="account-status"><div class="account-status-topline"><span class="account-status-badge${active ? ' is-on' : ''}">${statuses[state.status]}</span><span class="account-status-price">${state.status === 'inactive' ? '0 ₽' : money(fee(state.plan)) + ' / мес'}</span></div><div class="account-status-head"><div><span class="account-status-label">Название</span><strong>${state.status === 'inactive' ? 'Без спешки' : escapeHTML(state.plan)}</strong></div></div><div class="account-status-rows">${state.termRemaining > 1 ? row('Оплачено месяцев, включая текущий',state.termRemaining) : ''}${active?row('Применённые скидки',formatKop(state.period.creditKop))+row('Остаток лимита',formatKop(Math.max(0,retailCapKop-state.period.creditKop)))+row('Итог после платы',signedKop(state.period.creditKop-state.period.chargedKop)):''}${row('Списание при переходе в следующий месяц',money(nextCharge))}${!active && state.lastChargeKop === 0 ? row('Списано за месяц '+state.month,'0 ₽') : ''}</div></div>`;
  const planSwitch = '';
  const postAccount = '<p>Фиксированный синтетический профиль. Настоящий аккаунт Почты не подключается.</p>';
  const personalForm = '<p class="small">Контакты, адреса и платёжные реквизиты не вводятся и не сохраняются.</p>';
  const orderItems = `${postOrders.length ? postOrders.map(order => `<article class="order-compact"><div class="order-compact-head"><b>${escapeHTML(order.description)}</b><strong>${formatKop(order.priceKop)}</strong></div><div class="order-compact-meta"><span>${escapeHTML(order.tracking)} · ${escapeHTML(order.date)}</span><span>${escapeHTML(order.status)}</span></div></article>`).join('') : ''}${(state.orders || []).length ? '<p class="small">Отправления, добавленные через форму применения скидки.</p>' : ''}${(state.orders || []).length ? state.orders.slice().reverse().map(order => `<article class="order-compact"><div class="order-compact-head"><b>Месяц ${order.month} · ${order.count} шт. × ${formatKop(order.unitKop)}</b><strong>${formatKop(order.count * order.unitKop)}</strong></div><div class="order-compact-meta">Скидка ${formatKop(order.creditKop)}</div></article>`).join('') : (postOrders.length ? '' : '<p>Отправлений пока нет.</p>')}`;

  display('Мой кабинет', `<div class="cabinet"><section class="account-subscription" aria-labelledby="subscription-heading"><h3 id="subscription-heading">Моя подписка</h3>${accountStatus}${current}${planSwitch}<div class="modal-actions">${choices}</div>${pastLetters(customer.name)}${typeof holidayAccountBlock === 'function' ? holidayAccountBlock() : ''}</section>${wbAccountTools()}
    
    <details class="cabinet-section"><summary>Аккаунт и личные данные</summary>${postAccount}${personalForm}</details>
    <details class="cabinet-section"><summary>История заказов · ${postOrders.length + (state.orders || []).length}</summary>${orderItems}</details>
    <details class="cabinet-section"><summary>История действий</summary>${state.history.length ? state.history.slice(0,12).map(item=>`<div class="row">${escapeHTML(item)}</div>`).join('') : '<p>Здесь появятся подключение и использованные льготы.</p>'}</details>
    <div class="modal-actions cabinet-actions">${button('Для вас · готовые примеры','recommend','outline')}</div></div>`);
  bindRetailOperation();
  bindWbOperation();
}
function wbAccountTools() {
  if (!['active','pause_scheduled','cancel_scheduled'].includes(state.status)) return '';
  if (!profiles.includes(state.plan)) return '';
  const used = Math.min(wbCapKop, Math.max(0, Math.round(state.wbUsedKop || 0)));
  return `<div class="wb-block"><h3>Wildberries в ПВЗ Почты</h3>
    <p>Скидка ${wbPercent}% на заказы Wildberries при получении в ПВЗ Почты, до ${money(wbCapKop / 100)} в месяц.</p>
    <p class="small">Использовано: <span id="wb-used">${money(used / 100)}</span> из ${money(wbCapKop / 100)}.</p>
    <form id="wb-form" class="wb-form"><label>Сумма заказа, ₽<input class="field" name="amount" type="number" min="1" max="100000" step="0.01" value="3000" required></label><button class="btn" type="submit">Рассчитать скидку</button></form>
    <div id="wb-result" aria-live="polite"></div>
    <p class="small">Гипотеза: скидка действует при наличии договора с Wildberries. Демо не связано с реальными заказами.</p></div>`;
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
    save('pp_v5_account', state);
    record('Wildberries в ПВЗ · заказ ' + formatKop(amountKop) + ' · скидка ' + formatKop(discount));
    $('#wb-used').textContent = money(state.wbUsedKop / 100);
    result.innerHTML = `<div class="modal-box">${row('Заказ', formatKop(amountKop))}${row('Скидка', formatKop(discount))}${row('Остаток лимита', formatKop(wbCapKop - state.wbUsedKop))}</div>`;
  });
}
function choosePlan(plan){if(state.status!=='inactive')return account();selectPlan(plan);}
function quizView(){return recommend();}
function recommend() {
  display('Для вас', `<p>Посмотрим на обычный месяц в вашем демо-кабинете. При редких отправлениях предложим бесплатный профиль.</p><label for="customer">История из кабинета</label><select class="field" id="customer" ${state.status === 'inactive' ? '' : 'disabled'}>${Object.entries(customers).map(([key,c])=>`<option value="${key}" ${state.customer===key?'selected':''}>${c.name} · ${c.count} отправл. по ${money(c.price)}</option>`).join('')}</select><p class="small">Все истории вымышленные. Для подбора используются только расходы, цена одинакова для всех.</p><label><input type="checkbox" id="consent"> Учесть выбранную демо-историю</label><div class="modal-actions">${button('Посмотреть рекомендацию','suggest')}</div><div id="suggestion" aria-live="polite"></div>`);
  $('#customer').onchange = () => { $('#suggestion').replaceChildren(); $('#consent').checked=false; };
}
function suggest() {
  if (!$('#consent').checked) { $('#suggestion').textContent = 'Подтвердите использование демо-истории или воспользуйтесь калькулятором без неё.'; return; }
  state.customer = $('#customer').value;
  save('pp_v5_account',state);
  const c = customers[state.customer], gain = grossFor(c.count,c.price), positive = gain > retailPriceKop / 100;
  $('#suggestion').innerHTML = `<div class="modal-box"><b>${positive ? c.plan : 'Без спешки'}</b><p>${c.count} × ${money(c.price)} за месяц дают скидку ${money(gain)}. После оплаты подписки ${money(gain - retailPriceKop / 100)}.</p><p>${positive ? 'Профиль соответствует вашей привычке — '+c.habit+'. Партнёрские льготы в расчёт не включены.' : 'Вам выгоднее пользоваться бесплатными сервисами.'}</p>${positive ? `<button class="btn" data-profile="${c.plan}">Посмотреть условия</button>` : button('Открыть бесплатный профиль','free')}</div>`;
}
function careView(){return selectPlan(care);}
function postcard(){
 display('Открытка близким','<p>Выберите готовый текст. Электронная открытка бесплатна. Печать и доставка не включены.</p><label>Поздравление<select class="field" id="greeting"><option>Ближе, даже издалека. Обнимаю!</option><option>Спасибо за заботу. Хорошего дня!</option><option>С праздником! Тепла и добрых вестей.</option></select></label><div class="postcard-preview"><img src="assets/care.webp" width="90" height="90" alt="Марка"><h3 id="greeting-preview">Ближе, даже издалека. Обнимаю!</h3></div><button class="btn" id="save-card">Скачать открытку</button>');
 $('#greeting').onchange=()=>$('#greeting-preview').textContent=$('#greeting').value;
 $('#save-card').onclick=()=>downloadFile('Открытка.svg',`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="500"><rect width="900" height="500" fill="#fcf9f0"/><rect x="35" y="35" width="830" height="430" rx="12" fill="none" stroke="#1928dc" stroke-width="3"/><text x="70" y="115" fill="#1928dc" font-size="22" font-family="sans-serif">ПОЧТА ПРЕМИУМ</text><text x="70" y="270" fill="#2b2d34" font-size="28" font-family="sans-serif">${escapeHTML($('#greeting').value)}</text></svg>`,'image/svg+xml');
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
  if (name.startsWith('switch-plan:')) return choosePlan(name.slice(12));
  if (name.startsWith('holiday-order:')) { const [,id,tier] = name.split(':'); return orderHoliday(id,tier); }
  if (name.startsWith('holiday-card:')) return postcard();
  if (['account','free','care','recommend','postcard','holidays','quiz'].includes(name)) return show(name);
  if (['plans','services'].includes(name)) {
    modal.close();location.hash=name;document.getElementById(name).scrollIntoView();return;
  }
  if (name === 'benefit') return; // The shipment form validates and submits with either mouse or keyboard.
  if (name === 'suggest') return suggest();
  if (name === 'join-care') return careView();
  if (name === 'pay' && state.status === 'inactive') {
    if (!$('#payment-consent')?.checked) { $('#payment-message').textContent='Подтвердите цену и периодичность.'; return; }
    mark('paid');
    state.plan = selected;
    const months = Number($('#retail-term')?.value || selectedTerm || 1);
    state.termRemaining = months;
    state.termMonthlyKop = Math.round(inKopecks(termPrice(fee(selected), months)) / months);
    startPaidPeriod();
    record('Демо-оплата · '+selected+' · '+months+' мес. · '+money(termPrice(fee(selected), months)));
  } else if ((name === 'pause' || name === 'cancel') && state.status === 'active') {
    mark(name);

    state.status = name === 'pause' ? 'pause_scheduled' : 'cancel_scheduled';
    record(name === 'pause' ? 'Пауза с конца периода' : 'Отмена с конца периода');
  } else if (name === 'next' && ['active','pause_scheduled','cancel_scheduled'].includes(state.status)) {
    closePeriod(state);
    state.month++;
    state.used=0;
    state.booked='';
    if (state.status === 'cancel_scheduled') state.status='inactive';
    if (state.status === 'pause_scheduled') state.status='paused';
    if (state.termRemaining > 1) state.termRemaining--; else { state.termRemaining = 1; state.termMonthlyKop = inKopecks(fee(state.plan)); }
    if (state.status === 'active') {startPaidPeriod();mark('renewed');}
    else state.lastChargeKop=0;
    record(state.status === 'active' ? (state.termRemaining > 1 ? 'Начат оплаченный демо-месяц · списано 0 ₽' : 'Следующий демо-месяц') : 'Наступил новый период · списано 0 ₽');
  } else if (name === 'resume' && state.status === 'paused') {
    startPaidPeriod();
    record('Возобновлена · демо-оплата '+money(fee(state.plan)));
  } else if (name === 'retain' && ['pause_scheduled','cancel_scheduled'].includes(state.status)) {
    state.status='active';
    record('Подписка сохранена');
  } else if (name === 'end' && state.status==='paused') {
    state.status='inactive';
    record('Подписка завершена');
  }
  account();
  renderPlanProgress();
  renderPlanCards();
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
  display('Демо-предзапись','<p>Только демонстрационная отметка на этом устройстве. Контакты не собираем; связаться с вами по этой отметке нельзя.</p><label><input id="feedback" type="checkbox"> В реальном пилоте согласился бы на обратную связь</label><div class="modal-actions"><button class="btn" id="register">Мне интересно</button></div><p id="registration" role="status"></p>');
  const registered=()=>{$('#register').disabled=true;$('#registration').textContent='Интерес отмечен локально. Настоящая заявка не отправлена.';};
  if(load('pp_interest',false)) registered();
  $('#register').onclick=()=>{if(!$('#feedback').checked){$('#registration').textContent='Для демо-предзаписи отметьте согласие.';return;}mark('interest');save('pp_interest',true);registered();};
};
$('#price').value=PRODUCT.examples.regular.unitKop/100;
calculate();
renderPlanProgress();
renderPlanCards();
initLetterExample();
if (typeof initHolidayBanner === 'function') initHolidayBanner();

function downloadFile(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], {type}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  if (event.key === 'pp_v5_company') {
    company = load('pp_v5_company',company);
    if (screen === 'Дело в конверте') businessView();
    if (screen === 'Одна сдача для мастерской') dispatchView();
    renderPlanProgress();
  }
  if (event.key === 'pp_v5_account') {
    state = load('pp_v5_account',state);
    restorePeriods(state);
    if (window.refreshAccountLetter) window.refreshAccountLetter();
    restorePeriods(state);
    if (screen === 'Мой кабинет' || (screen && state.status !== 'inactive' && document.querySelector('[data-action="pay"]'))) account();
    renderPlanProgress();
    renderPlanCards();
  }
});

const termButtons = document.querySelectorAll('[data-term]');
function updateTermDisplay() {
  termButtons.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.term) === selectedTerm)));
  document.querySelectorAll('.plan-periods').forEach(periods => {
    const items = [...periods.querySelectorAll(':scope > span')];
    if (items.length !== 3) return;
    items.forEach((item, index) => { item.hidden = [1, 6, 12][index] !== selectedTerm; });
  });
}
termButtons.forEach(button => button.addEventListener('click', () => { selectedTerm = Number(button.dataset.term); updateTermDisplay(); }));
updateTermDisplay();
