function currentBaskets() {
  const baskets = {};
  const price = document.getElementById('price');
  if (price.value !== '' && price.validity.valid) {
    const spend = count * inKopecks(price.value);
    baskets.calculator = {label:'Мой расчёт с лендинга', spend, credit:retailCredit(spend), charged:retailPriceKop};
  }
  for (const [index,period] of annaPeriods('undecided').entries()) {
    baskets['anna'+index] = {label:index ? 'Анна · ноябрь' : 'Анна · октябрь',spend:period.spendKop,credit:period.creditKop,charged:period.chargedKop};
  }
  if (state.period && state.period.plan !== care && !state.period.partial) {
    const p = state.period;
    baskets.personal = {label:'Мой кабинет · текущий месяц',spend:p.spendKop,credit:p.creditKop,charged:p.chargedKop};
  }
  baskets.workshop = {label:'Мастерская · пример на 15 000 ₽',spend:1500000,credit:businessCreditKop(1500000),charged:inKopecks(businessFee),business:true};
  if (company.active && Number.isFinite(company.spend)) {
    baskets.team = {label:'Моя компания · текущие операции',spend:inKopecks(company.spend),credit:inKopecks(company.used),charged:inKopecks(businessFee),business:true};
  }
  return baskets;
}

function basketModelView() {
  const baskets = currentBaskets();
  return `<section class="basket-model"><h3>Одна корзина, две стороны</h3>
    <label>Расходы и скидки за месяц<select class="field" id="basket-source">${Object.entries(baskets).map(([key,value])=>`<option value="${key}">${value.label}</option>`).join('')}</select></label>
    <p id="basket-description"></p><div class="compact-fields">
    <label>Дополнительная маржа до скидки, ₽<input class="field" id="basket-margin" type="number" min="0" max="1000000" step="0.01" required></label>
    <label>Расходы на обслуживание, ₽<input class="field" id="basket-cost" type="number" min="0" max="1000000" step="0.01" required></label></div>
    <div id="basket-result" aria-live="polite"></div><p class="small">Почта финансирует всю скидку. Маржа и расходы — допущения на одного клиента за месяц. Привлечение и постоянные затраты учитываются отдельно.</p></section>`;
}
function bindBasket() {
  const baskets=currentBaskets();
  const selector=$('#basket-source'), margin=$('#basket-margin'), cost=$('#basket-cost');
  const assumptions={retail:{margin:20,cost:15},business:{margin:0,cost:0}};
  function update() {
    const basket=baskets[selector.value];
    $('#basket-description').textContent=`Подходящие расходы ${formatKop(basket.spend)}, скидка ${formatKop(basket.credit)}, плата ${formatKop(basket.charged)}.`;
    if (!margin.validity.valid || !cost.validity.valid) {
      $('#basket-result').textContent='Введите обе суммы от 0 до 1 000 000 ₽ с точностью до копейки.';
      return;
    }
    assumptions[basket.business ? 'business' : 'retail']={margin:margin.valueAsNumber,cost:cost.valueAsNumber};
    const extra=inKopecks(margin.value), service=inKopecks(cost.value);
    const gain=basket.credit-basket.charged;
    const unit=basket.charged+extra-basket.credit-service;
    const threshold=Math.max(0,basket.credit+service-basket.charged);
    $('#basket-result').innerHTML=`<div class="paired-results"><div><span>Выгода клиента</span><strong>${signedKop(gain)}</strong></div>
      <div><span>Вклад Почты</span><strong>${signedKop(unit)}</strong></div></div>
      <p>Вклад Почты: ${formatKop(basket.charged)} + ${formatKop(extra)} − ${formatKop(basket.credit)} − ${formatKop(service)}.</p>
      <p>Для безубыточности нужна дополнительная маржа ${formatKop(threshold)}. ${unit<0 ? `До порога ещё ${formatKop(-unit)}.` : 'При этих допущениях порог достигнут.'}</p>`;
  }
  function select() {
    const defaults=assumptions[baskets[selector.value].business ? 'business' : 'retail'];
    margin.value=defaults.margin;
    cost.value=defaults.cost;
    update();
  }
  selector.onchange=select;
  margin.oninput=cost.oninput=update;
  select();
}
