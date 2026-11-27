const $ = selector => document.querySelector(selector);
const modal = $('#modal');
const content = $('#modalContent');
const profiles = ['Комфортик', 'Грин Флаг', 'Обнимашки', 'Движуха'];
const vip = 'VIP · Приоритет';
const money = value => new Intl.NumberFormat('ru-RU', {maximumFractionDigits:2}).format(value) + ' ₽';
const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Демо работает в памяти текущей вкладки. */ }
}
const customers = {
  regular: {name:'Анна', age:34, gender:'женский', count:4, price:650, plan:'Комфортик', habit:'отправления близким', partner:'упаковка'},
  rare: {name:'Павел', age:57, gender:'мужской', count:1, price:400, plan:'Обнимашки', habit:'подарки к праздникам', partner:'открытки'},
  gifts: {name:'Вера', age:42, gender:'женский', count:4, price:700, plan:'Обнимашки', habit:'подарки семье и друзьям', partner:'открытки и подарочная упаковка'},
  seller: {name:'Илья', age:31, gender:'мужской', count:9, price:380, plan:'Движуха', habit:'регулярные отправления заказов', partner:'упаковка для небольших заказов'},
  online: {name:'Саша', age:26, gender:'не указан', count:6, price:500, plan:'Грин Флаг', habit:'предварительное онлайн-оформление', partner:'многоразовая упаковка'}
};
const oldPlan = load('pp_profile', profiles[0]);
let state = load('pp_account_v3', {
  status:load('pp_v2_status','inactive'), plan:profiles.includes(oldPlan) ? oldPlan : profiles[0],
  month:1, used:0, booked:'', customer:'regular', history:load('pp_v2_history',[])
});
if (!customers[state.customer]) state.customer = 'regular';
if (!Array.isArray(state.history)) state.history = [];
if (!Number.isFinite(state.used)) state.used = 0;
let company = load('pp_v2_company', {active:false, members:1, used:0, invoice:false});
let count = 4;
let selected = profiles[0];
const funnel = load('pp_funnel', {});
function mark(stage) { funnel[stage]=true; save('pp_funnel',funnel); }
mark('visit');
const fee = plan => plan === vip ? 299 : 99;
const grossFor = (volume, price) => Math.min(150, Math.round(volume * price * 5) / 100);
function record(event) {
  state.history.unshift('Месяц ' + state.month + ' · ' + event);
  save('pp_account_v3',state);
}
function row(label, value) { return `<div class="row"><span>${label}</span><b>${value}</b></div>`; }
function button(label, action, style='btn') { return `<button class="${style}" data-action="${action}">${label}</button>`; }
function display(title, body) {
  content.innerHTML = `<div class="modal-content"><h2 id="dialog-title" tabindex="-1">${title}</h2>${body}</div>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  $('#dialog-title').focus({preventScroll:true});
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
  const net = Math.round((gross - 99) * 100) / 100;
  const threshold = Math.ceil(1980 / Number(input.value));
  $('#payback').textContent = !Number.isFinite(threshold) ? 'Недостижима при 0 ₽' : threshold <= count ? 'На операции № ' + threshold : 'Ещё операций: ' + (threshold-count);
  $('#gross').textContent = money(gross);
  $('#net').textContent = (net > 0 ? '+' : '') + money(net);
  $('.calc-result').classList.toggle('result-bad', net < 0);
  $('#resultLabel').textContent = net > 0 ? 'Ваша экономия за месяц' : net < 0 ? 'Подписка пока невыгодна' : 'Скидка покрывает подписку';
  $('#resultText').textContent = net > 0 ? 'Столько у вас останется после оплаты подписки при таких отправлениях.' : net < 0 ? 'В этом месяце вам лучше без подписки. Оставьте эти деньги на что-нибудь приятное.' : 'С подпиской и без неё расходы одинаковые. Можно остаться на бесплатном профиле.';
  $('#joinCalc').textContent = net > 0 ? 'Посмотреть «Комфортик»' : 'Остаться на «Без спешки»';
  $('#joinCalc').onclick = () => net > 0 ? selectPlan(profiles[0]) : show('free');
}
function selectPlan(name) {
  selected = name;
  mark('conditions');
  if (state.status !== 'inactive') {
    display('У вас уже есть подписка', `<p>Сейчас действует «${escapeHTML(state.plan)}». Управлять подпиской и завершением периода можно в кабинете.</p>${button('В мой кабинет','account')}`);
    return;
  }
  const terms = name === vip ? 'Приоритетный талон на свободный интервал в пилотном отделении. Доступность проверяется до подключения. Персональная скидка 5% в этот тариф не входит.' : 'Скидка 5% на подходящие отправления и упаковку, максимум 150 ₽ за оплаченный месяц.';
  display(escapeHTML(name), `<p>${terms}</p><div class="modal-box">${row('За один месяц',money(fee(name)))}${row('Продление','Каждый демо-месяц')}</div><p>Можно поставить на паузу или отменить до следующего периода. Карта и настоящие деньги для демо не нужны.</p>${button('Оплатить в демо · '+money(fee(name)),'pay')}`);
}
const statuses = {inactive:'Бесплатный профиль',active:'Активна',pause_scheduled:'Пауза со следующего месяца',cancel_scheduled:'Отмена со следующего месяца',paused:'На паузе'};
if (!statuses[state.status]) state.status = 'inactive';
function account() {
  const customer = customers[state.customer];
  const active = ['active','pause_scheduled','cancel_scheduled'].includes(state.status);
  let options;
  if (active) {
    const benefit = state.plan === vip ? button(state.booked ? 'Посмотреть талон' : 'Выбрать время визита','vip') : button('Применить скидку к отправлению','benefit');
    options = benefit + (state.status === 'active' ? button('Пауза','pause','outline') + button('Отменить','cancel','outline') : button('Сохранить подписку','retain','outline')) + button('Следующий демо-месяц','next','outline');
  } else {
    options = state.status === 'paused' ? button('Возобновить в демо','resume') + button('Завершить подписку','end','outline') : button('Посмотреть подписки','plans');
  }
  const condition = state.plan === vip ? row('Приоритетный талон',state.booked || 'Свободен') : row('Скидка за период',money(state.used)+' из 150 ₽');
  display('Мой кабинет', `<p>Демо-профиль · ${customer.name}</p><div class="modal-box">${row('Подписка',state.status==='inactive'?'Без спешки':escapeHTML(state.plan))}${row('Статус',statuses[state.status])}${active ? row('Период','Месяц '+state.month) + condition : ''}</div><div class="modal-actions">${options}</div><h3>Ваши привычки</h3><p>В демо-истории ${customer.count} отправл. в месяц по ${money(customer.price)}. ${customer.habit}.</p>${button('Для вас · подобрать профиль','recommend','outline')}<h3>История действий</h3>${state.history.length ? state.history.slice(0,12).map(item=>`<div class="row">${escapeHTML(item)}</div>`).join('') : '<p>Здесь появятся подключение и использованные льготы.</p>'}`);
}
function recommend() {
  display('Для вас', `<p>Посмотрим на обычный месяц в вашем демо-кабинете. При редких отправлениях предложим бесплатный профиль.</p><label for="customer">История из кабинета</label><select class="field" id="customer">${Object.entries(customers).map(([key,c])=>`<option value="${key}" ${state.customer===key?'selected':''}>${c.name} · ${c.count} отправл. по ${money(c.price)}</option>`).join('')}</select><p class="small">В анкете есть возраст и пол. Для подбора используем расходы и привычки, цена одинакова для всех.</p><label><input type="checkbox" id="consent"> Учесть выбранную демо-историю</label><div class="modal-actions">${button('Посмотреть рекомендацию','suggest')}</div><div id="suggestion" aria-live="polite"></div>`);
  $('#customer').onchange = () => { $('#suggestion').replaceChildren(); $('#consent').checked=false; };
}
function suggest() {
  if (!$('#consent').checked) { $('#suggestion').textContent = 'Подтвердите использование демо-истории или воспользуйтесь калькулятором без неё.'; return; }
  state.customer = $('#customer').value;
  save('pp_account_v3',state);
  const c = customers[state.customer], gain = grossFor(c.count,c.price), positive = gain > 99;
  $('#suggestion').innerHTML = `<div class="modal-box"><b>${positive ? c.plan : 'Без спешки'}</b><p>${c.count} × ${money(c.price)} за месяц дают скидку ${money(gain)}. После оплаты подписки ${money(gain-99)}.</p><p>${positive ? 'Профиль соответствует вашей привычке — '+c.habit+'. Категория для партнёрского предложения — '+c.partner+'. Это пример подбора без передачи анкеты партнёрам.' : 'Вам выгоднее пользоваться бесплатными сервисами.'}</p>${positive ? `<button class="btn" data-profile="${c.plan}">Посмотреть условия</button>` : button('Открыть бесплатный профиль','free')}</div>`;
}
function vipView() {
  const subscribed = state.plan === vip && ['active','pause_scheduled','cancel_scheduled'].includes(state.status);
  display(vip, `<p>299 ₽ за месяц. Приоритет в очереди действует для одного предварительно оформленного отправления за период, в резервном интервале. Пилот при прежнем штате.</p><label for="office">Проверить демо-отделение</label><select id="office" class="field"><option value="open">Сосновое · свободный интервал</option><option value="full">Заречное · полная загрузка</option></select><div id="slot" class="modal-box" aria-live="polite"></div><p class="small">Это пример доступности. Денежная выгода от времени в калькуляторе не учитывается.</p>`);
  function availability() {
    const out = $('#slot');
    if (subscribed && state.booked) out.innerHTML = `<b>Талон П-07 · ${state.booked}</b><p>Период ${state.month}, демо-отделение Сосновое.</p>${button('В кабинет','account')}`;
    else if ($('#office').value === 'full') out.textContent = 'Свободных интервалов нет. Обычная очередь работает как прежде. Выберите другое отделение.';
    else out.innerHTML = `<b>Сосновое · 14:20–14:30</b><p>Есть место для одного визита.</p>${subscribed ? button('Получить демо-талон','book') : button('Подключить VIP в демо','join-vip')}`;
  }
  $('#office').onchange = availability; availability();
}
function postcard() {
  display('Открытка для близких', `<label>Марка<select class="field" id="art"><option value="care">Ласточки</option><option value="comfort">Чай у окна</option><option value="green">Хвойная ветка</option><option value="move">Почтовый поезд</option></select></label><label>Пара строк <textarea id="message" maxlength="80" rows="2">Просто хочу сказать, что скучаю.</textarea></label><canvas class="post-preview" id="card" width="960" height="540" aria-label="Предпросмотр открытки"></canvas><button class="btn" id="download">Сохранить открытку PNG</button><p class="small">Текст остаётся в этой вкладке.</p>`);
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
  draw();
}
function show(type) {
  if(type==='account') return account();
  if(type==='recommend') return recommend();
  if(type==='vip') return vipView();
  if(type==='postcard') return postcard();
  if(type==='business') return businessView();
  if(type==='economics') return economicsView();
  if(type==='free') return display('Без спешки',`<p>0 ₽ в месяц. Отследите посылку, найдите отделение или подпишите открытку в клубе. Подключение и карта не нужны.</p><div class="modal-actions">${button('В почтовый клуб','postcard')}${button('К сервисам Почты','services','outline')}</div>`);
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
  if(['account','free','vip','recommend','postcard'].includes(name)) return show(name);
  if(['plans','services'].includes(name)){modal.close();location.hash=name;document.getElementById(name).scrollIntoView();return;}
  if(name==='suggest') return suggest();
  if(name==='join-vip') return selectPlan(vip);
  if(name==='pay' && state.status==='inactive'){
    mark('paid');state.plan=selected;state.status='active';state.used=0;state.booked='';record('Демо-оплата · '+selected+' · '+money(fee(selected)));
  } else if(name==='benefit'){
    const discount=Math.min(32.5,150-state.used);
    if(discount<=0) return display('Лимит исчерпан',button('В кабинет','account'));
    mark('benefit');state.used+=discount;record('Отправление на 650 ₽ · скидка '+money(discount));
  } else if(name==='book'){state.booked='14:20–14:30';record('Приоритетный талон П-07 · Сосновое');return vipView();}
  else if(name==='pause'){state.status='pause_scheduled';record('Пауза с конца периода');}
  else if(name==='cancel'){state.status='cancel_scheduled';record('Отмена с конца периода');}
  else if(name==='next'){
    state.month++;state.used=0;state.booked='';
    if(state.status==='cancel_scheduled') state.status='inactive';
    if(state.status==='pause_scheduled') state.status='paused';
    record(state.status==='active'?'Демо-продление · '+money(fee(state.plan)):'Наступил новый период · без списания');
  } else if(name==='resume' || name==='retain'){state.status='active';record(name==='resume'?'Возобновлена · демо-оплата '+money(fee(state.plan)):'Подписка сохранена');}
  else if(name==='end'){state.status='inactive';record('Подписка завершена');}
  account();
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
function downloadFile(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], {type}));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function businessView() {
  const total = company.spend ?? Math.round(company.used / .03);
  const team = ['Алексей · владелец', 'Мария · отправитель', 'Ирина · отправитель', 'Олег · отправитель', 'Антон · отправитель'].slice(0,company.members);
  const admin = company.role !== 'member';
  display('Дело в конверте', `<p>299 ₽ за компанию в месяц. До пяти участников, скидка 3% на отправления. Общий лимит 480 ₽ за период.</p>
    <label>Режим демо<select id="role" class="field"><option value="admin">Владелец команды</option><option value="member" ${admin?'':'selected'}>Участник команды</option></select></label>
    <div class="modal-box">${row('Компания','Мастерская «Бумага»')}${row('Подписка',company.active?'Активна':'Не подключена')}${row('Участники',company.members+' из 5')}${row('Расходы на отправления',money(total))}${row('Использовано льгот',money(company.used)+' из 480 ₽')}${row('Выгода после платы',money(company.active?company.used-299:0))}${row('Счёт',company.invoice?'Д-001 · 299 ₽':'Ещё не выставлен')}</div>
    <details><summary>Состав команды · ${company.members}</summary><ul>${team.map(person=>`<li>${person}</li>`).join('')}</ul></details><div class="modal-actions">${admin&&company.invoice?'<button class="outline" data-biz="document">Скачать демо-счёт</button>':''}${admin&&!company.active?'<button class="btn" data-biz="connect">Подключить в демо</button>':''}${company.active?'<button class="btn" data-biz="operation">Отправление на 1 000 ₽</button>':''}${admin&&company.active?'<button class="outline" data-biz="member">Добавить участника</button><button class="outline" data-biz="invoice">Выставить счёт</button><button class="outline" data-biz="export">Скачать отчёт CSV</button>':''}</div><p class="small" id="biz-message" role="status">${admin?'Владелец управляет составом команды и отчётами.':'Участник может регистрировать отправления. Финансовыми документами управляет владелец.'}</p>`);
  $('#role').onchange=()=>{company.role=$('#role').value;save('pp_v2_company',company);businessView();};
  content.querySelectorAll('[data-biz]').forEach(b=>b.onclick=()=>{
    const a=b.dataset.biz;
    if(a==='connect') company.active=true;
    if(a==='member') {
      if(company.members>=5){$('#biz-message').textContent='Все пять мест в команде заняты.';return;}
      company.members++;
    }
    if(a==='operation') {company.spend=total+1000;company.used=Math.min(480,company.used+30);}
    if(a==='invoice') company.invoice=true;
    if(a==='document') {
      const invoice = ['ДЕМОНСТРАЦИОННЫЙ СЧЁТ Д-001', 'Получатель услуги: мастерская «Бумага»', 'Тариф: Дело в конверте', 'Период: один демо-месяц', 'Количество: 1', 'К оплате в демо: 299 ₽', 'Платёжные реквизиты отсутствуют.'].join('\n');
      downloadFile('Счёт-Д-001.txt',invoice,'text/plain;charset=utf-8');
      return;
    }
    if(a==='export') {
      const csv=['Компания;Участники;Расходы;Скидка;Чистая выгода;Счёт',['Мастерская Бумага',company.members,total,company.used,company.used-299,company.invoice?'Д-001':'—'].join(';')].join('\n');
      downloadFile('Команда-отчёт.csv','\ufeff'+csv,'text/csv;charset=utf-8');
      return;
    }
    save('pp_v2_company',company);businessView();
  });
}
function economicsView() {
  const inputs=[['users','Платящих клиентов',1000],['benefit','Затраты на льготы, ₽/чел.',75],['margin','Дополнительная маржа, ₽/чел.',20],['cost','Обслуживание, ₽/чел.',15],['churn','Отток в месяц, %',5],['cac','Привлечение клиента, ₽',150]];
  display('Экономика подписки',`<p>Модель розничной подписки за 99 ₽. Измените параметры, чтобы проверить запас прочности.</p><div class="economics-fields">${inputs.map(([key,label,v])=>`<label>${label}<input class="field" type="number" min="0" id="eco-${key}" value="${v}" ${key==='churn'?'max="100"':''}></label>`).join('')}</div><div id="eco-result" class="modal-box" aria-live="polite"></div><p class="small">MRR — месячная выручка. Маржа до постоянных расходов и привлечения. LTV без дисконтирования, при постоянном оттоке. Партнёрские возмещения в расчёт не включены.</p><h3>Воронка на этом устройстве</h3><p class="small">Отмечаются уникальные этапы в этом браузере. Для пилота конверсия = число участников этапа / число посетителей той же когорты.</p><div class="modal-box">${Object.entries({visit:'Посещение',calculator:'Ввод в калькуляторе',conditions:'Условия подписки',interest:'Предзапись',paid:'Демо-оплата',benefit:'Первая скидка'}).map(([k,label])=>row(label,funnel[k]?'1':'0')).join('')}</div><div class="modal-actions"><a class="outline" href="docs/business-case.pdf">Обоснование · PDF</a><a class="outline" href="docs/pitch.pdf">Презентация · PDF</a><a class="outline" href="docs/demo.mp4">Демонстрация · видео</a><button class="outline" id="export-events">Скачать этапы воронки</button></div>`);
  function update() {
    const n=id=>Math.max(0,Number($('#eco-'+id).value)||0);
    const churn=Math.min(100,n('churn'))/100, unit=99+n('margin')-n('benefit')-n('cost');
    $('#eco-result').innerHTML=row('MRR',money(n('users')*99))+row('Маржа на клиента',money(unit))+row('Маржа за месяц',money(unit*n('users')))+row('LTV после привлечения',churn?money(unit/churn-n('cac')):'Нет оценки')+row('LTV / CAC',churn&&n('cac')?(unit/churn/n('cac')).toFixed(2):'Нет оценки');
  }
  $('#export-events').onclick = () => downloadFile('Этапы-воронки.json',JSON.stringify({version:1, scope:'single_demo_browser', stages:funnel},null,2),'application/json');
  content.querySelectorAll('input').forEach(el=>el.oninput=update);update();
}
