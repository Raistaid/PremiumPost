const test = require('node:test');
const assert = require('node:assert/strict');

// Минимальная localStorage-заглушка: «Друг» хранит только синтетическое состояние.
const memory = new Map();
global.localStorage = {
  getItem: key => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: key => memory.delete(key)
};

global.FriendMath = require('../src/friend/math-core.js');
global.FriendKnowledge = require('../src/friend/knowledge.js');
global.PRODUCT = require('../src/product.js');

const Agents = require('../src/friend/agents.js');
const Store = require('../src/friend/store.js');
global.FriendAgents = Agents;
global.FriendStore = Store;
const Orchestrator = require('../src/friend/orchestrator.js');

function makeCtx() {
  return { state: Store.defaults(), product: PRODUCT };
}

test('BenefitAgent рекомендует бесплатный профиль при малых расходах', () => {
  const result = Agents.BenefitAgent.handle({ spendKop: 40000, pages: 0, visits: 0, priceKop: null, availability: 'pilot', budgetKop: 30000 }, makeCtx());
  assert.equal(result.best, 'free');
  assert.equal(result.recommendation.type, 'free');
  assert.equal(result.requiresConfirmation, false, 'рекомендация не должна менять подписку');
  assert.ok(result.explanation.some(text => text.includes('невыгодно')));
});

test('BenefitAgent считает Комфорт по математическому ядру и не подключает его', () => {
  const result = Agents.BenefitAgent.handle({ spendKop: 260000, pages: 10, visits: 1, priceKop: 1000, availability: 'pilot', budgetKop: 30000 }, makeCtx());
  assert.equal(result.best, 'comfort');
  assert.equal(result.rows.find(row => row.id === 'comfort').netKop, 5100);
  assert.deepEqual(result.bundle.items, ['Комфорт']);
  assert.equal(result.requiresConfirmation, false);
  assert.equal(result.actions[0].id, 'open-plan');
});

test('BenefitAgent не считает недоступную Заботу выгодной', () => {
  const result = Agents.BenefitAgent.handle({ spendKop: 0, pages: 20, visits: 1, priceKop: 1000, availability: 'unavailable', budgetKop: 30000 }, makeCtx());
  const care = result.rows.find(row => row.id === 'care');
  assert.equal(care.grossKop, null);
  assert.equal(result.best, 'free');
});

test('BenefitAgent советует паузу, если активная подписка невыгодна', () => {
  const ctx = makeCtx();
  ctx.state.status = 'active';
  ctx.state.plan = 'Комфорт';
  const result = Agents.BenefitAgent.handle({ spendKop: 40000, pages: 0, visits: 0, priceKop: null, availability: 'pilot', budgetKop: 30000 }, ctx);
  assert.equal(result.best, 'free');
  assert.equal(result.recommendation.type, 'pause');
  assert.equal(result.actions[0].id, 'open-account');
});

test('SafetyAgent находит коды, ссылки и срочность', () => {
  const result = Agents.SafetyAgent.handle({ text: 'Срочно перейдите по ссылке и назовите код из СМС для получения посылки' });
  assert.equal(result.risk, 'high');
  assert.ok(result.flags.some(flag => flag.code === 'code'));
  assert.ok(result.flags.some(flag => flag.code === 'link'));
  assert.ok(result.advice.some(text => text.includes('код')));
});

test('PlanningAgent учитывает доступную среду', () => {
  const result = Agents.PlanningAgent.handle({ people: 2, accessible: true, quiet: true, preferred: 'morning', reason: 'Печать' });
  assert.equal(result.visit.accessible, true);
  assert.equal(result.requiresConfirmation, true);
  assert.ok(result.visit.office);
});

test('FinanceAgent считает бюджет и SROI как отношения, а не рубли', () => {
  const result = Agents.FinanceAgent.handle({ seats: 10, months: 3, budgetKop: 600000, groups: [{ id: 'a', demandKop: 300000 }, { id: 'b', demandKop: 300000 }] }, makeCtx());
  assert.equal(result.costKop, PRODUCT.care.feeKop * 10 * 3);
  assert.equal(result.feasible, true);
  assert.ok(result.sroi.base > 1);
  assert.ok(result.sroi.p05 >= 1 && result.sroi.p05 <= 3);
  assert.ok(result.minSatisfaction > 0 && result.minSatisfaction <= 1);
});

