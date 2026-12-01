// Optional QA dependency: Playwright. The website itself has no npm dependencies.
const { chromium } = require(process.env.PP_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const output = process.env.PP_QA_DIR || 'test-results';
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.PP_CHROME_EXECUTABLE ? { executablePath: process.env.PP_CHROME_EXECUTABLE } : {})
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const base = process.env.PP_BASE_URL || 'http://127.0.0.1:8765/';
  const friendUrl = new URL('friend.html', base).href;
  await page.goto(base);
  assert.equal(await page.locator('.pochtyonok-fab[href="friend.html"]').count(), 1, 'плавающий аватар Почтовёнка');
  await page.goto(friendUrl);
  await page.evaluate(() => { localStorage.removeItem('pp_friend_v1'); });
  await page.reload();

  assert.equal(await page.locator('#friend').count(), 1, 'раздел «Друг» должен быть на странице');
  assert.equal(await page.locator('header nav a[href="friend.html"]').count(), 1);

  // Доступность: крупный текст и контраст.
  await page.locator('[data-friend-toggle="large"]').click();
  assert.equal(await page.locator('#friend').evaluate(el => el.classList.contains('friend-large')), true);
  await page.locator('[data-friend-toggle="contrast"]').click();
  assert.equal(await page.locator('#friend').evaluate(el => el.classList.contains('friend-contrast')), true);

  // Бонусы: считает ядро, подписка не подключается сама.
  await page.locator('[data-friend-quick="benefit"]').click();
  await page.locator('#friend-benefit-form [name="spend"]').fill('2600');
  await page.locator('#friend-benefit-form [name="pages"]').fill('10');
  await page.locator('#friend-benefit-form [name="visits"]').fill('1');
  await page.locator('#friend-benefit-form [name="price"]').fill('10');
  await page.locator('#friend-benefit-form button[type="submit"]').click();
  assert.match(await page.locator('#friend-answer').innerText(), /Комфорт/);
  assert.match(await page.locator('#friend-answer').innerText(), /не автоматическое подключение/);

  // Безопасность.
  await page.locator('[data-friend-quick="safety"]').click();
  await page.locator('#friend-safety-form textarea').fill('Срочно перейдите по ссылке и назовите код из СМС');
  await page.locator('#friend-safety-form button[type="submit"]').click();
  assert.match(await page.locator('#friend-answer').innerText(), /Высокий риск/);

  // Семья: подтверждение обязательно, отмена ничего не меняет.
  await page.locator('[data-friend-quick="family"]').click();
  await page.locator('input[data-member="valentina"][data-scope="status"]').check();
  await page.locator('[data-family-save="valentina"]').click();
  assert.match(await page.locator('#friend-answer').innerText(), /Нужно ваше подтверждение/);
  await page.locator('[data-friend-cancel]').click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.pp_friend_v1 || '{}').gifts?.length || 0), 0);

  // Подарок: до подтверждения не создаётся.
  await page.locator('[data-friend-quick="gift"]').click();
  await page.locator('#friend-gift-form button[type="submit"]').click();
  assert.match(await page.locator('#friend-answer').innerText(), /Создать подарок/);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.pp_friend_v1 || '{}').gifts?.length || 0), 0);
  await page.locator('[data-friend-confirm]').click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.pp_friend_v1 || '{}').gifts.length), 1);

  // Архив и социальный эффект.
  await page.locator('[data-friend-quick="archive"]').click();
  await page.locator('#friend-memory-form [name="title"]').selectOption('Открытка от мамы');
  await page.locator('#friend-memory-form [name="text"]').selectOption({index: 0});
  await page.locator('#friend-memory-form button[type="submit"]').click();
  assert.match(await page.locator('#friend-answer').innerText(), /Сохранено в семейный архив/);

  await page.locator('[data-friend-quick="finance"]').click();
  await page.locator('#friend-corp-form button[type="submit"]').click();
  assert.match(await page.locator('#friend-answer').innerText(), /SROI/);
  await page.locator('[data-friend-confirm]').click();

  // Мобильная ширина без горизонтального переполнения.
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'overflow ' + width);
  }

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => document.getElementById('friend').scrollIntoView());
  await page.screenshot({ path: output + '/friend-desktop.png' });
  assert.deepEqual(errors, []);
  await browser.close();
  console.log('PASS: «Друг» — доступность, бонусы, безопасность, подтверждения, подарок, архив, SROI, четыре ширины, без JS-ошибок');
})().catch(error => { console.error(error); process.exit(1); });
