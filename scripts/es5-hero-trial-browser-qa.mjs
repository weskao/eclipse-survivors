import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

const target=process.env.PREVIEW_URL??'http://127.0.0.1:4173/'
const dir='artifacts/es4-hall-browser/hero-trials'
await mkdir(dir,{recursive:true})
const report=[]
const browsers=[['chromium',chromium],['webkit',webkit]].filter(([name])=>!process.env.ES5_TRIAL_QA_BROWSER||name===process.env.ES5_TRIAL_QA_BROWSER)
assert.ok(browsers.length,'Select chromium or webkit')
for(const [name,driver] of browsers){
  for(const [width,height,touch,locale] of [[320,640,true,'zh-TW'],[844,390,true,'en-US'],[1440,900,false,'en-US']]){
    const label=name+'-'+width+'x'+height+'-'+locale
    const browser=await driver.launch({headless:true,...(name==='chromium'?{args:['--no-sandbox'],executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined}:{})})
    try{
      const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,locale})
      const page=await context.newPage()
      page.setDefaultTimeout(90000)
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      const activate=locator=>touch?locator.tap():locator.click()
      try{
        await page.goto(target,{waitUntil:'domcontentloaded'})
        await page.locator('.es2-menu').waitFor({state:'visible'})
        const modePicker=page.locator('[data-es5-open-modes]')
        if(await modePicker.isVisible()) {
          await activate(modePicker)
          await activate(page.locator('[data-es5-integrated-mode="hero-trials"]'))
        }
        await page.locator('#es2HeroPage').waitFor({state:'visible'})
        const start=page.locator('[data-hero-trial-start]')
        const mode=page.locator('[data-es2-expedition-navigation]')
        const openTrial=async()=>{
          assert.equal(await start.count(),0,label+' home does not mount a trial')
          assert.equal(await page.locator('#es2HeroPage :is([data-hero],[data-hero-id])').count(),6,label+' complete hero lineup')
          if(width >= 1000) {
            const portraits=page.locator('#es2HeroPage :is(.es2-hero-card > img,.es2-roster__portrait)')
            assert.equal(await portraits.count(),6,label+' all six character portraits')
            for(const portrait of await portraits.all()) {
              const box=await portrait.boundingBox()
              assert.ok(box && box.height>=96 && box.width>=48,label+' uncropped portrait space: '+JSON.stringify(box))
              assert.equal(await portrait.evaluate(el=>getComputedStyle(el).objectFit),'contain')
            }
          }
          await page.screenshot({path:dir+'/'+label+'-home.png'})
          const regular=page.locator('[role="tab"][data-es2-expedition-kind="expedition"]')
          const option=page.locator('[role="tab"][data-es2-expedition-kind="hero-trial"]')
          if(touch) await activate(mode)
          else {
            await mode.focus()
            await page.keyboard.press('Enter')
            assert.equal(await regular.evaluate(el=>document.activeElement===el),true,label+' initial keyboard focus in Modes')
          }
          await option.waitFor({state:'visible'})
          assert.equal(await start.count(),0,label+' regular modes remain the default')
          assert.equal(await regular.getAttribute('aria-selected'),'true',label+' selected regular mode')
          if(touch) await activate(option)
          else {
            await page.keyboard.press('ArrowRight')
            assert.equal(await option.evaluate(el=>document.activeElement===el),true,label+' keyboard focuses trial')
            await page.keyboard.press('Home')
            assert.equal(await regular.evaluate(el=>document.activeElement===el),true,label+' Home restores regular tab')
            await page.keyboard.press('End')
            assert.equal(await option.evaluate(el=>document.activeElement===el),true,label+' End restores trial tab')
            await page.keyboard.press('Tab')
            assert.equal(await page.locator('#es2ExpeditionTrial').evaluate(el=>document.activeElement===el),true,label+' Tab reaches trial details before its buttons')
          }
          assert.equal(await option.getAttribute('aria-selected'),'true',label+' selected trial mode')
          await start.waitFor({state:'visible'})
          assert.equal(await page.locator('.es2-start').isVisible(),false,label+' trial has a single start action')
        }
        await openTrial()
        await start.scrollIntoViewIfNeeded()
        const rect=await start.boundingBox()
        assert.ok(rect && rect.height>=43 && rect.width>=43,label+' trial action touch bounds')
        assert.ok(rect.x>=-1 && rect.x+rect.width<=width+1,label+' trial action horizontal bounds')
        const menu=page.locator('[data-trial-variant="menu"]')
        const placement=await start.evaluate(button=>{
          const scroll=button.closest('.es2-menu-scroll')
          const dock=document.querySelector('.es2-menu-action-bar')
          const r=button.getBoundingClientRect(), s=scroll?.getBoundingClientRect(), d=dock?.getBoundingClientRect()
          return { modePage:!!button.closest('#es2ExpeditionPage'), insideScroll:!!s && r.top>=s.top-1 && r.bottom<=s.bottom+1,
            aboveDock:!!d && r.bottom<=d.top+1, hit:button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) }
        })
        assert.deepEqual(placement,{modePage:true,insideScroll:true,aboveDock:true,hit:true},label+' scrollable and unobstructed trial start')
        assert.equal(await menu.locator('[data-trial-selected-hero]').getAttribute('data-trial-hero'),'knight')
        assert.equal(await menu.locator('[data-trial-selected-hero] img').count(),1)
        assert.equal(await menu.locator('[data-trial-earned]').count(),3)
        const tiers=menu.locator('[data-trial-tier]')
        assert.equal(await tiers.count(),3,label+' three tier actions')
        assert.deepEqual(await menu.locator('[data-trial-tier-stars]').allTextContents(),['★ 0/3','★ 0/3','★ 0/3'],label+' visible individual tier history')
        for(const option of await tiers.all()) {
          const metrics=await option.locator('[data-trial-tier-stars]').evaluate(el=>({size:parseFloat(getComputedStyle(el).fontSize),width:el.getBoundingClientRect().width,parent:el.parentElement.getBoundingClientRect().width}))
          assert.ok(metrics.size>=11 && metrics.width<=metrics.parent,label+' readable tier history '+JSON.stringify(metrics))
          assert.ok((await option.getAttribute('aria-label')).includes('0/3'),label+' accessible tier history')
        }
        for(const tier of [1,2,3]){
          const option=menu.locator('[data-trial-tier="'+tier+'"]')
          await option.scrollIntoViewIfNeeded()
          const bounds=await option.boundingBox()
          assert.ok(bounds && bounds.width>=43 && bounds.height>=43 && bounds.x>=-1 && bounds.x+bounds.width<=width+1,label+' tier touch bounds '+tier)
          await activate(option)
          assert.equal(await option.getAttribute('aria-pressed'),'true')
          assert.equal(await menu.locator('[data-trial-tier][aria-pressed="true"]').count(),1)
          assert.ok((await menu.textContent()).includes(String([180,240,510][tier-1])),label+' candidate time '+tier)
        }
        // Each browser covers all tier selectors and actually launches a different
        // tier at each viewport; retain all original drawer and abandonment checks.
        const tier=width===320?1:width===844?2:3
        const chosen=menu.locator('[data-trial-tier="'+tier+'"]')
        await activate(chosen)
        assert.equal(await chosen.getAttribute('aria-pressed'),'true')
        const heading=await menu.locator('.trial-heading strong').textContent()
        await start.scrollIntoViewIfNeeded()
        await page.screenshot({path:dir+'/'+label+'-menu.png'})
        await activate(start)
        const hud=page.locator('[data-trial-variant="hud"]')
        await hud.waitFor({state:'attached'})
        const info=page.locator('[data-es2-info-toggle]')
        if(await info.isVisible()){
          assert.equal(await info.getAttribute('aria-expanded'),'false',label+' default collapsed')
          assert.equal(await hud.isVisible(),false,label+' compact combat view')
          await activate(info)
          assert.equal(await info.getAttribute('aria-expanded'),'true',label+' expanded')
        }
        await hud.waitFor({state:'visible'})
        assert.ok((await hud.locator('[data-trial-time-target]').textContent()).includes(locale==='en-US'?'Time star: clear':'時間星條件'),label+' localized time-star condition')
        assert.equal(await hud.locator('strong').textContent(),heading,label+' launched selected tier')
        assert.ok((await hud.textContent()).includes(String([180,240,510][tier-1])),label+' HUD matches selected tier')
        const roleProgress=hud.locator('[data-trial-role-progress]')
        await roleProgress.waitFor({state:'visible'})
        assert.ok(Number(await roleProgress.getAttribute('max'))>0,label+' real role goal')
        assert.equal(await hud.locator('[data-trial-time-left]').getAttribute('data-time-available'),'true',label+' active time-star window')
        const hudRect=await hud.boundingBox()
        assert.ok(hudRect && hudRect.x>=-1 && hudRect.x+hudRect.width<=width+1,label+' trial HUD bounds')
        await page.screenshot({path:dir+'/'+label+'-hud.png'})
        if(await info.isVisible()){
          await activate(page.locator('[data-es2-info-close]'))
          assert.equal(await info.getAttribute('aria-expanded'),'false',label+' closed')
          assert.equal(await hud.isVisible(),false,label+' restored compact view')
        }
        const home=page.locator('[data-es2-home]')
        if(await home.isVisible()) await activate(home)
        else {
          await activate(page.locator('[data-es2-pause]'))
          await activate(page.locator('#leave'))
        }
        await activate(page.locator('[data-es2-home-accept]'))
        await openTrial()
        assert.equal(await menu.locator('[data-trial-earned="true"]').count(),0,label+' abandoned trial has no record')
        assert.deepEqual(errors,[],label)
        for(const option of await menu.locator('[data-trial-tier]').all()) {
          await activate(option)
          assert.equal(await menu.locator('[data-trial-earned="true"]').count(),0,label+' no stars in any abandoned tier')
        }
        report.push({label,tier,status:'passed'})
        await writeFile(dir+'/report.json',JSON.stringify(report,null,2))
      }catch(error){
        console.error('Hero Trial browser failure '+label,await page.evaluate(()=>({mode:window.__test?.mode,infoExpanded:document.querySelector('[data-es2-info-toggle]')?.getAttribute('aria-expanded'),trialVariants:[...document.querySelectorAll('[data-trial-variant]')].map(el=>({variant:el.getAttribute('data-trial-variant'),width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})),text:document.body.innerText.slice(-1000)})).catch(()=>null),errors)
        await page.screenshot({path:dir+'/'+label+'-failure.png'}).catch(()=>{})
        throw error
      }finally{await context.close()}
    }finally{await browser.close()}
  }
}
console.log('PASS '+report.length+' real Hero Trial browser checks')
