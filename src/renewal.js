const retailPriceKop = 9900;
const retailCapKop = 20000;
const retailPercent = 10;
const retailBreakEvenKop = Math.ceil(retailPriceKop * 100 / retailPercent);
const inKopecks = rubles => Math.round(Number(rubles) * 100);
const formatKop = amount => money(amount / 100);
const signedKop = amount => (amount > 0 ? '+' : '') + formatKop(amount);
const retailCredit = spendKop => Math.min(retailCapKop, Math.round(spendKop * retailPercent / 100));

function newPeriod(number, plan, chargedKop) {
  return {number, plan, chargedKop, count:0, spendKop:0, creditKop:0, carriedKop:0, partial:false};
}

// The allowance is rounded on cumulative eligible spend. Splitting a shipment group
// cannot produce a larger discount, and applying an allowance never exceeds its cap.
function applyShipments(period, count, unitKop) {
  const previousCredit = period.creditKop;
  period.count += count;
  period.spendKop += count * unitKop;
  period.creditKop = Math.min(retailCapKop, period.carriedKop + retailCredit(period.spendKop));
  return period.creditKop - previousCredit;
}

function restorePeriods(account) {
  if (!Array.isArray(account.closedPeriods)) account.closedPeriods = [];
  if (account.period || !['active','pause_scheduled','cancel_scheduled'].includes(account.status)) return;
  // Older versions kept the redeemed amount, but had no structured invoice or basket.
  const period = newPeriod(account.month, account.plan, null);
  period.partial = true;
  period.carriedKop = Math.min(retailCapKop, Math.max(0, inKopecks(account.used || 0)));
  period.creditKop = period.carriedKop;
  account.period = period;
}

function closePeriod(account) {
  if (account.period) account.closedPeriods.push(account.period);
  account.period = null;
}

function monthLetter(period, person, monthLabel) {
  const name = escapeHTML(person);
  const net = period.creditKop - period.chargedKop;
  let headline, note;
  if (period.partial) {
    headline = 'Сумма скидок сохранилась';
    note = 'В старом кабинете сохранилась сумма применённых скидок. Для точного итога за этот месяц не хватает данных об оплате.';
  } else if (period.chargedKop === 0) {
    headline = `${name}, в этом месяце списаний нет`;
    note = 'Подписка не продлена. Бесплатные сервисы Почты по-прежнему доступны.';
  } else if (!period.count) {
    headline = `${name}, отправлений пока нет`;
    note = 'Здесь появится ваша экономия после первого применения скидки.';
  } else if (net > 0) {
    headline = `${name}, вы сэкономили ${formatKop(net)}`;
    note = 'Это сумма, которая осталась у вас после оплаты подписки.';
  } else if (net === 0) {
    headline = `${name}, подписка окупилась ровно`;
    note = 'Скидки покрыли стоимость подписки. В следующем месяце можно снова сравнить варианты.';
  } else {
    headline = `${name}, без подписки вышло бы на ${formatKop(-net)} дешевле`;
    note = 'Если в следующем месяце планы похожи, можно взять паузу.';
  }
  return `<article class="month-letter" aria-label="Итог за период">
    <div class="letter-top"><div><div class="letter-label">Почтовая карточка</div><div class="letter-period">${escapeHTML(monthLabel)}</div></div>
    <img class="letter-stamp" width="72" height="72" src="assets/care.webp" alt=""></div>
    <h3>${headline}</h3><p>${note}</p>
    <dl class="letter-ledger">
      <div><dt>Отправления</dt><dd>${period.partial ? 'Нет полных данных' : `${period.count} шт. · ${formatKop(period.spendKop)}`}</dd></div>
      <div><dt>Применённые скидки</dt><dd>${formatKop(period.creditKop)}</dd></div>
      <div><dt>Оплата за месяц</dt><dd>${period.chargedKop === null ? 'Нет данных' : formatKop(period.chargedKop)}</dd></div>
    </dl></article>`;
}

function annaPeriods(decision) {
  const october = newPeriod(1,'Комфорт',retailPriceKop);
  const november = newPeriod(2,'Комфорт',retailPriceKop);
  applyShipments(october,4,65000);
  applyShipments(november,1,40000);
  const periods = [october,november];
  if (decision === 'paused' || decision === 'renewed') {
    periods.push(newPeriod(3,'Комфорт',decision === 'renewed' ? retailPriceKop : 0));
  }
  return periods;
}

