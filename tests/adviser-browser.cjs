// Run against local static site; API responses are fixtures, never a paid provider.
const {chromium}=require(process.env.PP_PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.PP_CHROME_EXECUTABLE?{executablePath:process.env.PP_CHROME_EXECUTABLE}:{channel:'chrome'})});
 try{for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.goto((process.env.PP_BASE_URL||'http://127.0.0.1:8767')+'/#adviser');
  const form=page.locator('#adviser-form'),result=page.locator('#adviser-result');
  const fill=(name,value)=>form.locator(`[name="${name}"]`).fill(String(value));
  const calculate=()=>form.locator('button[type="submit"]').click();
  const purchase=()=>result.getByRole('button',{name:/Посмотреть условия/});
  for(const spend of [0,400,990]){await fill('spend',spend);await calculate();assert.equal(await purchase().count(),0);assert.match(await result.textContent(),/Результат расчёта: Без подписки/);}
  assert.match(await result.textContent(),/Вывод предварительный/);
  await fill('pages',20);await fill('covered',20);await fill('visits',2);await fill('price',10);
  await form.locator('[name="availability"]').selectOption('pilot');await calculate();
  assert.match(await result.textContent(),/Результат расчёта: Забота/);
  await purchase().click();
  assert.equal(await page.locator('#modal').evaluate(el=>el.open),true);
  assert.equal(await page.locator('#care-person').count(),1);
  await page.locator('#care-next').click();
  assert.match(await page.locator('#purchase-total').innerText(),/199/);
  assert.equal(await page.locator('[data-action="pay"]').count(),1);
  await page.locator('#close').click();
  // A pending explanation from an earlier questionnaire must never reappear.
  let release,started;
  const arrived=new Promise(resolve=>started=resolve);
  await page.route('**/api/adviser/explain',async route=>{started();await new Promise(resolve=>release=resolve);await route.fulfill({json:{mode:'ai',text:'STALE_REPLY_SENTINEL'}});});
  await result.getByRole('button',{name:'Запросить объяснение у AI'}).click();await arrived;
  await fill('price','');assert.equal(await result.textContent(),'');await calculate();
  const response=page.waitForResponse('**/api/adviser/explain');release();await response;
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.doesNotMatch(await result.textContent(),/STALE_REPLY_SENTINEL|Объяснение AI \(/);
  assert.match(await result.textContent(),/Вывод предварительный/);
  assert.equal(await purchase().count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.close();console.log(`PASS ${width}px: care purchase integration, negative/zero, unknown price, stale AI`);
 }}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
