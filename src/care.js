/* All people, locations and fulfilment transitions below are synthetic. */
function openCareCheckout(){
 const monthly = fee(care);
 display('Подключить «Заботу»', `<div class="care-checkout">
 <section id="care-first"><p class="step-label">Шаг 1 из 2</p><h2 tabindex="-1">Для кого подписка?</h2>
 <p class="care-description">До ${PRODUCT.care.pages} страниц печати или сканирования за ${PRODUCT.care.visits} посещения в месяц. Месячный тариф — ${money(monthly)}.</p>
 <label>Получатель<select class="field" id="care-person"><option value="self">Для себя</option><option value="parent">Для мамы</option></select></label>
 <label>Отделение<select class="field" id="care-location"><option value="pilot">Сосновое</option><option value="unavailable">Заречное — пока недоступно</option></select></label>
 <p id="care-setup-message" role="status"></p>
 <details><summary>Помощь сотрудника и семейный доступ</summary>
 <label>Способ подключения<select class="field" id="care-channel"><option value="web">Самостоятельно</option><option value="office">Через сотрудника отделения</option></select></label>
 <label class="choice"><input type="checkbox" id="care-notify"> Разрешаю дочери видеть статусы заявок</label></details>
 <button class="btn care-primary" id="care-next">Далее: выбрать срок →</button></section>
 <section id="care-second" hidden><p class="step-label">Шаг 2 из 2</p><h2 tabindex="-1">Проверьте подписку</h2>
 <p class="care-description" id="care-summary"></p>
 <label>Срок подписки<select class="field" id="retail-term">${termOptions(monthly)}</select></label>
 <div class="care-bill"><span>Итого за выбранный срок</span><strong id="purchase-total"></strong></div>
 <p class="care-description" id="purchase-note"></p>
 <label class="choice"><input id="payment-consent" type="checkbox"> Принимаю цену и условия продления</label>
 <button class="btn care-primary" data-action="pay"></button>
 <button class="textbtn" id="care-back">← Изменить получателя или отделение</button>
 <p id="payment-message" role="status"></p></section></div>`);
 const first = $('#care-first'), second = $('#care-second'), term = $('#retail-term');
 const pay = second.querySelector('[data-action="pay"]'), consent = $('#payment-consent');
 function priceChanged(){
   selectedTerm = Number(term.value);
   const price = money(termPrice(monthly, selectedTerm));
   $('#purchase-total').textContent = price;
   $('#purchase-note').textContent = `После оплаченного срока — продление за ${money(monthly)} в месяц. Его можно отключить в кабинете. Деньги в демо не списываются.`;
   pay.textContent = 'Подключить за ' + price + ' в демо';
   consent.checked = false;
   pay.disabled = true;
   updateTermDisplay();
 }
 function step(review){
   first.hidden = review;
   second.hidden = !review;
   modal.scrollTop = 0;
   (review ? second : first).querySelector('h2').focus({preventScroll:true});
 }
 $('#care-location').onchange = () => {
   const available = $('#care-location').value === 'pilot';
   $('#care-next').disabled = !available;
   $('#care-setup-message').textContent = available ? '' : 'Здесь пилот недоступен. Выберите отделение «Сосновое».';
 };
 $('#care-next').onclick = () => {
   $('#care-summary').textContent = $('#care-person').selectedOptions[0].textContent + ' · отделение «Сосновое»';
   priceChanged();
   step(true);
 };
 $('#care-back').onclick = () => step(false);
 term.onchange = priceChanged;
 consent.onchange = () => { pay.disabled = !consent.checked; };
}
function saveCareSetup(){
 if($('#care-location')?.value!=='pilot'){$('#care-setup-message').textContent='В выбранном населённом пункте пилот недоступен. Выберите Сосновое или используйте обычные услуги без подписки.';return false;}
 state.careProfile={person:$('#care-person').value,channel:$('#care-channel').value,notify:$('#care-notify').checked,location:'pilot'};
 return true;
}
const careStatus={requested:'Запрошено',confirmed:'Подтверждено',completed:'Выполнено',cancelled:'Отменено'};
function careRequests(){if(!Array.isArray(state.careRequests))state.careRequests=[];return state.careRequests;}
function careUsage(){const items=careRequests().filter(x=>x.month===state.month&&x.status!=='cancelled');return {pages:items.reduce((n,x)=>n+x.pages,0),visits:items.length};}
function careCanTransition(role,status,next){return (role==='operator'&&((status==='requested'&&next==='confirmed')||(status==='confirmed'&&next==='completed')))||(['recipient','operator'].includes(role)&&['requested','confirmed'].includes(status)&&next==='cancelled');}
function carePayerRequests(requests,consent){return consent?requests.map(({id,status})=>({id,status})):[];}
function careAccountView(active){
 const role=state.careRole||'recipient',p=state.careProfile||{notify:false};
 const switcher=`<label>Демонстрация роли<select class="field" id="care-role">${[['recipient','Получатель'],['payer','Плательщик'],['operator','Сотрудник']].map(([v,l])=>`<option value="${v}" ${role===v?'selected':''}>${l}</option>`).join('')}</select></label><p>Локальные роли — демонстрация, не авторизация.</p>`;
 if(role==='payer')return switcher+'<h3>Оплата помощи</h3><p>Оплата не даёт доступа к услугам получателя.</p>'+(p.notify?carePayerRequests(careRequests(),true).map(x=>row('Заявка '+x.id,careStatus[x.status])).join(''):'<p>Получатель не согласовал передачу статусов. История, остатки и детали скрыты.</p>');
 let html=carePrivateView(active);
 if(role!=='operator')html=html.replace(/<button[^>]*data-care-state="(?:confirmed|completed)"[^>]*>.*?<\/button>/g,'');
 return switcher+(role==='recipient'?`<label><input id="care-consent" type="checkbox" ${p.notify?'checked':''}> Разрешить плательщику видеть только статусы заявок; можно отозвать</label>`:'')+html;
}
function carePrivateView(active){
 const p=state.careProfile||{person:'parent',channel:'web',notify:false},u=careUsage(),c=PRODUCT.care;
 return `<section class="care-account"><h3>Помощь в отделении</h3><p>Получатель: Галина Николаевна, 72 года. Плательщик: ${p.person==='self'?'сама':'Анна, дочь'}. Сосновое · все данные вымышлены.</p><p>${p.channel==='office'?'Демо рабочего места сотрудника: подключение и заявки доступны без смартфона.':'Подключено на сайте.'}</p>${row('Осталось страниц',Math.max(0,c.pages-u.pages)+' из '+c.pages)}${row('Осталось посещений',Math.max(0,c.visits-u.visits)+' из '+c.visits)}<p>Лимит резервируется при заявке. Отмена до выполнения возвращает страницы и посещение. Неиспользованный остаток не переносится.</p>${active?`<form id="care-request"><label>Услуга<select class="field" name="service"><option value="print">Чёрно-белая печать</option><option value="scan">Сканирование</option></select></label><label>Страниц<input class="field" type="number" name="pages" min="1" max="${c.pages}" step="1" value="5" required></label><label>Время посещения<select class="field" name="slot"><option>Следующий рабочий день · 10:00–12:00</option><option>Через два рабочих дня · 14:00–16:00</option></select></label><p>Заявка на общий интервал, без обхода очереди. Файлы и адреса не загружаются.</p><button class="btn">${p.channel==='office'?'Оформить через сотрудника':'Оформить заявку'}</button><p id="care-message" role="status"></p></form>`:'<p>Для новых заявок нужна активная подписка. История и исполнение ранее принятых заявок доступны ниже.</p>'}${active ? `<div class="modal-box"><h3>Демо-очередь «Заботы»</h3><p>Учебный талон для отделения Сосновое. Записи в настоящую очередь нет.</p>${state.queueTicket ? `<p><b>Талон П-07 · Сосновое</b></p>${button('Отменить талон','queue-cancel','outline')}` : button('Получить демо-талон','queue-join')}</div>` : ''}<h3>Оплаченные периоды</h3>${(state.closedPeriods||[]).filter(x=>x.plan===care).map(x=>row("Закрытый период · плата",formatKop(x.chargedKop||0))).join("")||"<p>Закрытых периодов пока нет.</p>"}<h3>Заявки и выполнение</h3><p>Переключатели ниже имитируют действия исполнителя. Реальных уведомлений нет.</p>${careRequests().slice().reverse().map(x=>`<article class="modal-box"><b>Заявка ${x.id} · месяц ${x.month}</b><p>${x.service==='print'?'Печать':'Сканирование'} · ${x.pages} стр. · ${escapeHTML(x.slot)}</p><p role="status">${careStatus[x.status]}</p>${x.status==='requested'?`<button class="outline" data-care-id="${x.id}" data-care-state="confirmed">Демо исполнителя: подтвердить</button>`:''}${x.status==='confirmed'?`<button class="btn" data-care-id="${x.id}" data-care-state="completed">Демо исполнителя: отметить выполнение</button>`:''}${['requested','confirmed'].includes(x.status)?`<button class="outline" data-care-id="${x.id}" data-care-state="cancelled">Отменить заявку</button>`:''}<p>${p.notify?'Получатель согласился: плательщику доступен статус '+careStatus[x.status].toLowerCase()+'.':'Передача статусов плательщику не согласована.'}</p></article>`).join('')||'<p>Пока заявок нет.</p>'}<p>Обычные бесплатные сервисы доступны без подписки. Мы не работаем с паролями Госуслуг, медицинскими сведениями и пенсионными выплатами.</p></section>`;
}
function bindCareAccount(){
 const role=$('#care-role');if(role)role.onchange=()=>{state.careRole=role.value;account();};const consent=$('#care-consent');if(consent)consent.onchange=()=>{state.careProfile.notify=consent.checked;save('pp_v5_account',state);account();};
 const form=$('#care-request');
 if(form)form.onsubmit=e=>{e.preventDefault();if(state.careRole==='payer')return;if(!form.reportValidity())return;const pages=Number(form.elements.pages.value),u=careUsage();if(u.pages+pages>PRODUCT.care.pages||u.visits>=PRODUCT.care.visits){$('#care-message').textContent='Лимит страниц или посещений исчерпан. Отмените незавершённую заявку или дождитесь следующего периода.';return;}
 careRequests().push({id:careRequests().length+1,month:state.month,pages,service:form.elements.service.value,slot:form.elements.slot.value,status:'requested'});mark('care_requested');save('pp_v5_account',state);account();};
 content.querySelectorAll('[data-care-id]').forEach(b=>b.onclick=()=>{const x=careRequests().find(x=>x.id===Number(b.dataset.careId));const next=b.dataset.careState;if(!x||!careCanTransition(state.careRole||'recipient',x.status,next))return;if((next==='confirmed'&&x.status==='requested')||(next==='completed'&&x.status==='confirmed')||(next==='cancelled'&&['requested','confirmed'].includes(x.status))){x.status=next;mark('care_'+next);save('pp_v5_account',state);account();}});
}
function careEconomicsView(){
 const c=PRODUCT.care;
 display('Экономика заботы',`<p>199 ₽ за месяц — гипотеза пилота. Пакет: ${c.pages} страниц, до ${c.visits} посещений. Денежная выгода клиента требует местного тарифа сравнения. Бесплатные услуги не оцениваем как платную экономию.</p><div class="care-economics">${[['pages','Выполнено страниц',20,20],['visits','Выполнено посещений',2,2],['page','Себестоимость страницы, ₽',c.pageCostKop/100,1000],['visit','Работа на посещение, ₽',c.visitCostKop/100,1000],['support','Поддержка и платежные расходы, ₽',c.supportCostKop/100,1000],['partner','Подтверждённое возмещение, ₽',0,10000]].map(([k,l,v,max])=>`<label>${l}<input class="field" id="care-eco-${k}" type="number" min="0" max="${max}" step="1" value="${v}" required></label>`).join('')}</div><div id="care-eco-result" class="modal-box" aria-live="polite"></div><p>Вклад = оплата + подтверждённое возмещение − страницы × себестоимость − посещения × работа − поддержка и платежные расходы. До CAC, налогов и постоянных затрат. Возмещения в базовом сценарии — 0 ₽. Стоимость труда и печати нужно подтвердить замером; это не доказанная прибыль.</p>`);
 const update=()=>{const fields=[...content.querySelectorAll('.care-economics input')];if(fields.some(x=>!x.validity.valid)){$('#care-eco-result').textContent='Уточните допустимые значения.';return;}const n=k=>Number($('#care-eco-'+k).value);const result=careContribution({feeKop:c.feeKop,pages:n('pages'),visits:n('visits'),pageCostKop:inKopecks(n('page')),visitCostKop:inKopecks(n('visit')),supportKop:inKopecks(n('support')),partnerKop:inKopecks(n('partner'))});$('#care-eco-result').innerHTML=row('Плата',formatKop(c.feeKop))+row('Расходы',formatKop(result.costKop))+row('Вклад',signedKop(result.contributionKop));};content.querySelectorAll('.care-economics input').forEach(x=>x.oninput=update);update();
}
function careContribution({feeKop,pages,visits,pageCostKop,visitCostKop,supportKop,partnerKop=0}){if(![feeKop,pages,visits,pageCostKop,visitCostKop,supportKop,partnerKop].every(x=>Number.isSafeInteger(x)&&x>=0))throw new RangeError('Invalid care inputs');const costKop=pages*pageCostKop+visits*visitCostKop+supportKop;return {costKop,contributionKop:feeKop+partnerKop-costKop};}
function careSeatValid(org,seat){return Boolean(org.paid&&seat&&seat.active&&seat.month===org.month);}
function careAllocateSeat(org,recipient){
 if(!org.paid||!recipient||org.allocations.some(x=>x.recipient===recipient&&careSeatValid(org,x)))return false;
 if(org.allocations.filter(x=>careSeatValid(org,x)).length>=org.seats)return false;
 org.allocations.push({id:org.allocations.length+1,recipient,month:org.month,active:true,used:false});return true;
}
function careUseSeat(org,id){const seat=org.allocations.find(x=>x.id===id);if(!careSeatValid(org,seat)||seat.used)return false;seat.used=true;return true;}
function careSeatSummary(org){const active=org.allocations.filter(x=>careSeatValid(org,x));return {month:org.month,seats:org.seats,active:active.length,used:active.filter(x=>x.used).length};}
function careCompanyView(){
 let org=load('pp_care_company',{seats:5,active:0,paid:false,renew:true,month:1});const fee=PRODUCT.care.feeKop;org.allocations=org.allocations||[];org.active=careSeatSummary(org).active;
 display('Забота от организации',`<p>Демо работодателя или фонда: организация оплачивает места для родителей сотрудников либо подопечных. Получатели активируют пакет по согласию. Только агрегированные показатели; реальные списки не загружаются.</p><label>Количество мест<input class="field" id="care-seats" type="number" min="1" max="100" step="1" value="${org.seats}" ${org.paid?'disabled':''}></label>${row('Период','Месяц '+org.month)}${row('Бюджет за месяц',formatKop(org.seats*fee))}${row('Активировано мест',org.active+' / '+org.seats)}${row('Статус',org.paid?'Демо-оплата выполнена':'Не оплачено')}${row('Продление',org.renew?'Включено':'Отключено')}<div class="modal-actions">${!org.paid?'<button class="btn" id="care-org-pay">Имитировать оплату мест</button>':'<button class="btn" id="care-org-activate">Демо согласия и активации одного места</button><button class="outline" id="care-org-renew">'+(org.renew?'Отключить':'Вернуть')+' продление</button><button class="outline" id="care-org-next">Следующий демо-месяц</button>'}<button class="outline" id="care-org-invoice">Скачать демо-счёт</button><button class="outline" id="care-org-report">Скачать агрегированный CSV</button></div>${org.paid?'<button class="outline" id="care-org-recipient">Открыть синтетического получателя последнего места</button>':''}${row('Мест с использованием',careSeatSummary(org).used)}<p id="care-org-message" role="status"></p><p>Это отдельный корпоративный сценарий. Не передаём работодателю содержание документов или историю услуг получателя. В пилоте измеряем выполнение обращений, доступность без смартфона, удовлетворённость и необходимое число поездок. Социальный эффект пока не доказан.</p>`);
 if($('#care-org-recipient'))$('#care-org-recipient').onclick=()=>careFundedRecipient(org);
 const saveOrg=()=>{save('pp_care_company',org);careCompanyView();};
 $('#care-seats').onchange=()=>{if($('#care-seats').validity.valid){org.seats=Number($('#care-seats').value);saveOrg();}};
 if($('#care-org-pay'))$('#care-org-pay').onclick=()=>{if(!$('#care-seats').reportValidity())return;org.paid=true;mark('care_org_paid');saveOrg();};
 if($('#care-org-activate'))$('#care-org-activate').onclick=()=>{if(org.active>=org.seats){$('#care-org-message').textContent='Все места активированы.';return;}careAllocateSeat(org,'demo-'+(org.allocations.length+1));saveOrg();};
 if($('#care-org-renew'))$('#care-org-renew').onclick=()=>{org.renew=!org.renew;saveOrg();};
 if($('#care-org-next'))$('#care-org-next').onclick=()=>{org.month++;org.allocations.forEach(x=>{x.used=false;if(org.renew)x.month=org.month;});if(!org.renew){org.paid=false;org.active=0;org.allocations=[];}saveOrg();};
 $('#care-org-invoice').onclick=()=>downloadFile('Забота-счёт.txt',`ДЕМО СЧЁТ · месяц ${org.month}\n${org.seats} мест × ${formatKop(fee)} = ${formatKop(org.seats*fee)}\nБез платёжных реквизитов. ${org.paid?'Оплата имитирована.':'Не оплачено.'}`,'text/plain;charset=utf-8');
 $('#care-org-report').onclick=()=>downloadFile('Забота-отчёт.csv','\ufeffМесяц;Места;Активировано;Бюджет_коп;Демо_оплачено;Использовано_мест\r\n'+[org.month,org.seats,org.active,org.seats*fee,org.paid,careSeatSummary(org).used].join(';'),'text/csv;charset=utf-8');
}
function careFundedRecipient(org){
 const seat=org.allocations.at(-1);if(!careSeatValid(org,seat))return;
 display('Получатель оплаченного места',`<p>Синтетический получатель ${seat.recipient}. Место ${seat.id}, месяц ${org.month}. Организация видит только суммарное число активированных и использованных мест.</p><p>199 ₽, 20 страниц и 2 посещения — гипотезы. В этом сценарии моделируется одно завершённое обращение без содержания документов.</p><button class="btn" id="care-seat-use" ${seat.used?'disabled':''}>Демо получателя: подтвердить использование</button><button class="outline" id="care-seat-back">Вернуться к организации</button>`);
 $('#care-seat-use').onclick=()=>{if(!careUseSeat(org,seat.id))return;save('pp_care_company',org);careFundedRecipient(org);};$('#care-seat-back').onclick=careCompanyView;
}
if(typeof module!=='undefined')module.exports={careContribution,careCanTransition,carePayerRequests,careAllocateSeat,careUseSeat,careSeatSummary};
