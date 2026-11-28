const workshopTeam = ['Алексей','Мария','Ирина','Олег','Антон'];
const workshopOrders = [
  {id:'Б-041', product:'Альбом для эскизов', owner:0, office:'Сосновое', ready:3, deadline:4},
  {id:'Б-042', product:'Набор открыток', owner:1, office:'Сосновое', ready:4, deadline:5},
  {id:'Б-043', product:'Настольный календарь', owner:0, office:'Сосновое', ready:2, deadline:3},
  {id:'Б-044', product:'Линованный блокнот', owner:1, office:'Заречное', ready:4, deadline:5}
];
const workshopDate = day => `${day} декабря`;
const visitNumber = visit => 'С-' + String(visit.id).padStart(2,'0');

function orderConflict(order, office, day, visits) {
  const assigned = visits.find(visit=>visit.orders.includes(order.id));
  if (assigned) return 'Уже в списке ' + visitNumber(assigned);
  if (order.office !== office) return 'Другое отделение · ' + order.office;
  if (day > order.deadline) return 'Нужно сдать раньше · до ' + workshopDate(order.deadline);
  if (day < order.ready) return 'Будет готов ' + workshopDate(order.ready);
  return '';
}

function visitSummary(visits, editable) {
  if (!visits.length) return '<p>Запланированных визитов пока нет.</p>';
  return visits.map(visit=>`<article class="saved-visit">
    <b>${visitNumber(visit)} · ${workshopDate(visit.day)} · ${escapeHTML(visit.office)}</b>
    <p>Сдаёт ${escapeHTML(visit.assignee)}. Заказы: ${visit.orders.map(escapeHTML).join(', ')}.</p>
    <button class="textbtn" data-list="${visit.id}">Скачать реестр CSV</button>
    ${editable ? `<button class="textbtn" data-unplan="${visit.id}">Отменить план</button>` : ''}
  </article>`).join('');
}

function dispatchView(message='') {
  if (!company.active) return businessView();
  const isOwner = company.role !== 'member';
  const visits = company.visits || [];
  const members = workshopTeam.slice(0,company.members);
  const ownerForm = `<form id="dispatch-form">
    <div class="compact-fields"><label>День сдачи<select class="field" id="dispatch-day">
      ${[2,3,4,5].map(day=>`<option value="${day}" ${day===4?'selected':''}>${workshopDate(day)}</option>`).join('')}
    </select></label><label>Отделение<select class="field" id="dispatch-office"><option>Сосновое</option><option>Заречное</option></select></label></div>
    <label>Кто сдаст заказы<select class="field" id="dispatch-person">${members.map(name=>`<option>${name}</option>`).join('')}</select></label>
    ${members.length === 1 ? '<p>В команде один человек. Добавьте Марию, чтобы увидеть и её заказы.</p><button class="outline" type="button" id="dispatch-member">Добавить Марию</button>' : ''}
    <fieldset class="order-list"><legend>Готовность заказов</legend><div id="dispatch-orders"></div></fieldset>
    <button class="btn" id="save-visit" type="submit">Запланировать визит</button>
  </form>`;
  display('Одна сдача для мастерской', `<p>Назначьте одного ответственного за посылки, которые успевают в одно отделение. В примере мастерская планирует неделю со 2 декабря.</p>
    ${message ? `<p class="dispatch-notice" role="status">${escapeHTML(message)}</p>` : ''}
    ${isOwner ? ownerForm : '<p>Участнику доступны назначенные сдачи и списки заказов.</p>'}
    <h3>План визитов · ${visits.length}</h3><div id="saved-visits">${visitSummary(visits,isOwner)}</div>
    <button class="textbtn" data-open="business">← В кабинет компании</button>`);
  content.querySelectorAll('[data-list]').forEach(control=>control.onclick=()=>{
    const visit=visits.find(v=>v.id===Number(control.dataset.list));
    const lines=['Реестр;Отделение;Дата;Ответственный;Заказ;Предмет;Крайний срок'];
    visit.orders.forEach(id=>{
      const order=workshopOrders.find(item=>item.id===id);
      lines.push([visitNumber(visit),visit.office,workshopDate(visit.day),visit.assignee,order.id,order.product,workshopDate(order.deadline)].join(';'));
    });
    downloadFile(`Реестр-${visitNumber(visit)}.csv`,'\ufeff'+lines.join('\r\n'),'text/csv;charset=utf-8');
  });
  if (!isOwner) return;
  content.querySelectorAll('[data-unplan]').forEach(control=>control.onclick=()=>{
    company = load('pp_v2_company',company);
    if (company.role === 'member') return dispatchView();
    company.visits = (company.visits || []).filter(v=>v.id!==Number(control.dataset.unplan));
    save('pp_v2_company',company);
    dispatchView('План отменён. Заказы снова доступны для выбора.');
  });
  const memberButton = $('#dispatch-member');
  if (memberButton) memberButton.onclick=()=>{
    company = load('pp_v2_company',company);
    if (company.role !== 'member' && company.members === 1) {
      company.members=2;
      save('pp_v2_company',company);
    }
    dispatchView('В команде доступны заказы Марии.');
  };
  const form = $('#dispatch-form');
  const selectedIds = () => [...form.querySelectorAll('[name="order"]:checked')].map(input=>input.value);
  function updateButton() {
    const n=selectedIds().length;
    $('#save-visit').disabled=!n;
    $('#save-visit').textContent=n ? `Запланировать визит · ${n} шт.` : 'Выберите заказы';
  }
  function showOrders() {
    const day=Number($('#dispatch-day').value), office=$('#dispatch-office').value;
    $('#dispatch-orders').innerHTML=workshopOrders.filter(order=>order.owner<members.length).map(order=>{
      const reason=orderConflict(order,office,day,visits);
      return `<label class="order-entry ${reason ? 'unavailable' : ''}">
        <input type="checkbox" name="order" value="${order.id}" ${reason ? 'disabled' : 'checked'}>
        <span><b>${order.product}</b><small>${order.id} · ${workshopTeam[order.owner]} · сдача ${order.ready}–${workshopDate(order.deadline)}</small>
        ${reason ? `<em>${reason}</em>` : ''}</span></label>`;
    }).join('');
    updateButton();
  }
  $('#dispatch-day').onchange=$('#dispatch-office').onchange=showOrders;
  $('#dispatch-orders').onchange=updateButton;
  form.onsubmit=event=>{
    event.preventDefault();
    const day=Number($('#dispatch-day').value), office=$('#dispatch-office').value, assignee=$('#dispatch-person').value;
    const orders=selectedIds();
    company=load('pp_v2_company',company);
    const latest=company.visits || [];
    if (company.role === 'member') return dispatchView('Назначать сдачу может владелец.');
    const validOrders=workshopOrders.filter(order=>order.owner<company.members && !orderConflict(order,office,day,latest));
    if (!orders.length || !orders.every(id=>validOrders.some(order=>order.id===id))) {
      return dispatchView('Состав заказов изменился. Проверьте список ещё раз.');
    }
    const visit={id:(company.lastVisitId || 0)+1, day, office, assignee, orders};
    company.lastVisitId=visit.id;
    company.visits=[...latest,visit];
    save('pp_v2_company',company);
    dispatchView(`Сохранён реестр ${visitNumber(visit)}. Заказов в этом визите: ${orders.length}.`);
  };
  showOrders();
}
