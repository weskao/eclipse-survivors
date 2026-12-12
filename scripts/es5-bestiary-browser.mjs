// Verify both launch paths; the discovered-edition case uses a disposable fixture, not natural kills.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
const ids=Object.keys(JSON.parse(readFileSync('src/assets/es5/evolved-portraits/manifest.json','utf8')).assets)
const browser=await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']} : {})
const output=process.env.EVIDENCE_DIR || '/tmp/es5-bestiary-evidence'; mkdirSync(output,{recursive:true}); const editionUrl=process.env.EDITION_URL || 'http://127.0.0.1:4181/'; const devUrl=process.env.DEV_URL || 'http://127.0.0.1:5181/'
const results=[]
try {
 for(const mode of ['edition-fresh','dev-preview','edition-discovered']) {
  console.log('MODE',mode); const page=await browser.newPage({viewport:{width:1440,height:980}})
  page.setDefaultTimeout(15000); await page.route('**/*',r=>[new URL(editionUrl).origin,new URL(devUrl).origin].includes(new URL(r.request().url()).origin)?r.continue():r.abort()); await page.addInitScript(()=>localStorage.setItem('eclipse-survivors-locale','zh-TW')); const errors=[];page.on('pageerror',e=>errors.push(e.message))
  if(mode==='edition-discovered') await page.addInitScript(ids=>localStorage.setItem('eclipse-survivors.es5.edition.archive.guest:eclipse-survivors.es5.sandbox-archive.v1',JSON.stringify(Object.fromEntries(ids.map(x=>[x,1])))),ids)
  await page.goto(mode==='dev-preview'?devUrl:editionUrl,{waitUntil:'domcontentloaded'})
  await page.locator('.es2-hall-links button').filter({hasText:'魔物圖鑑'}).click()
  const tab=page.locator('[data-monster-category="evolved"]')
  await tab.waitFor(); console.log('Archive opened',mode)
  assert.equal(await tab.getAttribute('aria-pressed'),'true')
  const grid=page.locator('[data-monster-collection="evolved"]')
  assert.equal(await grid.locator('[data-monster-entry]').count(),10)
  if(mode==='edition-fresh') {
   assert.equal(await grid.locator('[data-monster-portrait]').count(),0)
   assert.equal(await grid.locator('.es2-locked').count(),10)
   await page.screenshot({animations:'disabled',timeout:10000,path:output+'/fresh-edition.png'})
  } else {
   for(const id of ids) {
    const img=grid.locator(`[data-monster-entry="${id}"] img[data-monster-portrait]`)
    await img.scrollIntoViewIfNeeded()
    await img.evaluate(el=>el.decode())
    const src=await img.getAttribute('src')
    assert(src.includes(id+'-portrait'))
   }
   await grid.locator('[data-monster-entry]').first().scrollIntoViewIfNeeded()
   await page.screenshot({animations:'disabled',timeout:10000,path:output+'/'+mode+'-collection.png'})
   for(const id of ids) {
    const card=grid.locator(`[data-monster-entry="${id}"]`)
    await card.locator('[data-es2-card-info]').click()
    const image=page.locator('[role="dialog"] img[data-monster-portrait]')
    await image.evaluate(el=>el.decode())
    assert((await image.getAttribute('src')).includes(id+'-portrait'))
    const skillImage=page.locator(`[role="dialog"] [data-monster-group="${id}"] [data-monster-skill] img`).first()
    await page.waitForFunction(({selector,id})=>document.querySelector(selector)?.getAttribute('src')?.includes(id+'-ability'),{selector:`[role="dialog"] [data-monster-group="${id}"] [data-monster-skill] img`,id})
    await skillImage.evaluate(el=>el.decode())
    if(id==='frost-weaver') await page.screenshot({animations:'disabled',timeout:10000,path:output+'/'+mode+'-dossier.png'})
    await page.keyboard.press('Escape')
   }
  }
  if(mode==='dev-preview') {
   await page.keyboard.press('Escape'); await page.setViewportSize({width:375,height:812}); await tab.scrollIntoViewIfNeeded();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
   for(const el of await page.locator('[data-monster-category]').all()) {const r=await el.boundingBox();assert(r && r.x>=0 && r.x+r.width<=375 && r.height>=44)}
   await page.screenshot({animations:'disabled',timeout:10000,path:output+'/dev-preview-mobile.png'});
  }
  assert.deepEqual(errors,[])
  results.push({mode,ids:ids.length,errors,discoveryFixture:mode==='edition-discovered'})
  await page.close()
 }
 writeFileSync(output+'/receipt.json',JSON.stringify(results,null,2))
 console.log(results)
} finally {await browser.close()}
