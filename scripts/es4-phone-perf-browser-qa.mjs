import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

const origin = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
const engine = process.env.PHONE_PERF_QA_ENGINE ?? 'chromium'
assert.ok(['chromium', 'webkit'].includes(engine))
const browser = engine === 'webkit' ? await webkit.launch() : await chromium.launch({
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
try {
  for (const [name, viewport, locale, perf, rig, interrupted] of [
    ['ordinary', { width: 390, height: 844 }, 'en', false, false, true],
    ['interrupted', { width: 390, height: 844 }, 'zh-TW', true, false, true],
    ['baseline', { width: 390, height: 844 }, 'zh-TW', true, false, false],
    ['candidate', { width: 640, height: 320 }, 'en', true, true, false],
  ]) {
    if (process.env.PHONE_PERF_QA_CASE && process.env.PHONE_PERF_QA_CASE !== name) continue
    const context = await browser.newContext({ viewport, locale, isMobile: true, hasTouch: true })
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === origin.origin ? route.continue() : route.abort())
      const page = await context.newPage()
      const errors = []
      const requests = []
      page.on('request', request => requests.push(request.url()))
      page.on('pageerror', error => errors.push(error.message))
      const url = new URL('/', origin)
      if (perf) url.searchParams.set('es4PhonePerfQa', '1')
      if (rig) url.searchParams.set('es4HeroRigQa', '1')
      const sampler = perf ? page.waitForResponse(response =>
        new URL(response.url()).pathname.endsWith('/PhoneBattlePerfQa.vue') && response.ok()) : null
      await page.goto(url.href)
      if (sampler) await sampler
      await page.locator('.es2-start').tap()
      await page.waitForFunction(() => window.__test?.mode === 'play' && window.__test.frames > 20)
      assert.equal(await page.locator('[data-es4-phone-perf-report]').count(), 0, 'no QA overlay during combat')
      if (!interrupted) {
        // A reward picker can appear in a normal run. Accept through the UI,
        // then wait for a fresh continuous segment; don't score CI timings.
        let uninterruptedSince = Date.now()
        const deadline = Date.now() + 85_000
        while (Date.now() - uninterruptedSince < 21_250) {
          const mode = await page.evaluate(() => window.__test.mode)
          if (mode === 'level') {
            await page.locator('.es2-dialog-choice [data-choice]').first().waitFor({ state: 'visible' })
            await page.keyboard.press('1')
            await page.waitForFunction(() => window.__test?.mode === 'play')
            uninterruptedSince = Date.now()
          } else assert.equal(mode, 'play', 'Battle stays active long enough to collect a sample')
          assert.ok(Date.now() < deadline, 'must make progress toward a continuous sample')
          await page.waitForTimeout(200)
        }
      }
      const home = page.locator('[data-es2-home]')
      if (!await home.isVisible()) await page.locator('[data-es2-info-toggle]').tap()
      await home.tap()
      await page.locator('[data-es2-home-accept]').tap()
      await page.waitForFunction(() => window.__test?.mode === 'menu')
      if (!perf) {
        assert.equal(await page.locator('[data-es4-phone-perf-interrupted], [data-es4-phone-perf-report]').count(), 0)
        assert.ok(!requests.some(url => url.includes('PhoneBattlePerfQa')), 'ordinary route does not load sampler')
      } else {
        const report = page.locator('[data-es4-phone-perf-report]')
        if (interrupted) {
          await page.locator('[data-es4-phone-perf-interrupted]').waitFor()
          assert.equal(await report.count(), 0, 'short run does not report misleading numbers')
        } else {
          const data = JSON.parse(await report.inputValue())
          assert.equal(data.mode, rig ? 'rig' : 'baseline')
          assert.ok(data.hero && data.runMode && Number.isFinite(data.startRunSeconds))
          assert.deepEqual(data.viewport, [viewport.width, viewport.height])
          assert.ok(data.elapsedMs >= 20_000 && data.frames > 0 && data.p95Ms >= data.medianMs)
          const dialog = page.getByRole('dialog')
          await dialog.evaluate(async node => {
            const animations = [...node.getAnimations(), ...(node.parentElement?.getAnimations() ?? [])]
            await Promise.allSettled(animations.filter(animation =>
              Number.isFinite(animation.effect?.getComputedTiming().endTime)).map(animation => animation.finished))
          })
          const bounds = await dialog.boundingBox()
          assert.ok(bounds && bounds.x >= 0 && bounds.y >= 0 &&
            bounds.x + bounds.width <= viewport.width + 1 && bounds.y + bounds.height <= viewport.height + 1,
          JSON.stringify({ viewport, bounds }))
        }
        await page.locator('[data-es4-phone-perf-done]').tap()
        await page.locator('[data-es4-phone-perf-done]').waitFor({ state: 'hidden' })
      }
      assert.deepEqual(errors, [])
      console.log('PASS', engine, name)
    } finally { await context.close() }
  }
} finally { await browser.close() }
