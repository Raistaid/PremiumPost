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
  regular: {name:'Галина Николаевна', age:72, gender:'женский', count:4, price:650, plan:'Комфорт', habit:'посылки дочери и внукам', partner:'упаковка и открытки'},
  rare: {name:'Галина Николаевна', age:72, gender:'женский', count:1, price:400, plan:'Комфорт', habit:'редкие поздравления', partner:'открытки'},
  gifts: {name:'Анна', age:45, gender:'женский', count:4, price:700, plan:'Комфорт', habit:'подарки маме и детям', partner:'открытки и подарочная упаковка'},
  seller: {name:'Илья', age:31, gender:'мужской', count:9, price:380, plan:'Комфорт', habit:'регулярные отправления заказов', partner:'упаковка для небольших заказов'},
  online: {name:'Мария', age:19, gender:'женский', count:6, price:500, plan:'Комфорт', habit:'открытки бабушке и семье', partner:'многоразовая упаковка'}
};

let state = load('pp_v5_account', {
  status:'inactive', plan:profiles[0],
  month:1, used:0, booked:'', customer:'regular', history:[], lastChargeKop:0
});
if (!customers[state.customer]) state.customer = 'regular';
if (state.period && ['Анна', 'Валентина'].includes(state.period.person)) state.period.person = customers[state.customer].name;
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
const careFee = PRODUCT.care.feeKop / 100;
const fee = plan => plan === care ? careFee : PRODUCT.retail.feeKop / 100;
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
  // Окупаемость: скидка 10% с лимитом 150 ₽ покрывает 99 ₽ при расходах от 990 ₽.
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
const careBenefits = `<ul class="plan-benefits"><li>${PRODUCT.care.pages} страниц печати или сканирования</li><li>${PRODUCT.care.visits} посещения в пилотном отделении</li><li>Заявка и история</li><li>Можно оплатить за близкого</li></ul>`;
let selectedTerm=1;
const termPrice = (monthly, months = 1) => {
  const plan = [PRODUCT.retail, PRODUCT.care, PRODUCT.business].find(item => item.feeKop === inKopecks(monthly));
  if (!plan) throw new RangeError('Неизвестный тариф');
  return PremiumModel.termEconomics(plan, months, 0, 0, 0).prepaidKop / 100;
};
function termOptions(monthly){return [1,6,12].map(months=>`<option value="${months}" ${months===selectedTerm?'selected':''}>${months===1?'1 месяц':months===6?'6 месяцев · −10%':'12 месяцев · −10%'} — ${money(termPrice(monthly,months))}</option>`).join('');}
function termNote(monthly, months){
  if (months === 1) return `${money(monthly)} в месяц. Следующее списание — в новом демо-месяце. Пауза и отмена — в кабинете. Платёж имитируется.`;
  return `Оплата за ${months} мес. — ${money(termPrice(monthly, months))}. Следующее списание — после оплаченного срока. Пауза и отмена — в кабинете.`;
}
function termConsent(monthly, months){
  return months === 1 ? `Понимаю: ${money(monthly)} в месяц, продление в демо` : `Понимаю: ${money(termPrice(monthly, months))} за ${months} мес., продление в демо`;
}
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
    <p class="purchase-lead">${isCare ? 'Печать и сканирование для вас или близкого. Цена пилота, без обещания экономии.' : 'Скидка на отправления и упаковку. Итог — перед продлением.'}</p>
    <p class="purchase-section-label">Что входит</p>
    <div class="purchase-benefits">${isCare ? careBenefits : comfortBenefits}</div>
    ${isCare ? careSetupView() : ''}
    <label class="purchase-term">Срок подписки<select class="field" id="retail-term">${termOptions(fee(name))}</select></label>
    <div class="purchase-total"><span>К оплате в демо</span><strong id="purchase-total">${money(termPrice(fee(name),selectedTerm))}</strong></div>
    <p class="purchase-note" id="purchase-note">${termNote(fee(name), selectedTerm)}</p>
    <label class="consent-row"><input id="payment-consent" type="checkbox"> <span id="consent-label">${termConsent(fee(name), selectedTerm)}</span></label><p id="payment-message" role="status"></p><div class="modal-actions purchase-actions">${button('Оплатить в демо','pay','btn wide')}</div>
  </div>`);
  const term = document.getElementById('retail-term');
  if (term) term.onchange = () => {
    selectedTerm = Number(term.value);
    document.getElementById('purchase-total').textContent = money(termPrice(fee(name), selectedTerm));
    const note = document.getElementById('purchase-note');
    const consent = document.getElementById('consent-label');
    if (note) note.textContent = termNote(fee(name), selectedTerm);
    if (consent) consent.textContent = termConsent(fee(name), selectedTerm);
    updateTermDisplay();
  };
}
const statuses = {inactive:'Бесплатно',active:'Активна',pause_scheduled:'Пауза после оплаченного срока',cancel_scheduled:'Отмена после оплаченного срока',paused:'На паузе'};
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
    choices = state.status === 'active'
      ? button('Пауза','pause','outline') + button('Отменить','cancel','outline')
      : button('Сохранить подписку','retain','outline');
    choices += button('Следующий демо-месяц','next','outline');
  } else if (state.status === 'paused') {
    choices = button('Возобновить за ' + money(fee(state.plan)),'resume') + button('Завершить подписку','end','outline');
  } else {
    choices = '';
  }

  let current = '';
  if (state.plan === care) current = careAccountView(active);
  else if (active) current = retailAccountTools();
  const nextCharge = state.status === 'active' && !(state.termRemaining > 1) ? fee(state.plan) : 0;
  const accountStatus = `<div class="account-status"><div class="account-status-topline"><span class="account-status-badge${active ? ' is-on' : ''}">${statuses[state.status]}</span><span class="account-status-price">${state.status === 'inactive' ? '0 ₽' : money(fee(state.plan)) + ' / мес'}</span></div><div class="account-status-head"><div><span class="account-status-label">Название</span><strong>${state.status === 'inactive' ? 'Без спешки' : escapeHTML(state.plan)}</strong></div></div><div class="account-status-rows">${state.termRemaining > 1 ? row('Оплачено месяцев, включая текущий',state.termRemaining) : ''}${active&&state.plan!==care?row('Применённые скидки',formatKop(state.period.creditKop))+row('Остаток лимита',formatKop(Math.max(0,retailCapKop-state.period.creditKop)))+row('Итог после платы',signedKop(state.period.creditKop-state.period.chargedKop)):''}${row('Списание при переходе в следующий месяц',money(nextCharge))}${!active && state.lastChargeKop === 0 ? row('Списано за месяц '+state.month,'0 ₽') : ''}</div></div>`;
  const planSwitch = '';
  const postAccount = '<p>Фиксированный синтетический профиль. Настоящий аккаунт Почты не подключается.</p>';
  const personalForm = '<p class="small">Контакты, адреса и платёжные реквизиты не вводятся и не сохраняются.</p>';
  const orderItems = `${postOrders.length ? postOrders.map(order => `<article class="order-compact"><div class="order-compact-head"><b>${escapeHTML(order.description)}</b><strong>${formatKop(order.priceKop)}</strong></div><div class="order-compact-meta"><span>${escapeHTML(order.tracking)} · ${escapeHTML(order.date)}</span><span>${escapeHTML(order.status)}</span></div></article>`).join('') : ''}${(state.orders || []).length ? '<p class="small">Отправления, добавленные через форму применения скидки.</p>' : ''}${(state.orders || []).length ? state.orders.slice().reverse().map(order => `<article class="order-compact"><div class="order-compact-head"><b>Месяц ${order.month} · ${order.count} шт. × ${formatKop(order.unitKop)}</b><strong>${formatKop(order.count * order.unitKop)}</strong></div><div class="order-compact-meta">Скидка ${formatKop(order.creditKop)}</div></article>`).join('') : (postOrders.length ? '' : '<p>Отправлений пока нет.</p>')}`;

  display('Мой кабинет', `<div class="cabinet"><section class="account-subscription" aria-labelledby="subscription-heading"><h3 id="subscription-heading">Моя подписка</h3>${accountStatus}${current}${planSwitch}<div class="modal-actions">${choices}</div>${pastLetters(customer.name)}${typeof holidayAccountBlock === 'function' ? holidayAccountBlock() : ''}</section>
    
    <details class="cabinet-section"><summary>Аккаунт и личные данные</summary>${postAccount}${personalForm}</details>
    <details class="cabinet-section"><summary>История заказов · ${postOrders.length + (state.orders || []).length}</summary>${orderItems}</details>
    <details class="cabinet-section"><summary>История действий</summary>${state.history.length ? state.history.filter(item=>!item.includes('Забота · заявка')).slice(0,12).map(item=>`<div class="row">${escapeHTML(item)}</div>`).join('') : '<p>Здесь появятся подключение и использованные льготы.</p>'}</details>
    <div class="modal-actions cabinet-actions">${button('Для вас · готовые примеры','recommend','outline')}<a class="outline" href="friend.html">Почтовёнок · Почта рядом →</a></div></div>`);
  bindRetailOperation();
  bindCareAccount();
}
function careView(){return selectPlan(care);}
function compareView(){
  const care = PRODUCT.care;
  const rows = [
    ['Без спешки', '0 ₽', 'Обычные услуги, отслеживание, электронные открытки', 'Если отправляете редко'],
    [PRODUCT.retail.name, formatKop(PRODUCT.retail.feeKop), `${PRODUCT.retail.percent}% на отправления, до ${formatKop(PRODUCT.retail.capKop)} скидки`, 'Для регулярных отправлений'],
    ['Забота', formatKop(care.feeKop), `${care.pages} страниц печати/сканирования и ${care.visits} посещения`, 'Для себя или пожилого близкого'],
    [PRODUCT.business.name, formatKop(PRODUCT.business.feeKop), `До ${PRODUCT.business.members} участников, ${PRODUCT.business.percent}%, лимит ${formatKop(PRODUCT.business.capKop)}`, 'Для команды или мастерской'],
    ['Праздничная', '99 ₽', 'Открытка и скидка на один месяц, без продления', 'К ближайшему празднику']
  ];
  display('Сравнение тарифов', `<p class="purchase-lead">Коротко: что входит и кому подходит. Все цены — гипотезы пилота.</p><div class="compare-wrap"><table class="compare-table"><caption class="compare-caption">Тарифы «Почтовёнка»</caption><thead><tr><th scope="col">Тариф</th><th scope="col">Цена</th><th scope="col">Что даёт</th><th scope="col">Кому</th></tr></thead><tbody>${rows.map(row => `<tr><td><b>${row[0]}</b></td><td>${row[1]}</td><td>${row[2]}</td><td>${row[3]}</td></tr>`).join('')}</tbody></table></div><div class="modal-actions"><button class="btn" data-action="plans">Выбрать тариф</button><button class="outline" data-open="free">Остаться без подписки</button></div>`);
}
function postcard(holidayId) {
  const holiday = (holidayId && typeof holidayPlans !== 'undefined') ? holidayPlans.find(plan => plan.id === holidayId) : null;
  const art = holiday ? holiday.stamp : 'care';
  const greetings = ['Ближе, даже издалека. Обнимаю!', 'Спасибо за заботу. Хорошего дня!', 'С праздником! Тепла и добрых вестей.'];
  const greetingOptions = greetings.map(text => `<option>${escapeHTML(text)}</option>`).join('');
  const heading = holiday ? 'Открытка · ' + holiday.title : 'Открытка для близких';
  const artOptions = [['care','Ласточки'],['comfort','Чай у окна'],['green','Хвойная ветка'],['move','Почтовый поезд']]
    .map(([value, label]) => `<option value="${value}" ${value === art ? 'selected' : ''}>${label}</option>`).join('');
  display(heading, `<label>Марка<select class="field" id="art">${artOptions}<option value="custom" hidden>Своя марка</option><option value="upload">Загрузить свою марку…</option></select></label><input id="stamp-file" type="file" accept="image/png,image/jpeg,image/webp" hidden><p class="small" id="stamp-status" role="status"></p><label>Поздравление<select class="field" id="message">${greetingOptions}</select></label><canvas class="post-preview" id="card" width="960" height="540" aria-label="Предпросмотр открытки"></canvas><p class="small">Удерживайте левую кнопку мыши и распишитесь на открытке.</p><div class="modal-actions"><button class="btn" id="download">Сохранить открытку PNG</button><button class="outline" id="clear-signature" type="button">Очистить подпись</button></div>`);
  const canvas=$('#card'), ctx=canvas.getContext('2d');
  const ink = document.createElement('canvas');
  ink.width = canvas.width; ink.height = canvas.height;
  const pen = ink.getContext('2d');
  pen.strokeStyle = '#263568'; pen.lineWidth = 3; pen.lineCap = 'round'; pen.lineJoin = 'round';
  let drawing = false;
  let previousPoint = null;
  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    return [(event.clientX - bounds.left) * canvas.width / bounds.width, (event.clientY - bounds.top) * canvas.height / bounds.height];
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    drawing = true;
    canvas.setPointerCapture(event.pointerId);
    previousPoint = point(event);
    pen.beginPath();
    pen.moveTo(...previousPoint);
    pen.lineTo(previousPoint[0] + 0.01, previousPoint[1]);
    pen.stroke();
    draw();
  });
  canvas.addEventListener('pointermove', event => {
    if (!drawing) return;
    const [rawX, rawY] = point(event);
    const [previousX, previousY] = previousPoint;
    const x = previousX + (rawX - previousX) * 0.45;
    const y = previousY + (rawY - previousY) * 0.45;
    pen.quadraticCurveTo(previousX, previousY, (previousX + x) / 2, (previousY + y) / 2);
    pen.stroke();
    previousPoint = [x, y];
    draw();
  });
  function finishDrawing() {
    if (!drawing) return;
    pen.lineTo(...previousPoint);
    pen.stroke();
    drawing = false;
    draw();
  }
  canvas.addEventListener('pointerup', finishDrawing);
  canvas.addEventListener('pointercancel', finishDrawing);
  canvas.addEventListener('lostpointercapture', finishDrawing);
  $('#clear-signature').onclick = () => { pen.clearRect(0, 0, ink.width, ink.height); draw(); };
  let customStamp = null;
  let previousStamp = $('#art').value;
  let uploadSequence = 0;
  $('#stamp-file').onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    const upload = ++uploadSequence;
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (upload !== uploadSequence) return;
      customStamp = image;
      $('#art').value = 'custom';
      previousStamp = 'custom';
      $('#stamp-status').textContent = 'Марка загружена.';
      draw();
    } catch {
      if (upload === uploadSequence) $('#stamp-status').textContent = 'Не удалось открыть изображение. Выберите PNG, JPEG или WebP.';
    } finally { URL.revokeObjectURL(url); }
  };
  let seq=0;
  async function draw() {
    const current = ++seq;
    let art = customStamp;
    if ($('#art').value !== 'custom' || !art) {
      art = new Image();
      art.src = 'assets/' + ($('#art').value === 'custom' ? 'care' : $('#art').value) + '.webp';
      await art.decode();
    }
    if(current!==seq) return;
    ctx.fillStyle='#fff4dd'; ctx.fillRect(0,0,960,540);
    ctx.fillStyle='#273da0'; ctx.font='bold 26px Golos, sans-serif';ctx.fillText('ПОЧТОВАЯ ОТКРЫТКА',48,70);
    const scale = Math.min(170 / art.naturalWidth, 170 / art.naturalHeight);
    const width = art.naturalWidth * scale, height = art.naturalHeight * scale;
    ctx.drawImage(art, 730 + (170 - width) / 2, 38 + (170 - height) / 2, width, height);
    ctx.strokeStyle='#ada38d';
    [324,391,458].forEach(y=>{ctx.beginPath();ctx.moveTo(48,y);ctx.lineTo(904,y);ctx.stroke();});
    ctx.fillStyle = '#263568'; ctx.font = 'italic 36px Georgia, serif';
    const lines=['']; for (const char of Array.from($('#message').value)) {
      const i=lines.length-1;
      if(char==='\n' || ctx.measureText(lines[i]+char).width>840) lines.push(char==='\n'?'':char);
      else lines[i]+=char;
    }
    lines.slice(0,3).forEach((line,i)=>ctx.fillText(line,54,310+i*67));
    ctx.drawImage(ink, 0, 0);
  }
  $('#art').onchange = () => {
    uploadSequence++;
    if ($('#art').value === 'upload') {
      $('#art').value = previousStamp;
      $('#stamp-file').value = '';
      $('#stamp-file').click();
      return;
    }
    previousStamp = $('#art').value;
    draw();
  }; $('#message').onchange=draw;
  $('#download').onclick=async()=>{await draw(); const link=document.createElement('a');link.href=canvas.toDataURL('image/png');link.download='Почтовая открытка.png';link.click();};
  draw();
}
function show(type) {
  if(type==='account') return account();
  if(type==='compare') return compareView();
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
  if (name === 'care-company') return careCompanyView();
  if (name === 'care-economics') return careEconomicsView();
  if (name.startsWith('holiday-order:')) { const [,id,tier] = name.split(':'); return orderHoliday(id,tier); }
  if (name.startsWith('holiday-card:')) return postcard();
  if (['account','free','care','recommend','postcard','holidays','quiz'].includes(name)) return show(name);
  if (['plans','services'].includes(name)) {
    modal.close();location.hash=name;document.getElementById(name).scrollIntoView();return;
  }
  if (name === 'queue-join') {
    if (state.plan === care && state.careRole !== 'payer' && ['active','pause_scheduled','cancel_scheduled'].includes(state.status) && !state.queueTicket) { state.queueTicket = true; record('Получен демо-талон П-07 · Сосновое'); }
    return account();
  }
  if (name === 'queue-cancel') {
    if (state.plan === care && state.careRole !== 'payer' && state.queueTicket) { delete state.queueTicket; record('Демо-талон отменён'); }
    return account();
  }
  if (name === 'benefit') return; // The shipment form validates and submits with either mouse or keyboard.
  if (name === 'suggest') return suggest();
  if (name === 'join-care') return careView();
  if (name === 'pay' && state.status === 'inactive') {
    if (!$('#payment-consent')?.checked) { $('#payment-message').textContent='Подтвердите цену и периодичность.'; return; }
    mark('paid');
    if (selected === care && !saveCareSetup()) return;
    state.plan = selected;
    if (state.plan !== care) delete state.queueTicket;
    const months = Number($('#retail-term')?.value || selectedTerm || 1);
    state.termRemaining = months;
    state.termMonthlyKop = Math.round(inKopecks(termPrice(fee(selected), months)) / months);
    startPaidPeriod();
    record('Демо-оплата · '+selected+' · '+months+' мес. · '+money(termPrice(fee(selected), months)));
  } else if ((name === 'pause' || name === 'cancel') && state.status === 'active') {
    mark(name);

    state.status = name === 'pause' ? 'pause_scheduled' : 'cancel_scheduled';
    record(name === 'pause' ? 'Пауза после оплаченного срока' : 'Отмена после оплаченного срока');
  } else if (name === 'next' && ['active','pause_scheduled','cancel_scheduled'].includes(state.status)) {
    closePeriod(state);
    state.month++;
    state.used=0;
    state.booked='';
    if (!(state.termRemaining > 1)) {
      if (state.status === 'cancel_scheduled') state.status='inactive';
      if (state.status === 'pause_scheduled') state.status='paused';
    }
    if (state.status === 'inactive' || state.status === 'paused') delete state.queueTicket;
    if (state.termRemaining > 1) state.termRemaining--; else { state.termRemaining = 1; state.termMonthlyKop = inKopecks(fee(state.plan)); }
    if (['active','pause_scheduled','cancel_scheduled'].includes(state.status)) {
      const scheduledStatus = state.status;
      startPaidPeriod();
      state.status = scheduledStatus;
      if (state.termRemaining === 1 && scheduledStatus === 'active') mark('renewed');
    }
    else state.lastChargeKop=0;
    record(['active','pause_scheduled','cancel_scheduled'].includes(state.status) ? 'Начат следующий демо-месяц' : 'Наступил новый период · списано 0 ₽');
  } else if (name === 'resume' && state.status === 'paused') {
    startPaidPeriod();
    record('Возобновлена · демо-оплата '+money(fee(state.plan)));
  } else if (name === 'retain' && ['pause_scheduled','cancel_scheduled'].includes(state.status)) {
    state.status='active';
    record('Подписка сохранена');
  } else if (name === 'end' && state.status==='paused') {
    state.status='inactive';
    delete state.queueTicket;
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
  const registered=()=>{$('#feedback').disabled=true;$('#feedback').checked=Boolean(funnel.feedback_consent);$('#register').disabled=true;$('#registration').textContent='Интерес отмечен локально. Настоящая заявка не отправлена.';};
  if(load('pp_interest',false)) registered();
  $('#register').onclick=()=>{if($('#feedback').checked) mark('feedback_consent');mark('interest');save('pp_interest',true);registered();};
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
