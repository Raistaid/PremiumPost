function currentBaskets() {
  const baskets = {};
  const price = document.getElementById('price');
  if (price.value !== '' && price.validity.valid) {
    const spend = count * inKopecks(price.value);
    baskets.calculator = {label:'Мой расчёт с лендинга', spend, credit:retailCredit(spend), charged:retailPriceKop};
  }
  for (const [index,period] of annaPeriods('undecided').entries()) {
    baskets['anna'+index] = {label:index ? 'Галина Николаевна · ноябрь' : 'Галина Николаевна · октябрь',spend:period.spendKop,credit:period.creditKop,charged:period.chargedKop};
  }
  if (state.period && state.period.plan !== care && !state.period.partial) {
    const p = state.period;
    baskets.personal = {label:'Мой кабинет · текущий месяц',spend:p.spendKop,credit:p.creditKop,charged:p.chargedKop};
  }
  baskets.workshop = {label:'Мастерская · пример на '+formatKop(PRODUCT.examples.businessSpendKop),spend:PRODUCT.examples.businessSpendKop,credit:businessCreditKop(PRODUCT.examples.businessSpendKop),charged:PRODUCT.business.feeKop,business:true};
  if (company.active && Number.isFinite(company.spend)) {
    baskets.team = {label:'Моя компания · текущие операции',spend:inKopecks(company.spend),credit:inKopecks(company.used),charged:inKopecks(businessFee),business:true};
  }
  return baskets;
}

function basketModelView() {
  const baskets = currentBaskets();
  return `<section class="basket-model econ">
    <p class="econ-kicker">Разбор одного месяца</p>
    <h3>Одна корзина, две стороны</h3>
    <label class="econ-label">Чей расчёт<select class="field" id="basket-source">${Object.entries(baskets).map(([key,value])=>`<option value="${key}">${value.label}</option>`).join('')}</select></label>
    <div id="basket-description" class="econ-summary" aria-live="polite"></div>
    <label class="econ-label">Ценовой сценарий<select class="field" id="basket-fee"><option value="current">Основной тариф</option><option value="alternative">Проверить цену ${formatKop(PRODUCT.pilot.alternativeFeeKop)} (розница)</option></select></label>
    <div class="compact-fields econ-inputs">
      <label>Допмаржа с новых отправлений, ₽<input class="field" id="basket-margin" type="number" min="0" max="1000000" step="0.01" required></label>
      <label>Обслуживание месяца, ₽<input class="field" id="basket-cost" type="number" min="0" max="1000000" step="0.01" required></label>
    </div>
    <div id="basket-result" aria-live="polite"></div>
    <details class="econ-assumptions"><summary>Допущения и ограничения</summary><p>Почта финансирует всю скидку. Допмаржа считается только от новых оплаченных операций, до скидки; маржу существующих отправлений повторно не учитываем. Обслуживание, маржа и рост частоты — гипотезы. Налоги, CAC и постоянные затраты — отдельно.</p></details>
  </section>`;
}
function bindBasket() {
  const baskets=currentBaskets();
  const selector=$('#basket-source'), margin=$('#basket-margin'), cost=$('#basket-cost');
  const e=PRODUCT.economics;
  const assumptions={retail:{margin:e.retailExtra*e.incrementalMarginKop/100,cost:PRODUCT.retail.serviceCostKop/100},business:{margin:e.businessExtra*e.incrementalMarginKop/100,cost:PRODUCT.business.serviceCostKop/100}};
  function update() {
    const basket=baskets[selector.value];
    $('#basket-description').innerHTML=`<div><small>Расходы</small><b>${formatKop(basket.spend)}</b></div><div><small>Скидка</small><b>${formatKop(basket.credit)}</b></div><div><small>Плата</small><b>${formatKop(basket.charged)}</b></div>`;
    if (!margin.validity.valid || !cost.validity.valid) {
      $('#basket-result').textContent='Введите обе суммы от 0 до 1 000 000 ₽ с точностью до копейки.';
      return;
    }
    assumptions[basket.business ? 'business' : 'retail']={margin:margin.valueAsNumber,cost:cost.valueAsNumber};
    const extra=inKopecks(margin.value), service=inKopecks(cost.value);
    const charged=!basket.business&&$('#basket-fee').value==='alternative'?PRODUCT.pilot.alternativeFeeKop:basket.charged;
    const model=PremiumModel.evaluate({spendKop:basket.spend,plan:basket.business?PRODUCT.business:PRODUCT.retail,extraCount:1,marginKop:extra,costKop:service,feeKop:charged});
    const gain=model.customerKop,unit=model.contributionKop,threshold=model.thresholdKop;
    const trips = (threshold / e.incrementalMarginKop).toLocaleString('ru-RU', {maximumFractionDigits: 2});
    $('#basket-result').innerHTML=`<div class="paired-results econ-metrics">
        <div class="${gain>=0?'is-good':'is-bad'}"><span>Выгода клиента</span><strong>${signedKop(gain)}</strong><small>скидка минус плата</small></div>
        <div class="${unit>=0?'is-good':'is-bad'}"><span>Вклад Почты</span><strong>${signedKop(unit)}</strong><small>после скидки и обслуживания</small></div>
      </div>
      <div class="econ-formula" aria-label="Формула вклада">
        <span><small>плата</small><b>${formatKop(charged)}</b></span><i>+</i>
        <span><small>допмаржа</small><b>${formatKop(extra)}</b></span><i>−</i>
        <span><small>скидка</small><b>${formatKop(model.creditKop)}</b></span><i>−</i>
        <span><small>сервис</small><b>${formatKop(service)}</b></span><i>=</i>
        <span class="econ-total ${unit>=0?'is-good':'is-bad'}"><small>вклад</small><b>${signedKop(unit)}</b></span>
      </div>
      <div class="econ-breakeven ${unit>=0?'is-good':'is-bad'}"><span aria-hidden="true">🎯</span><div><b>${unit>=0?'Порог достигнут':'До безубыточности не хватает'}</b><p>Нужна допмаржа <strong>${formatKop(threshold)}</strong> — это <strong>${trips}</strong> новых отправления при гипотезе ${formatKop(e.incrementalMarginKop)} за штуку.${unit<0?` Сейчас не хватает ${formatKop(-unit)}.`:''}</p></div></div>`;
  }
  function select() {
    const defaults=assumptions[baskets[selector.value].business ? 'business' : 'retail'];
    margin.value=defaults.margin;
    cost.value=defaults.cost;
    $('#basket-fee').disabled=!!baskets[selector.value].business;
    update();
  }
  selector.onchange=select;
  margin.oninput=cost.oninput=update;
  $('#basket-fee').onchange=update;
  select();
}
