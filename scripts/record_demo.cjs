// Legacy narrated demo: superseded by record_current_demo.cjs for current care/adviser flows.
const {chromium}=require(process.env.PP_PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs');const recordingSpeed=Number(process.env.PP_RECORD_SPEED||1);const dir=process.env.PP_DEMO_DIR||'/tmp/premiumpost-demo';
(async()=>{
 const scenes=JSON.parse(fs.readFileSync(dir+'/scenes.json'));const b=await chromium.launch({headless:true,executablePath:process.env.PP_CHROME_EXECUTABLE});
 const ctx=await b.newContext({viewport:{width:1280,height:800},recordVideo:{dir,size:{width:1280,height:800}},reducedMotion:'reduce'});
 const started=Date.now(),p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(process.env.PP_BASE_URL||'http://127.0.0.1:8765/');p.setDefaultTimeout(10000);
 const pause=ms=>p.waitForTimeout(ms/recordingSpeed),close=()=>p.locator('#close').click();
 const steps=[
  async()=>{await p.evaluate(()=>scrollTo(0,0));},
  async()=>{await p.locator('#calc').scrollIntoViewIfNeeded();await pause(7500);for(let i=0;i<3;i++)await p.locator('#minus').click();await p.locator('#price').fill('400');},
  async()=>{for(let i=0;i<3;i++)await p.locator('#plus').click();await p.locator('#price').fill('650');await p.locator('#joinCalc').click();await pause(4000);await p.locator('#payment-consent').check();await p.locator('[data-action="pay"]').click();await pause(3000);await p.locator('#retail-operation [name="quantity"]').fill('4');await p.locator('#retail-operation button').click();await p.locator('#modal').evaluate(e=>e.scrollTop=0);},
  async()=>{await p.locator('[data-action="pause"]').click();await pause(3500);await p.locator('[data-action="next"]').click();await pause(2500);await p.locator('.archive-letters summary').click();},
  async()=>{await close();await p.locator('#letter').scrollIntoViewIfNeeded();await p.locator('[data-month="1"]').first().click();await pause(5000);await p.locator('[data-choice="cancel"]').click();await pause(2500);await p.locator('[data-choice="cancelled"]').click();},
  async()=>{await p.locator('[data-open="business"]').first().click();await p.locator('[data-biz="connect"]').click();await p.locator('[data-biz="member"]').click();await p.locator('#modal').evaluate(e=>e.scrollTop=0);await pause(5000);await p.locator('[data-biz="dispatch"]').click();await p.locator('#dispatch-person').selectOption('Мария');await pause(5000);await p.locator('#save-visit').click();let dl=p.waitForEvent('download');await p.locator('[data-list]').click();await dl;await pause(2500);await p.locator('#modalContent [data-open="business"]').click();await p.locator('[data-biz="invoice"]').click();dl=p.waitForEvent('download');await p.locator('[data-biz="document"]').click();await dl;await p.locator('#role').selectOption('member');},
  async()=>{await close();await p.locator('[data-open="economics"]').first().click();await p.locator('#basket-source').selectOption('anna0');await p.locator('#basket-margin').fill('0');await pause(8000);await p.locator('#basket-margin').fill('80');await pause(6500);await p.locator('#basket-fee').selectOption('alternative');await p.locator('#basket-result').scrollIntoViewIfNeeded();},
  async()=>{await close();await p.locator('.launch-proof').scrollIntoViewIfNeeded();await pause(9000);await p.locator('#waitlist').click();await p.locator('#feedback').check();await p.locator('#register').click();await pause(4000);await close();await p.locator('.jury-materials').scrollIntoViewIfNeeded();}
 ];
 steps.push(
 async()=>{await p.locator('[data-open="account"]').first().click();await p.locator('[data-action="end"]').click();await close();await p.locator('[data-profile="Забота"]').first().click();await p.locator('#care-channel').selectOption('office');await p.locator('#care-notify').check();await pause(5000);await p.locator('#payment-consent').check();await p.locator('[data-action="pay"]').click();await p.locator('#care-request button').click();await pause(4000);await p.locator('[data-care-state="confirmed"]').click();await p.locator('[data-care-state="completed"]').click();},
 async()=>{await close();await p.locator('[data-action="care-company"]').click();await p.locator('#care-org-pay').click();await p.locator('#care-org-activate').click();await pause(6000);await close();await p.locator('[data-action="care-economics"]').click();await pause(6000);await p.locator('#care-eco-visit').fill('60');await pause(4000);await close();await p.locator('[data-open="holidays"]').first().click();}
 );
 const timeline=[];
 for(let i=0;i<steps.length;i++){
  const start=Date.now();console.log('Recording',i+1,scenes[i].title);
  await steps[i]();const remaining=scenes[i].duration*1000/recordingSpeed-(Date.now()-start);if(remaining>0)await p.waitForTimeout(remaining);
  await p.screenshot({path:dir+'/scene-'+i+'.png'});timeline.push({...scenes[i],start:(start-started)*recordingSpeed/1000,end:(Date.now()-started)*recordingSpeed/1000});
 }
 if(errors.length)throw new Error(errors.join('\n'));
 const video=p.video();await ctx.close();await video.saveAs(dir+'/screen.webm');await b.close();fs.writeFileSync(dir+'/timeline.json',JSON.stringify(timeline,null,2));console.log('Recording complete');
})().catch(e=>{console.error(e);process.exit(1)});
