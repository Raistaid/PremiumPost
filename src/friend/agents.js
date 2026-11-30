/* Агенты «Друга». Все суммы считает математическое ядро, не языковая модель. */
(function (root) {
  'use strict';

  const M = root.FriendMath || (typeof require === 'function' ? require('./math-core.js') : null);
  const K = root.FriendKnowledge || (typeof require === 'function' ? require('./knowledge.js') : null);

  function rub(kop) {
    return (Math.round(kop) / 100).toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' ₽';
  }
  function pct(value) { return Math.round(value * 100) + '%'; }
  function safeInt(value, fallback = 0) {
    const n = Number(value);
    return Number.isSafeInteger(n) && n >= 0 ? n : fallback;
  }
  function citations(ids) {
    return K && K.citations ? K.citations(ids) : [];
  }
  function productCare(product) {
    return product.care || { feeKop: 19900, pages: 20, visits: 2 };
  }

  /* ---------- Benefit Agent ---------- */
  const BenefitAgent = {
    id: 'benefit',
    title: 'Бонусы и выгода',
    handle(input, ctx) {
      const product = (ctx && ctx.product) || (typeof PRODUCT !== 'undefined' ? PRODUCT : root.PRODUCT);
      const care = productCare(product);
      const spendKop = safeInt(input.spendKop);
      const pages = safeInt(input.pages);
      const visits = safeInt(input.visits);
      const priceKop = input.priceKop === null || input.priceKop === undefined || input.priceKop === ''
        ? null : safeInt(input.priceKop);
      const availability = ['pilot', 'unavailable', 'unknown'].includes(input.availability) ? input.availability : 'unknown';
      const budgetKop = safeInt(input.budgetKop, 30000);
      const wbSpendKop = safeInt(input.wbSpendKop);

      const comfortGross = Math.min(product.retail.capKop, Math.round(spendKop * product.retail.percent / 100));
      const pagesCovered = availability === 'pilot' && visits <= care.visits ? Math.min(pages, care.pages) : 0;
      const careGross = priceKop === null ? null : pagesCovered * priceKop;
      const rows = [
        { id: 'free', name: 'Без подписки', grossKop: 0, feeKop: 0, netKop: 0 },
        { id: 'comfort', name: product.retail.name, grossKop: comfortGross, feeKop: product.retail.feeKop, netKop: comfortGross - product.retail.feeKop },
        { id: 'care', name: 'Забота', grossKop: careGross, feeKop: care.feeKop, netKop: careGross === null ? null : careGross - care.feeKop }
      ];
      const comparable = rows.filter(row => row.netKop !== null);
      let best = comparable[0];
      for (const row of comparable) if (row.netKop > best.netKop) best = row;
      // При равенстве выбираем отсутствие подписки — это безопаснее.
      if (best.netKop === 0) best = rows[0];

      const wbGross = Math.min(30000, Math.round(wbSpendKop * 5 / 100));
      const items = [
        { id: 'comfort', label: 'Комфорт', costKop: product.retail.feeKop, valueKop: comfortGross - product.retail.feeKop },
        { id: 'care', label: 'Забота', costKop: care.feeKop, valueKop: (careGross || 0) - care.feeKop }
      ];
      if (wbGross > 0) items.push({ id: 'wb', label: 'Wildberries 5% (гипотеза)', costKop: 0, valueKop: wbGross });
      const hasWb = items.some(item => item.id === 'wb');
      const c = items.map(item => item.valueKop);
      const A = [
        items.map(item => item.costKop),                                       // бюджет
        items.map(item => item.id === 'comfort' || item.id === 'care' ? 1 : 0), // альтернативы
        items.map(item => hasWb ? (item.id === 'wb' ? -1 : item.id === 'comfort' ? 1 : 0) : 0), // WB только с Комфортом
        items.map(item => item.id === 'care' ? 1 : 0)                          // Забота только при доступности
      ];
      const b = [budgetKop, 1, 0, availability === 'pilot' ? 1 : 0];
      let bundle;
      try { bundle = M.milp01(c, A, b); } catch { bundle = { feasible: false, value: 0, x: [0, 0, 0, 0] }; }
      const bundleItems = bundle.feasible ? items.filter((item, i) => bundle.x[i] === 1) : [];

      const explanation = [];
      explanation.push(`Комфорт: скидка ${rub(comfortGross)}, плата ${rub(product.retail.feeKop)}, итог ${comfortGross - product.retail.feeKop >= 0 ? '+' : ''}${rub(comfortGross - product.retail.feeKop)} за месяц.`);
      if (priceKop === null) explanation.push('Цена страницы в вашем отделении неизвестна, поэтому выгоду «Заботы» не считаем доказанной.');
      else if (availability !== 'pilot') explanation.push('«Забота» в выбранном отделении не подтверждена — её платные возможности не учитываем.');
      else explanation.push(`Забота: ${pagesCovered} стр. × ${rub(priceKop)} = ${rub(careGross || 0)}, плата ${rub(care.feeKop)}, итог ${(careGross || 0) - care.feeKop >= 0 ? '+' : ''}${rub((careGross || 0) - care.feeKop)}.`);
      if (best.id === 'free') explanation.push('При таких данных платить за подписку невыгодно. Останьтесь на бесплатном профиле или поставьте подписку на паузу.');
      else explanation.push(`Выгоднее всего «${best.name}»: ${best.netKop >= 0 ? '+' : ''}${rub(best.netKop)} после платы. Это расчёт, а не автоматическое подключение.`);

      const activeNow = Boolean(ctx && ctx.state && ['active', 'pause_scheduled', 'cancel_scheduled'].includes(ctx.state.status));
      const recommendation = best.id === 'free'
        ? activeNow
          ? { type: 'pause', title: 'Пауза или отмена', text: 'При указанных расходах подписка не окупается. Можно поставить её на паузу — льготы сохранятся до конца оплаченного периода, новых списаний не будет.' }
          : { type: 'free', title: 'Бесплатный профиль', text: 'Подписка не окупается при указанных расходах. Платить не нужно.' }
        : { type: 'plan', plan: best.name, title: '«' + best.name + '»', text: 'Подключение только по вашей кнопке и после подтверждения цены.' };

      return {
        agent: this.id,
        title: 'Персональные бонусы',
        rows,
        best: best.id,
        recommendation,
        bundle: { feasible: bundle.feasible, valueKop: bundle.value, items: bundleItems.map(item => item.label), nodes: bundle.nodes || 0 },
        explanation,
        caveats: [
          'Скидки считаются после обычных льгот; совместимость требует согласования.',
          'Wildberries 5% — неподтверждённая партнёрская гипотеза, в гарантированный состав не входит.',
          'Ноль — только окупаемость; отрицательное число — переплата.'
        ],
        sources: citations(['subscription-comfort', 'subscription-care', 'pause-cancel']),
        requiresConfirmation: false,
        actions: best.id === 'free'
          ? activeNow
            ? [{ id: 'open-account', label: 'Открыть кабинет и поставить на паузу' }]
            : [{ id: 'open-free', label: 'Показать бесплатные услуги' }]
          : [{ id: 'open-plan', label: 'Посмотреть условия «' + best.name + '»', plan: best.name }]
      };
    }
  };

  /* ---------- Care Agent ---------- */
  const CareAgent = {
    id: 'care',
    title: 'Забота о близких',
    handle(input, ctx) {
      const product = (ctx && ctx.product) || (typeof PRODUCT !== 'undefined' ? PRODUCT : root.PRODUCT);
      const care = productCare(product);
      const needs = Array.isArray(input.needs) ? input.needs : [];
      const availability = input.availability === 'pilot' ? 'pilot' : 'unavailable';
      const canPayForRelative = input.canPayForRelative !== false;
      const free = [
        'Отслеживание отправлений и поиск отделения — бесплатно.',
        'Получение пенсии и обычные услуги в отделении — бесплатно и не входят в подписку.',
        'Помощь с цифровой безопасностью — бесплатно, без подписки.'
      ];
      const careUseful = availability === 'pilot' && needs.some(need => ['print', 'scan', 'visit', 'docs'].includes(need));
      const steps = careUseful ? [
        'Выберите получателя и пилотное отделение Сосновое.',
        'Проверьте, что услуга доступна без смартфона.',
        'Подтвердите цену 199 ₽ и согласие на передачу только статусов заявок.',
        'Оформите заявку на печать или визит; отмена до выполнения вернёт лимит.'
      ] : [
        'Используйте бесплатные сервисы: отслеживание, поиск отделения, обычные услуги.',
        'Если нужна печать, уточните местный тариф в отделении.',
        'Не оплачивайте «Заботу», пока доступность не подтверждена.'
      ];
      return {
        agent: this.id,
        title: 'Помощь близкому',
        recommendation: careUseful
          ? { type: 'care', title: '«Забота» может подойти', text: 'В пилотном отделении есть печать/сканирование и визиты. Денежная выгода не обещается без местного тарифа.' }
          : { type: 'free', title: 'Пока бесплатные услуги', text: 'В выбранном месте платная «Забота» не подтверждена. Платить за недоступную услугу нельзя.' },
        freeServices: free,
        steps,
        options: [
          { id: 'self', label: 'Для себя', text: 'Получатель сам подтверждает заявки.' },
          { id: 'relative', label: 'Оплатить за близкого', text: canPayForRelative ? 'Плательщик видит только статусы, если получатель дал согласие.' : 'Нужно отдельное согласие получателя.' }
        ],
        caveats: [
          'Доставка лекарств, куратор и партнёрские купоны — гипотезы, не гарантированный состав.',
          'Медицинские сведения, пароли Госуслуг и пенсионные выплаты не обрабатываются.',
          'Лимит страниц и посещений не переносится на следующий месяц.'
        ],
        sources: citations(['subscription-care', 'services-gosuslugi', 'family-access']),
        requiresConfirmation: true,
        confirmLabel: 'Понятно, показать условия',
        actions: [{ id: 'open-care', label: 'Открыть демо «Заботы»' }]
      };
    }
  };

  /* ---------- Safety Agent ---------- */
  const SAFETY_RULES = [
    { code: 'code', weight: 34, re: /(код|смс|sms|пин|парол)/i, label: 'Просят код или пароль', why: 'Сотрудники Почты, Соцфонда и банка никогда не спрашивают коды из СМС и пароли Госуслуг.' },
    { code: 'card', weight: 26, re: /(карт|cvv|cvc|счёт|счет|реквизит)/i, label: 'Просят данные карты', why: 'Для получения посылки или пенсии не нужны CVV и полный номер карты.' },
    { code: 'link', weight: 22, re: /(http|www\.|ссылк|перейд|ссылка)/i, label: 'Ссылка в сообщении', why: 'Не переходите по ссылке из неожиданного сообщения.' },
    { code: 'urgent', weight: 18, re: /(срочно|сегодня|последний день|немедленно|заблокир)/i, label: 'Давят сроком', why: 'Искусственная срочность — типичный приём мошенников.' },
    { code: 'money', weight: 22, re: /(перевед|оплат|доплат|штраф|компенсац|выплат|возврат|деньги|наличн)/i, label: 'Просят деньги или обещают выплату', why: 'Проверяйте выплаты только в отделении или по официальному номеру.' },
    { code: 'courier', weight: 14, re: /(курьер|доставк|посылк|извещени)/i, label: 'Сообщение о посылке', why: 'Проверьте трек-номер на официальном сайте или в отделении, а не по ссылке.' },
    { code: 'remote', weight: 30, re: /(удалённ|удаленн|anydesk|teamviewer|установ|приложени)/i, label: 'Просят установить программу', why: 'Удалённый доступ даёт мошенникам полный контроль над телефоном.' },
    { code: 'pension', weight: 32, re: /(перерасч[её]т|пенси|соцфонд|пфр|сфр|стаж|надбавк|соцзащит)/i, label: 'Обещают перерасчёт пенсии или надбавку по телефону', why: 'Социальный фонд и Почта не оформляют перерасчёт пенсии по коду из СМС.' },
    { code: 'utility', weight: 28, re: /(полис|омс|сч[её]тчик|водоканал|энергосбыт|домофон|военкомат)/i, label: 'Предлог замены полиса, счётчика или домофона', why: 'Мошенники часто звонят пожилым под видом замены полиса ОМС или проверки счётчиков, чтобы выманить код Госуслуг.' },
    { code: 'relative', weight: 42, re: /(мама,? я|бабушк|попал в беду|дтп|следователь|авари|нужны деньги срочно)/i, label: 'Схема «Родственник в беде»', why: 'Немедленно положите трубку и сами перезвоните близкому по известному номеру и спросите семейное кодовое слово.' }
  ];
  const SafetyAgent = {
    id: 'safety',
    title: 'Цифровая безопасность',
    handle(input) {
      const text = String(input.text || '').slice(0, 2000);
      const flags = SAFETY_RULES.filter(rule => rule.re.test(text)).map(rule => ({ code: rule.code, label: rule.label, why: rule.why, weight: rule.weight }));
      const score = Math.min(100, flags.reduce((sum, flag) => sum + flag.weight, 0));
      const risk = score >= 60 ? 'high' : score >= 30 ? 'medium' : 'low';
      const advice = [
        'Не переходите по ссылке и не называйте код из СМС.',
        'Проверьте отправление на официальном сайте Почты или в отделении.',
        'Позвоните родственнику по номеру, который вы знаете, а не по номеру из сообщения.',
        'Если деньги уже списали — обратитесь в банк и полицию.'
      ];
      return {
        agent: this.id,
        title: 'Проверка сообщения',
        risk,
        score,
        flags,
        advice: risk === 'low' && !flags.length ? ['Явных признаков мошенничества не нашёл. Но не сообщайте коды и пароли никому.'] : advice,
        safeActions: ['Показать чек-лист', 'Пройти короткий урок', 'Скопировать правила для близкого'],
        sources: citations(['digital-safety', 'suspicious-messages']),
        requiresConfirmation: false
      };
    },
    quiz() {
      return [
        { q: 'Сотрудник почты просит код из СМС для выдачи посылки. Что делать?', a: ['Назвать код', 'Не называть и проверить в отделении'], correct: 1 },
        { q: 'Звонят из «Соцфонда»: вам положен перерасчёт пенсии, продиктуйте код из СМС для записи. Как поступить?', a: ['Продиктовать код', 'Положить трубку: перерасчёт не делают по СМС-коду'], correct: 1 },
        { q: 'Звонят: «Бабушка, я попал в ДТП, срочно передай деньги курьеру». Что сделать первым делом?', a: ['Собрать наличные', 'Положить трубку, перезвонить близкому и назвать семейное кодовое слово'], correct: 1 },
        { q: 'Пришла ссылка на «компенсацию за задержку посылки». Что делать?', a: ['Перейти и ввести карту', 'Открыть официальный сайт или спросить в отделении'], correct: 1 },
        { q: 'Курьер или «мастер по счётчикам» просит установить программу на телефон. Это нормально?', a: ['Да, для очереди', 'Нет, это программа удалённого доступа мошенников'], correct: 1 }
      ];
    }
  };

  /* ---------- Planning Agent ---------- */
  const OFFICES = [
    { id: 'sosnovoe', name: 'Сосновое', address: 'ул. Лесная, 12 · демо', quiet: 3, accessible: true, seating: true, ramp: true, largeBoard: true, pilot: true, waitMin: 10, greenHour: '10:00–12:00 (Спокойный час для старших)', slots: ['Завтра 10:00–12:00 · Спокойный час', 'Завтра 14:00–16:00', 'Сегодня 16:00–18:00'] },
    { id: 'central', name: 'Центральное', address: 'пр. Мира, 4 · демо', quiet: 2, accessible: true, seating: true, ramp: true, largeBoard: false, pilot: false, waitMin: 25, greenHour: '12:00–14:00', slots: ['Завтра 12:00–14:00', 'Сегодня 18:00–20:00'] },
    { id: 'zarechnoe', name: 'Заречное', address: 'ул. Речная, 8 · демо', quiet: 1, accessible: false, seating: false, ramp: false, largeBoard: false, pilot: false, waitMin: 40, greenHour: 'нет', slots: ['Завтра 15:00–17:00'] }
  ];
  const PlanningAgent = {
    id: 'planning',
    title: 'Визит в отделение',
    handle(input) {
      const people = Math.max(1, safeInt(input.people, 1));
      const seniorMode = input.senior !== undefined ? Boolean(input.senior) : true;
      const preferQuiet = Boolean(input.quiet) || seniorMode;
      const needAccessible = Boolean(input.accessible) || seniorMode;
      const preferred = String(input.preferred || 'morning');
      const scored = [];
      OFFICES.forEach(office => {
        if (needAccessible && !office.accessible) return;
        office.slots.forEach((slot, i) => {
          let score = office.quiet * 10 - office.waitMin / 5;
          if (preferQuiet) score += office.quiet * 8;
          if (needAccessible) score += 12;
          if (seniorMode && office.seating && office.ramp) score += 14;
          if (seniorMode && /Спокойный час|10:00|12:00/.test(slot)) score += 12;
          if (preferred === 'morning' && /10:00|12:00/.test(slot)) score += 8;
          if (preferred === 'evening' && /16:00|18:00/.test(slot)) score += 8;
          if (people > 2 && office.quiet < 2) score -= 10;
          score -= i * 1.5;
          scored.push({ office, slot, score });
        });
      });
      scored.sort((a, b) => b.score - a.score || a.office.name.localeCompare(b.office.name));
      const best = scored[0];
      if (!best) return { agent: this.id, title: 'Визит', error: 'Нет подходящего отделения с пандусом и местами для ожидания. Выберите другое условие.', requiresConfirmation: false };
      const seniorChecklist = [
        'Очки и паспорт (если нужно получить заказное письмо или посылку).',
        'Бумажный список вопросов или номер заявки крупным шрифтом.',
        'Не берите крупные суммы наличных и никому не называйте коды из СМС.'
      ];
      return {
        agent: this.id,
        title: seniorMode ? 'План визита · Спокойный час для старших' : 'План визита',
        visit: {
          office: best.office.name,
          address: best.office.address,
          slot: best.slot,
          people,
          reason: input.reason || 'Печать и отправка',
          accessible: best.office.accessible,
          seating: best.office.seating,
          ramp: best.office.ramp,
          greenHour: best.office.greenHour,
          seniorMode,
          pilot: best.office.pilot
        },
        seniorChecklist,
        alternatives: scored.slice(1, 4).map(item => ({ office: item.office.name, slot: item.slot })),
        steps: [
          'Приходите в «Спокойный час» (утреннее окно с минимальной очередью).',
          'В отделении можно обратиться к оператору без смартфона.',
          'Возьмите паспорт и очки; коды из СМС для консультации не нужны.',
          'Визит в демо помогает выбрать спокойное окно, без платного обхода общей очереди.'
        ],
        caveats: ['Это демонстрационное расписание. Платного приоритета над другими посетителями нет.', 'Наличие пандуса и мест ожидания в реальном пилоте подтверждается паспортом доступности отделения.'],
        sources: citations(['offices', 'services-gosuslugi']),
        requiresConfirmation: true,
        confirmLabel: 'Запланировать (демо)'
      };
    }
  };

  /* ---------- Finance Agent ---------- */
  const FinanceAgent = {
    id: 'finance',
    title: 'Бизнес с заботой',
    handle(input, ctx) {
      const product = (ctx && ctx.product) || (typeof PRODUCT !== 'undefined' ? PRODUCT : root.PRODUCT);
      const care = productCare(product);
      const seats = Math.max(1, Math.min(100, safeInt(input.seats, 10)));
      const months = Math.max(1, Math.min(12, safeInt(input.months, 3)));
      const budgetKop = safeInt(input.budgetKop, seats * care.feeKop * months);
      const groups = Array.isArray(input.groups) && input.groups.length ? input.groups : [{ id: 'all', label: 'Все получатели', demandKop: seats * care.feeKop, weight: 1 }];
      const costKop = seats * care.feeKop * months;
      const feasible = costKop <= budgetKop;
      const allocation = M.maxMinFair(Math.min(budgetKop, costKop), groups.map((group, i) => ({
        id: group.id || 'g' + i,
        demandKop: safeInt(group.demandKop, 0),
        weight: group.weight || 1
      })));
      const sroiBase = M.sroi(Math.round(costKop * 1.8), costKop);
      const social = M.monteCarlo(rng2 => Math.round(costKop * (1.2 + rng2() * 1.6)), 400, 20261130);
      const denom = Math.max(1, costKop);
      const options = [];
      for (let optionSeats = Math.max(1, seats - 5); optionSeats <= Math.min(50, seats + 5); optionSeats += 1) {
        options.push({ costKop: optionSeats * care.feeKop * months, valueKop: optionSeats * care.feeKop * months * 1.8, seats: optionSeats });
      }
      const pareto = M.paretoFront(options);
      return {
        agent: this.id,
        title: 'Корпоративная социальная подписка',
        costKop,
        budgetKop,
        feasible,
        seats,
        months,
        summary: feasible
          ? `Бюджет покрывает ${seats} мест на ${months} мес. Стоимость ${rub(costKop)}.`
          : `Не хватает ${rub(costKop - budgetKop)}. Уменьшите число мест или месяцев.`,
        allocation: allocation.allocations,
        minSatisfaction: allocation.minSatisfaction,
        sroi: {
          base: sroiBase.ratio,
          p05: social.p05 / denom,
          p50: social.p50 / denom,
          p95: social.p95 / denom,
          note: 'SROI — оценочная гипотеза, а не гарантированный эффект. Партнёрские условия не подтверждены.'
        },
        pareto: pareto.slice(0, 6),
        seniorMetrics: [
          { label: 'Пожилых получателей без смартфона (офлайн через оператора)', value: Math.round(seats * 0.7) + ' из ' + seats + ' мест (гипотеза)' },
          { label: 'Сокращение повторных утомительных поездок', value: 'до ' + (seats * months) + ' визитов за счёт предварительной заявки' },
          { label: 'Защита от телефонного мошенничества', value: 'памятка у телефона + семейное кодовое слово для каждого получателя' }
        ],
        caveats: [
          'Социальная ценность и стоимость часа помощи — неподтверждённые допущения.',
          'Работодатель получает только агрегированные показатели, без документов и истории получателей.',
          'Оплата и активация мест — только после явного подтверждения в демо.'
        ],
        sources: citations(['business-care', 'social-impact-sroi']),
        requiresConfirmation: true,
        confirmLabel: 'Рассчитать пилот (демо)'
      };
    }
  };

  /* ---------- Knowledge Agent ---------- */
  const KnowledgeAgent = {
    id: 'knowledge',
    title: 'Справка Почты',
    handle(input, ctx) {
      const product = (ctx && ctx.product) || (typeof PRODUCT !== 'undefined' ? PRODUCT : root.PRODUCT);
      const query = String(input.query || '').slice(0, 500);
      const asksPrice = /(цена|стои|тариф|сколько|плат|подписк|скидк)/i.test(query);
      if (asksPrice) {
        const care = productCare(product);
        const text = [
          `«${product.retail.name}» — ${rub(product.retail.feeKop)} в месяц: ${product.retail.percent}% на совместимые отправления и упаковку, лимит ${rub(product.retail.capKop)}.`,
          `«Забота» — ${rub(care.feeKop)} в месяц: до ${care.pages} страниц и до ${care.visits} посещений в пилотном отделении.`,
          `«${product.business.name}» — ${rub(product.business.feeKop)} за команду в месяц: ${product.business.percent}%, лимит ${rub(product.business.capKop)}, до ${product.business.members} участников.`,
          'Других цен и скидок я не придумываю. Актуальные условия проверяйте на официальном сайте.'
        ].join(' ');
        return {
          agent: this.id, title: 'Тарифы из проверенного справочника', text,
          sources: citations(['subscription-comfort', 'subscription-care', 'pause-cancel']), followUps: ['Сравнить выгоду', 'Показать бесплатные услуги', 'Как поставить на паузу'],
          requiresConfirmation: false
        };
      }
      const results = K ? K.retrieve(query || 'Почта России услуги', 3) : [];
      const text = results.length
        ? results.map((item, i) => `${i + 1}. ${item.entry.title}. ${item.entry.text}`).join('\n\n')
        : 'В локальной справке нет точного ответа. Проверьте официальный сайт Почты России или спросите в отделении. Я не придумываю условия.';
      return {
        agent: this.id,
        title: results.length ? 'Что известно' : 'Нужна проверка',
        text,
        sources: results.map(item => ({ id: item.entry.id, title: item.entry.title, source: item.entry.source, url: item.entry.url })),
        followUps: ['Сравнить бонусы', 'Проверить сообщение', 'Спланировать визит'],
        requiresConfirmation: false
      };
    }
  };

  /* ---------- Social Agent ---------- */
  const SocialAgent = {
    id: 'social',
    title: 'Семья, подарки и память',
    composeLetter(input) {
      const recipient = String(input.recipient || 'близкий человек').slice(0, 60);
      const sender = String(input.sender || 'Анна').slice(0, 60);
      const occasion = String(input.occasion || 'просто так').slice(0, 80);
      const tone = input.tone === 'short' ? 'short' : input.tone === 'warm' ? 'warm' : 'official';
      const variants = {
        warm: `${recipient}, здравствуйте!${occasion !== 'просто так' ? ' ' + occasion[0].toUpperCase() + occasion.slice(1) + '.' : ''} Хочу сказать, что вы очень важны для меня. Пусть каждый день приносит что-то доброе. Обнимаю, ${sender}.`,
        short: `${recipient}, ${occasion === 'просто так' ? 'добрый день' : occasion.toLowerCase()}. Мы рядом. ${sender}.`,
        official: `Уважаемый(ая) ${recipient}! Поздравляю вас${occasion !== 'просто так' ? ' с событием: ' + occasion.toLowerCase() : ''}. Желаю здоровья, тепла и добрых вестей. С уважением, ${sender}.`
      };
      return { text: variants[tone], recipient, sender, occasion, tone };
    },
    handle(input, ctx) {
      const state = ctx.state;
      const action = input.action;
      if (action === 'grant') {
        if (!input.memberId) throw new Error('Выберите участника');
        const scopes = (input.scopes || []).filter(scope => Boolean(scope));
        if (!scopes.length) throw new Error('Выберите разрешения');
        return {
          agent: this.id, title: 'Разрешение для близкого',
          summary: `Выдать «${state.family.members.find(m => m.id === input.memberId)?.name || input.memberId}»: ${scopes.join(', ')}. Разрешение можно отозвать.`,
          requiresConfirmation: true, confirmLabel: 'Выдать разрешение',
          pending: { action, memberId: input.memberId, scopes },
          caveats: ['Платёж не выполняется автоматически.', 'Получатель видит только разрешённые данные; документы и история не передаются.']
        };
      }
      if (action === 'revoke') {
        const memberId = input.memberId;
        root.FriendStore.revoke(state, memberId, input.scope);
        return { agent: this.id, title: 'Разрешение отозвано', summary: 'Доступ обновлён сразу. Это обратимое действие.', requiresConfirmation: false };
      }
      if (action === 'gift-plan') {
        const product = (ctx && ctx.product) || (typeof PRODUCT !== 'undefined' ? PRODUCT : root.PRODUCT);
        const budgetKop = safeInt(input.budgetKop, 30000);
        const plan = String(input.plan || 'Комфорт');
        const planFee = plan === 'Забота' ? productCare(product).feeKop : plan === product.business.name ? product.business.feeKop : product.retail.feeKop;
        const months = Math.max(1, Math.min(12, safeInt(input.months, 1)));
        const people = [
          { id: 'valentina', name: 'Валентина', valueKop: 3 },
          { id: 'nikolay', name: 'Николай', valueKop: 2 },
          { id: 'maria', name: 'Мария', valueKop: 2 }
        ];
        const items = people.map(person => ({ id: person.id, costKop: planFee * months, valueKop: person.valueKop }));
        let best;
        try { best = M.knapsack(items, budgetKop); } catch { best = { ids: [], valueKop: 0, costKop: 0 }; }
        const chosen = people.filter(person => best.ids.includes(person.id));
        if (!chosen.length) return { agent: this.id, title: 'Подарки на бюджет', summary: `Бюджета ${rub(budgetKop)} не хватает даже на один подарок «${plan}». Уменьшите срок или выберите другой тариф.`, requiresConfirmation: false };
        return {
          agent: this.id, title: 'Подарки на бюджет',
          summary: `По задаче о рюкзаке выбрано ${chosen.length}: ${chosen.map(p => p.name).join(', ')}. Стоимость ${rub(best.costKop)}, бюджет ${rub(budgetKop)}.`,
          gifts: chosen.map(person => ({ name: person.name, plan, months })),
          requiresConfirmation: true, confirmLabel: 'Создать подарки (демо)',
          pending: { action: 'gift-batch', gifts: chosen.map(person => ({ name: person.name, plan, months })) },
          caveats: ['Каждый получатель подтверждает подарок отдельно.', 'Реальных платежей и уведомлений нет.']
        };
      }
      if (action === 'gift') {
        const plan = String(input.plan || 'Комфорт');
        const months = Math.max(1, Math.min(12, safeInt(input.months, 1)));
        const recipient = String(input.recipient || 'Валентина').slice(0, 60);
        const codeBase = { 'Комфорт': 'KOM', 'Забота': 'ZAB', 'Дело в конверте': 'DEL' }[plan] || 'BOX';
        const code = 'PODAROK-' + codeBase + '-' + months + '-' + String(Math.abs((input.seed || 7) * 2654435761) % 100000).padStart(5, '0');
        return {
          agent: this.id, title: 'Подарочная подписка',
          summary: `«${plan}» на ${months} мес. для «${recipient}». Код ${code}. Оплата не списывается.`,
          requiresConfirmation: true, confirmLabel: 'Создать подарок (демо)',
          pending: { action, plan, months, recipient, code },
          caveats: ['Получатель должен подтвердить подарок.', 'Реальных платежей и уведомлений нет.']
        };
      }
      if (action === 'memory-add') {
        const text = String(input.text || '').trim();
        if (!text) throw new Error('Добавьте текст воспоминания');
        const entry = root.FriendStore.addMemory(state, { title: input.title, text, kind: input.kind, author: input.author });
        return { agent: this.id, title: 'Сохранено в семейный архив', summary: `«${entry.title}» · ${entry.kind}. Хранится только в этом браузере.`, requiresConfirmation: false };
      }
      if (action === 'memory-remove') {
        root.FriendStore.removeMemory(state, input.id);
        return { agent: this.id, title: 'Запись удалена', summary: 'Удаление из локального архива выполнено.', requiresConfirmation: false };
      }
      if (action === 'rhythm') {
        const recipient = String(input.recipient || 'Валентина (мама, 72 года)').slice(0, 80);
        const cadence = input.cadence === 'monthly' ? 'monthly' : 'weekly';
        const day = String(input.day || 'Воскресенье').slice(0, 40);
        const needPrint = Boolean(input.needPrint);
        const quietVisit = Boolean(input.quietVisit);
        const letter = this.composeLetter({ recipient: recipient.split(' ')[0], sender: input.sender || 'Анна', occasion: 'весточка недели', tone: 'warm' });
        const planText = `Ритм заботы для «${recipient}»: ${cadence === 'weekly' ? 'каждую неделю' : 'раз в месяц'} (${day}) — тёплая открытка${needPrint ? ', проверка нужных распечаток (до 20 стр. в «Заботе»)' : ''}${quietVisit ? ' и запись в «Спокойный час» без очереди' : ''}.`;
        return {
          agent: this.id,
          title: 'Связь поколений · регулярная весточка',
          rhythm: { recipient, cadence, day, needPrint, quietVisit, sampleLetter: letter.text },
          summary: planText,
          requiresConfirmation: true,
          confirmLabel: 'Сохранить ритм заботы (демо)',
          pending: { action: 'rhythm-save', recipient, cadence, day, needPrint, quietVisit, sampleLetter: letter.text },
          caveats: ['Никаких автосписаний: ритм заботы — это семейная памятка и черновик весточки.', 'Пожилой близкий может получать весточку и помощь через сотрудника отделения без смартфона.']
        };
      }
      if (action === 'letter') {
        const letter = this.composeLetter(input);
        return {
          agent: this.id, title: 'Черновик письма или открытки',
          letter,
          summary: letter.text,
          requiresConfirmation: true, confirmLabel: 'Сохранить в архив',
          pending: { action: 'memory-add', title: 'Письмо: ' + letter.occasion, text: letter.text, kind: 'Письмо', author: letter.sender },
          caveats: ['Текст создан локальным шаблоном, без внешней модели.', 'Проверьте обращение и факты перед отправкой.']
        };
      }
      return { agent: this.id, title: this.title, summary: 'Выберите действие: семья, подарок, письмо или архив.', requiresConfirmation: false };
    },
    commit(pending, ctx) {
      const state = ctx.state;
      if (pending.action === 'grant') return root.FriendStore.grant(state, pending.memberId, pending.scopes);
      if (pending.action === 'gift') return root.FriendStore.addGift(state, pending);
      if (pending.action === 'gift-batch') {
        (pending.gifts || []).forEach((gift, index) => {
          const base = { 'Комфорт': 'KOM', 'Забота': 'ZAB', 'Дело в конверте': 'DEL' }[gift.plan] || 'BOX';
          root.FriendStore.addGift(state, { plan: gift.plan, months: gift.months, recipient: gift.name, code: 'PODAROK-' + base + '-' + gift.months + '-' + String(10000 + index) });
        });
        return state;
      }
      if (pending.action === 'memory-add') return root.FriendStore.addMemory(state, pending);
      if (pending.action === 'rhythm-save') {
        state.rhythm = { recipient: pending.recipient, cadence: pending.cadence, day: pending.day, needPrint: pending.needPrint, quietVisit: pending.quietVisit, updatedAt: new Date().toISOString().slice(0, 10) };
        root.FriendStore.addMemory(state, { title: 'Ритм заботы · ' + pending.recipient, text: pending.sampleLetter, kind: 'Связь поколений', author: 'Семья' });
        return state;
      }
      return state;
    }
  };

  const agents = { benefit: BenefitAgent, care: CareAgent, safety: SafetyAgent, planning: PlanningAgent, finance: FinanceAgent, knowledge: KnowledgeAgent, social: SocialAgent };
  const api = { BenefitAgent, CareAgent, SafetyAgent, PlanningAgent, FinanceAgent, KnowledgeAgent, SocialAgent, agents, OFFICES, SAFETY_RULES, rub };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FriendAgents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
