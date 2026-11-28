/* Visible product proof uses the same price and discount functions as billing. */
(() => {
  const scenarios = {
    regular: {spend:260000, fee:retailPriceKop, credit:retailCredit(260000), title:'Четыре посылки близким', note:'Чистая экономия после оплаты подписки', action:'Примерить к моим расходам', target:'#calc'},
    rare: {spend:40000, fee:retailPriceKop, credit:retailCredit(40000), title:'Одна посылка за месяц', note:'На столько дороже, чем без подписки', action:'Посмотреть, как работает пауза', target:'#letter'},
    business: {spend:1500000, fee:inKopecks(businessFee), credit:businessCreditKop(1500000), title:'Месяц мастерской «Бумага»', note:'Экономия команды после платы за подписку', action:'Открыть кабинет мастерской', target:'business'}
  };
  function proof(key) {
    const p=scenarios[key], net=p.credit-p.fee;
    document.querySelectorAll('[data-proof]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.proof===key)));
    const host=document.getElementById('proof-result');host.classList.toggle('negative',net<0);
    host.innerHTML=`<div class="proof-top"><span>${p.title}</span><img src="assets/${key==='business'?'move':'care'}.webp" alt=""></div><strong class="proof-amount">${signedKop(net)}</strong><p class="proof-summary">${p.note}</p><div class="proof-lines">${row('Расходы без подписки',formatKop(p.spend))}${row('Применённая скидка',formatKop(p.credit))}${row('Плата за месяц','−'+formatKop(p.fee))}${row('Итого с подпиской',formatKop(p.spend-p.credit+p.fee))}</div>${p.target==='business'?`<button class="textbtn" data-open="business">${p.action} →</button>`:`<a class="textbtn" href="${p.target}">${p.action} →</a>`}`;
  }
  document.querySelectorAll('[data-proof]').forEach(el=>el.addEventListener('click',()=>{proof(el.dataset.proof);mark('scenario');}));proof('regular');
  function lab() {
    const price=Number(document.getElementById('lab-fee').value), extra=Number(document.getElementById('lab-extra').value);
    const credit=retailCredit(260000)/100, margin=Math.round(extra*100), cost=15, unit=price+margin-credit-cost;
    document.getElementById('lab-extra-label').textContent=extra.toLocaleString('ru-RU');
    document.getElementById('lab-result').innerHTML=`<div class="lab-pair"><div><span>Клиенту после платы</span><strong>${money(credit-price)}</strong></div><div><span>Вклад Почты</span><strong>${unit>0?'+':''}${money(unit)}</strong></div></div><p>${price} + ${margin} − ${credit} − ${cost} = ${money(unit)}</p><p class="lab-status ${unit<0?'bad':''}">${unit>=0?'Модель сходится при этих допущениях':'При этих допущениях модель убыточна'}</p><p>Порог: ${(Math.max(0,credit+cost-price)/100).toLocaleString('ru-RU')} дополнительных отправления на клиента при марже 100 ₽/шт.</p>`;
  }
  document.getElementById('lab-fee').addEventListener('change',lab);document.getElementById('lab-extra').addEventListener('input',lab);lab();
})();