function initLetterExample() {
  const root = document.getElementById('anna-story');
  const labels = ['Октябрь','Ноябрь','Декабрь'];
  let story = load('pp_anna_letters', {page:0, decision:'undecided'});
  if (!['undecided','pause','continue','paused','renewed'].includes(story?.decision)) {
    story = {page:0,decision:'undecided'};
  }
  function render() {
    const periods = annaPeriods(story.decision);
    const orders = state.postConnected ? (state.postOrders || loadPostDemo().orders) : loadPostDemo().orders;
    periods.slice(0, 2).forEach((period, index) => {
      period.count = 0; period.spendKop = 0; period.creditKop = 0;
      orders.filter(order => order.date.endsWith(index === 0 ? '.10.2026' : '.11.2026'))
        .forEach(order => applyShipments(period, 1, order.priceKop));
    });
    const page = Math.min(Math.max(0, Number(story.page) || 0), periods.length - 1);
    const finished = periods.length === 3;
    let controls = '';
    if (page === 0) {
      controls = '<button class="btn" data-month="1">Прочитать за ноябрь →</button>';
    } else if (page === 1 && !finished) {
      if (story.decision === 'undecided') {
        controls = '<button class="outline" data-choice="pause">Отмена подписки</button><button class="btn" data-choice="continue">Продолжить за 99 ₽</button>';
      } else {
        const paused = story.decision === 'pause';
        controls = `<p class="choice-note">${paused ? 'Подписка отменена с 1 декабря. К списанию — 0 ₽.' : 'Продление с 1 декабря. К списанию — 99 ₽.'}</p>
          <button class="btn" data-choice="${paused ? 'paused' : 'renewed'}">Открыть декабрь →</button>
          <button class="textbtn" data-choice="undecided">Изменить решение</button>`;
      }
    } else {
      controls = finished && page !== 2 ? '<button class="btn" data-month="2">Итог декабря →</button>' : '<button class="outline" data-choice="restart">Начать пример заново</button>';
    }
    const nameParts = (state.personal?.name || 'Анна').trim().split(/\s+/);
    const firstName = nameParts.length > 1 ? nameParts[1] : nameParts[0];
    root.innerHTML = `<div class="month-switch" role="group" aria-label="Месяц Анны">${periods.map((_,i)=>`<button data-month="${i}" aria-pressed="${i===page}">${labels[i]}</button>`).join('')}</div>
      ${monthLetter(periods[page], firstName, labels[page])}<div class="letter-actions">${controls}</div>`;
  }
  root.addEventListener('click',event=>{
    const target = event.target.closest('button');
    if (!target) return;
    if ('month' in target.dataset) story.page = Number(target.dataset.month);
    if (target.dataset.choice === 'restart') {
      story = {page:0,decision:'undecided'};
    } else if (target.dataset.choice) {
      story.decision = target.dataset.choice;
      if (['paused','renewed'].includes(story.decision)) story.page = 2;
    }
    save('pp_anna_letters',story);
    render();
    root.querySelector('.month-switch [aria-pressed="true"]').focus({preventScroll:true});
  });
  window.refreshAccountLetter = render;
  render();
}

function retailAccountTools() {
  return `<form id="retail-operation" class="retail-operation">
    <h3>Применить скидку</h3>
    <div class="compact-fields"><label>Количество<input class="field" name="quantity" type="number" min="1" max="1000" step="1" value="1" required></label>
    <label>Стоимость одного, ₽<input class="field" name="unit" type="number" min="0.01" max="100000" step="0.01" value="650" required></label></div>
    <button class="btn" type="submit" data-action="benefit">Применить скидку к отправлению</button></form>`;
}

function bindRetailOperation() {
  const form = document.getElementById('retail-operation');
  if (!form) return;
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if (!form.reportValidity() || !state.period) return;
    const count = form.elements.quantity.valueAsNumber;
    const unitKop = inKopecks(form.elements.unit.value);
    const credit = applyShipments(state.period, count, unitKop);
    if (!Array.isArray(state.orders)) state.orders = [];
    state.orders.push({month:state.month, count, unitKop, creditKop:credit});
    state.used = state.period.creditKop / 100;
    mark('benefit');
    record(`${count} шт. × ${formatKop(unitKop)} · скидка ${formatKop(credit)}`);
    account();
  });
}

function pastLetters(customerName) {
  const letters = state.closedPeriods.filter(period=>period.plan !== care);
  if (!letters.length) return '';
  return `<details class="archive-letters"><summary>Архив открыток · ${letters.length}</summary>
    ${letters.slice().reverse().map(period=>monthLetter(period, period.person || customerName, `Месяц ${period.number}`)).join('')}</details>`;
}
