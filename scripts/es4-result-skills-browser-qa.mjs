import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { mkdir } from 'node:fs/promises'

const target = new URL('/tests/es2/result-preview/', process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173/').href
const dir = 'artifacts/es4-result-skills-browser'
await mkdir(dir, { recursive: true })
for (const [name, driver] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await driver.launch({ headless: true, ...(name === 'chromium' ? { args: ['--no-sandbox'] } : {}) })
  try {
    for (const [device, width, height, touch] of [['desktop',1440,900,false],['compact-desktop',1280,720,false],['portrait',320,640,true],['portrait-modern',390,844,true],['landscape',874,402,true],['landscape-compact',568,320,true],['tablet-portrait',768,1024,true],['tablet-landscape',1024,768,true]]) {
      const context = await browser.newContext({ viewport: { width,height }, hasTouch:touch, isMobile:touch, deviceScaleFactor:1, reducedMotion:'reduce' })
      const page = await context.newPage()
      try {
        await page.goto(target, {waitUntil:'domcontentloaded'})
        const root = page.locator('.es2-result-skills')
        const icons = root.locator('[data-result-skill]')
        const detail = page.locator('[data-result-skill-detail]')
        const hero = page.locator('.es2-result-hero')
        const report = page.locator('.es2-result-report')
        const banner = page.locator('.es2-result-banner')
        const account = page.locator('.es2-result-account-dock')
        const login = account.locator('[data-es2-result-google-login]')
        const panel = page.locator('.es2-dialog-result')
        const body = panel.locator('.es2-dialog-body')
        const dock = page.locator('.es2-dialog-result .es2-dialog-actions')
        const strip = root.locator('.es2-result-skill-grid')
        await root.waitFor({state:'visible'})
        for (let outcome=0; outcome<2; outcome++) {
          assert.equal(await icons.count(),12)
          assert.equal(await banner.locator('p, .es2-result-mode, .es2-result-status').count(),0)
          assert.equal(await panel.locator('.es2-dialog-header .es2-result-mode').count(),1)
          assert.equal(await account.evaluate(el=>el.parentElement.classList.contains('es2-dialog-result')),true)
          const fixedGeometry = async () => Promise.all([account,dock].map(el=>el.boundingBox()))
          const fixedBefore = await fixedGeometry()
          for (const box of fixedBefore) assert.ok(box && box.y>=0 && box.y+box.height<=height+1, name+'/'+device+': persistent dock visible')
          const heroBefore = await hero.boundingBox()
          const stageBefore = await banner.boundingBox()
          assert.ok(heroBefore && stageBefore && heroBefore.height>0 && heroBefore.height>=stageBefore.height-3,name+'/'+device+': portrait uses full stage')
          const scrollport = touch && height>width ? body : report
          await scrollport.evaluate(el=>{el.scrollTop=el.scrollHeight})
          const fixedAfter = await fixedGeometry()
          for (let i=0;i<fixedBefore.length;i++) for (const key of ['x','y','width','height'])
            assert.ok(Math.abs(fixedBefore[i][key]-fixedAfter[i][key])<2,name+'/'+device+': dock moved while scrolling')
          if (!(touch && height>width) && width>=568 && height>300) {
            const heroAfter=await hero.boundingBox()
            for (const key of ['x','y','width','height']) assert.ok(Math.abs(heroBefore[key]-heroAfter[key])<2,name+'/'+device+': hero moved while scrolling report')
          }
          await scrollport.evaluate(el=>{el.scrollTop=0})
          await page.screenshot({path:dir+'/'+name+'-'+device+'-'+outcome+'-top.png'})
          if (outcome===0) {
            assert.equal(await login.isVisible(),true)
            const loginBox=await login.boundingBox()
            assert.ok(loginBox && loginBox.y>=0 && loginBox.y+loginBox.height<=height+1,name+'/'+device+': login visible before scrolling')
          }
          const first = icons.nth(0), second = icons.nth(1)
          await first.scrollIntoViewIfNeeded()
          const geometry = () => Promise.all([hero, report, root, dock, first].map(el=>el.boundingBox()))
          const before = await geometry()
          const stable = async () => {
            const after = await geometry()
            for (let i=0;i<before.length;i++) {
              assert.ok(before[i] && after[i], name+'/'+device+': geometry missing')
              for (const k of ['x','y','width','height']) {
                assert.ok(Math.abs(before[i][k]-after[i][k])<2, name+'/'+device+': layout shift '+i+'/'+k)
              }
            }
          }
          const bounded = async () => {
            const box=await detail.boundingBox(), actions=await dock.boundingBox()
            assert.ok(box && actions && box.x>=0 && box.y>=0 && box.x+box.width<=width+1 && box.y+box.height<=actions.y+1, name+'/'+device+': tooltip inside viewport and above actions')
            assert.equal(await detail.evaluate(el=>el.parentElement===document.body),true)
            assert.equal(await detail.getAttribute('role'),'tooltip')
          }
          if (!touch) {
            await first.hover()
            await detail.waitFor({state:'visible'})
            await stable()
            await bounded()
            await page.mouse.move(2,2)
            await detail.waitFor({state:'hidden'})
            await first.hover()
            await first.click()
            await detail.waitFor({state:'visible'})
            assert.equal(await first.getAttribute('aria-expanded'),'true')
            await stable()
            await second.hover()
            assert.equal(await second.getAttribute('aria-describedby'),await detail.getAttribute('id'))
            await stable()
            await page.keyboard.press('Escape')
            await detail.waitFor({state:'hidden'})
            await stable()
          } else {
            await first.tap()
            await detail.waitFor({state:'visible'})
            assert.equal(await first.getAttribute('aria-expanded'),'true')
            await stable()
            await bounded()
            await page.touchscreen.tap(2,2)
            await detail.waitFor({state:'hidden'})
            await stable()
          }
          const rows = await icons.evaluateAll(els=>new Set(els.map(el=>Math.round(el.getBoundingClientRect().top))).size)
          assert.equal(rows,1,name+'/'+device+': exactly one skill row')
          assert.ok(await root.evaluate(el=>el.scrollWidth-el.clientWidth)<=1,name+'/'+device+': no outer horizontal overflow')
          if (await strip.evaluate(el=>el.scrollWidth-el.clientWidth)>1) {
            if (!touch) await root.locator('[data-result-skill-next]').click()
            else await strip.evaluate(el=>{el.scrollLeft=el.scrollWidth})
            assert.ok(await strip.evaluate(el=>el.scrollLeft)>0,name+'/'+device+': remaining skills accessible')
          }
          await icons.last().scrollIntoViewIfNeeded()
          if (touch) await icons.last().tap()
          else await icons.last().hover()
          await detail.waitFor({state:'visible'})
          await bounded()
          await page.screenshot({path:dir+'/'+name+'-'+device+'-'+outcome+'.png'})
          if (outcome===0) {
            await page.keyboard.press('Escape')
            await login.click()
            await account.locator('[data-es2-result-cloud][data-state="synced"]').waitFor({state:'visible'})
            assert.equal(await page.getByRole('dialog').count(),1,name+'/'+device+': login never adds a nested dialog')
          }
          await page.locator('[data-result-preview-outcome]').click()
          await detail.waitFor({state:'hidden'})
          assert.equal(await icons.first().getAttribute('data-result-skill'),'hero-active')
        }
        console.log('PASS '+name+'/'+device+' result skills')
      } finally { await context.close() }
    }
  } finally { await browser.close() }
}
