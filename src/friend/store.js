/* «Друг»: локальное состояние демо. Реальные персональные данные не сохраняются. */
(function (root) {
  'use strict';

  const KEY = 'pp_friend_v1';
  const SCOPES = {
    status: { id: 'status', label: 'Видеть статус подписки', sensitive: false },
    pay: { id: 'pay', label: 'Оплачивать подписку (демо)', sensitive: true },
    visits: { id: 'visits', label: 'Планировать визиты', sensitive: false },
    letters: { id: 'letters', label: 'Готовить письма и открытки', sensitive: false },
    archive: { id: 'archive', label: 'Смотреть семейный архив', sensitive: true },
    care: { id: 'care', label: 'Помогать с заявками «Заботы»', sensitive: false }
  };
  const MEMBERS = [
    { id: 'galina', name: 'Галина Николаевна', role: 'owner', note: 'вы · 72 года, пенсионерка' },
    { id: 'anna', name: 'Анна', role: 'helper', note: 'дочь, 45 лет · помогает с заказами' },
    { id: 'valentina', name: 'Валентина', role: 'relative', note: 'сестра, 74 года · живёт отдельно' },
    { id: 'nikolay', name: 'Николай', role: 'relative', note: 'брат, 76 лет · живёт отдельно' },
    { id: 'maria', name: 'Мария', role: 'relative', note: 'внучка, 19 лет · готовит открытки' }
  ];
  const MEMORY_SEED = [
    { id: 'm1', title: 'Открытка дочери', text: 'Анна, спасибо, что помогаешь с посылками. Обнимаю, мама.', kind: 'Открытка', date: '2026-11-29', author: 'Галина Николаевна' },
    { id: 'm2', title: 'Рисунки внуков', text: 'Внуки прислали рисунки — теперь они висят на холодильнике.', kind: 'Письмо', date: '2026-10-12', author: 'Галина Николаевна' },
    { id: 'm3', title: 'Визит в отделение', text: 'Вместе с Анной распечатали фотографии и отправили родным.', kind: 'Визит', date: '2026-09-18', author: 'Мария' }
  ];

  function nowISO() { return new Date().toISOString(); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  function defaults() {
    return {
      version: 2,
      profile: {
        displayName: 'Галина Николаевна',
        age: 72,
        spendKop: 260000,
        pages: 10,
        visits: 1,
        priceKop: 1000,
        availability: 'pilot',
        wbSpendKop: 0,
        budgetKop: 30000,
        goal: 'family'
      },
      settings: { large: false, contrast: false, voice: true, rate: 0.95, operatorMode: false, voiceName: '' },
      family: {
        members: clone(MEMBERS),
        grants: [
          { memberId: 'anna', scopes: ['status'], at: '2026-11-20T10:00:00.000Z' }
        ],
        audit: []
      },
      gifts: [],
      visits: [],
      archive: clone(MEMORY_SEED),
      safety: { lessons: 0, checked: 0, history: [], codeword: 'Сосновый бор' },
      rhythm: { recipient: 'Анна и внуки (дочь и внуки)', cadence: 'weekly', day: 'Воскресенье', needPrint: true, quietVisit: true, updatedAt: '2026-11-30' },
      corp: {
        company: 'Мастерская «Бумага» · демо',
        seats: 10,
        months: 3,
        budgetKop: 600000,
        groups: [
          { id: 'parents', label: 'Родители сотрудников', demandKop: 400000, weight: 1 },
          { id: 'veterans', label: 'Ветераны и подопечные фонда', demandKop: 300000, weight: 1 },
          { id: 'remote', label: 'Сотрудники в удалённых городах', demandKop: 200000, weight: 1 }
        ]
      },
      confirmations: [],
      consents: { shareStatus: true, corporateAggregate: true, voice: false },
      lastResult: null
    };
  }

  function syncFromCabinet(state) {
    try {
      const rawAcc = localStorage.getItem('pp_v5_account');
      if (rawAcc) {
        const acc = JSON.parse(rawAcc);
        if (acc && typeof acc === 'object') {
          state.status = acc.status || 'inactive';
          state.plan = acc.plan || 'Комфорт';
          state.month = acc.month || 1;
          state.termRemaining = acc.termRemaining || 1;
          if (acc.period && Number.isFinite(acc.period.spendKop) && acc.period.spendKop > 0) {
            state.profile.spendKop = acc.period.spendKop;
            state.cabinetCreditKop = acc.period.creditKop || 0;
          }
          if (Array.isArray(acc.careRequests)) {
            const reqs = acc.careRequests.filter(x => x.month === (acc.month || 1) && x.status !== 'cancelled');
            state.cabinetCarePages = reqs.reduce((n, x) => n + (Number(x.pages) || 0), 0);
            state.cabinetCareVisits = reqs.length;
          }
          if (acc.careProfile && acc.careProfile.location) {
            state.profile.availability = acc.careProfile.location === 'pilot' ? 'pilot' : 'unavailable';
          }
        }
      }
      const rawCareOrg = localStorage.getItem('pp_care_company');
      if (rawCareOrg) {
        const org = JSON.parse(rawCareOrg);
        if (org && Number.isFinite(org.seats) && org.seats > 0) {
          state.corp.seats = org.seats;
          state.corp.paidOnMain = Boolean(org.paid);
        }
      }
    } catch { /* игнорируем ошибки парсинга чужих ключей */ }
    return state;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return syncFromCabinet(defaults());
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 2) return syncFromCabinet(defaults());
      const base = defaults();
      return syncFromCabinet({
        ...base,
        ...parsed,
        profile: { ...base.profile, ...(parsed.profile || {}) },
        settings: { ...base.settings, ...(parsed.settings || {}) },
        family: { ...base.family, ...(parsed.family || {}) },
        safety: { ...base.safety, ...(parsed.safety || {}) },
        rhythm: { ...base.rhythm, ...(parsed.rhythm || {}) },
        corp: { ...base.corp, ...(parsed.corp || {}) },
        consents: { ...base.consents, ...(parsed.consents || {}) }
      });
    } catch {
      return syncFromCabinet(defaults());
    }
  }

  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* демо работает в памяти */ }
    return state;
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch { /* noop */ }
    return defaults();
  }

  function audit(state, action, details) {
    state.family.audit = Array.isArray(state.family.audit) ? state.family.audit : [];
    state.family.audit.unshift({ at: nowISO(), action: String(action), details: String(details || '') });
    state.family.audit = state.family.audit.slice(0, 50);
    return state;
  }

  function member(state, id) { return state.family.members.find(m => m.id === id) || null; }

  function grant(state, memberId, scopes) {
    if (!member(state, memberId)) throw new Error('Неизвестный участник семьи');
    const allowed = [...new Set(scopes)].filter(scope => SCOPES[scope]);
    if (!allowed.length) throw new Error('Выберите хотя бы одно разрешение');
    const existing = state.family.grants.find(g => g.memberId === memberId);
    if (existing) existing.scopes = [...new Set([...existing.scopes, ...allowed])];
    else state.family.grants.push({ memberId, scopes: allowed, at: nowISO() });
    audit(state, 'Разрешение выдано', memberId + ': ' + allowed.join(', '));
    return state;
  }

  function revoke(state, memberId, scope) {
    const grantItem = state.family.grants.find(g => g.memberId === memberId);
    if (!grantItem) return state;
    grantItem.scopes = scope ? grantItem.scopes.filter(s => s !== scope) : [];
    if (!grantItem.scopes.length) state.family.grants = state.family.grants.filter(g => g.memberId !== memberId);
    audit(state, 'Разрешение отозвано', memberId + ': ' + (scope || 'все'));
    return state;
  }

  function can(state, memberId, scope) {
    const owner = state.family.members.find(member => member.role === 'owner');
    if (owner && memberId === owner.id) return true;
    const grantItem = state.family.grants.find(g => g.memberId === memberId);
    return Boolean(grantItem && grantItem.scopes.includes(scope));
  }

  function addMemory(state, item) {
    const entry = {
      id: 'm' + Date.now().toString(36),
      title: String(item.title || 'Без названия').slice(0, 120),
      text: String(item.text || '').slice(0, 1200),
      kind: String(item.kind || 'Запись').slice(0, 40),
      date: item.date || new Date().toISOString().slice(0, 10),
      author: String(item.author || 'Демо-профиль').slice(0, 60)
    };
    state.archive.unshift(entry);
    audit(state, 'В архив добавлена запись', entry.title);
    return entry;
  }

  function removeMemory(state, id) {
    state.archive = state.archive.filter(item => item.id !== id);
    audit(state, 'Запись удалена из архива', id);
    return state;
  }

  function addGift(state, gift) {
    const item = {
      id: 'g' + Date.now().toString(36),
      code: gift.code,
      plan: gift.plan,
      months: gift.months,
      recipient: gift.recipient,
      createdAt: nowISO(),
      status: 'Ожидает подтверждения получателя',
      paid: false
    };
    state.gifts.unshift(item);
    audit(state, 'Создана подарочная подписка', item.plan + ' · ' + item.months + ' мес. · ' + item.recipient);
    return item;
  }

  function addVisit(state, visit) {
    const item = {
      id: 'v' + Date.now().toString(36),
      office: visit.office,
      slot: visit.slot,
      reason: visit.reason,
      people: visit.people,
      createdAt: nowISO(),
      status: 'Запланирован (демо)'
    };
    state.visits.unshift(item);
    audit(state, 'Запланирован визит', item.office + ' · ' + item.slot);
    return item;
  }

  function setPending(state, pending) { state.confirmations = pending ? [pending] : []; return state; }
  function getPending(state) { return (state.confirmations || [])[0] || null; }

  const api = {
    KEY, SCOPES, MEMBERS,
    defaults, load, save, reset, audit, syncFromCabinet,
    member, grant, revoke, can,
    addMemory, removeMemory, addGift, addVisit,
    setPending, getPending
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FriendStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