test('SocialAgent: подарок и разрешение требуют подтверждения', () => {
  const ctx = makeCtx();
  const grant = Orchestrator.route('social', { action: 'grant', memberId: 'valentina', scopes: ['status'] }, ctx);
  assert.equal(grant.requiresConfirmation, true);
  assert.ok(grant.pending);
  assert.equal(Store.can(ctx.state, 'valentina', 'pay'), false);
  const done = Orchestrator.confirm(ctx);
  assert.equal(done.ok, true);
  assert.equal(Store.can(ctx.state, 'valentina', 'status'), true);

  const gift = Orchestrator.route('social', { action: 'gift', plan: 'Комфорт', months: 1, recipient: 'Анна', seed: 3 }, ctx);
  assert.equal(gift.requiresConfirmation, true);
  assert.equal(ctx.state.gifts.length, 0);
  Orchestrator.confirm(ctx);
  assert.equal(ctx.state.gifts.length, 1);
});

test('SocialAgent подбирает подарки задачей о рюкзаке', () => {
  const ctx = makeCtx();
  const result = Orchestrator.route('social', { action: 'gift-plan', plan: 'Комфорт', months: 1, budgetKop: 25000 }, ctx);
  assert.equal(result.requiresConfirmation, true);
  assert.ok(result.gifts.length >= 2 && result.gifts.length <= 3);
  Orchestrator.confirm(ctx);
  assert.equal(ctx.state.gifts.length, result.gifts.length);
});

test('Orchestrator: отмена подтверждения ничего не меняет', () => {
  const ctx = makeCtx();
  Orchestrator.route('social', { action: 'gift', plan: 'Забота', months: 6, recipient: 'Анна', seed: 5 }, ctx);
  const cancelled = Orchestrator.cancel(ctx);
  assert.equal(cancelled.ok, true);
  assert.equal(ctx.state.gifts.length, 0);
  assert.equal(Store.getPending(ctx.state), null);
});

test('Orchestrator: свободный текст ведёт к безопасности', () => {
  const ctx = makeCtx();
  const { intent, result } = Orchestrator.handleText('Пришло СМС с кодом и ссылкой на выплату', ctx);
  assert.equal(intent, 'safety');
  assert.equal(result.agent, 'safety');
});

test('KnowledgeAgent отвечает о тарифах только из PRODUCT', () => {
  const result = Agents.KnowledgeAgent.handle({ query: 'Сколько стоит подписка Комфорт?' }, makeCtx());
  assert.ok(result.text.includes('99 ₽'));
  assert.ok(result.text.includes('199 ₽'));
  assert.ok(result.text.includes('299 ₽'));
});

test('RAG находит официальную справку и отдаёт источник', () => {
  const results = global.FriendKnowledge.retrieve('как отследить посылку', 3);
  assert.ok(results.length > 0);
  assert.equal(results[0].entry.id, 'tracking');
  const citations = global.FriendKnowledge.citations(['tracking', 'unknown']);
  assert.equal(citations.length, 1);
  assert.ok(citations[0].url);
});

test('Семейный архив добавляет и удаляет запись', () => {
  const ctx = makeCtx();
  Orchestrator.route('social', { action: 'memory-add', title: 'Письмо', text: 'Тёплые слова', kind: 'Письмо', author: 'Галина Николаевна' }, ctx);
  assert.equal(ctx.state.archive[0].title, 'Письмо');
  const id = ctx.state.archive[0].id;
  Orchestrator.route('social', { action: 'memory-remove', id }, ctx);
  assert.equal(ctx.state.archive.some(item => item.id === id), false);
});

test('Store синхронизирует активный тариф и заявки из основного кабинета pp_v5_account', () => {
  localStorage.setItem('pp_v5_account', JSON.stringify({
    status: 'active',
    plan: 'Комфорт',
    month: 2,
    period: { spendKop: 40000, creditKop: 4000 },
    careRequests: [{ id: 1, month: 2, pages: 12, status: 'confirmed' }]
  }));
  localStorage.setItem('pp_care_company', JSON.stringify({ seats: 7, paid: true, month: 1 }));
  const loaded = Store.load();
  assert.equal(loaded.status, 'active');
  assert.equal(loaded.plan, 'Комфорт');
  assert.equal(loaded.profile.spendKop, 40000);
  assert.equal(loaded.cabinetCreditKop, 4000);
  assert.equal(loaded.cabinetCarePages, 12);
  assert.equal(loaded.corp.seats, 7);
  assert.equal(loaded.corp.paidOnMain, true);
  const res = Agents.BenefitAgent.handle({ spendKop: loaded.profile.spendKop, pages: 0, visits: 0, priceKop: null, availability: 'pilot', budgetKop: 30000 }, { state: loaded, product: PRODUCT });
  assert.equal(res.recommendation.type, 'pause');
  localStorage.removeItem('pp_v5_account');
  localStorage.removeItem('pp_care_company');
});

