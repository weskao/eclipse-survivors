import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { mkdir } from 'node:fs/promises'

const target = new URL('/tests/es2/result-preview/', process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173/').href
const dir = 'artifacts/es4-result-skills-browser'
await mkdir(dir, { recursive: true })
for (const [name, driver] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await driver.launch({ headless: true, ...(name === 'chromium' ? { args: ['--no-sandbox'] } : {}) })
  try {
    for (const [device, width, height, touch] of [['desktop',1440,900,false],['portrait',320,640,true],['landscape',874,402,true]]) {
      const context = await browser.newContext({ viewport: { width,height }, hasTouch:touch, isMobile:touch, deviceScaleFactor:1, reducedMotion:'reduce' })
      const page = await context.newPage()
      try {
        await page.goto(target, {waitUntil:'domcontentloaded'})
        const root = page.locator('.es2-result-skills')
        const icons = root.locator('[data-result-skill]')
        const detail = root.locator('[data-result-skill-detail]')
        await root.waitFor({state:'visible'})
        for (let outcome=0; outcome<2; outcome++) {
          assert.equal(await icons.count(),6)
          const first = icons.nth(0), second = icons.nth(1)
          if (!touch) {
            await first.scrollIntoViewIfNeeded()
            const before = await first.boundingBox()
            await first.hover()
            await detail.waitFor({state:'visible'})
            const after = await first.boundingBox()
            assert.ok(before && after && Math.abs(before.y-after.y)<2, name+': hover must not shift icon')
            await page.mouse.move(2,2)
            await detail.waitFor({state:'hidden'})
            await first.hover()
            await detail.waitFor({state:'visible'})
            await first.click()
            await second.hover()
            assert.equal(await first.getAttribute('aria-pressed'),'true')
            assert.equal(await detail.getAttribute('data-pinned'),'true')
          } else {
            await first.tap()
            await detail.waitFor({state:'visible'})
            assert.equal(await first.getAttribute('aria-pressed'),'true')
          }
          const title = await detail.textContent()
          await root.locator('[data-result-skill-next]').click()
          assert.equal(await icons.count(),6)
          assert.equal(await detail.textContent(),title)
          const rows = await icons.evaluateAll(els=>new Set(els.map(el=>Math.round(el.getBoundingClientRect().top))).size)
          assert.ok(rows<=2,name+'/'+device+': at most two rows')
          const overflow = await root.evaluate(el=>el.scrollWidth-el.clientWidth)
          assert.ok(overflow<=1,name+'/'+device+': horizontal overflow')
          await page.screenshot({path:dir+'/'+name+'-'+device+'-'+outcome+'.png'})
          await page.locator('[data-result-preview-outcome]').click()
          await detail.waitFor({state:'hidden'})
          assert.equal(await icons.first().getAttribute('data-result-skill'),'hero-active')
        }
        console.log('PASS '+name+'/'+device+' result skills')
      } finally { await context.close() }
    }
  } finally { await browser.close() }
}
