function economicsView() {
 const e=PRODUCT.economics,r=PRODUCT.retail;
 const termRows = [1,6,12].map(months => {
  const comfort = PremiumModel.termEconomics(r, months, r.capKop, 8000, r.serviceCostKop);
  const care = PremiumModel.termEconomics(PRODUCT.care, months, 0, 0, 14000);
  return row(months + ' мес.', 'Комфорт ' + signedKop(comfort.contributionKop) + ' · Забота ' + signedKop(care.contributionKop));
 }).join('');
 const inputs=[['users','Платящих клиентов',e.payingCustomers,1000000],['benefit','Средняя льгота, ₽',e.averageBenefitKop/100,r.capKop/100],['margin','Дополнительная маржа, ₽',e.cohortExtra*e.incrementalMarginKop/100,100000],['cost','Обслуживание, ₽',r.serviceCostKop/100,100000],['churn','Отток в месяц, %',e.churnPercent,100],['cac','CAC, ₽',e.cacKop/100,100000]];
 display('Экономика подписки',`${basketModelView()}<h3>Срок и вклад за месяц</h3><p>Предоплата распределена по месяцам. Лимиты обновляются ежемесячно. Комфорт: полная скидка 150 ₽, допмаржа 80 ₽ и обслуживание 15 ₽. Забота: 20 страниц, два посещения и поддержка — расходы 140 ₽. Это допущения до CAC, налогов и постоянных затрат.</p><div class="modal-box">${termRows}</div><p>Пример за шесть месяцев: три скидки по 150 ₽ и три по 40 ₽. Без подписки результат 0 ₽. Шесть отдельных месяцев дают −24 ₽, пакет на полгода — 35,40 ₽, подключение только на активные месяцы — 153 ₽. При повторении такой истории в течение года годовой пакет даёт 189,60 ₽. Для выбора активных месяцев нужен прогноз использования.</p><h3>Средний клиент когорты</h3><p>Отдельные средние гипотезы, не результаты пилота. Почта оплачивает скидки; партнёрские возмещения равны нулю.</p><div class="economics-fields">${inputs.map(([key,label,v,max])=>`<label>${label}<input class="field" id="eco-${key}" type="number" min="0" max="${max}" step="any" value="${v}" required></label>`).join('')}</div><div id="eco-result" aria-live="polite" class="modal-box"></div><p class="small">Вклад до налогов и постоянных затрат. LTV без дисконтирования, при постоянном оттоке. Отток 0% не позволяет оценить LTV; отрицательный вклад не окупает привлечение.</p><h3>Локальная демонстрация воронки</h3><p>Один браузер, синтетические действия. Это не число лидов и не измерение реальной конверсии.</p>${Object.entries(funnel).map(([k,v])=>row(escapeHTML(k),v?'Этап выполнен':'—')).join('')}<div class="modal-actions"><button class="outline" id="export-events">Скачать журнал JSON</button><a class="outline" href="docs/business-case.pdf">Обоснование · 5 страниц</a><a class="outline" href="docs/pitch.pdf">Презентация</a><a class="outline" href="docs/demo.mp4">Видео</a></div>`);
 bindBasket();
 const update=()=>{
  const fields=[...content.querySelectorAll('.economics-fields input')];if(fields.some(x=>!x.validity.valid)){return $('#eco-result').textContent='Заполните все допустимые значения.';}
  const n=k=>Number($('#eco-'+k).value);
  const m=PremiumModel.cohort({feeKop:r.feeKop,benefitKop:inKopecks(n('benefit')),extraKop:inKopecks(n('margin')),costKop:inKopecks(n('cost')),churnPercent:n('churn'),cacKop:inKopecks(n('cac')),users:n('users')});
  $('#eco-result').innerHTML=row('MRR',formatKop(m.mrrKop))+row('Вклад на клиента',signedKop(m.contributionKop))+row('LTV вклада до CAC',m.ltvKop===null?'Нет оценки':formatKop(m.ltvKop))+row('LTV / CAC',m.ratio===null?'Нет оценки':m.ratio.toFixed(2))+row('Возврат CAC',m.paybackMonths===null?'Не окупается':m.paybackMonths.toFixed(2)+' мес.');
 };
 content.querySelectorAll('.economics-fields input').forEach(x=>x.oninput=update);update();
 $('#export-events').onclick=()=>downloadFile('Демо-воронка.json',JSON.stringify({scope:'single_synthetic_browser',planVersion:PRODUCT.version,stages:funnel,events:eventLog},null,2),'application/json');
}