test('SafetyAgent распознаёт пенсионные схемы обмана (перерасчёт пенсии, полис ОМС, родственник в беде)', () => {
  const r1 = Agents.SafetyAgent.handle({ text: 'Вам положен перерасчёт пенсии, срочно назовите код из СМС для записи в Соцфонд' });
  assert.equal(r1.risk, 'high');
  assert.ok(r1.flags.some(f => f.code === 'pension'));
  const r2 = Agents.SafetyAgent.handle({ text: 'Бабушка, я попал в беду в ДТП, срочно нужны деньги' });
  assert.equal(r2.risk, 'high');
  assert.ok(r2.flags.some(f => f.code === 'relative'));
  assert.equal(Agents.SafetyAgent.quiz().length, 5);
});

test('PlanningAgent выбирает Спокойный час для старших и формирует чек-лист пенсионера', () => {
  const r = Agents.PlanningAgent.handle({ people: 1, senior: true, quiet: true, accessible: true, preferred: 'morning', reason: 'Печать' });
  assert.equal(r.visit.seniorMode, true);
  assert.equal(r.visit.seating, true);
  assert.equal(r.visit.ramp, true);
  assert.ok(r.seniorChecklist.length >= 3);
});

test('SocialAgent формирует ритм Связь поколений (регулярная весточка родителям) с подтверждением', () => {
  const ctx = makeCtx();
  const r = Orchestrator.route('social', { action: 'rhythm', recipient: 'Анна и внуки', cadence: 'weekly', day: 'Воскресенье', needPrint: true, quietVisit: true }, ctx);
  assert.equal(r.requiresConfirmation, true);
  assert.ok(r.rhythm.sampleLetter.includes('Анна'));
  const done = Orchestrator.confirm(ctx);
  assert.equal(done.ok, true);
  assert.equal(ctx.state.rhythm.cadence, 'weekly');
  assert.equal(ctx.state.archive[0].kind, 'Связь поколений');
});

test('Отзыв семейного разрешения сразу сохраняется в localStorage', () => {
  const ctx = makeCtx();
  Orchestrator.route('social', { action: 'grant', memberId: 'maria', scopes: ['status'] }, ctx);
  Orchestrator.confirm(ctx);
  assert.equal(Store.can(ctx.state, 'maria', 'status'), true);
  Orchestrator.route('social', { action: 'revoke', memberId: 'maria' }, ctx);
  const saved = JSON.parse(localStorage.getItem('pp_friend_v1'));
  assert.equal(saved.family.grants.some(g => g.memberId === 'maria'), false);
});

test('KnowledgeAgent отвечает про отмену подписки, а не про цену', () => {
  const r = Agents.KnowledgeAgent.handle({ query: 'Как отменить подписку?' }, makeCtx());
  assert.notEqual(r.title, 'Тарифы из проверенного справочника');
  assert.ok(Array.isArray(r.sources));
  assert.ok(r.sources.some(s => s.id === 'pause-cancel'));
});

test('Свободный запрос «архив» открывает действие архива', () => {
  const ctx = makeCtx();
  const { intent, result } = Orchestrator.handleText('покажи семейный архив', ctx);
  assert.equal(intent, 'social');
  assert.equal(result.title, 'Семейный архив');
  assert.equal(result.actions[0].id, 'open-archive');
});

test('гипотетический бонус WB не выбирается без платного тарифа', () => {
  const result = Agents.BenefitAgent.handle({ spendKop: 0, budgetKop: 0, wbSpendKop: 100000, pages: 0, visits: 0, priceKop: 1500, availability: 'pilot' }, makeCtx());
  assert.deepEqual(result.bundle.items, []);
});

test('WB может идти с «Заботой», а не только с «Комфортом»', () => {
  const result = Agents.BenefitAgent.handle({ spendKop: 0, pages: 20, visits: 1, priceKop: 1000, availability: 'pilot', wbSpendKop: 1000000, budgetKop: 30000 }, makeCtx());
  assert.ok(result.bundle.items.includes('Забота'));
  assert.ok(result.bundle.items.some(item => item.includes('Wildberries')));
});
