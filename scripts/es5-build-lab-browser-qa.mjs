import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

const target=(process.env.PREVIEW_URL??'http://127.0.0.1:4173/').replace(/\/$/,'')+'/tests/es5/build-lab/index.html'
const dir='artifacts/es4-hall-browser/build-lab'
await mkdir(dir,{recursive:true})
const report=[]
for(const [name,driver] of [['chromium',chromium],['webkit',webkit]]){
  for(const [width,height,touch,locale] of [[320,640,true,'zh-TW'],[844,390,true,'en-US'],[1440,900,false,'en-US']]){
    const label=name+'-'+width+'x'+height+'-'+locale
    const browser=await driver.launch({headless:true,...(name==='chromium'?{args:['--no-sandbox']}:{})})
    try{
      const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,locale})
      const page=await context.newPage()
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      page.on('crash',()=>console.error('Build Lab page crashed: '+label))
      const activate=locator=>touch?locator.tap():locator.click()
      try{
        await page.goto(target,{waitUntil:'domcontentloaded'})
        await page.locator('.es2-start').waitFor({state:'visible'})
        const original=await page.evaluate(()=>Object.entries(localStorage).sort())
        const hiddenFrames=await page.evaluate(()=>window.__test.frames)
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
        assert.equal(await page.evaluate(()=>window.__test.frames),hiddenFrames,label+' no hidden combat draws')
        if(!touch){
          await activate(page.locator('.es2-hall-links button').first())
          await activate(page.locator('[data-es4-entry]'))
          for(const [id,ranks] of [['offense-edge',2],['offense-precision',3],['offense-momentum',3],['offense-execution',3],['offense-fervor',3],['offense-war-master',1]]){
            await activate(page.locator('[data-hall-inspect="'+id+'"]'))
            const purchase=page.locator('[data-hall-purchase="'+id+'"]')
            for(let i=0;i<ranks;i++) await activate(purchase)
          }
          const attune=page.locator('[data-es4-attune="offense-war-master"]')
          assert.equal(await attune.getAttribute('aria-pressed'),'false')
          await activate(attune)
          assert.equal(await attune.getAttribute('aria-pressed'),'true')
          await page.screenshot({path:dir+'/'+label+'-attunement.png'})
          await activate(page.locator('[data-es2-return-lobby]'))
        }
        await activate(page.locator('.es2-start'))
        await page.waitForFunction(previous=>window.__test.frames>previous,hiddenFrames)
        await page.locator('[data-es2-pause]').waitFor({state:'visible'})
        await activate(page.locator('[data-es2-pause]'))
        const panel=page.locator('[data-build-lab-controls]')
        await panel.waitFor({state:'visible'})
        assert.equal(await panel.locator('[data-lab-target]').count(),19,label)
        const measures=panel.locator('[data-lab-metrics]')
        await activate(measures.locator('summary'))
        assert.equal(await measures.locator('[data-lab-metric]').count(),13,label+' real metrics')
        assert.equal(await measures.locator('[data-lab-metric="damage"]').getAttribute('data-value'),'0')
        assert.equal(await measures.locator('[data-lab-metric="dps"]').getAttribute('data-value'),'0')
        await page.screenshot({path:dir+'/'+label+'-metrics.png'})
        await activate(measures.locator('summary'))
        const dimensions=await panel.locator('button').evaluateAll(buttons=>buttons.map(button=>({height:button.getBoundingClientRect().height,width:button.getBoundingClientRect().width})))
        assert.ok(dimensions.every(size=>size.height>=43&&size.width>=43),label+' touch target dimensions')
        await page.screenshot({path:dir+'/'+label+'-controls.png'})
        const boss=panel.locator('[data-lab-target="abyss-monarch"]')
        await boss.scrollIntoViewIfNeeded()
        await activate(boss)
        await panel.waitFor({state:'detached'})
        await page.locator('[data-es2-boss]').waitFor({state:'visible'})
        await activate(page.locator('[data-es2-pause]'))
        await panel.waitFor({state:'visible'})
        const reset=panel.locator('[data-lab-reset]')
        await reset.scrollIntoViewIfNeeded()
        await activate(reset)
        await page.locator('[data-es2-boss]').waitFor({state:'detached'})
        await activate(page.locator('[data-es2-pause]'))
        await panel.waitFor({state:'visible'})
        const resetMeasures=panel.locator('[data-lab-metrics]')
        await activate(resetMeasures.locator('summary'))
        for(const id of ['damage','dps','kills','taken','body-contact','other-incoming','body-contact-per-minute','other-incoming-per-minute','healing','shield','overkill','casts']) assert.equal(await resetMeasures.locator('[data-lab-metric="'+id+'"]').getAttribute('data-value'),'0',label+' reset '+id)
        await activate(resetMeasures.locator('summary'))
        const finish=panel.locator('[data-lab-finish]')
        await finish.scrollIntoViewIfNeeded()
        await activate(finish)
        const reward=page.locator('[data-result-reward]')
        await reward.waitFor({state:'visible'})
        assert.equal(await reward.getAttribute('data-result-target'),'0',label+' reward')
        assert.deepEqual(await page.evaluate(()=>Object.entries(localStorage).sort()),original,label+' storage')
        assert.deepEqual(errors,[],label)
        report.push({label,status:'passed'})
        await writeFile(dir+'/report.json',JSON.stringify(report,null,2))
      }catch(error){
        await page.screenshot({path:dir+'/'+label+'-failure.png'}).catch(()=>{})
        throw error
      }finally{await context.close()}
    }finally{await browser.close()}
  }
}
console.log('PASS '+report.length+' real Build Lab browser checks')
