// Actual formal-edition navigation. No injected save, engine state, unlocks or synthetic kills.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const out=process.env.EVIDENCE_DIR || '/tmp/es5-home-ux-evidence';mkdirSync(out,{recursive:true});
let page;
const browser=await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']} : {});
try {
page=await browser.newPage({viewport:{width:1440,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>localStorage.setItem('eclipse-survivors-locale','zh-TW'));
await page.goto(process.env.DEV_URL??'http://127.0.0.1:5192');await page.waitForSelector('[data-es5-open-modes]');
await page.mouse.move(2,2);await page.screenshot({path:out+'/home-desktop.png'});
await page.locator('[data-es5-open-modes]').click();await page.waitForSelector('[data-es5-integrated-mode]');
assert.equal(await page.locator('[data-es5-integrated-mode]').count(),9);
assert.equal(await page.locator('[data-es5-campaign-chapter]').count(),3);
await page.screenshot({path:out+'/modes-desktop.png'});
const results=[];
async function settleDialog() {
 await page.locator('[role="dialog"]').evaluate(async el => {
  // Respect the actual finite entrance animation rather than measuring its scaled mid-frame.
  await Promise.all(el.getAnimations({subtree:true}).filter(animation =>
   Number.isFinite(animation.effect?.getComputedTiming().endTime)).map(animation => animation.finished.catch(()=>{})));
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 });
}
for (const [filter,count] of [['practice',3],['challenges',6],['campaign',0],['all',9]]) {
 await page.locator('[data-es5-mode-filter="'+filter+'"]').focus();
 await page.keyboard.press('Space');
 assert.equal(await page.locator('[data-es5-integrated-mode]').count(),count);
 assert.equal(await page.locator('[data-es5-mode-filter="'+filter+'"]').getAttribute('aria-pressed'),'true');
 results.push({filter,count});
}
for (const id of ['evolved-enemies','difficulty','hero-trials','build-lab','endgame','chapter-iii','chapter-iv','mastery-d3','apex']) {
 await page.locator('[data-es5-integrated-mode="'+id+'"]').click();
 if(id==='mastery-d3') await page.locator('[data-es5-mastery-return]').click();
 else if(id==='apex') await page.locator('[data-es5-apex-return]').click();
 else {
  await page.waitForSelector('[data-es5-current-route]');
  if(id==='evolved-enemies') { await page.mouse.move(2,2);await page.waitForTimeout(450);await page.screenshot({path:out+'/selected-mode-desktop.png'}); }
  await page.locator('[data-hero="ranger"]').click();
  await page.locator('[data-es5-change-mode]').click();
 }
 await page.waitForSelector('[data-es5-integrated-menu]');
 assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-es5-integrated-mode')),id);
 results.push({route:id,returnFocus:true});
}
await page.keyboard.press('Escape');
assert.equal(await page.locator('[data-hero="ranger"]').getAttribute('aria-pressed'),'true');
assert.equal(await page.evaluate(()=>document.activeElement?.hasAttribute('data-es5-open-modes')),true);
for (const [name,width,height] of [['phone',375,812],['compact',320,640],['landscape',640,320]]) {
 await page.setViewportSize({width,height});await page.locator('[data-es5-open-modes]').click();
 await page.waitForSelector('[data-es5-integrated-menu]');
 await page.locator('[data-es5-mode-filter="practice"]').click();
 await settleDialog();
 await page.screenshot({path:out+'/modes-'+name+'.png'});
 await settleDialog();
 const dimensions=await page.evaluate(()=>({viewport:innerWidth,width:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll('[data-es5-mode-filter],[data-es5-integrated-mode]')].map(e=>({h:e.getBoundingClientRect().height,w:e.getBoundingClientRect().width}))}));
 assert.ok(dimensions.width<=dimensions.viewport);assert.ok(dimensions.buttons.every(b=>b.h>=44&&b.w>=44));
 await page.locator('[data-es5-integrated-mode="chapter-iv"]').click();
 await page.waitForSelector('[data-es5-current-route]');
 await page.locator('[data-es5-change-mode]').click();
 assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-es5-integrated-mode')),'chapter-iv');
 await page.keyboard.press('Escape');
 await page.locator('[data-es5-open-modes]').click();await page.locator('[data-es5-mode-filter="all"]').click();
 await page.keyboard.press('Escape');
 results.push({viewport:name,dimensions});
}
assert.deepEqual(errors,[]);
writeFileSync(out+'/results.json',JSON.stringify({results,errors},null,2));
console.log(JSON.stringify({passed:results.length,errors,output:out}));} catch(error) { if(page) { await page.screenshot({path:out+'/failure.png'});writeFileSync(out+'/failure.txt',await page.locator('body').innerText()); }throw error; } finally { await browser.close(); }
