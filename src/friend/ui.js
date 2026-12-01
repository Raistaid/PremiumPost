/* Интерфейс «Почтовёнка»: крупные действия, голос, подтверждения, локальные данные. */
(function (root) {
  'use strict';
  const O = root.FriendOrchestrator;
  const S = root.FriendStore;
  const A = root.FriendAgents;
  const M = root.FriendMath;
  const K = root.FriendKnowledge;
  if (!O || !S || !A) { console.error('«Почтовёнок»: не загружены модули'); return; }

  const state = S.load();
  const ctx = { state, product: typeof PRODUCT !== 'undefined' ? PRODUCT : root.PRODUCT };
  let recognition = null;
  let lastSpoken = '';

  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rub = kop => (Math.round(kop) / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₽';
  const icons = { benefit: '🎁', safety: '🛡️', planning: '📅', social: '💌', care: '🤝', finance: '🏢', knowledge: '📖', letter: '✍️', gift: '🎀', family: '👪', archive: '🗂️', effect: '📈', rhythm: '🕊️' };

  function section() { return document.getElementById('friend'); }
  function answer() { return document.getElementById('friend-answer'); }
  function workspace() { return document.getElementById('friend-workspace'); }

  function ensureSection() {
    if (document.getElementById('friend')) return;
    const host = document.createElement('section');
    host.className = 'section friend';
    host.id = 'friend';
    host.setAttribute('aria-labelledby', 'friend-title');
    host.innerHTML = `
      <div class="friend-head">
        <div class="friend-title-wrap">
          <p class="overline">Почта рядом · для старших</p>
          <h1 class="friend-sr-only">Почтовёнок — почта рядом</h1>
          <h2 id="friend-title"><img class="friend-avatar" src="assets/pochtyonok.svg?v=5" alt="" width="64" height="64">Почтовёнок</h2>
          <p class="friend-lead">Помогу выбрать подписку, проверить сообщение, спланировать визит и написать близким. Без вашего подтверждения ничего не подключаю и не списываю.</p>
        </div>
        <div class="friend-a11y" role="group" aria-label="Настройки доступности и режима отделения">
          <button type="button" class="friend-a11y-btn" data-friend-toggle="large" aria-pressed="false"><span aria-hidden="true">Аа</span> Крупный текст</button>
          <button type="button" class="friend-a11y-btn" data-friend-toggle="contrast" aria-pressed="false"><span aria-hidden="true">◐</span> Контраст</button>
          <button type="button" class="friend-a11y-btn" data-friend-toggle="operatorMode" aria-pressed="false"><span aria-hidden="true">🏢</span> С оператором (без смартфона)</button>
          <button type="button" class="friend-a11y-btn" data-friend-toggle="voice" aria-pressed="true"><span aria-hidden="true">🔊</span> Озвучивать</button>
          <button type="button" class="friend-a11y-btn" data-friend-voice aria-pressed="false"><span aria-hidden="true">🎙️</span> Голосом</button>
        </div>
      </div>
      <div class="friend-grid">
        <div class="friend-actions" role="group" aria-label="Что нужно сделать">
          <div class="friend-notice" id="friend-notice" role="status" aria-live="polite"></div>
          ${quick('benefit', 'Подобрать бонусы', 'Выгода и бесплатный профиль')}
          ${quick('safety', 'Проверить сообщение', 'Защита от мошенников')}
          ${quick('planning', 'Спланировать визит', 'Спокойный час и пандус')}
          ${quick('letter', 'Написать письмо', 'Открытка близким')}
          ${quick('rhythm', 'Связь поколений', 'Весточка родителям')}
          ${quick('gift', 'Подарить подписку', 'Без реальной оплаты')}
          ${quick('family', 'Семья и доступ', 'Только с согласия')}
          ${quick('finance', 'Бизнес с заботой', 'Места для старших')}
          ${quick('archive', 'Архив памяти', 'Письма и открытки')}
          ${quick('effect', 'Социальный эффект', 'Польза для старших')}
        </div>
        <div class="friend-stage">
          <div class="friend-answer" id="friend-answer" aria-live="polite" aria-atomic="false">
            ${welcome()}
          </div>
          <div id="friend-workspace"></div>
        </div>
      </div>
      <form class="friend-ask" id="friend-ask" autocomplete="off">
        <label for="friend-ask-input">Спросить словами</label>
        <div class="friend-ask-row">
          <input id="friend-ask-input" name="q" type="text" maxlength="300" placeholder="Например: выгодна ли подписка при расходах 2 600 ₽?" aria-describedby="friend-ask-hint">
          <button class="btn" type="submit">Спросить</button>
          <button class="outline friend-mic" type="button" data-friend-voice aria-label="Сказать голосом">🎙️</button>
        </div>
        <p id="friend-ask-hint" class="small">Без контактов и документов. Голос — если браузер поддерживает.</p>
      </form>
      <p class="friend-note">Это демо. Тарифы и доступность — гипотезы. Внешняя LLM по умолчанию выключена. <a href="docs/friend-architecture.md">Как устроен «Почтовёнок»</a>.</p>
      <details class="friend-voice-settings">
        <summary>Настройки голоса</summary>
        <div class="friend-voice-row">
          <label>Русский голос<select id="friend-voice-select"><option value="">Автоматически — лучший русский</option></select></label>
          <label>Темп речи<select id="friend-voice-rate"><option value="0.85">Медленно</option><option value="0.95">Обычно</option><option value="1.05">Быстро</option></select></label>
        </div>
        <p class="small">Список зависит от браузера и системы. На iPhone/Mac обычно Milena, в Edge — Svetlana Natural, в Chrome — Google русский.</p>
      </details>`;
    const anchor = document.getElementById('adviser') || document.getElementById('plans');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(host, anchor.nextSibling);
    else document.querySelector('main')?.appendChild(host);

    const businessFeature = document.getElementById('business');
    if (businessFeature && !businessFeature.querySelector('[data-friend-biz]')) {
      const openCare = document.createElement('button');
      openCare.type = 'button';
      openCare.className = 'outline';
      openCare.dataset.friendBiz = '1';
      openCare.textContent = 'Бизнес с заботой →';
      openCare.style.marginTop = '10px';
      openCare.onclick = () => { openPanel('finance'); document.getElementById('friend')?.scrollIntoView({ behavior: 'smooth' }); };
      businessFeature.appendChild(openCare);
    }
  }

  function quick(intent, title, hint) {
    return `<button type="button" class="friend-quick" data-friend-quick="${intent}">
      <span class="friend-quick-icon" aria-hidden="true">${icons[intent] || '✉️'}</span>
      <span><b>${title}</b><small>${hint}</small></span>
    </button>`;
  }

  function cabinetBanner() {
    if (S.syncFromCabinet) S.syncFromCabinet(state);
    const active = ['active', 'pause_scheduled', 'cancel_scheduled'].includes(state.status);
    if (!active && state.status !== 'paused') {
      return `<p class="small">Статус в кабинете: <b>Без спешки (бесплатно)</b>${state.corp.paidOnMain ? ' · Корпоративная «Забота»: ' + state.corp.seats + ' мест оплачено в демо' : ''}.</p>`;
    }
    const statusLabel = state.status === 'paused' ? 'На паузе' : state.status === 'pause_scheduled' ? 'Пауза со следующего месяца' : state.status === 'cancel_scheduled' ? 'Отмена со следующего месяца' : 'Активна';
    const extra = state.plan === 'Забота'
      ? ` · заявок в этом месяце: ${state.cabinetCareVisits || 0}, страниц: ${state.cabinetCarePages || 0}`
      : state.cabinetCreditKop ? ` · применено скидок: ${rub(state.cabinetCreditKop)}` : '';
    return `<p class="small">Синхронизировано с кабинетом: тариф <b>«${esc(state.plan)}» (${statusLabel})</b>${extra}.</p>`;
  }

  function welcome() {
    return `<div class="friend-welcome">
      <b>Здравствуйте, ${esc(state.profile.displayName)}!</b>
      <p>Нажмите большую кнопку или скажите словами. Объясню простыми фразами.</p>
      ${cabinetBanner()}
      <div class="friend-badges"><span>Работает без смартфона</span><span>Ничего без подтверждения</span><span>Данные только в браузере</span></div>
    </div>`;
  }

  function renderNotice() {
    const host = document.getElementById('friend-notice');
    if (!host) return;
    if (S.syncFromCabinet) S.syncFromCabinet(state);
    const threshold = PRODUCT.retail.feeKop / (PRODUCT.retail.percent / 100);
    const spend = Number(state.profile.spendKop) || 0;
    const active = ['active', 'pause_scheduled', 'cancel_scheduled'].includes(state.status);
    const low = spend < threshold;
    let text, action, href;
    if (active && state.plan === 'Забота') {
      text = 'Если услугами «Заботы» не пользуетесь, честно советую паузу: платить за неиспользованный пакет невыгодно.';
      action = 'Открыть кабинет';
      href = 'index.html?view=account';
    } else if (active && low) {
      text = `Вы мало отправляли: ${rub(spend)} за месяц — меньше порога ${rub(threshold)}. Подписка не окупается. Честно советую поставить её на паузу или отменить — так вы не переплатите.`;
      action = 'Открыть кабинет';
      href = 'index.html?view=account';
    } else if (active) {
      text = `У вас ${rub(spend)} отправлений за месяц — подписка окупается. Но если расходы упадут ниже ${rub(threshold)}, я сам предложу паузу.`;
      action = 'Проверить мои расходы';
    } else {
      text = `Если в месяц у вас меньше ${rub(threshold)} на отправления, подписка не окупится — лучше остаться на бесплатном профиле. Скажу об этом прямо, без уговоров.`;
      action = 'Проверить мои расходы';
    }
    host.innerHTML = `<span class="friend-notice-icon" aria-hidden="true">🔔</span><div><b>Почтовёнок подсказывает</b><p>${esc(text)}</p><button class="textbtn" type="button">${esc(action)} →</button></div>`;
    host.querySelector('button').onclick = () => {
      if (href) location.href = href;
      else openBenefit();
    };
  }

  function applySettings() {
    const host = section();
    if (!host) return;
    host.classList.toggle('friend-large', Boolean(state.settings.large) || Boolean(state.settings.operatorMode));
    host.classList.toggle('friend-contrast', Boolean(state.settings.contrast));
    host.classList.toggle('friend-operator', Boolean(state.settings.operatorMode));
    host.querySelectorAll('[data-friend-toggle]').forEach(button => {
      const key = button.dataset.friendToggle;
      const on = Boolean(state.settings[key]);
      button.setAttribute('aria-pressed', String(on));
    });
  }

  function save() { S.save(state); }

  let russianVoices = [];
  function loadRussianVoices() {
    if (!('speechSynthesis' in root)) return;
    russianVoices = root.speechSynthesis.getVoices()
      .filter(voice => /^ru([-_]|$)/i.test(voice.lang || ''))
      .sort((a, b) => voiceScore(b) - voiceScore(a));
    populateVoiceSelect();
  }
  function voiceScore(voice) {
    const name = (voice.name || '').toLowerCase();
    let score = 0;
    if (/natural|neural|online/.test(name)) score += 100;
    if (/milena/.test(name)) score += 70;
    if (/svetlana|dariya|irina/.test(name)) score += 55;
    if (/google/.test(name)) score += 45;
    if (/pavel|dmitry|yuri|katya|elena/.test(name)) score += 25;
    if (voice.localService === false) score += 12;
    if (/compact|eloquence|robot/.test(name)) score -= 80;
    return score;
  }
  function bestRussianVoice() {
    const saved = state.settings.voiceName;
    const exact = russianVoices.find(voice => voice.name === saved);
    return exact || russianVoices[0] || null;
  }
  function populateVoiceSelect() {
    const select = section() && section().querySelector('#friend-voice-select');
    if (!select) return;
    const current = state.settings.voiceName || '';
    select.innerHTML = '<option value="">Автоматически — лучший русский</option>' +
      russianVoices.map(voice => `<option value="${esc(voice.name)}">${esc(voice.name)}${voice.localService === false ? ' · онлайн' : ''}</option>`).join('');
    select.value = russianVoices.some(voice => voice.name === current) ? current : '';
  }
  function initVoiceSettings() {
    if (!('speechSynthesis' in root)) return;
    loadRussianVoices();
    if (typeof root.speechSynthesis.addEventListener === 'function') {
      root.speechSynthesis.addEventListener('voiceschanged', loadRussianVoices);
    }
    const select = section() && section().querySelector('#friend-voice-select');
    const rate = section() && section().querySelector('#friend-voice-rate');
    if (rate) { rate.value = String(state.settings.rate || 0.95); rate.onchange = () => { state.settings.rate = Number(rate.value) || 0.95; save(); speak('Здравствуйте! Так звучит выбранный темп речи.'); }; }
    if (select) select.onchange = () => { state.settings.voiceName = select.value; save(); speak('Здравствуйте! Так звучит выбранный голос.'); };
  }

  function speak(text) {
    if (!state.settings.voice || !('speechSynthesis' in root)) return;
    const clean = String(text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 900);
    if (!clean || clean === lastSpoken) return;
    lastSpoken = clean;
    try {
      root.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = 'ru-RU';
      utterance.rate = Number(state.settings.rate) || 0.95;
      utterance.pitch = 1.02;
      const voice = bestRussianVoice();
      if (voice) utterance.voice = voice;
      root.speechSynthesis.speak(utterance);
    } catch { /* озвучивание необязательно */ }
  }

  function downloadPaperMemo(title, bodyText) {
    const code = (state.safety && state.safety.codeword) || 'Сосновый бор';
    const text = [
      '======================================================',
      'ПОЧТА ПРЕМИУМ · ПАМЯТКА КРУПНЫМ ШРИФТОМ (18 PT)',
      'Режим: ' + (state.settings.operatorMode ? 'Выдано сотрудником отделения (без смартфона)' : 'Памятка для дома и близких'),
      '======================================================',
      '',
      'РАЗДЕЛ: ' + title,
      '',
      bodyText.replace(/\s+/g, ' ').trim(),
      '',
      '------------------------------------------------------',
      'ПАМЯТКА БЕЗОПАСНОСТИ У ДОМАШНЕГО ТЕЛЕФОНА:',
      '1. Сотрудники Почты, Соцфонда, поликлиники и банка НИКОГДА не просят код из СМС.',
      '2. Перерасчёт пенсии и замена полиса ОМС НЕ делаются по телефону.',
      '3. Если звонят «родственник попал в беду» — положите трубку и сами перезвоните близкому.',
      '4. Ваше семейное кодовое слово для проверки звонка: «' + code + '».',
      '======================================================'
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Памятка-пенсионеру-крупный-шрифт.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function answerCard(title, body, tone) {
    const opBanner = state.settings.operatorMode
      ? `<div class="friend-operator-banner" style="margin:0 0 12px;padding:10px 14px;border-radius:10px;background:#e3f2e3;color:#1b4b24;font-weight:700">🏢 Режим оператора: зачитайте вслух и выдайте памятку 18 pt</div>`
      : '';
    answer().innerHTML = `<article class="friend-card${tone ? ' is-' + tone : ''}">
      ${opBanner}
      <div class="friend-card-head" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <h3>${esc(title)}</h3>
        <button type="button" class="outline" data-friend-print-memo style="min-height:42px;padding:6px 12px;font-size:14px">🖨️ Памятка 18 pt</button>
      </div>
      <div class="friend-card-body">${body}</div>
    </article>`;
    const memoBtn = answer().querySelector('[data-friend-print-memo]');
    if (memoBtn) memoBtn.onclick = () => downloadPaperMemo(title, answer().querySelector('.friend-card-body')?.innerText || '');
    speak(title + '. ' + answer().textContent);
  }

  function sources(list) {
    if (!Array.isArray(list) || !list.length) return '';
    return `<div class="friend-sources"><b>Источники</b><ul>${list.map(item => `<li>${item.url ? `<a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.title)}</a>` : esc(item.title)} <small>${esc(item.source || 'демо-выдержка')}</small></li>`).join('')}</ul><p class="small">Демо-выдержки. Проверяйте на официальном сайте.</p></div>`;
  }

  function caveats(list) {
    if (!Array.isArray(list) || !list.length) return '';
    return `<ul class="friend-caveats">${list.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`;
  }

  function pendingBlock(result) {
    const pending = S.getPending(state);
    if (!pending || !result || !result.pending) return '';
    return `<div class="friend-confirm" role="group" aria-label="Подтверждение действия">
      <b>Нужно ваше подтверждение</b>
      <p>${esc(pending.summary || result.confirmLabel || 'Подтвердить действие?')}</p>
      <div class="friend-confirm-actions">
        <button class="btn" type="button" data-friend-confirm>${esc(result.confirmLabel || 'Подтвердить')}</button>
        <button class="outline" type="button" data-friend-cancel>Отменить</button>
      </div>
      <p class="small">Без нажатия кнопки ничего не изменится: подписка не подключится, деньги не спишутся, доступ не передастся.</p>
    </div>`;
  }

  function renderResult(intent, result) {
    const card = { benefit: renderBenefit, safety: renderSafety, planning: renderPlanning, finance: renderFinance, care: renderCare, knowledge: renderKnowledge, social: renderSocial }[intent] || renderKnowledge;
    const body = card(result) + pendingBlock(result);
    answerCard(result.title || 'Почтовёнок', body, result.risk || (result.recommendation && result.recommendation.type));
    bindAnswerActions(intent, result);
  }

  function renderBenefit(r) {
    const signed = value => value === null ? 'неизвестно' : (value > 0 ? '+' : value < 0 ? '−' : '') + rub(Math.abs(value));
    const rows = r.rows.map(row => `<tr class="${r.best === row.id ? 'is-best' : ''}"><td>${esc(row.name)}</td><td>${rub(row.grossKop)}</td><td>${row.feeKop ? '−' + rub(row.feeKop) : '0 ₽'}</td><td>${signed(row.netKop)}</td></tr>`).join('');
    return `<p class="friend-verdict"><b>${esc(r.recommendation.title)}</b> ${esc(r.recommendation.text)}</p>
      <div class="friend-table-wrap"><table class="friend-table"><caption>Сравнение за месяц</caption><thead><tr><th>Вариант</th><th>Польза</th><th>Плата</th><th>Итог</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="friend-explain"><b>Простыми словами</b><ul>${r.explanation.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      ${r.bundle.feasible && r.bundle.items.length ? `<p class="small">Лучший набор: ${esc(r.bundle.items.join(' + '))}.</p>` : ''}
      <div class="friend-actions-row">${r.actions.map(a => `<button type="button" class="btn" ${a.plan ? `data-friend-plan="${esc(a.plan)}"` : ''} data-friend-action="${esc(a.id)}">${esc(a.label)}</button>`).join('')}<button type="button" class="outline" data-friend-llm-explain>Пояснить ИИ (РФ-модель)</button></div>
      <div id="friend-llm-box" class="small" aria-live="polite"></div>
      ${caveats(r.caveats)}${sources(r.sources)}`;
  }

  function renderCare(r) {
    return `<p class="friend-verdict"><b>${esc(r.recommendation.title)}</b> ${esc(r.recommendation.text)}</p>
      <div class="friend-two-col"><div><b>Бесплатно всегда</b><ul>${r.freeServices.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div><b>Что делать</b><ol>${r.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div></div>
      <div class="friend-actions-row"><button type="button" class="btn" data-friend-action="open-care">Открыть демо «Заботы»</button></div>
      ${caveats(r.caveats)}${sources(r.sources)}`;
  }

  function renderSafety(r) {
    const labels = { high: 'Высокий риск', medium: 'Есть тревожные признаки', low: 'Явных признаков нет' };
    return `<p class="friend-verdict friend-risk-${r.risk}"><b>${labels[r.risk]}</b> Оценка ${r.score} из 100.</p>
      ${r.flags.length ? `<ul class="friend-flags">${r.flags.map(f => `<li><b>${esc(f.label)}</b><br>${esc(f.why)}</li>`).join('')}</ul>` : ''}
      <div class="friend-explain"><b>Что сделать</b><ol>${r.advice.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>
      <div class="friend-explain"><b>Семейное кодовое слово: «${esc((state.safety && state.safety.codeword) || 'Сосновый бор')}»</b><p class="small">Договоритесь с пожилым родственником: если кто-то звонит и просит деньги или помощь, нужно спросить это слово.</p></div>
      <div class="friend-actions-row"><button type="button" class="outline" data-friend-action="safety-quiz">Тренажёр для пенсионеров · 5 вопросов</button><button type="button" class="outline" data-friend-phone-memo>Памятка у телефона</button></div>
      ${sources(r.sources)}`;
  }

  function renderPlanning(r) {
    if (r.error) return `<p>${esc(r.error)}</p>`;
    const envBadges = [
      r.visit.accessible ? 'Пандус и поручни' : null,
      r.visit.seating ? 'Места для сидения' : null,
      r.visit.greenHour && r.visit.greenHour !== 'нет' ? 'Спокойный час: ' + r.visit.greenHour : null
    ].filter(Boolean).join(' · ');
    const checklist = Array.isArray(r.seniorChecklist) && r.seniorChecklist.length
      ? `<div class="friend-explain"><b>Чек-лист пенсионеру перед выходом из дома</b><ul>${r.seniorChecklist.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`
      : '';
    return `<div class="friend-visit"><div><span>Отделение</span><b>${esc(r.visit.office)}</b><small>${esc(r.visit.address)}</small></div><div><span>Время</span><b>${esc(r.visit.slot)}</b><small>${esc(envBadges)}</small></div></div>
      ${checklist}
      <p class="small">Альтернативы: ${r.alternatives.map(a => esc(a.office + ' · ' + a.slot)).join('; ')}.</p>
      <ol class="friend-steps">${r.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
      ${caveats(r.caveats)}${sources(r.sources)}`;
  }

  function renderFinance(r) {
    const allocation = r.allocation.map(item => `<li><span>${esc(item.id)}</span><b>${rub(item.allocKop)}</b><small>${Math.round(item.satisfaction * 100)}% потребности</small></li>`).join('');
    return `<p class="friend-verdict ${r.feasible ? '' : 'friend-risk-high'}"><b>${r.feasible ? 'Бюджет сходится' : 'Не хватает бюджета'}</b> ${esc(r.summary)}</p>
      <div class="friend-stats"><div><span>Стоимость</span><b>${rub(r.costKop)}</b></div><div><span>Бюджет</span><b>${rub(r.budgetKop)}</b></div><div><span>SROI (гипотеза)</span><b>${r.sroi.base.toFixed(2)}</b></div><div><span>Мин. покрытие</span><b>${Math.round(r.minSatisfaction * 100)}%</b></div></div>
      <b>Распределение бюджета мест</b><ul class="friend-alloc">${allocation}</ul>
      ${Array.isArray(r.seniorMetrics) ? `<div class="friend-explain"><b>Польза для старших · ориентиры пилота</b><ul>${r.seniorMetrics.map(m => `<li><b>${esc(m.label)}:</b> ${esc(m.value)}</li>`).join('')}</ul></div>` : ''}
      <p class="small">SROI: ${r.sroi.base.toFixed(2)} · диапазон ${r.sroi.p05.toFixed(2)}–${r.sroi.p95.toFixed(2)}. Коэффициент 1,8 задан для примера. Симуляция использует равномерный диапазон 1,2–2,8 от затрат; это сценарные допущения, не измеренный эффект.</p>
      ${caveats(r.caveats)}${sources(r.sources)}`;
  }

  function renderKnowledge(r) {
    return `<div class="friend-answer-text">${String(r.text || '').split('\n\n').map(par => `<p>${esc(par)}</p>`).join('')}</div>
      ${r.followUps ? `<div class="friend-actions-row">${r.followUps.map(x => `<button type="button" class="outline" data-friend-follow="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}
      ${sources(r.sources)}`;
  }

  function renderSocial(r) {
    if (r.letter) return `<div class="friend-letter"><span>Почтовая открытка · ${esc(r.letter.tone === 'warm' ? 'тёплый тон' : r.letter.tone === 'short' ? 'короткий тон' : 'официальный тон')}</span><div class="postcard-preview" style="margin:12px 0;padding:18px;background:#fcf9f0;border:1px solid #c5baa6;border-radius:12px"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><small style="font-weight:700;color:#1928dc;letter-spacing:.08em">ПОЧТА ПРЕМИУМ · ОТКРЫТКА БЛИЗКИМ</small><img src="assets/care.webp" width="56" height="56" alt="Марка" style="border-radius:8px"></div><p id="friend-card-text" style="font-size:18px;margin:12px 0">${esc(r.letter.text)}</p><small>Кому: ${esc(r.letter.recipient)} · от: ${esc(r.letter.sender)}</small></div></div><div class="friend-actions-row"><button type="button" class="btn" data-friend-download-card="${esc(r.letter.text)}">Скачать открытку SVG</button></div>${caveats(r.caveats)}`;
    if (r.rhythm) return `<p class="friend-verdict"><b>${esc(r.rhythm.recipient)}</b> · ${r.rhythm.cadence === 'weekly' ? 'еженедельная весточка' : 'ежемесячная весточка'} (${esc(r.rhythm.day)})</p><p>${esc(r.summary)}</p><div class="friend-letter"><span>Пример ближайшей весточки</span><p>${esc(r.rhythm.sampleLetter)}</p></div>${caveats(r.caveats)}`;
    if (r.gifts) return `<p>${esc(r.summary)}</p><ul>${r.gifts.map(gift => `<li><b>${esc(gift.name)}</b> · ${esc(gift.plan)} · ${gift.months} мес.</li>`).join('')}</ul>${caveats(r.caveats)}`;
    const actionHtml = Array.isArray(r.actions) && r.actions.length
      ? `<div class="friend-actions-row">${r.actions.map(action => `<button type="button" class="btn" data-friend-action="${esc(action.id)}">${esc(action.label)}</button>`).join('')}</div>`
      : '';
    return `<p>${esc(r.summary || '')}</p>${actionHtml}${caveats(r.caveats)}`;
  }

  function downloadPostcardSvg(text) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520"><rect width="900" height="520" fill="#fcf9f0"/><rect x="32" y="32" width="836" height="456" rx="14" fill="none" stroke="#1928dc" stroke-width="3"/><text x="68" y="105" fill="#1928dc" font-size="22" font-family="sans-serif" font-weight="bold">ПОЧТА ПРЕМИУМ · ПОЧТОВЁНОК</text><foreignObject x="68" y="145" width="760" height="260"><div xmlns="http://www.w3.org/1999/xhtml" style="font:26px/1.45 sans-serif;color:#1d2430">${esc(text)}</div></foreignObject><text x="68" y="445" fill="#4d5564" font-size="16" font-family="sans-serif">Почта рядом · бесплатная электронная открытка</text></svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Открытка-Почтовёнок.svg';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function bindAnswerActions(intent, result) {
    answer().querySelectorAll('[data-friend-download-card]').forEach(button => {
      button.onclick = () => downloadPostcardSvg(button.dataset.friendDownloadCard);
    });
    answer().querySelectorAll('[data-friend-llm-explain]').forEach(button => {
      button.onclick = async () => {
        const box = answer().querySelector('#friend-llm-box');
        if (!box) return;
        button.disabled = true;
        box.textContent = 'Проверяем шлюз РФ-модели (проверенный расчёт в копейках без персональных данных)…';
        const p = state.profile;
        const payload = {
          spendKop: p.spendKop,
          pages: p.pages,
          coveredPages: Math.min(20, p.pages),
          visits: p.visits,
          priceKop: p.priceKop,
          availability: ['pilot', 'unavailable', 'unknown'].includes(p.availability) ? p.availability : 'unknown'
        };
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 9000);
          const resp = await fetch('/api/friend/explain', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: ctrl.signal
          });
          clearTimeout(timer);
          if (!resp.ok) throw new Error('status');
          const data = await resp.json();
          box.textContent = (data.mode === 'ai' ? `Объяснение ИИ (${data.provider || 'РФ-модель'}): ` : `Локальный режим (${data.provider || 'без внешнего API'}): `) + data.text;
        } catch {
          box.textContent = 'Локальный режим (серверный шлюз не запущен): все суммы выше уже посчитаны математическим ядром. Для подключения GigaChat, YandexGPT, Qwen, DeepSeek или локальной модели запустите scripts/adviser_server.py.';
        } finally {
          button.disabled = false;
        }
      };
    });
    answer().querySelectorAll('[data-friend-action="open-account"]').forEach(button => {
      button.onclick = () => {
        const target = document.querySelector('[data-open="account"]');
        if (target) target.click(); else location.href = 'index.html?view=account';
      };
    });
    answer().querySelectorAll('[data-friend-plan]').forEach(button => {
      button.onclick = () => {
        const plan = button.dataset.friendPlan;
        const target = document.querySelector('.plan-button[data-profile="' + plan + '"]') || document.querySelector('.plan-button[data-open="business"]');
        if (target) { target.click(); } else { location.href = 'index.html#plans'; }
      };
    });
    answer().querySelectorAll('[data-friend-action="open-free"]').forEach(button => {
      button.onclick = () => { location.href = 'index.html#plans'; };
    });
    answer().querySelectorAll('[data-friend-action="open-care"]').forEach(button => {
      button.onclick = () => { location.href = 'index.html#plans'; };
    });
    answer().querySelectorAll('[data-friend-action="open-archive"]').forEach(button => {
      button.onclick = () => openArchive();
    });
    answer().querySelectorAll('[data-friend-action="safety-quiz"]').forEach(button => { button.onclick = openQuiz; });
    answer().querySelectorAll('[data-friend-phone-memo]').forEach(button => {
      button.onclick = () => downloadPaperMemo('Памятка у домашнего телефона', 'Никому не называйте код из СМС. Семейное кодовое слово: ' + ((state.safety && state.safety.codeword) || 'Сосновый бор'));
    });
    answer().querySelectorAll('[data-friend-confirm]').forEach(button => {
      button.onclick = () => {
        const done = O.confirm(ctx);
        answerCard(done.title, `<p>${esc(done.text)}</p>`, 'ok');
        renderWorkspace(null);
        applySettings();
      };
    });
    answer().querySelectorAll('[data-friend-cancel]').forEach(button => {
      button.onclick = () => {
        const done = O.cancel(ctx);
        answerCard(done.title, `<p>${esc(done.text)}</p>`);
      };
    });
    answer().querySelectorAll('[data-friend-follow]').forEach(button => {
      button.onclick = () => runText(button.dataset.friendFollow);
    });
  }

  function run(intent, payload) {
    if (S.syncFromCabinet) S.syncFromCabinet(state);
    try {
      const result = O.route(intent, payload, ctx);
      renderResult(intent, result);
      save();
      renderNotice();
    } catch (error) {
      answerCard('Почтовёнок не смог', `<p>${esc(error.message || error)}</p><p class="small">Проверьте числа и попробуйте ещё раз.</p>`, 'high');
    }
  }

  function runText(text) {
    if (S.syncFromCabinet) S.syncFromCabinet(state);
    const value = String(text || '').trim();
    if (!value) return;
    try {
      const { intent, result } = O.handleText(value, ctx);
      renderResult(intent, result);
      save();
      renderNotice();
    } catch (error) {
      answerCard('Почтовёнок не смог', `<p>${esc(error.message || error)}</p>`, 'high');
    }
  }

  /* ---------- Рабочие панели ---------- */
  function renderWorkspace(html) {
    workspace().innerHTML = html || '';
    if (!html) return;
    const first = workspace().querySelector('input, select, textarea, button');
    if (first) first.focus({ preventScroll: true });
    workspace().scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function panel(title, body, note) {
    return `<section class="friend-panel" aria-labelledby="friend-panel-title"><div class="friend-panel-head"><h3 id="friend-panel-title">${esc(title)}</h3><button type="button" class="outline" data-friend-close>Закрыть</button></div>${body}${note ? `<p class="small">${note}</p>` : ''}</section>`;
  }

  function openBenefit() {
    const p = state.profile;
    renderWorkspace(panel('Подобрать бонусы', `<form id="friend-benefit-form" class="friend-form">
      <label>Отправления и упаковка, ₽ в месяц<input name="spend" type="number" min="0" step="0.01" value="${p.spendKop / 100}" required></label>
      <label>Страниц печати или сканирования<input name="pages" type="number" min="0" step="1" value="${p.pages}" required></label>
      <label>Сколько раз прийти в отделение<input name="visits" type="number" min="0" step="1" value="${p.visits}" required></label>
      <label>Цена одной страницы в отделении, ₽<input name="price" type="number" min="0" step="0.01" value="${p.priceKop === null ? '' : p.priceKop / 100}"></label>
      <label>Заказы Wildberries в ПВЗ, ₽ в месяц<input name="wb" type="number" min="0" step="0.01" value="${(p.wbSpendKop || 0) / 100}"></label>
      <label>Сколько готовы платить за подписки, ₽<input name="budget" type="number" min="0" step="0.01" value="${p.budgetKop / 100}" required></label>
      <label>Есть ли «Забота» в вашем отделении<select name="availability"><option value="pilot" ${p.availability === 'pilot' ? 'selected' : ''}>Сосновое — пилот</option><option value="unavailable" ${p.availability === 'unavailable' ? 'selected' : ''}>Недоступно</option><option value="unknown" ${p.availability === 'unknown' ? 'selected' : ''}>Не знаю</option></select></label>
      <button class="btn" type="submit">Показать, что выгоднее</button>
    </form>`, 'Суммы считает локальное математическое ядро. Ничего не подключается автоматически.'));
    const form = workspace().querySelector('#friend-benefit-form');
    form.onsubmit = event => {
      event.preventDefault();
      const d = new FormData(form);
      state.profile = {
        ...state.profile,
        spendKop: Math.round(Number(d.get('spend')) * 100),
        pages: Number(d.get('pages')),
        visits: Number(d.get('visits')),
        priceKop: d.get('price') === '' ? null : Math.round(Number(d.get('price')) * 100),
        wbSpendKop: Math.round(Number(d.get('wb')) * 100),
        budgetKop: Math.round(Number(d.get('budget')) * 100),
        availability: d.get('availability')
      };
      save();
      run('benefit', {
        spendKop: state.profile.spendKop, pages: state.profile.pages, visits: state.profile.visits,
        priceKop: state.profile.priceKop, availability: state.profile.availability,
        wbSpendKop: state.profile.wbSpendKop, budgetKop: state.profile.budgetKop
      });
    };
  }

  function openSafety() {
    const cw = (state.safety && state.safety.codeword) || 'Сосновый бор';
    renderWorkspace(panel('Защита пенсионера от мошенников', `<div class="friend-actions-row">
      <button type="button" class="outline" data-scam-preset="Вам положен перерасчёт пенсии и социальная надбавка. Срочно назовите код из СМС для записи в Соцфонд.">Пример: «Перерасчёт пенсии»</button>
      <button type="button" class="outline" data-scam-preset="Истекает срок действия вашего полиса ОМС и проверка счётчика воды. Продиктуйте код из СМС.">Пример: «Полис ОМС / счётчик»</button>
      <button type="button" class="outline" data-scam-preset="Бабушка, я попал в беду в ДТП, срочно нужны деньги курьеру, никому не звони!">Пример: «Родственник в беде»</button>
    </div>
    <form id="friend-safety-form" class="friend-form">
      <label>Текст СМС или слова звонящего<textarea name="text" rows="4" maxlength="1000" placeholder="Например: «Вам положен перерасчёт пенсии, назовите код из СМС…»" required></textarea></label>
      <label>Семейное кодовое слово<select name="codeword"><option>Сосновый бор</option><option ${cw === 'Синий конверт' ? 'selected' : ''}>Синий конверт</option></select></label>
      <button class="btn" type="submit">Проверить сообщение</button>
    </form>`, 'Бесплатно. Текст и слово остаются в браузере.'));
    workspace().querySelectorAll('[data-scam-preset]').forEach(btn => {
      btn.onclick = () => {
        const ta = workspace().querySelector('#friend-safety-form textarea');
        if (ta) ta.value = btn.dataset.scamPreset;
      };
    });
    workspace().querySelector('#friend-safety-form').onsubmit = event => {
      event.preventDefault();
      const d = new FormData(event.target);
      state.safety.codeword = String(d.get('codeword') || 'Сосновый бор').trim().slice(0, 40) || 'Сосновый бор';
      save();
      run('safety', { text: d.get('text') });
    };
  }

  function openQuiz() {
    const quiz = A.SafetyAgent.quiz();
    let index = 0, correct = 0;
    const render = () => {
      if (index >= quiz.length) {
        answerCard('Урок пройден', `<p>Правильных ответов: <b>${correct} из ${quiz.length}</b>.</p><p>Главное: коды из СМС, пароли Госуслуг и данные карты не сообщают никому. Ссылки из неожиданных сообщений не открывают.</p><button class="btn" type="button" data-friend-quick="safety">Проверить ещё сообщение</button>`, 'ok');
        state.safety.lessons += 1; save();
        return;
      }
      const item = quiz[index];
      answer().innerHTML = `<article class="friend-card"><div class="friend-card-head"><h3>Урок безопасности · ${index + 1} из ${quiz.length}</h3></div><div class="friend-card-body"><p>${esc(item.q)}</p><div class="friend-actions-row">${item.a.map((text, i) => `<button type="button" class="outline" data-quiz-answer="${i}">${esc(text)}</button>`).join('')}</div><p class="small" id="quiz-note" role="status"></p></div></article>`;
      answer().querySelectorAll('[data-quiz-answer]').forEach(button => {
        button.onclick = () => {
          const chosen = Number(button.dataset.quizAnswer);
          if (chosen === item.correct) { correct += 1; answer().querySelector('#quiz-note').textContent = 'Верно. Так и нужно действовать.'; }
          else answer().querySelector('#quiz-note').textContent = 'Это опасный вариант. Правильный ответ: ' + item.a[item.correct] + '.';
          answer().querySelectorAll('[data-quiz-answer]').forEach(b => { b.disabled = true; });
          const next = document.createElement('button');
          next.className = 'btn'; next.type = 'button'; next.textContent = index + 1 >= quiz.length ? 'Завершить' : 'Дальше';
          next.onclick = () => { index += 1; render(); };
          answer().querySelector('#quiz-note').after(next);
        };
      });
    };
    render();
  }

  function openPlanning() {
    renderWorkspace(panel('Спланировать визит · Спокойный час', `<form id="friend-plan-form" class="friend-form">
      <label>Зачем идёте<select name="reason"><option>Печать и отправка</option><option>Получить посылку</option><option>Помочь пожилому близкому</option><option>Оформить через оператора без смартфона</option></select></label>
      <label>Сколько человек<input name="people" type="number" min="1" max="10" step="1" value="1"></label>
      <label>Удобное время<select name="preferred"><option value="morning">Утро · Спокойный час для старших (10:00–12:00)</option><option value="evening">Вечер</option></select></label>
      <label class="friend-check"><input name="senior" type="checkbox" checked> Я пенсионер или иду с пожилым родственником</label>
      <label class="friend-check"><input name="quiet" type="checkbox" checked> Рекомендовать спокойное время визита</label>
      <label class="friend-check"><input name="accessible" type="checkbox" checked> Нужен пандус и поручни</label>
      <button class="btn" type="submit">Подобрать отделение</button>
    </form>`, 'Это демонстрация. Реальная очередь не резервируется.'));
    workspace().querySelector('#friend-plan-form').onsubmit = event => {
      event.preventDefault();
      const d = new FormData(event.target);
      run('planning', {
        reason: d.get('reason'),
        people: Number(d.get('people')),
        preferred: d.get('preferred'),
        senior: d.get('senior') === 'on',
        quiet: d.get('quiet') === 'on',
        accessible: d.get('accessible') === 'on'
      });
    };
  }

  function openLetter() {
    renderWorkspace(panel('Письмо или открытка', `<form id="friend-letter-form" class="friend-form">
      <label>Кому (синтетическое имя)<select name="recipient"><option>Анна</option><option>Анна и внуки</option><option>Мария</option></select></label>
      <label>Повод<select name="occasion"><option>День матери</option><option>День рождения</option></select></label>
      <label>Тон<select name="tone"><option value="warm">Тёплый</option><option value="short">Короткий</option><option value="official">Официальный</option></select></label>
      <label>От кого<select name="sender"><option>Галина Николаевна</option><option>Анна</option></select></label>
      <button class="btn" type="submit">Создать черновик</button>
    </form>`, 'Текст создаётся локальным шаблоном. Перед отправкой проверьте обращение.'));
    workspace().querySelector('#friend-letter-form').onsubmit = event => {
      event.preventDefault();
      const d = new FormData(event.target);
      run('social', { action: 'letter', recipient: d.get('recipient'), occasion: d.get('occasion'), tone: d.get('tone'), sender: d.get('sender') });
    };
  }

  function openGift() {
    renderWorkspace(panel('Подарочная подписка', `<form id="friend-gift-form" class="friend-form">
      <label>Тариф<select name="plan"><option>Комфорт</option><option>Забота</option><option>Дело в конверте</option></select></label>
      <label>Срок<select name="months"><option value="1">1 месяц</option><option value="6">6 месяцев</option><option value="12">12 месяцев</option></select></label>
      <label>Кому (синтетическое имя)<select name="recipient"><option>Анна</option><option>Анна и внуки</option><option>Мария</option></select></label>
      <label>Бюджет для подбора набора, ₽<input name="budget" type="number" min="0" step="0.01" value="300"></label>
      <button class="btn" type="submit">Подготовить один подарок</button>
      <button class="outline" type="button" id="friend-gift-budget">Подобрать набор на бюджет</button>
    </form>`, 'Код и подарок создаются только после подтверждения. Реальная оплата не выполняется.'));
    workspace().querySelector('#friend-gift-form').onsubmit = event => {
      event.preventDefault();
      const d = new FormData(event.target);
      run('social', { action: 'gift', plan: d.get('plan'), months: Number(d.get('months')), recipient: d.get('recipient'), seed: Date.now() % 997 });
    };
    workspace().querySelector('#friend-gift-budget').onclick = () => {
      const d = new FormData(workspace().querySelector('#friend-gift-form'));
      run('social', { action: 'gift-plan', plan: d.get('plan'), months: Number(d.get('months')), budgetKop: Math.round(Number(d.get('budget')) * 100) });
    };
  }

  function openFamily() {
    const scopes = Object.values(S.SCOPES);
    const rows = state.family.members.map(member => {
      const grant = state.family.grants.find(g => g.memberId === member.id);
      return `<li><div><b>${esc(member.name)}</b><small>${esc(member.note)}</small></div>
        <div class="friend-scopes">${scopes.map(scope => `<label class="friend-check ${grant && grant.scopes.includes(scope.id) ? 'is-on' : ''}"><input type="checkbox" data-member="${esc(member.id)}" data-scope="${esc(scope.id)}" ${grant && grant.scopes.includes(scope.id) ? 'checked' : ''}> ${esc(scope.label)}${scope.sensitive ? ' · чувствительное' : ''}</label>`).join('')}</div>
        <button type="button" class="outline" data-family-save="${esc(member.id)}">Сохранить доступ</button></li>`;
    }).join('');
    const audit = state.family.audit.length ? `<details class="friend-audit"><summary>Журнал действий · ${state.family.audit.length}</summary><ul>${state.family.audit.map(item => `<li>${esc(item.at.slice(0, 16).replace('T', ' '))} · ${esc(item.action)} · ${esc(item.details)}</li>`).join('')}</ul></details>` : '';
    renderWorkspace(panel('Семья и доступ', `<p>Разрешения ограниченные и отзывные. По умолчанию близкий не видит документы и историю. Платёж не выполняется без отдельного подтверждения.</p><ul class="friend-family">${rows}</ul>${audit}`, 'Это демонстрация ролей в одном браузере, а не защищённая авторизация.'));
    workspace().querySelectorAll('[data-family-save]').forEach(button => {
      button.onclick = () => {
        const memberId = button.dataset.familySave;
        const checked = [...workspace().querySelectorAll(`input[data-member="${memberId}"]:checked`)].map(input => input.dataset.scope);
        if (!checked.length) { O.route('social', { action: 'revoke', memberId }, ctx); openFamily(); return; }
        run('social', { action: 'grant', memberId, scopes: checked, allowPay: false });
      };
    });
  }
  function renderFamilyAfter() {
    const pending = S.getPending(state);
    if (pending) { answerCard('Подтвердите доступ', `<p>${esc(pending.summary)}</p>`, 'ok'); }
  }

  function openArchive() {
    const items = state.archive.length ? state.archive.map(item => `<li><article><div><span>${esc(item.kind)} · ${esc(item.date)}</span><b>${esc(item.title)}</b><p>${esc(item.text)}</p><small>${esc(item.author)}</small></div><button type="button" class="outline" data-memory-delete="${esc(item.id)}">Удалить</button></article></li>`).join('') : '<li><p>Пока пусто. Добавьте первое воспоминание.</p></li>';
    renderWorkspace(panel('Семейный архив воспоминаний', `<ul class="friend-archive">${items}</ul><form id="friend-memory-form" class="friend-form"><label>Заголовок<select name="title"><option>Открытка от мамы</option><option>Семейный праздник</option></select></label><label>Тип<select name="kind"><option>Письмо</option><option>Открытка</option><option>Визит</option><option>Фотография</option></select></label><label>Текст<select name="text"><option>Получили открытку и прочитали её всей семьёй.</option><option>Отправили внукам поздравление.</option></select></label><button class="btn" type="submit">Добавить в архив</button></form>`, 'Архив хранится локально в браузере. Реальные документы и фотографии не загружаются.'));
    workspace().querySelector('#friend-memory-form').onsubmit = event => {
      event.preventDefault();
      const d = new FormData(event.target);
      run('social', { action: 'memory-add', title: d.get('title'), kind: d.get('kind'), text: d.get('text'), author: 'Галина Николаевна' });
      setTimeout(openArchive, 0);
    };
    workspace().querySelectorAll('[data-memory-delete]').forEach(button => {
      button.onclick = () => {
        if (!root.confirm('Удалить эту запись из локального архива?')) return;
        run('social', { action: 'memory-remove', id: button.dataset.memoryDelete });
        openArchive();
      };
    });
  }

  function openFinance() {
    const c = state.corp;
    renderWorkspace(panel('Бизнес с заботой', `<p>Организация оплачивает социальные подписки для родителей сотрудников или подопечных фонда. Получатель даёт согласие; работодатель видит только агрегированные показатели.</p>
      <form id="friend-corp-form" class="friend-form">
        <label>Мест<input name="seats" type="number" min="1" max="100" step="1" value="${c.seats}"></label>
        <label>Месяцев<input name="months" type="number" min="1" max="12" step="1" value="${c.months}"></label>
        <label>Бюджет, ₽<input name="budget" type="number" min="0" step="0.01" value="${c.budgetKop / 100}"></label>
        <button class="btn" type="submit">Рассчитать места и SROI</button>
      </form>
      <div class="friend-effect">
        <h4>Калькулятор социального эффекта</h4>
        <p class="small">SROI — отношение оценочной социальной ценности к затратам. Это гипотеза, не гарантия.</p>
        <label>Социальная ценность, ₽<input id="friend-sroi-value" type="number" min="0" step="0.01" value="36000"></label>
        <label>Затраты, ₽<input id="friend-sroi-cost" type="number" min="0" step="0.01" value="20000"></label>
        <button type="button" class="outline" id="friend-sroi-run">Посчитать SROI</button>
        <div id="friend-sroi-result" aria-live="polite"></div>
      </div>`, 'Корпоративный сценарий — демо. Партнёрские условия и стоимость часа помощи не подтверждены.'));
    workspace().querySelector('#friend-corp-form').onsubmit = event => {
      event.preventDefault();
      const d = new FormData(event.target);
      state.corp.seats = Number(d.get('seats')); state.corp.months = Number(d.get('months')); state.corp.budgetKop = Math.round(Number(d.get('budget')) * 100); save();
      run('finance', { seats: state.corp.seats, months: state.corp.months, budgetKop: state.corp.budgetKop, groups: state.corp.groups });
    };
    workspace().querySelector('#friend-sroi-run').onclick = () => {
      const value = Math.round(Number(workspace().querySelector('#friend-sroi-value').value) * 100);
      const cost = Math.round(Number(workspace().querySelector('#friend-sroi-cost').value) * 100);
      const result = M.sroi(value, cost);
      const band = M.monteCarlo(rng => Math.round(value * (0.8 + rng() * 0.4)), 300, 20261130);
      workspace().querySelector('#friend-sroi-result').innerHTML = `<p><b>${result.ratio === null ? 'не определено' : result.ratio.toFixed(2)}</b> · диапазон ${(band.p05 / Math.max(1, cost)).toFixed(2)}–${(band.p95 / Math.max(1, cost)).toFixed(2)}</p><p class="small">Монте-Карло: 300 сценариев, допущение ±20%. Не является обещанием эффекта.</p>`;
    };
  }

  function openRhythm() {
    const r = state.rhythm || { recipient: 'Анна и внуки (дочь и внуки)', cadence: 'weekly', day: 'Воскресенье', needPrint: true, quietVisit: true };
    renderWorkspace(panel('Связь поколений · регулярная весточка', `<p>Напоминает регулярно писать и помогать пожилым родителям, которые живут отдельно.</p>
    <form id="friend-rhythm-form" class="friend-form">
      <label>Кому (синтетический профиль близкого)<select name="recipient"><option>Анна</option><option ${r.recipient === 'Анна и внуки' ? 'selected' : ''}>Анна и внуки</option><option ${r.recipient === 'Мария' ? 'selected' : ''}>Мария</option></select></label>
      <label>Как часто писать<select name="cadence"><option value="weekly" ${r.cadence === 'weekly' ? 'selected' : ''}>Каждую неделю</option><option value="monthly" ${r.cadence === 'monthly' ? 'selected' : ''}>Раз в месяц</option></select></label>
      <label>День недели<select name="day"><option>Воскресенье</option><option>Суббота</option><option>Среда</option></select></label>
      <label class="friend-check"><input name="needPrint" type="checkbox" ${r.needPrint ? 'checked' : ''}> Проверять, нужно ли распечатать документы к врачу / в МФЦ</label>
      <label class="friend-check"><input name="quietVisit" type="checkbox" ${r.quietVisit ? 'checked' : ''}> Подбирать «Спокойный час» в отделении без смартфона</label>
      <button class="btn" type="submit">Собрать весточку</button>
    </form>`, 'Без автосписаний и без сбора реальных телефонов. Сохраняется локально после вашего подтверждения.'));
    workspace().querySelector('#friend-rhythm-form').onsubmit = event => {
      event.preventDefault();
      const d = new FormData(event.target);
      run('social', {
        action: 'rhythm',
        recipient: d.get('recipient'),
        cadence: d.get('cadence'),
        day: d.get('day'),
        needPrint: d.get('needPrint') === 'on',
        quietVisit: d.get('quietVisit') === 'on',
        sender: state.profile.displayName || 'Галина Николаевна'
      });
    };
  }

  function openEffect() { openFinance(); setTimeout(() => workspace().querySelector('#friend-sroi-run')?.focus(), 50); }

  function openPanel(kind) {
    const map = { benefit: openBenefit, safety: openSafety, planning: openPlanning, letter: openLetter, rhythm: openRhythm, gift: openGift, family: openFamily, archive: openArchive, finance: openFinance, effect: openEffect };
    (map[kind] || openBenefit)();
  }

  function bindGlobal() {
    section().addEventListener('click', event => {
      const toggle = event.target.closest('[data-friend-toggle]');
      if (toggle) {
        const key = toggle.dataset.friendToggle;
        if (key === 'large') state.settings.large = !state.settings.large;
        if (key === 'contrast') state.settings.contrast = !state.settings.contrast;
        if (key === 'operatorMode') {
          state.settings.operatorMode = !state.settings.operatorMode;
          answerCard(
            state.settings.operatorMode ? 'Включён режим сотрудника отделения (без смартфона)' : 'Включён обычный режим',
            state.settings.operatorMode
              ? '<p>Пожилой человек обратился лично или с кнопочного телефона. Введите его вопрос, зачитайте ответ вслух и нажмите <b>«Памятка 18 pt»</b>, чтобы выдать бумажную памятку на руки.</p>'
              : '<p>Вы вернулись в обычный режим самостоятельного использования.</p>',
            'ok'
          );
        }
        if (key === 'voice') { state.settings.voice = !state.settings.voice; if (!state.settings.voice && 'speechSynthesis' in root) root.speechSynthesis.cancel(); }
        save(); applySettings();
        return;
      }
      const mic = event.target.closest('[data-friend-voice]');
      if (mic) { startVoice(mic); return; }
      const quickButton = event.target.closest('[data-friend-quick]');
      if (quickButton) {
        const kind = quickButton.dataset.friendQuick;
        openPanel(kind);
        answerCard('Почтовёнок открыл «' + quickButton.querySelector('b').textContent + '»', '<p>Заполните поля и нажмите большую кнопку. Все суммы пересчитает локальное ядро.</p>');
        return;
      }
      const close = event.target.closest('[data-friend-close]');
      if (close) { renderWorkspace(null); return; }
    });

    const form = section().querySelector('#friend-ask');
    form.addEventListener('submit', event => {
      event.preventDefault();
      const input = form.querySelector('input');
      runText(input.value);
    });
  }

  function startVoice(button) {
    const Recognition = root.SpeechRecognition || root.webkitSpeechRecognition;
    if (!Recognition) {
      answerCard('Голосовой ввод недоступен', '<p>Этот браузер не поддерживает распознавание речи. Можно пользоваться крупными кнопками и клавиатурой — все функции доступны без голоса.</p><p class="small">Озвучивание ответов тоже зависит от голосов, установленных в системе.</p>');
      return;
    }
    if (recognition) { try { recognition.stop(); } catch {} recognition = null; }
    recognition = new Recognition();
    recognition.lang = 'ru-RU';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    const target = section().querySelector('#friend-ask-input');
    button.setAttribute('aria-pressed', 'true');
    answerCard('Слушаю', '<p>Скажите, что нужно: «выгодна ли подписка», «проверь сообщение», «запиши в архив».</p>');
    recognition.onresult = event => {
      const text = event.results[0][0].transcript;
      target.value = text;
      runText(text);
    };
    recognition.onerror = () => answerCard('Не расслышал', '<p>Попробуйте ещё раз или введите текст в поле ниже. Голосовой ввод можно выключить в любой момент.</p>');
    recognition.onend = () => { button.setAttribute('aria-pressed', 'false'); recognition = null; };
    try { recognition.start(); } catch { answerCard('Микрофон недоступен', '<p>Проверьте разрешение браузера или введите текст вручную.</p>'); }
  }

  function init() {
    if (!document.body.classList.contains('friend-page')) return;
    ensureSection();
    applySettings();
    bindGlobal();
    initVoiceSettings();
    renderNotice();
    // Восстановить незавершённое подтверждение.
    const pending = S.getPending(state);
    if (pending) answerCard('Есть незавершённое действие', `<p>${esc(pending.summary)}</p><p>Подтвердите или отмените его, чтобы продолжить.</p>${pendingBlock({ pending, confirmLabel: 'Подтвердить' })}`);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
