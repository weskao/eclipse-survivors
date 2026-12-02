import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

const target = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173/'
const directory = 'artifacts/es4-lobby-viewport-browser'
await mkdir(directory, { recursive: true })

for (const [engine, driver] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await driver.launch()
  try {
    for (const locale of ['zh-TW', 'en-US']) {
      const context = await browser.newContext({
        viewport: { width: 402, height: 874 }, deviceScaleFactor: 2,
        isMobile: true, hasTouch: true, locale, reducedMotion: 'reduce',
      })
      try {
        const page = await context.newPage()
        await page.goto(target, { waitUntil: 'domcontentloaded' })
        await page.locator('.es2-start').waitFor({ state: 'visible', timeout: 30000 })
        await page.evaluate(() => document.fonts.ready)
        // Simulate dynamic safe-area changes independently of the viewport height;
        // desktop Playwright cannot open an actual browser-owned Gemini panel.
        for (const [width, height, safeBottom] of [
          [402, 874, 0], [402, 690, 0], [402, 690, 34], [402, 874, 0],
          [874, 402, 0], [874, 342, 21], [874, 402, 0], [640, 320, 0],
          [932, 430, 0], [402, 874, 0],
        ]) {
          await page.setViewportSize({ width, height })
          await page.locator('.es2-menu').evaluate((el, inset) =>
            el.style.setProperty('--es2-lobby-safe-bottom', inset + 'px'), safeBottom)
          const label = engine + '-' + locale + '-' + width + 'x' + height + '-safe' + safeBottom
          // Wait for resize delivery, then assert the painted layout uses the entire visible viewport.
          await page.waitForFunction(() => {
            const root = document.querySelector('.es2-menu')
            return root && Math.abs(root.getBoundingClientRect().bottom -
              ((visualViewport?.offsetTop ?? 0) + (visualViewport?.height ?? innerHeight))) <= 2
          })
          for (const screen of ['heroes', 'modes']) {
            assert.equal(await page.locator('.es2-menu').getAttribute('data-es2-menu-page'), screen)
            const layout = await page.evaluate(() => {
              const root = document.querySelector('.es2-menu')
              const dock = document.querySelector('.es2-menu-action-bar')
              const scroll = document.querySelector('.es2-menu-scroll')
              const d = dock.getBoundingClientRect(), s = scroll.getBoundingClientRect()
              return {
                rootBottom: root.getBoundingClientRect().bottom,
                visibleBottom: (visualViewport?.offsetTop ?? 0) + (visualViewport?.height ?? innerHeight),
                dockBottom: d.bottom, dockTop: d.top, scrollBottom: s.bottom,
                safePadding: parseFloat(getComputedStyle(dock).paddingBottom),
                buttons: [...dock.querySelectorAll('button')].map(button => {
                  const r = button.getBoundingClientRect()
                  return { height: r.height, width: r.width, top: r.top, bottom: r.bottom,
                    padding: parseFloat(getComputedStyle(button).paddingTop),
                    hit: button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
                    fits: button.scrollWidth <= button.clientWidth + 2 }
                }),
              }
            })
            const detail = label + '-' + screen + ': ' + JSON.stringify(layout)
            assert.ok(Math.abs(layout.rootBottom - layout.visibleBottom) <= 2 &&
              Math.abs(layout.dockBottom - layout.visibleBottom) <= 2 &&
              Math.abs(layout.scrollBottom - layout.dockTop) <= 2, detail)
            assert.equal(layout.safePadding, Math.max(safeBottom, width > height ? 2 : 6), detail)
            assert.equal(layout.buttons.length, 2, detail)
            assert.ok(layout.buttons.every(b => b.height >= 44 && b.width >= 44 && b.hit && b.fits &&
              b.top >= layout.dockTop - 1 && b.bottom <= layout.visibleBottom - safeBottom + 1), detail)
            if (width > height) {
              assert.ok(layout.buttons.every(b => b.padding <= 3.1), detail)
              assert.ok(Math.abs(layout.buttons[0].height - layout.buttons[1].height) <= 1, detail)
              if (width >= 800) assert.ok(layout.buttons.every(b => b.height <= 54), detail)
            }
            if (screen === 'heroes') {
              const last = await page.locator('.es2-hero-select-card').last().evaluate(el => {
                const scroll = el.closest('.es2-menu-scroll')
                scroll.scrollTop = scroll.scrollHeight
                return el.getBoundingClientRect().bottom
              })
              assert.ok(last <= layout.dockTop + 2, detail + ': last hero obstructed')
              await page.locator('.es2-menu-scroll').evaluate(el => { el.scrollTop = 0 })
            }
            await page.screenshot({ path: directory + '/' + label + '-' + screen + '.png' })
            await page.locator('[data-es2-expedition-navigation]').tap()
          }
        }
      } finally { await context.close() }
    }
  } finally { await browser.close() }
  console.log('PASS ' + engine + ' lobby viewport, resize, rotation and compact landscape dock')
}
