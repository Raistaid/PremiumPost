// Current captioned recording; no external AI or paid narration is invoked.
const {chromium}=require(process.env.PP_PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs');
(async()=>{
 const dir=process.env.PP_DEMO_DIR||'/tmp/pp-current-demo';fs.mkdirSync(dir,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.PP_CHROME_EXECUTABLE});
 const context=await browser.newContext({viewport:{width:1280,height:900},recordVideo:{dir,size:{width:1280,height:900}}});
 const p=await context.newPage(),errors=[],timeline=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.PP_BASE_URL||'http://127.0.0.1:8765');
 await p.evaluate(()=>{const el=document.createElement('div');el.id='demo-caption';el.style.cssText='position:fixed;bottom:0;left:0;right:0;z-index:2147483647;background:#1928dc;color:white;padding:20px 36px;font:22px/1.4 sans-serif;pointer-events:none';document.body.append(el);});
 const start=Date.now();
 async function scene(text,action){await p.locator('#demo-caption').evaluate((e,t)=>e.textContent=t,text);await action();await p.evaluate(()=>{const c=document.getElementById("demo-caption"),d=document.querySelector("dialog[open]");(d||document.body).append(c);});await p.waitForTimeout(6500);await p.screenshot({path:dir+'/scene-'+timeline.length+'.png'});timeline.push({text,end:(Date.now()-start)/1000});console.log(text);}
 const close=()=>p.locator('#close').click();
 await scene('Локальный прототип: все люди и операции вымышлены. Тарифы — гипотезы, не результаты пилота.',async()=>{});
 await scene('Советник считает по вашим числам. При нулевом использовании — без подписки; LLM не запускается.',async()=>{await p.locator('#adviser-form button').click();await p.locator('#adviser-result').scrollIntoViewIfNeeded();});
 await scene('Пример: 20 страниц × 15 ₽ − 199 ₽ = 101 ₽. Цена 15 ₽ введена для примера, не подтверждена.',async()=>{for(const [k,v] of Object.entries({pages:'20',covered:'20',visits:'2',price:'15'}))await p.locator('#adviser-form [name='+k+']').fill(v);await p.locator('#adviser-form [name=availability]').selectOption('pilot');await p.locator('#adviser-form button').click();await p.locator('#adviser-result').scrollIntoViewIfNeeded();});
 await scene('Забота: 199 ₽, 20 страниц и 2 посещения — гипотезы. Подключение через сотрудника без смартфона.',async()=>{await p.locator('[data-profile="Забота"]').first().click();await p.locator('#care-channel').selectOption('office');await p.locator('#care-notify').uncheck();await p.locator('#payment-consent').check();await p.locator('[data-action="pay"]').click();});
 await scene('Получатель создаёт заявку. Плательщик без согласия не видит историю, остатки или статусы.',async()=>{await p.locator('#care-request button').click();await p.locator('#care-role').selectOption('payer');});
 await scene('Только демонстрационная роль сотрудника подтверждает и завершает заявку. Это не серверная авторизация.',async()=>{await p.locator('#care-role').selectOption('operator');await p.locator('[data-care-state=confirmed]').click();await p.locator('[data-care-state=completed]').click();await p.locator('.care-account article').scrollIntoViewIfNeeded();});
 await scene('Получатель разрешает передачу статусов. Плательщику доступен статус, но не страницы и содержание услуги.',async()=>{await p.locator('#care-role').selectOption('recipient');await p.locator('#care-consent').check();await p.locator('#care-role').selectOption('payer');});
 await scene('Согласие можно отозвать: статусы немедленно скрываются из представления плательщика.',async()=>{await p.locator('#care-role').selectOption('recipient');await p.locator('#care-consent').uncheck();await p.locator('#care-role').selectOption('payer');});
 await scene('Работодатель или фонд оплачивает места. Активация выделяет место вымышленному получателю.',async()=>{await close();await p.locator('[data-action=care-company]').click();await p.locator('#care-org-pay').click();await p.locator('#care-org-activate').click();});
 await scene('Отдельный экран получателя: демонстрация использования оплаченного места, без документов и контактов.',async()=>{await p.locator('#care-org-recipient').click();await p.locator('#care-seat-use').click();});
 await scene('Организация видит агрегированные активации и использование. Детали услуг не передаются.',async()=>{await p.locator('#care-seat-back').click();});
 await scene('Экономика — допущения: вклад 59 ₽ до CAC и налогов; при работе 60 ₽ за посещение — минус 1 ₽.',async()=>{await close();await p.locator('[data-action=care-economics]').click();await p.waitForTimeout(2500);await p.locator('#care-eco-visit').fill('60');await p.locator('#care-eco-result').scrollIntoViewIfNeeded();});
 if(errors.length)throw Error(errors.join('\n'));
 const video=p.video();await context.close();await video.saveAs(dir+'/screen.webm');await browser.close();fs.writeFileSync(dir+'/timeline.json',JSON.stringify(timeline,null,2));console.log('Verified recording: '+timeline.length+' scenes; no page errors');
})().catch(e=>{console.error(e);process.exit(1)});
