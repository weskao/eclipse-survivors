import assert from 'node:assert/strict'
// Run against the standalone ES5 build. See docs/es5/interface-audio.md.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = new URL(process.env.PREVIEW_URL || 'http://localhost:4173/')
const browser = await chromium.launch(process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] }
  : {})
let cases = 0
const cueLengths = { tap:.100, tab:.168, inspect:.224, back:.154, change:.147, confirm:.400, deny:.210, glint:.086, gate:.415 }
const setup = async (mobile=false) => {
  const page = await browser.newPage(mobile ? { viewport:{width:390,height:844}, hasTouch:true, isMobile:true } : { viewport:{width:1280,height:880} })
  page.setDefaultTimeout(12500)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>new URL(r.request().url()).origin === base.origin ? r.continue() : r.abort())
  await page.addInitScript(lengths => {
    const p=window.receipt={buffers:[],osc:0,contexts:0,menuPlay:0,menuPause:0}
    const natural=window.AudioContext
    window.AudioContext=class extends natural {constructor(...args){super(...args);p.contexts++}}
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.numberOfChannels===1){
        const length=this.buffer.duration
        const key=Object.keys(lengths).find(k=>Math.abs(lengths[k]-length)<.00006)
        if(key) p.buffers.push(key)
      }
      return start.apply(this,args)
    }
    const osc=OscillatorNode.prototype.start
    OscillatorNode.prototype.start=function(...args){p.osc++;return osc.apply(this,args)}
    for(const [name,rec] of [['play','menuPlay'],['pause','menuPause']]){
      const original=HTMLMediaElement.prototype[name]
      HTMLMediaElement.prototype[name]=function(...args){
        if(this.src.includes('eclipse-overture'))p[rec]++
        return original.apply(this,args)
      }
    }
  },cueLengths)
  // Read-only test fixture: expose one known dossier in the isolated browser
  // context without simulating a kill or modifying an existing player save.
  await page.addInitScript(() => localStorage.setItem(
    'eclipse-survivors.es5.edition.archive.guest:eclipse-survivors.es5.sandbox-archive.v1',
    '{"frost-weaver":1}',
  ))
  await page.goto(base.href,{waitUntil:'domcontentloaded'})
  const after=async (label,doIt,expected,includeHover=false)=>{
    await page.waitForTimeout(135)
    await page.evaluate(()=>window.receipt.buffers=[])
    await doIt()
    await page.waitForTimeout(160)
    const heard=await page.evaluate(hover=>window.receipt.buffers.filter(k=>hover || k!=='glint'),includeHover)
    assert.deepEqual(heard,expected,label)
    cases++
    console.log('PASS', label)
  }
  return {page, after, errors}
}
try{
  const {page,after,errors}=await setup()
  const x=s=>page.locator(s).first()
  await x('[data-es5-open-modes]').click({timeout:15000})
  await x('[data-es5-integrated-menu]').waitFor()
  await page.waitForFunction(()=>window.receipt.contexts===1)
  await page.waitForTimeout(270)
  const base=await page.evaluate(()=>[window.receipt.menuPlay,window.receipt.menuPause])
  await after('locked campaign: silent',async ()=>{
    await x('[data-es5-campaign-chapter="shattered-heaven"]').evaluate(el=>{el.click();el.dispatchEvent(new MouseEvent('click',{bubbles:true}))})
  },[])
  await after('open mastery',()=>x('[data-es5-integrated-mode="mastery-d3"]').click(),['inspect'])
  await x('[data-es5-mastery-selector]').waitFor()
  await after('mastery current choice: silent',()=>x('[data-es5-mastery-tier][aria-pressed="true"]').click(),[])
  const tier=page.locator('[data-es5-mastery-tier][aria-pressed="false"]').first()
  await after('keyboard selects a new tier',async()=>{await tier.focus();await page.keyboard.press('Enter')},['tab'])
  await after('toggle mastery oath',()=>x('[data-es5-mastery-oath]:enabled').click(),['change'])
  await after('return from mastery',()=>x('[data-es5-mastery-return]').click(),['back'])
  await after('open Apex',()=>x('[data-es5-integrated-mode="apex"]').click(),['inspect'])
  await after('Apex category with keyboard',async()=>{await x('[data-apex-kind="hero"]').focus();await page.keyboard.press('Space')},['tab'])
  const lang=x('#es5-apex-language')
  await after('combobox keyboard opens once',async()=>{await lang.focus();await page.keyboard.press('Enter')},['inspect'])
  const firstSelected = await page.locator('#es5-apex-language-listbox [role=option]').first().getAttribute('aria-selected')
  await after('arrow browsing silent',()=>page.keyboard.press(firstSelected==='true'?'End':'Home'),[])
  await after('combobox keyboard commits once',()=>page.keyboard.press('Enter'),['tab'])
  await after('return Apex',()=>x('[data-es5-apex-return]').click(),['back'])
  await after('Escape closes picker once',()=>page.keyboard.press('Escape'),['back'])
  await after('open settings',()=>x('[data-es2-settings]:visible').click(),['inspect'])
  const switches=page.locator('.es2-settings button[role="switch"]')
  await after('settings switch',()=>switches.first().click(),['change'])
  const sound=x('.es2-slider-row button[data-ui-sfx="sound-toggle"]')
  await after('explicit mute is silent',()=>sound.click(),[])
  await after('mute persists for switch',()=>switches.first().click(),[])
  await after('unmute plays only one cue',()=>sound.click(),['change'])
  await after('slider input is silent',()=>page.locator('.es2-slider-row input[type=range]').last().evaluate(el=>{
    el.value='29';el.dispatchEvent(new Event('input',{bubbles:true}));el.value='100';el.dispatchEvent(new Event('input',{bubbles:true}))
  }),[])
  await after('Esc closes settings once',()=>page.keyboard.press('Escape'),['back'])
  const hall = page.locator('.es2-hall-links button').first()
  await after('open Hall section',()=>hall.click(),['tab'])
  await after('current Hall section: silent',()=>hall.click(),[])
  await after('Hall returns to lobby',()=>x('[data-es2-return-lobby]').click(),['back'])
  await after('ES5 portal retains exactly one signature cue',()=>x('[data-es5-open-modes]').click(),['gate'])
  const mastery=x('[data-es5-integrated-mode="mastery-d3"]')
  await after('desktop hover plays a single light glint',()=>mastery.hover(),['glint'],true)
  await after('moving onto child content does not repeat hover',()=>mastery.locator('strong').hover(),[],true)
  await after('picker close button plays back once',()=>x('.es2-close:visible').click(),['back'])
  await after('enter monster archive',()=>page.locator('.es2-hall-links button').filter({hasText:'魔物圖鑑'}).click(),['tab'])
  const frost=x('[data-es2-context-card="monster:frost-weaver"]')
  await after('full monster card opens dossier once',()=>frost.locator('strong').click(),['inspect'])
  await after('dossier Escape closes once',()=>page.keyboard.press('Escape'),['back'])
  await after('keyboard Space on card opens dossier once',async()=>{await frost.focus();await page.keyboard.press('Space')},['inspect'])
  await after('dossier backdrop closes once',()=>x('.es2-backdrop:visible').click({position:{x:2,y:2}}),['back'])
  await after('nested Info button opens dossier without a stack',()=>frost.locator('[data-es2-card-info]').click(),['inspect'])
  await after('dossier button closes once',()=>x('.es2-close:visible').click(),['back'])
  assert.deepEqual(await page.evaluate(()=>[window.receipt.menuPlay,window.receipt.menuPause]),base,'continuous sampled menu track through settings and detached selectors')
  assert.equal(await page.evaluate(()=>window.receipt.contexts),1)
  assert.deepEqual(errors,[])
  console.log(`PASS desktop: ${cases} UI audio checks, one AudioContext; menu track did not restart`)
  await page.close()
  const touch=await setup(true)
  const m=s=>touch.page.locator(s).first()
  await m('[data-es5-open-modes]').tap()
  await touch.page.waitForTimeout(300)
  await touch.after('touch enters difficulty route',()=>m('[data-es5-integrated-mode="difficulty"]').tap(),['confirm'])
  await touch.after('touch back from difficulty',()=>m('[data-es5-integrated-return]').tap(),['back'])
  await m('[data-es5-open-modes]').tap()
  await touch.after('touch enters training route',()=>m('[data-es5-integrated-mode="build-lab"]').tap(),['confirm'])
  await m('.es2-start').tap()
  await touch.after('audio quick panel opens once',()=>m('#hudAudioTrigger').tap(),['inspect'])
  await touch.after('Escape closes audio quick panel once',()=>touch.page.keyboard.press('Escape'),['back'])
  const info = m('[data-es2-info-toggle]')
  await touch.after('touch opens combat information',()=>info.tap(),['inspect'])
  await touch.after('Escape dismisses combat information once',()=>touch.page.keyboard.press('Escape'),['back'])
  assert.equal(await info.getAttribute('aria-expanded'),'false')
  await m('[data-es2-pause]:visible').tap()
  const metrics = m('[data-lab-metrics] summary')
  await touch.after('training metrics open with inspection',()=>metrics.tap(),['inspect'])
  await touch.after('training metrics close with back cue',()=>metrics.tap(),['back'])
  await touch.after('valid target spawn uses confirmation only',()=>m('[data-lab-target="bat"]').tap(),['confirm'])
  await m('[data-es2-pause]:visible').tap()
  await touch.after('touch chooses skills tab',()=>m('[data-build-lab-controls] [data-ui-sfx="tab"]:not([aria-pressed="true"])').tap(),['tab'])
  await touch.after('touch chooses training skill without stack',()=>m('[data-lab-skill]').tap(),['change'])
  await touch.after('touch reopens combat information',()=>info.tap(),['inspect'])
  const skill = m('[data-es2-skill]:visible')
  await touch.after('equipped skill detail uses inspection',()=>skill.tap(),['inspect'])
  await touch.after('equipped skill detail closes with back cue',()=>skill.tap(),['back'])
  await touch.after('reopen pinned skill detail',()=>skill.tap(),['inspect'])
  await touch.after('Escape closes pinned skill without closing drawer',()=>touch.page.keyboard.press('Escape'),['back'])
  assert.equal(await info.getAttribute('aria-expanded'),'true')
  await touch.after('close combat information button',()=>m('[data-es2-info-close]:visible').tap(),['back'])
  await m('[data-es2-pause]:visible').tap()
  await touch.after('named boss entrance has no generic UI stack',()=>m('[data-lab-target="abyss-monarch"]').tap(),[])
  await m('[data-es2-pause]:visible').tap()
  await touch.after('second boss is rejected with a single deny cue',()=>m('[data-lab-target="frost-sovereign"]').tap(),['deny'])
  await m('[data-build-lab-controls] [role="status"]').waitFor()
  assert.equal(await touch.page.evaluate(()=>window.receipt.contexts),1)
  assert.deepEqual(touch.errors,[])
  console.log(`PASS ${cases} total UI audio checks including emulated touch and real Build Lab Battle`)
  await touch.page.close()
}finally{await browser.close()}
