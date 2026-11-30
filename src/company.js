function companySnapshot() {
 return {spendKop:inKopecks(company.spend),creditKop:inKopecks(company.used),feeKop:PRODUCT.business.feeKop,
   operations:company.operations.map(x=>({...x})),visits:(company.visits||[]).map(x=>({...x}))};
}
function exportCompany(period,month) {
 const lines=['Тип;Месяц;Участник;Расходы_коп;Скидка_коп;Плата_коп;Выгода_коп;Визиты'];
 lines.push(['ИТОГО',month,'Команда',period.spendKop,period.creditKop,period.feeKop,period.creditKop-period.feeKop,period.visits.length].join(';'));
 period.operations.forEach(o=>lines.push(['Операция',month,workshopTeam[o.member],o.spendKop,o.creditKop,0,'',''].join(';')));
 downloadFile('Отчёт-месяц-'+month+'.csv','\ufeff'+lines.join('\r\n'),'text/csv;charset=utf-8');
}
function businessView() {
 const p=PRODUCT.business,admin=company.role!=='member',number=`Д-${String(company.month).padStart(3,'0')}`;
 display(p.name,`<p class="overline">Мастерская «Бумага» · локальная имитация</p><p class="plan-rate">${formatKop(p.feeKop)} за команду в месяц</p><p>${p.percent}% на отправления, общий лимит ${formatKop(p.capKop)}. До ${p.members} участников. Суммирование с договорными льготами требует согласования.</p>
 <div class="business-overview"><div><span>Остаток лимита</span><strong>${formatKop(Math.max(0,p.capKop-inKopecks(company.used)))}</strong></div><div><span>Команда</span><strong>${company.members} / ${p.members}</strong></div><div><span>План визитов</span><strong>${(company.visits||[]).length}</strong></div></div>
 <label>Роль в демо<select class="field" id="role"><option value="admin">Владелец</option><option value="member" ${admin?'':'selected'}>Отправитель</option></select></label><p class="small">Переключатель показывает права интерфейса. Серверная авторизация не реализована.</p>
 <div class="modal-box">${row('Подписка',company.active?'Активна':'Не подключена')}${row('Период','Месяц '+company.month)}${row('Расходы',money(company.spend))}${row('Использованные скидки',money(company.used))}${row('Итог после платы',money(company.active?company.used-businessFee:0))}${row('Следующее списание',formatKop(company.active&&!company.cancelScheduled?p.feeKop:0))}</div>
 <h3>Команда и доступ</h3><table class="business-table"><thead><tr><th>Участник</th><th>Роль</th><th>Может</th></tr></thead><tbody>${workshopTeam.slice(0,company.members).map((name,i)=>`<tr><td>${name}</td><td>${i?'Отправитель':'Владелец'}</td><td>${i?'Операции и реестры':'Команда, план и финансы'}</td></tr>`).join('')}</tbody></table>
 <div class="modal-actions">${!company.active&&admin?'<button class="btn" data-biz="connect">Имитировать оплату · '+formatKop(p.feeKop)+'</button>':''}${company.active?'<button class="btn" data-biz="dispatch">План визитов</button><button class="outline" data-biz="operation">Отправление на 1 000 ₽</button>':''}${company.active&&admin?'<button class="outline" data-biz="member">Добавить участника</button><button class="outline" data-biz="invoice">Выставить счёт</button><button class="outline" data-biz="export">Отчёт CSV</button><button class="outline" data-biz="next">Закрыть месяц</button><button class="textbtn" data-biz="cancel">'+(company.cancelScheduled?'Вернуть продление':'Отключить продление')+'</button>':''}${company.invoice&&admin?'<button class="outline" data-biz="document">Скачать счёт '+number+'</button>':''}</div>
 ${company.cancelScheduled?'<p class="dispatch-notice">Продление отключено. Доступ до конца текущего месяца.</p>':''}<p role="status" id="biz-message"></p>
 <details><summary>Закрытые месяцы · ${company.periods.length}</summary>${company.periods.map((period,i)=>`<div class="row"><span>Месяц ${i+1} · ${period.operations.length} операций</span><b>${formatKop(period.creditKop-period.feeKop)}</b>${admin?`<button class="textbtn" data-report="${i}">CSV</button>`:''}</div>`).join('')||'<p>Пока пусто.</p>'}</details>`);
 $('#role').onchange=()=>{company.role=$('#role').value;save('pp_v5_company',company);businessView();};
 content.querySelectorAll('[data-report]').forEach(el=>el.onclick=()=>{company=load('pp_v5_company',company);if(company.role==='member')return;exportCompany(company.periods[Number(el.dataset.report)],Number(el.dataset.report)+1);});
 content.querySelectorAll('[data-biz]').forEach(el=>el.onclick=()=>{
  const a=el.dataset.biz;company=load('pp_v5_company',company);
  if(company.role==='member'&&!['operation','dispatch'].includes(a))return businessView();
  if(!company.active&&a!=='connect'&&a!=='document')return businessView();
  if(a==='dispatch')return dispatchView();
  if(a==='connect'&&!company.active){company.active=true;company.invoice=true;mark('business_paid');}
  if(a==='member'){if(company.members>=p.members){$('#biz-message').textContent='Все места заняты.';return;}company.members++;}
  if(a==='operation'){const previous=company.used;company.spend+=1000;company.used=businessCreditKop(inKopecks(company.spend))/100;company.operations.push({member:company.role==='member'&&company.members>1?1:0,spendKop:100000,creditKop:inKopecks(company.used-previous)});mark('business_benefit');}
  if(a==='invoice')company.invoice=true;
  if(a==='cancel')company.cancelScheduled=!company.cancelScheduled;
  if(a==='next'){company.periods.push(companySnapshot());company.month++;company.spend=0;company.used=0;company.operations=[];company.visits=[];company.invoice=false;if(company.cancelScheduled){company.active=false;company.cancelScheduled=false;}else{company.invoice=true;mark('business_renewed');}}
  if(a==='document'){downloadFile(number+'.txt',['ДЕМОНСТРАЦИОННЫЙ СЧЁТ '+number,'Мастерская «Бумага»','Тариф: '+p.name,'Месяц '+company.month,'Количество: 1 компания','Сумма: '+formatKop(p.feeKop),'Оплата имитирована. Реальных платёжных реквизитов нет.','Версия '+PRODUCT.version].join('\n'),'text/plain;charset=utf-8');return;}
  if(a==='export'){exportCompany(companySnapshot(),company.month);return;}
  save('pp_v5_company',company);businessView();
 });
}
