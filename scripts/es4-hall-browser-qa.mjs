import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import { hallBrowserCases } from './es4-hall-browser-matrix.mjs'
import { runHallProfiles } from './hall-profile-runner.mjs'

const target=process.env.PREVIEW_URL??'http://127.0.0.1:4173/'
const origin=new URL(target).origin
const dir='artifacts/es4-hall-browser'
const cases=hallBrowserCases(process.env.HALL_QA_SHARD??'all')
const report=[]
await mkdir(dir,{recursive:true})
// Use actual touch input for touch contexts; mouse clicks can leave misleading hover state.
const activate = (locator, touch) => touch ? locator.tap() : locator.click()
const activateTrial = (locator, touch) => touch ? locator.tap({trial:true}) : locator.click({trial:true})
async function assertHit(button,label){
  // Sticky archive navigation and the portrait inspector can cover an element
  // that IntersectionObserver considers fully inside the viewport.
  await button.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}))
  await button.scrollIntoViewIfNeeded()
  const info=await button.evaluate(el=>{
    const r=el.getBoundingClientRect()
    const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
    return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,height:r.height,width:r.width,vw:innerWidth,vh:innerHeight,hit:!!hit&&el.contains(hit)}
  })
  assert.ok(info.height>=43&&info.width>0&&info.left>=-1&&info.right<=info.vw+1&&info.top>=-1&&info.bottom<=info.vh+1&&info.hit,label+': '+JSON.stringify(info))
}
for(const [name,device,width,height,touch] of cases){
    const driver=name==='chromium'?chromium:webkit
    // Isolate browser lifetime per viewport so a previous context cannot retain resources.
    await runHallProfiles(driver,{headless:true,...(name==='chromium'?{args:['--no-sandbox']}:{})},[[device,width,height,touch]],async(browser)=>{
      browser.on('disconnected',()=>console.log('Hall browser disconnected: '+name+'/'+device))
      const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,locale:'zh-TW'})
      const page=await context.newPage()
      page.on('crash',()=>console.error('Hall page crashed: '+name+'/'+device))
      try{
        // The Hall fixture runs with a disposable local profile. Do not let a
        // remote account session or resource request affect these input checks.
        await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
        page.on('crash',()=>console.error('Hall page crashed: '+name+'/'+device+' ('+browser.version()+')'))
        const errors=[]
        page.on('pageerror',e=>errors.push(e.message))
        await page.goto(target,{waitUntil:'domcontentloaded'})
        await page.locator('.es2-start').waitFor({state:'visible',timeout:30000})
        await page.locator('.es2-hall-links button').first().click()
        const archive=page.locator('[data-es2-archive-page]')
        await archive.waitFor({state:'visible'})
        if(await archive.getAttribute('data-es2-archive-page')!=='progression'){
          const buttons=page.locator('.es2-hall-links button')
          for(let i=0;i<await buttons.count();i++){
            await buttons.nth(i).click()
            if(await archive.getAttribute('data-es2-archive-page')==='progression')break
          }
        }
        const routes=page.locator('.hall-research-nav button')
        assert.equal(await routes.count(),2)
        for(let i=0;i<2;i++) await assertHit(routes.nth(i),name+'/'+device+'/research route '+i)
        const routeLayout=await routes.evaluateAll(buttons=>buttons.map(button=>{
          const r=button.getBoundingClientRect(), style=getComputedStyle(button)
          return {left:r.left,right:r.right,top:r.top,height:r.height,width:r.width,border:style.borderTopWidth,background:style.backgroundColor,marker:getComputedStyle(button,'::before').content}
        }))
        assert.ok(routeLayout[0].right<=routeLayout[1].left+1 && Math.abs(routeLayout[0].top-routeLayout[1].top)<=1 && Math.abs(routeLayout[0].width-routeLayout[1].width)<=1,name+'/'+device+'/research route layout '+JSON.stringify(routeLayout))
        assert.ok(routeLayout.every(route=>route.border==='0px' && route.background==='rgba(0, 0, 0, 0)' && route.marker!=='none'),name+'/'+device+'/unboxed research tabs '+JSON.stringify(routeLayout))
        const previewBadge=routes.last().locator('[data-es4-preview-badge]')
        assert.equal(await previewBadge.textContent(),'預覽')
        const badgeBounds=await previewBadge.evaluate(el=>{
          const r=el.getBoundingClientRect(),tab=el.closest('button').getBoundingClientRect(),style=getComputedStyle(el)
          return {contained:r.left>=tab.left-1&&r.right<=tab.right+1&&r.top>=tab.top-1&&r.bottom<=tab.bottom+1,border:style.borderTopWidth}
        })
        assert.ok(badgeBounds.contained && parseFloat(badgeBounds.border)>0,name+'/'+device+'/preview badge '+JSON.stringify(badgeBounds))
        await page.screenshot({path:dir+'/'+name+'-'+device+'-research-routes.png'})
        const coreSelected=await routes.first().evaluate(el=>({color:getComputedStyle(el).color,indicator:getComputedStyle(el,'::after').opacity}))
        assert.equal(coreSelected.indicator,'1',name+'/'+device+'/core selected indicator')
        const entryName=await page.locator('.hall-growth--tree:visible .hall-map').evaluate(el=>getComputedStyle(el).animationName)
        assert.match(entryName,/hall-tree-enter/)
        await page.locator('[data-es4-entry]').click()
        assert.deepEqual(await routes.evaluateAll(buttons=>buttons.map(el=>el.getAttribute('aria-pressed'))),['false','true'])
        const ascendancySelected=await routes.last().evaluate(el=>({color:getComputedStyle(el).color,indicator:getComputedStyle(el,'::after').opacity}))
        assert.notEqual(ascendancySelected.color,coreSelected.color,name+'/'+device+'/distinct research palettes')
        assert.equal(ascendancySelected.indicator,'1',name+'/'+device+'/ascendancy selected indicator')
        assert.equal(await routes.first().evaluate(el=>getComputedStyle(el,'::after').opacity),'0')
        await page.screenshot({path:dir+'/'+name+'-'+device+'-ascendancy-selected.png'})
        const hall=page.locator('.es4-constellation')
        assert.equal(await hall.locator('.hall-map').evaluate(el=>getComputedStyle(el).animationName),entryName)
        if(!touch && await page.evaluate(()=>matchMedia('(hover: hover) and (pointer: fine)').matches)){
          const defense=hall.locator('[data-es4-discipline="defense"]')
          const offense=hall.locator('[data-es4-discipline="offense"]')
          await defense.hover()
          await hall.locator('[data-es4-route-preview] [data-hall-node="defense-armor"]').waitFor({state:'visible'})
          assert.equal(await offense.getAttribute('aria-selected'),'true')
          assert.equal(await defense.getAttribute('aria-selected'),'false')
          assert.equal(await hall.locator('[data-es4-route-preview] [data-hall-confirm]').isDisabled(),true)
          await page.locator('.es4-heading').hover()
          await hall.locator('[data-es4-route-preview]').waitFor({state:'detached'})
          await hall.locator('[data-hall-node="offense-edge"]').waitFor({state:'visible'})
          await defense.click()
          await page.locator('.es4-heading').hover()
          assert.equal(await defense.getAttribute('aria-selected'),'true')
          await hall.locator('[data-hall-node="defense-armor"]').waitFor({state:'visible'})
          await offense.click()
          await page.locator('.es4-heading').hover()
        }
        const node=hall.locator('[data-hall-inspect="offense-edge"]')
        await assertHit(node,name+'/'+device+'/edge')
        await activate(node,touch)
        assert.equal(await node.getAttribute('aria-pressed'),'true',name+'/'+device+'/edge selection')
        const confirm=hall.locator('[data-hall-confirm]:visible')
        await confirm.waitFor({state:'visible'})
        if(!touch) await page.locator('.es4-heading').hover()
        await assertHit(confirm,name+'/'+device+'/confirm')
        assert.equal(await confirm.getAttribute('data-hall-purchase'),'offense-edge',name+'/'+device+'/stationary-pointer scroll preserves selection')
        // Scrolling can move a different talent underneath a stationary desktop pointer.
        // Move to the actual confirmation control just as a player would; hover previews
        // are intentionally non-purchasable, so do not bypass disabled or use force.
        if(!touch) await confirm.hover()
        const purchase=await confirm.getAttribute('data-hall-purchase')
        const enabled=await confirm.isEnabled()
        if(purchase!=='offense-edge'||!enabled){
          const diagnostic=await hall.evaluate(root=>({
            mode:root.querySelector('.es4-preview')?.textContent,
            selected:Array.from(root.querySelectorAll('[data-hall-inspect][aria-pressed="true"]')).map(el=>el.getAttribute('data-hall-inspect')),
            edge:root.querySelector('[data-hall-node="offense-edge"]')?.getAttribute('data-state'),
            confirm:Array.from(root.querySelectorAll('[data-hall-confirm]')).map(el=>({id:el.getAttribute('data-hall-purchase'),disabled:el.hasAttribute('disabled'),label:el.textContent?.trim()})),
            preview:!!root.querySelector('[data-es4-route-preview]'),
          }))
          console.error('Hall purchase diagnostics '+JSON.stringify({engine:name,device,purchase,enabled,...diagnostic}))
        }
        assert.equal(purchase,'offense-edge',name+'/'+device+'/confirmation matches selected node')
        assert.equal(enabled,true,name+'/'+device+'/Requires isolated V4 dev-unlocked mode')
        // Observe the real animation starts before purchase. A later style lookup can
        // race the removal of the temporary effects on a slower browser runner.
        const rank=hall.locator('[data-hall-node="offense-edge"] [role="progressbar"]')
        const beforeRank=Number(await rank.getAttribute('aria-valuenow'))
        const purchasedEffects=await hall.evaluateHandle(root=>{
          const started=new Set()
          function record(event){
            const node=event.target
            if(!(node instanceof Element)) return
            if(/^hall-awaken(?:-|$)/.test(event.animationName) &&
                node.matches('[data-hall-node="offense-edge"] [data-hall-upgraded] .hall-wave')) started.add('ring')
            if(/^hall-confirm-pulse(?:-|$)/.test(event.animationName) &&
                node.matches('[data-hall-purchase="offense-edge"] [data-hall-confirm-fx]')) started.add('confirm')
            if(started.size===2) root.removeEventListener('animationstart',record)
          }
          root.addEventListener('animationstart',record)
          return started
        })
        try{
          await activate(confirm,touch)
          await page.waitForFunction(seen=>seen.size===2,purchasedEffects,{timeout:7000})
          assert.equal(Number(await rank.getAttribute('aria-valuenow')),beforeRank+1,
            name+'/'+device+'/purchase increments the selected node once')
        }finally{await purchasedEffects.dispose()}
        await assertHit(confirm,name+'/'+device+'/after purchase')
        await page.screenshot({path:dir+'/'+name+'-'+device+'-purchase.png'})
        const floating=page.locator('.hall-detail--floating[data-open="true"]')
        if(await floating.count()){
          const close=floating.locator('[data-hall-close]')
          await assertHit(close,name+'/'+device+'/close')
          await activate(close,touch)
        }
        for(const kind of ['hero','synergy','discipline']){
          const tab=hall.locator('[data-es4-tree="'+kind+'"]')
          await assertHit(tab,name+'/'+device+'/'+kind+' tree tab')
          await activate(tab,touch)
          assert.equal(await tab.getAttribute('aria-selected'),'true',name+'/'+device+'/'+kind+' selected tree')
          const first=hall.locator('.hall-inspect').first()
          await assertHit(first,name+'/'+device+'/'+kind)
          if(touch && width<600 && height>width){
            const body=hall.locator('.hall-detail-body')
            const metrics=await body.evaluate(el=>({height:el.getBoundingClientRect().height,scroll:el.scrollHeight,client:el.clientHeight,overflow:getComputedStyle(el).overflowY}))
            assert.ok(metrics.height<=Math.min(120,height*.2)+1 && metrics.overflow==='auto',name+'/'+device+'/'+kind+' inspector budget '+JSON.stringify(metrics))
          }
          await activateTrial(first,touch)
          for (const group of await hall.locator('[data-es4-discipline]').all()) {
            const id=await group.getAttribute('data-es4-discipline')
            await assertHit(group,name+'/'+device+'/'+kind+'/'+id)
            await activate(group,touch)
            assert.equal(await group.getAttribute('aria-selected'),'true',name+'/'+device+'/'+kind+'/'+id+'/selected')
            for (const icon of await hall.locator('.hall-map .hall-inspect img').all()) {
              const result = await icon.evaluate(async img => {
                await img.decode()
                return {src: img.getAttribute('src'), width: img.naturalWidth, height: img.naturalHeight}
              })
              assert.ok(result.src?.includes('.webp') || result.src?.startsWith('data:image/webp'), JSON.stringify(result))
              assert.equal(result.width, 192)
              assert.equal(result.height, 192)
              await icon.locator('xpath=..').locator('img[data-es2-image-state="loaded"]').waitFor({state:'attached'})
            }
          }
          const overflow=await hall.locator('.hall-map').evaluate(el=>el.scrollWidth-el.clientWidth)
          assert.ok(overflow<=2,name+'/'+device+'/'+kind+' graph overflow '+overflow)
        }
        for(const attr of ['data-es2-reduce-motion','data-es2-reduce-flashing']){
          await page.evaluate(a=>document.documentElement.setAttribute(a,'true'),attr)
          assert.equal(await hall.isVisible(),true)
          assert.equal(await page.locator('[data-es4-entry]').isVisible(),true)
          await page.evaluate(a=>document.documentElement.removeAttribute(a),attr)
        }
        assert.deepEqual(errors,[],name+'/'+device)
        report.push({engine:name,device,width,height,status:'passed'})
        await writeFile(dir+'/report.json',JSON.stringify(report,null,2))
      }catch(error){
        // Preserve the exact failing viewport before disposing the page.
        await page.screenshot({path:dir+'/'+name+'-'+device+'-failure.png'}).catch(()=>{})
        console.error('Hall browser failure: '+name+'/'+device)
        throw error
      }finally{await context.close()}
    })
}
assert.equal(report.length,cases.length)
console.log('PASS '+report.length+' real application viewport checks')
