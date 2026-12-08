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
    ['coverage', { width: 390, height: 844 }, 'zh-TW', true, true, false],
    ['blocked-coverage', { width: 390, height: 844 }, 'zh-TW', true, true, false],
    ['pixi-off', { width: 390, height: 844 }, 'en', true, true, false],
    ['pixi-on', { width: 390, height: 844 }, 'en', true, true, false],
    ['pixi-reduced', { width: 390, height: 844 }, 'en', true, true, false],
    ['pixi-blocked', { width: 390, height: 844 }, 'en', true, true, false],
  ]) {
    if (process.env.PHONE_PERF_QA_CASE && process.env.PHONE_PERF_QA_CASE !== name) continue
    const staged = name.endsWith('coverage')
    const pixiCompare = name.startsWith('pixi-')
    const pixiOn = pixiCompare && name !== 'pixi-off'
    const blocked = name === 'blocked-coverage'
    const attempts = new Set()
    const context = await browser.newContext({ viewport, locale, isMobile: true, hasTouch: true, deviceScaleFactor: pixiCompare ? 3 : 1, reducedMotion: name === 'pixi-reduced' ? 'reduce' : 'no-preference' })
    try {
      await context.route('**/*', route => {
        const url = new URL(route.request().url())
        if (url.origin !== origin.origin) return route.abort()
        const native = url.pathname.match(/(golem-idle-native-v1|crystal-sentinel-living)@3x\.webp$/)?.[1]
        if (staged && native && route.request().resourceType() === 'image') {
          attempts.add(native)
          if (blocked) return route.fulfill({ contentType: 'image/webp', body: 'invalid WebP' })
        }
        return route.continue()
      })
      await context.routeWebSocket(url => url.host === origin.host && url.searchParams.has('token'), socket => socket.close())
      const page = await context.newPage()
      if (name === 'pixi-blocked') await page.addInitScript(() => {
        const getContext = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (type, ...args) {
          if (['webgl', 'webgl2', 'experimental-webgl', 'webgpu'].includes(type)) return null
          return getContext.call(this, type, ...args)
        }
      })
      const errors = []
      const requests = []
      page.on('request', request => requests.push(request.url()))
      page.on('pageerror', error => errors.push(error.message))
      const url = new URL('/', origin)
      if (perf) url.searchParams.set('es4PhonePerfQa', '1')
      if (rig) url.searchParams.set('es4HeroRigQa', '1')
      if (staged) url.searchParams.set('es4RigCoverageQa', '1')
      if (pixiCompare) url.searchParams.set('es4PixiPerfQa', '1')
      if (pixiOn) url.searchParams.set('es4PixiSceneQa', '1')
      const sampler = perf ? page.waitForResponse(response =>
        new URL(response.url()).pathname.endsWith('/PhoneBattlePerfQa.vue') && response.ok()) : null
      await page.goto(url.href)
      if (sampler) await sampler
      await page.locator('.es2-start').tap()
      await page.waitForFunction(() => window.__test?.mode === 'play' && window.__test.frames > 20)
      assert.equal(await page.locator('[data-es4-phone-perf-report]').count(), 0, 'no QA overlay during combat')
      const downloadLink = page.locator('[data-es4-phone-perf-download]')
      assert.equal(await downloadLink.count(), 0, 'cannot download an active sample')
      if (staged) {
        for (const [kind, source] of [['golem', 'golem-idle-native-v1'], ['crystal-sentinel', 'crystal-sentinel-living']]) {
          const request = attempts.has(source) ? null : page.waitForResponse(response =>
            new URL(response.url()).pathname.endsWith(source + '@3x.webp') && response.request().resourceType() === 'image')
          assert.equal(await page.evaluate(id => window.__test.stageBattleRigCoverageQa(id), kind), true, kind)
          await request
          await page.waitForFunction(id => window.__test.battleRigQa?.enemies[id] === 1, kind)
          // Let the real renderer advance after the image response, whether decode succeeds or fails.
          await page.waitForTimeout(1250)
        }
        assert.equal(attempts.size, 2)
      }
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
      const backingSize = await page.locator('#game').evaluate(canvas => [canvas.width, canvas.height])
      const home = page.locator('[data-es2-home]')
      if (!await home.isVisible()) await page.locator('[data-es2-info-toggle]').tap()
      await home.tap()
      await page.locator('[data-es2-home-accept]').tap()
      await page.waitForFunction(() => window.__test?.mode === 'menu')
      if (!perf) {
        assert.equal(await page.locator('[data-es4-phone-perf-interrupted], [data-es4-phone-perf-report]').count(), 0)
        assert.equal(await downloadLink.count(), 0)
        assert.ok(!requests.some(url => url.includes('PhoneBattlePerfQa')), 'ordinary route does not load sampler')
      } else {
        const report = page.locator('[data-es4-phone-perf-report]')
        let receiptUrl
        if (interrupted) {
          await page.locator('[data-es4-phone-perf-interrupted]').waitFor()
          assert.equal(await report.count(), 0, 'short run does not report misleading numbers')
          assert.equal(await downloadLink.count(), 0, 'no download for a partial sample')
        } else {
          const text = await report.inputValue()
          const data = JSON.parse(text)
          const suggested = `es4-phone-${rig ? 'rig' : 'baseline'}${pixiCompare ? (pixiOn ? '-pixi-on' : '-pixi-off') : ''}-`
          await downloadLink.waitFor({ state:'visible', timeout:2500 })
          receiptUrl = await downloadLink.getAttribute('href')
          assert.ok(receiptUrl?.startsWith('blob:'))
          const pending = page.waitForEvent('download')
          await downloadLink.tap()
          const download = await pending
          assert.ok(download.suggestedFilename().startsWith(suggested))
          assert.ok(download.suggestedFilename().endsWith('.json'))
          const chunks = []
          for await (const chunk of await download.createReadStream()) chunks.push(chunk)
          assert.equal(Buffer.concat(chunks).toString('utf8'), text)
          assert.equal(await page.evaluate(async url => (await fetch(url)).ok, receiptUrl), true, 'link stays available while receipt is open')
          assert.equal(data.mode, rig ? 'rig' : 'baseline')
          assert.ok(Array.isArray(data.livingArtSubmitted.native) && Array.isArray(data.livingArtSubmitted.original))
          if (!rig) assert.deepEqual(data.livingArtSubmitted.native, [])
          if (staged) for (const kind of ['golem', 'crystal-sentinel']) {
            assert.ok(data.livingArtSubmitted[blocked ? 'original' : 'native'].includes(kind), JSON.stringify(data))
            if (blocked) assert.ok(!data.livingArtSubmitted.native.includes(kind), JSON.stringify(data))
          }
          if (pixiCompare) {
            const comparison = data.pixiComparison
            assert.ok(comparison, JSON.stringify(data))
            assert.equal(comparison.requested, pixiOn)
            assert.equal(comparison.biome, 0)
            assert.deepEqual(comparison.backingSize, backingSize)
            assert.notDeepEqual(comparison.backingSize, data.viewport.map(px => px * data.dpr))
            if (name === 'pixi-on') assert.ok(comparison.pixiPasses > 0)
            else assert.equal(comparison.pixiPasses, 0)
            if (name === 'pixi-blocked') assert.ok(comparison.canvasFallbacks > 0)
            if (name === 'pixi-off' || name === 'pixi-reduced') assert.equal(comparison.canvasFallbacks, 0)
          } else assert.equal('pixiComparison' in data, false)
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
        assert.equal(await downloadLink.count(), 0, 'Done clears the receipt and its download link')
        if (receiptUrl) assert.equal(await page.evaluate(async url => {
          try { await fetch(url); return false } catch { return true }
        }, receiptUrl), true, 'Done revokes the download URL')
      }
      assert.deepEqual(errors, [])
      console.log('PASS', engine, name)
    } finally { await context.close() }
  }
} finally { await browser.close() }
