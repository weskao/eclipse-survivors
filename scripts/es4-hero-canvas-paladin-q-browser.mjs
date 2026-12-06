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
assert.ok(['crimson-paladin', 'knight', 'wizard'].includes(hero), 'Choose an authored ordinary East Q')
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
    const attempts = []
    let accepted
    for (let attempt = 0; attempt < (hero === 'wizard' ? 5 : 3) && !accepted; attempt++) {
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
          const trace = { trusted: false, paints: [], states: [], decoded: [] }
          window.__paladinQCanvas = trace
          const decode = HTMLImageElement.prototype.decode
          HTMLImageElement.prototype.decode = async function () {
            const value = await decode.call(this)
            if (this.src.includes(path)) trace.decoded.push(new URL(this.src).pathname)
            return value
          }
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
        if (hero === 'wizard' && attempt < 2 &&
            await page.evaluate(() => window.__test?.heroSpecialAimDirection === 0)) {
          // Use the real pause control while the opening East pages finish
          // decoding. No harness changes simulation state or combat aim.
          if (touch) await page.locator('[data-es2-pause]').tap()
          else await page.keyboard.press('p')
          await page.waitForFunction(() => window.__test?.mode === 'paused')
          try {
            await page.waitForFunction(() => window.__test?.heroSpecialCanvasReady === true, null, { timeout: 3500 })
          } catch (error) { if (error.name !== 'TimeoutError') throw error }
          if (touch) await page.locator('#resume').tap()
          else await page.keyboard.press('p')
        }
        const special = page.locator('button[data-hero-special][data-ready="true"]')
        await special.waitFor()
        // Observe the ordinary selected-hero preload instead of using a fixed
        // wait that can miss the first cel under desktop or portrait load.
        const paths = first.manifest.pages.map(page => clip + page.file)
        const isReady = paths => window.__test?.mode === 'play' && window.__test.heroSpecialAimDirection === 0 &&
          window.__test.heroSpecialCanvasReady === true &&
          paths.every(path => window.__paladinQCanvas.decoded.includes(path))
        try {
          await page.waitForFunction(isReady, paths, { timeout: 520 })
        } catch (error) {
          if (error.name !== 'TimeoutError' || hero !== 'wizard') throw error
          // A normal opening attack may face a different way before decode.
          // Reposition with real controls so natural targets can approach from East.
          for (const distance of [230 + 50 * (attempt % 3), 185]) {
            if (await page.evaluate(() => window.__test?.mode === 'level'))
              await press(page.locator('button.es2-choice:not([disabled]):visible').first())
            if (!await page.evaluate(isReady, paths)) await crossWest(page, context, touch, distance)
            try {
              await page.waitForFunction(isReady, paths, { timeout: 6000 })
              break
            } catch (error) { if (error.name !== 'TimeoutError') throw error }
          }
          assert.ok(await page.evaluate(isReady, paths), 'No preloaded East opening or natural East target observed')
        }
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
        const continuousAction = hasContinuousAction(trace, 12)
        const result = { profile, pass: distinctFrames === 12 && continuousAction, distinctFrames, trace,
          continuousAction, sourceVerified: true, manifestSHA256 }
        if (result.pass) {
          await page.screenshot({ path: `${output}/${profile}.png` })
          accepted = result
        } else attempts.push({ distinctFrames, trace })
      } catch (error) {
        const observed = await context.pages()[0]?.evaluate(() => ({
          mode: window.__test?.mode, time: window.__test?.time, position: window.__test?.position,
          aim: window.__test?.heroSpecialAimDirection, ready: window.__test?.heroSpecialCanvasReady,
          decoded: window.__paladinQCanvas?.decoded.length,
        })).catch(() => undefined)
        attempts.push({ error: String(error), errors, observed })
      } finally {
        await context.close()
      }
    }
    results.push({ ...(accepted ?? { profile, pass: false }), attempts })
    console.log(JSON.stringify(results.at(-1)))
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

async function crossWest(page, context, touch, distance) {
  const origin = await page.evaluate(() => window.__test.position.x)
  let stop
  try {
    if (touch) {
      const stick = await page.getByTestId('es2-stick').boundingBox()
      assert.ok(stick)
      const session = await context.newCDPSession(page)
      stop = async () => {
        try { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
        finally { await session.detach() }
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
        { id: 1, x: stick.x + stick.width * .1, y: stick.y + stick.height * .5 },
      ] })
      const dash = await page.getByTestId('es2-dash').boundingBox()
      if (dash) await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
        { id: 1, x: stick.x + stick.width * .1, y: stick.y + stick.height * .5 },
        { id: 2, x: dash.x + dash.width / 2, y: dash.y + dash.height / 2 },
      ] })
    } else {
      stop = () => page.keyboard.up('ArrowLeft')
      await page.keyboard.down('ArrowLeft')
      await page.keyboard.press('Space')
    }
    await page.waitForFunction(({ origin, distance }) => window.__test.mode !== 'play' ||
      origin - window.__test.position.x >= distance, { origin, distance }, { timeout: 9000 })
  } finally { await stop?.() }
}

