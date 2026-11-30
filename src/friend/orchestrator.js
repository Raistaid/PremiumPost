/* AI Orchestrator: маршрутизация запросов и обязательные подтверждения. */
(function (root) {
  'use strict';

  const A = root.FriendAgents;
  const S = root.FriendStore;
  const INTENT_WORDS = [
    { intent: 'safety', re: /(мошен|безопас|смс|sms|звон|ссылк|код|парол|карт|обман|подозр|перерасч[её]т|полис|сч[её]тчик|дтп|попал в беду)/i },
    { intent: 'planning', re: /(визит|отделени|очеред|запис|слот|прийти)/i },
    { intent: 'finance', re: /(бизнес|корпоратив|сотрудник|esg|sroi|эффект|фонд|работодател)/i },
    { intent: 'care', re: /(забот|родител|мама|папа|бабуш|дедуш|лекарств|печат|сканир)/i },
    { intent: 'social', re: /(семь|разреш|доступ|подар|письм|открытк|поздрав|архив|памят|воспоминан|весточк|ритм|связь поколен)/i },
    { intent: 'benefit', re: /(бонус|выгод|скидк|эконом|тариф|подписк|окупа|плат)/i }
  ];

  function detectIntent(text) {
    const value = String(text || '');
    for (const rule of INTENT_WORDS) if (rule.re.test(value)) return rule.intent;
    return 'knowledge';
  }

  function numberFromText(text) {
    const match = String(text || '').replace(/\s/g, '').match(/\d+(?:[.,]\d{1,2})?/);
    if (!match) return null;
    return Math.round(Number(match[0].replace(',', '.')) * 100);
  }

  function payloadFor(intent, text, state) {
    const profile = state.profile;
    if (intent === 'benefit') {
      const spending = numberFromText(text);
      return {
        spendKop: spending || profile.spendKop,
        pages: profile.pages,
        visits: profile.visits,
        priceKop: profile.priceKop,
        availability: profile.availability,
        wbSpendKop: profile.wbSpendKop,
        budgetKop: profile.budgetKop
      };
    }
    if (intent === 'safety') return { text: String(text || '') };
    if (intent === 'planning') return { reason: String(text || 'Печать и отправка'), people: 1, accessible: false, quiet: true, preferred: 'morning' };
    if (intent === 'finance') return { seats: state.corp.seats, months: state.corp.months, budgetKop: state.corp.budgetKop, groups: state.corp.groups };
    if (intent === 'care') return { needs: ['print', 'visit'], availability: profile.availability, canPayForRelative: true };
    if (intent === 'social') {
      if (/(весточк|ритм|связь поколен)/i.test(text)) return { action: 'rhythm', recipient: 'Анна и внуки', cadence: 'weekly', day: 'Воскресенье', needPrint: true, quietVisit: true, sender: 'Галина Николаевна' };
      if (/(письм|открытк|поздрав)/i.test(text)) return { action: 'letter', recipient: 'Анна', occasion: 'День матери', tone: 'warm', sender: 'Галина Николаевна' };
      if (/(подар)/i.test(text)) return { action: 'gift', plan: 'Комфорт', months: 1, recipient: 'Анна', seed: 11 };
      if (/(архив|памят|воспоминан)/i.test(text)) return { action: 'archive' };
      return { action: 'family' };
    }
    return { query: String(text || '') };
  }

  function route(intent, payload, ctx) {
    const agent = A.agents[intent];
    if (!agent) throw new Error('Неизвестный агент: ' + intent);
    const result = agent.handle(payload || {}, ctx);
    if (result && result.requiresConfirmation) {
      let pending = result.pending || null;
      if (!pending && intent === 'planning' && result.visit) {
        pending = { action: 'visit', ...result.visit };
      }
      if (!pending && intent === 'finance') {
        pending = { action: 'corp', seats: result.seats, months: result.months, costKop: result.costKop };
      }
      if (pending) {
        pending.id = 'c' + Date.now().toString(36);
        pending.intent = intent;
        pending.summary = result.summary || result.confirmLabel || 'Подтвердите действие';
        result.pending = pending;
        S.setPending(ctx.state, pending);
        S.audit(ctx.state, 'Запрошено подтверждение', pending.summary);
        S.save(ctx.state);
      }
    }
    ctx.state.lastResult = { intent, at: new Date().toISOString() };
    S.save(ctx.state);
    return result;
  }

  function confirm(ctx) {
    const pending = S.getPending(ctx.state);
    if (!pending) return { ok: false, title: 'Нечего подтверждать', text: 'Действие уже выполнено или отменено.' };
    let result;
    if (pending.action === 'visit') {
      result = S.addVisit(ctx.state, pending);
    } else if (pending.action === 'corp') {
      ctx.state.corp.lastPilot = { seats: pending.seats, months: pending.months, costKop: pending.costKop, at: new Date().toISOString() };
      S.audit(ctx.state, 'Подтверждён социальный пилот', pending.summary);
      result = ctx.state.corp.lastPilot;
    } else {
      result = A.SocialAgent.commit(pending, ctx);
    }
    S.setPending(ctx.state, null);
    S.save(ctx.state);
    return { ok: true, title: 'Подтверждено', text: 'Действие выполнено в демо-режиме. Реальных платежей и уведомлений нет.', result };
  }

  function cancel(ctx) {
    S.setPending(ctx.state, null);
    S.save(ctx.state);
    return { ok: true, title: 'Отменено', text: 'Ничего не изменено.' };
  }

  function handleText(text, ctx) {
    const intent = detectIntent(text);
    return { intent, result: route(intent, payloadFor(intent, text, ctx.state), ctx) };
  }

  function help() {
    return [
      { intent: 'benefit', title: 'Подобрать бонусы', hint: 'Сравню «Комфорт», «Заботу» и бесплатный профиль' },
      { intent: 'safety', title: 'Проверить сообщение', hint: 'Найду признаки мошенничества и объясню' },
      { intent: 'planning', title: 'Спланировать визит', hint: 'Подберу отделение и спокойное время' },
      { intent: 'social', title: 'Письмо, подарок, семья', hint: 'Помогу с открыткой и разрешениями' },
      { intent: 'care', title: 'Помощь близкому', hint: 'Печать, сканирование, визиты' },
      { intent: 'finance', title: 'Бизнес с заботой', hint: 'Оценю бюджет мест и SROI' },
      { intent: 'knowledge', title: 'Спросить о Почте', hint: 'Ответы из локального справочника' }
    ];
  }

  const api = { detectIntent, route, handleText, confirm, cancel, help, payloadFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FriendOrchestrator = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
