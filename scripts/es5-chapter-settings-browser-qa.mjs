import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH
  ? pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH).href
  : 'playwright')
const url=process.env.PREVIEW_URL??'http://127.0.0.1:4173/'
const baseline={
 'eclipse-survivors-locale':'zh-TW',
 'eclipse-survivors.accessibility.v1':JSON.stringify({reducedFlashing:true,vfxIntensity:'medium',joystickBottom:42}),
 starMusic:'off',starSfx:'on',eclipseMusicVolume:'36',eclipseSfxVolume:'48',
 'eclipse-survivors.profile.v2':'opaque ordinary progression fixture',
 'eclipse-survivors.meta.v4.head':'opaque ordinary V4 head fixture',
 'eclipse-survivors.meta.v4.a':'opaque ordinary V4 slot fixture',
}
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox','--no-zygote']})
let failed=false
try {
 const scenarios = ['chapter-iii','chapter-iv'].flatMap(chapter => [[chapter,1365,920,false],[chapter,390,844,true]])
 for (const [chapter,width,height,touch] of scenarios) {
   const c=await browser.newContext({viewport:{width,height},locale:'zh-TW',hasTouch:touch,isMobile:touch})
   try {
     await c.addInitScript(data=>{
       if(!sessionStorage.getItem('qa-seeded')) {
         for(const [k,v] of Object.entries(data)) localStorage.setItem(k,v)
         sessionStorage.setItem('qa-seeded','1')
       }
     },baseline)
     const page=await c.newPage(), errors=[]
     page.on('pageerror',err=>errors.push(err.message))
     const activate = locator => touch ? locator.tap({timeout:12000}) : locator.click({timeout:12000})
     const click = selector => activate(page.locator(selector).filter({visible:true}).first())
     const setLang=async lang=>{
       await click('#es2-language')
       await click(`#es2-language-listbox [data-es2-value="${lang}"]`)
       await page.waitForFunction(value=>document.documentElement.lang===value,lang)
     }
     const current=()=>page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(baseline))
     await page.goto(url)
     await click(`[data-es5-integrated-mode="${chapter}"]`)
     await click('[data-es2-settings]')
     const flashing=page.getByRole('switch',{name:/降低閃光|Reduce Flashing/})
     const music=page.getByRole('button',{name:/恢復背景音樂|靜音背景音樂|Unmute Background Music|Mute Background Music/i})
     assert.equal(await flashing.getAttribute('aria-checked'),'true','ordinary reduced flashing is honored on admission')
     assert.equal(await music.getAttribute('aria-pressed'),'true','ordinary music mute is honored on admission')
     await activate(flashing)
     await activate(music)
     const musicVolume = page.locator('.es2-dialog-preferences .es2-slider-row input').first()
     assert.equal(await musicVolume.inputValue(), '36')
     await musicVolume.fill('73')
     assert.equal(await musicVolume.inputValue(), '73')
     await setLang('en')
     assert.equal(await flashing.getAttribute('aria-checked'),'false')
     assert.equal(await music.getAttribute('aria-pressed'),'false')
     const during=await current()
     await click('.es2-dialog-preferences .es2-dialog-actions button')
     await click('[data-es5-integrated-return]')
     const after=await current()
     const exitLang=await page.locator('html').getAttribute('lang')
     const mismatches=Object.keys(baseline).filter(k=>during[k]!==baseline[k]||after[k]!==baseline[k])
     console.log('CHAPTER_SETTINGS_OBSERVED',chapter,width,JSON.stringify({mismatches,exitLang,ordinaryProgressionIntact:!mismatches.some(k=>k.includes('profile')||k.includes('meta'))}))
     assert.deepEqual(mismatches,[],'chapter must not persist ordinary preferences or progression')
     assert.equal(exitLang,'zh-TW','chapter language must be restored in same live document')
     await click('[data-es5-integrated-mode="expedition"]')
     await click('[data-es2-settings]')
     assert.equal(await flashing.getAttribute('aria-checked'),'true')
     assert.equal(await music.getAttribute('aria-pressed'),'true')
     // Ordinary mode is the positive control: intentional edits still persist.
     await activate(flashing)
     await setLang('en')
     const ordinary=await current()
     assert.equal(ordinary['eclipse-survivors-locale'],'en')
     assert.equal(JSON.parse(ordinary['eclipse-survivors.accessibility.v1']).reducedFlashing,false)
     await page.reload()
     await page.waitForFunction(() => document.documentElement.lang === 'en')
     assert.equal(await page.locator('html').getAttribute('lang'),'en')
     await click('[data-es5-integrated-mode="expedition"]')
     await click('[data-es2-settings]')
     assert.equal(await flashing.getAttribute('aria-checked'),'false')
     assert.equal(await music.getAttribute('aria-pressed'),'true')
     for(const k of Object.keys(baseline).filter(k=>k.includes('profile')||k.includes('meta')))assert.equal((await current())[k],baseline[k])
     assert.deepEqual(errors,[])
     console.log('PASS SAME-ORIGIN',chapter,width,'language, accessibility, audio and ordinary reload persistence')
   }catch(e){failed=true; console.error(e)}
   finally{await c.close()}
 }
}finally{await browser.close()}
if(failed) process.exitCode=1
