import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'
import { activateControlsStart, readControlsStartGeometry } from './controls-start-profile.mjs'

const target = process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173/'
const directory = 'artifacts/es4-controls-browser'
await mkdir(directory, { recursive: true })
const sizes = [
  ['portrait-320', 320, 640, true], ['portrait-402', 402, 874, true],
  ['landscape-874', 874, 402, true], ['tablet-768', 768, 1024, true],
  ['desktop-1440', 1440, 900, false],
]
for (const [name, driver] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await driver.launch({ headless: true, ...(name === 'chromium' ? { args: ['--no-sandbox'] } : {}) })
  try {
    for (const [device, width, height, touch] of sizes) {
      const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', locale: 'en' })
      const page = await context.newPage()
      const label = name + '/' + device
      try {
        await page.addInitScript(() => localStorage.setItem('eclipse-survivors.accessibility.v1', JSON.stringify({ joystickSide: 'left', skipRewardReveal: true })))
        await page.goto(target, { waitUntil: 'domcontentloaded' })
        await page.locator('.es2-start').waitFor({ state: 'visible', timeout: 30000 })
        // Exercise the actual settings selector, not just CSS overrides.
        await page.locator('.es2-top-actions [data-es2-settings]').click()
        await page.locator('#es2-side').click()
        await page.locator('#es2-side-listbox [data-es2-value="right"]').click()
        await page.locator('.es2-close').click()
        try {
          await activateControlsStart(page, touch)
          await page.waitForFunction(() => window.__test?.mode === 'play')
        } catch (error) {
          const details = await readControlsStartGeometry(page).catch(() => null)
          const path = directory + '/' + name + '-' + device + '-start-failure'
          await Promise.allSettled([
            writeFile(path + '.json', JSON.stringify({ label, details, error: String(error) }, null, 2)),
            page.screenshot({ path: path + '.png', timeout: 4000 }),
          ])
          throw error
        }
        const q = page.locator('[data-hero-special]')
        await q.waitFor({ state: 'visible' })
        const qb = await q.boundingBox()
        assert.ok(qb && qb.x >= 0 && qb.x + qb.width < width / 2 && qb.width >= 44 && qb.height >= 44, label + ': mirrored Q bounds ' + JSON.stringify(qb))
        const pos = () => page.evaluate(() => window.__test.position.x)
        const moving = async x => page.waitForFunction(x => window.__test.position.x > x + 3, x)
        const pointer = (selector, type, id, x, y) => page.evaluate(({ selector, type, id, x, y }) => {
          const el = document.querySelector(selector)
          const r = el.getBoundingClientRect()
          el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: id, clientX: r.x + r.width * x, clientY: r.y + r.height * y, isPrimary: id === 41 }))
        }, { selector, type, id, x, y })
        const release = id => page.evaluate(id => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: id, pointerType: 'touch' })), id)
        if (touch) {
          const pad = page.locator('[data-testid="es2-stick"]')
          const dash = page.locator('[data-testid="es2-dash"]')
          const pb = await pad.boundingBox(), db = await dash.boundingBox()
          assert.ok(pb && db && pb.x > width / 2 && db.x + db.width < width / 2, label + ': mirrored pad/dash')
          assert.ok(qb.x + qb.width <= db.x + 1 || db.x + db.width <= qb.x + 1 || qb.y + qb.height <= db.y + 1 || db.y + db.height <= qb.y + 1, label + ': Q/dash overlap')
          const before = await pos()
          await pointer('[data-testid="es2-stick"]', 'pointerdown', 41, .92, .5)
          await moving(before)
          await pointer('[data-hero-special]', 'pointerdown', 42, .5, .5)
          await page.waitForFunction(() => document.querySelector('[data-hero-special]').dataset.ready === 'false')
          await release(42)
          await moving(await pos())
        } else {
          const before = await pos()
          await page.keyboard.down('ArrowRight')
          await moving(before)
          await page.keyboard.press('q')
          await page.waitForFunction(() => document.querySelector('[data-hero-special]').dataset.ready === 'false')
          await moving(await pos())
        }
        await page.evaluate(() => window.__test.level())
        await page.waitForFunction(() => window.__test.mode === 'level')
        const frozen = await pos()
        await page.locator('.es2-dialog-choice [data-choice]').first().waitFor({ state: 'visible' })
        assert.equal(await pos(), frozen, label + ': reward must freeze simulation')
        // Choose through the real dialog while the movement input remains down.
        await page.keyboard.press('1')
        await page.waitForFunction(() => window.__test.mode === 'play')
        await moving(frozen)
        // Release the original input while another choice is still open.
        await page.evaluate(() => window.__test.level())
        await page.waitForFunction(() => window.__test.mode === 'level')
        if (touch) await release(41)
        else await page.keyboard.up('ArrowRight')
        await page.locator('.es2-dialog-choice [data-choice]').first().waitFor({ state: 'visible' })
        await page.keyboard.press('1')
        await page.waitForFunction(() => window.__test.mode === 'play')
        await page.waitForFunction(() => Math.abs(window.__test.velocity.x) < 1)
        if (touch) {
          const before = await pos()
          // Direct canvas contact tests the shared floating stick input path.
          await pointer('#game', 'pointerdown', 41, .85, .53)
          await moving(before)
          await release(41)
        }
        await page.screenshot({ path: directory + '/' + name + '-' + device + '.png' })
        console.log('PASS ' + label + ': handedness, simultaneous cast, reward hold/release, canvas movement')
      } finally { await context.close() }
    }
  } finally { await browser.close() }
}
