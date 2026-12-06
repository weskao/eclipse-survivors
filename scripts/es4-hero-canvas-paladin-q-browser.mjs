/** Observe the exact ordinary East Q after a trusted input and real ability cost. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { checkoutStamp, hasContinuousAction, proveCanvasSource, requireLoopback } from './es4-hero-canvas-evidence.mjs'

const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
requireLoopback(target)
assert.ok(!target.search && !target.hash, 'Use the ordinary Battle URL without any query flags')
const checkout = checkoutStamp()
const hero = process.env.ES4_CANVAS_Q_HERO ?? 'crimson-paladin'
assert.ok(['crimson-paladin', 'knight'].includes(hero), 'Choose an authored ordinary East Q')
const clip = '/docs/art-review/es4-hero-canvas/' + hero + '/q-e/'
const output = 'artifacts/es4-hero-canvas-q-' + hero + '-e'
await mkdir(output, { recursive: true })
const first = await proveCanvasSource(target.origin, clip + 'manifest.json', checkout)
assert.equal(first.manifest.frames.length, 12)
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'], headless: true,
})
const results = []
try {
  for (const touch of [false, true]) {
    const profile = touch ? 'portrait' : 'desktop'
    const context = await browser.newContext({
      viewport: touch ? { width: 402, height: 874 } : { width: 1200, height: 800 },
      hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1,
    })
    const errors = []
    try {
      const page = await context.newPage()
      await page.route('**/*', route => new URL(route.request().url()).origin === target.origin ? route.continue() : route.abort())
      page.on('pageerror', error => errors.push(error.message))
      await page.addInitScript(path => {
        const trace = { trusted: false, paints: [], states: [] }
        window.__paladinQCanvas = trace
        addEventListener('keydown', event => {
          if (event.isTrusted && event.code === 'KeyQ' && window.__test?.mode === 'play') trace.trusted = true
        }, true)
        addEventListener('pointerdown', event => {
          if (event.isTrusted && event.pointerType === 'touch' && window.__test?.mode === 'play' &&
              event.target?.closest?.('button[data-hero-special]')) trace.trusted = true
        }, true)
        const draw = CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
          const api = window.__test
          if (trace.trusted && this.canvas.id === 'game' &&
              trace.states.at(-1)?.tick !== api?.frames && trace.states.length < 120) {
            trace.states.push({ tick: api?.frames, time: api?.time, mode: api?.mode,
              pose: api?.heroVisualPose, specialDirection: api?.heroSpecialVisualDirection })
          }
          if (trace.trusted && this.canvas.id === 'game' && api?.mode === 'play' && api.heroVisualPose === 'cast' &&
              args.length === 8 && typeof image?.src === 'string' && image.src.includes(path)) {
            trace.paints.push({
              file: new URL(image.src).pathname.split('/').at(-1),
              args, tick: api.frames, hp: api.hp, specialDirection: api.heroSpecialVisualDirection,
            })
          }
          return draw.call(this, image, ...args)
        }
      }, clip)
      await page.goto(target.href, { waitUntil: 'domcontentloaded' })
      const press = locator => touch ? locator.tap() : locator.click()
      const start = page.locator('.es2-start')
      const summary = page.locator('[data-es2-expedition-summary]')
      await start.waitFor()
      if (await summary.getAttribute('data-run-mode') !== 'quick') {
        const quick = page.locator('button[data-es2-mode-id="quick"]')
        if (!await quick.isVisible()) await press(summary)
        await press(quick)
      }
      const card = page.locator('button[data-hero="' + hero + '"], button[data-hero-id="' + hero + '"]')
      if (!await card.isVisible()) await press(summary)
      await press(card)
      assert.equal(await card.getAttribute('aria-pressed'), 'true')
      await press(start)
      await page.waitForFunction(() => window.__test?.mode === 'play')
      const special = page.locator('button[data-hero-special][data-ready="true"]')
      await special.waitFor()
      if (hero === 'knight') await page.waitForTimeout(140)
      const before = await page.evaluate(() => window.__test.hp)
      if (touch) await special.tap()
      else await page.keyboard.press('q')
      await page.waitForFunction(() => document.querySelector('button[data-hero-special]')?.getAttribute('data-ready') === 'false')
      await page.waitForFunction(() => {
        const api = window.__test, trace = window.__paladinQCanvas
        return trace.states.some(state => state.specialDirection !== undefined) &&
          (api.mode !== 'play' || api.heroSpecialVisualDirection === undefined)
      }, null, { timeout: 8500 })
      const after = await page.evaluate(() => window.__test.hp)
      const { trusted, paints, states } = await page.evaluate(() => window.__paladinQCanvas)
      await writeFile(`${output}/${profile}-real-states.json`, JSON.stringify(states, null, 2) + '\n')
      assert.ok(trusted, 'Q must originate in a real player gesture')
      if (hero === 'crimson-paladin') assert.ok(after < before, 'Paladin still spends the original HP')
      const { manifest, manifestSHA256 } = await proveCanvasSource(target.origin, clip + 'manifest.json', checkout)
      assert.equal(manifestSHA256, first.manifestSHA256)
      const direction = manifest.direction
      const activeStates = states.filter(state => state.specialDirection !== undefined)
      assert.ok(activeStates.length > 0 && activeStates.every(state => state.specialDirection === direction),
        'The real visual Q facing must remain the activation heading')
      const trace = [], ticks = new Set()
      for (const { file, args, tick, hp, specialDirection } of paints) {
        if (hero === 'crimson-paladin') assert.ok(hp < before, 'No Paladin Q cel before the real HP cost')
        assert.equal(specialDirection, direction, 'No ordinary basic cast may paint an authored Q cel')
        assert.ok(!ticks.has(tick), 'Exactly one body per observed Battle tick')
        ticks.add(tick)
        const index = manifest.frames.findIndex(entry => manifest.pages[entry.page].file === file &&
          entry.rect.every((value, i) => value === args[i]))
        assert.ok(index >= 0, 'Exact authored source rectangle')
        const { anchor, rect } = manifest.frames[index], scale = manifest.scale
        const expected = [-anchor[0] * scale, 4 - anchor[1] * scale, rect[2] * scale, rect[3] * scale]
        assert.ok(expected.every((value, i) => Math.abs(value - args[i + 4]) < 1e-5), 'Scaled from the single planted anchor')
        trace.push({ tick, index })
      }
      assert.deepEqual(errors, [])
      const distinctFrames = new Set(trace.map(sample => sample.index)).size
      await page.screenshot({ path: `${output}/${profile}.png` })
      results.push({ profile, pass: distinctFrames === 12, distinctFrames, trace,
        continuousAction: hasContinuousAction(trace, 12), sourceVerified: true, manifestSHA256 })
    } catch (error) {
      results.push({ profile, pass: false, error: String(error), errors })
    } finally {
      console.log(JSON.stringify(results.at(-1)))
      await context.close()
    }
  }
} finally {
  await browser.close()
  await writeFile(`${output}/report.json`, JSON.stringify({ provisional: true, ...checkout, results }, null, 2) + '\n')
  const records = results.map(result => ({
    ...checkout, scene: 'battle-canvas', route: 'ordinary', hero, profile: result.profile, action: 'q',
    direction: 'e', pass: result.pass, distinctFrames: result.distinctFrames ?? 0,
    wholeFrame: result.pass, controlsVerified: result.pass, sourceVerified: result.sourceVerified ?? false,
    manifestSHA256: result.manifestSHA256, continuousAction: result.continuousAction ?? false,
  }))
  await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
}
process.exitCode = results.length === 2 && results.every(test => test.pass) ? 0 : 1

