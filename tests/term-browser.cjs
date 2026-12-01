const { chromium } = require(process.env.PP_PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PP_CHROME_EXECUTABLE });
  for (const months of [6, 12]) {
    const page = await browser.newPage();
    await page.goto(process.env.PP_BASE_URL || 'http://127.0.0.1:8768');
    await page.locator('[data-profile="Комфорт"]').first().click();
    await page.locator('#retail-term').selectOption(String(months));
    await page.locator('#payment-consent').check();
    await page.locator('[data-action="pay"]').click();
    await page.locator('#retail-operation [name="quantity"]').fill('4');
    await page.locator('#retail-operation button').click();
    await page.locator('[data-action="cancel"]').click();
    for (let remaining = months - 1; remaining >= 1; remaining--) {
      await page.locator('[data-action="next"]').click();
      const state = await page.evaluate(() => JSON.parse(localStorage.pp_v5_account));
      assert.equal(state.termRemaining, remaining);
      assert.equal(state.status, 'cancel_scheduled');
      assert.equal(state.period.creditKop, 0);
      assert.equal(await page.locator('#retail-operation').count(), 1);
    }
    await page.locator('[data-action="next"]').click();
    const state = await page.evaluate(() => JSON.parse(localStorage.pp_v5_account));
    assert.equal(state.status, 'inactive');
    assert.equal(state.lastChargeKop, 0);
    await page.close();
  }
  await browser.close();
  console.log('PASS: prepaid 6 and 12 month terms, refreshed limits and cancellation');
})().catch(error => { console.error(error); process.exit(1); });
