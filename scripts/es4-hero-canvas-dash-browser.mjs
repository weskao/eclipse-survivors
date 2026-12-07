/** Verify a directional authored dash against real ordinary Battle travel. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { checkoutStamp, dashAttemptEvidence, hasContinuousAction, proveCanvasSource, requireLoopback } from './es4-hero-canvas-evidence.mjs'

const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
requireLoopback(target)
assert.ok(target.pathname === '/' && !target.search && !target.hash, 'Use the unmodified ordinary Battle URL')
const checkout = checkoutStamp()
const hero = process.env.ES4_CANVAS_DASH_HERO ?? 'knight'
const direction = process.env.ES4_CANVAS_DASH_DIRECTION ?? 's'
assert.ok(['knight', 'crimson-paladin', 'shadowblade', 'wizard', 'spirit-summoner', 'ranger'].includes(hero))
const travel = new Map(Object.entries({
  e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1],
  w: [-1, 0], nw: [-1, -1], n: [0, -1], ne: [1, -1],
}))
const vector = travel.get(direction)
assert.ok(vector, 'Choose an exact authored dash')
const norm = Math.hypot(...vector)
const axis = { x: vector[0] / norm, y: vector[1] / norm }
const project = vector => vector ? vector.x * axis.x + vector.y * axis.y : 0
const matches = vector => project(vector) > 0 &&
  Math.abs(vector.x * axis.y - vector.y * axis.x) <= project(vector) * Math.tan(Math.PI / 8) + 1e-5
const path = '/docs/art-review/es4-hero-canvas/' + hero + '/dash-' + direction + '/'
const output = 'artifacts/es4-hero-canvas-dash-' + hero + '-' + direction
await mkdir(output, { recursive: true })
const expected = await proveCanvasSource(target.origin, path + 'manifest.json', checkout)
assert.equal(expected.manifest.frames.length, 6)
assert.equal(expected.manifest.direction, Array.from(travel.keys()).indexOf(direction))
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
    const errors = [], attempts = []
    try {
      const page = await context.newPage()
      await page.route('**/*', route => new URL(route.request().url()).origin === target.origin ? route.continue() : route.abort())
      page.on('pageerror', error => errors.push(error.message))
      await page.addInitScript(dir => {
        const evidence = { paints: [], state: [], decor: [], trustedGestures: 0 }
        window.__ordinaryDashEvidence = evidence
        addEventListener('keydown', event => {
          if (event.isTrusted && event.code === 'Space' && window.__test?.mode === 'play') evidence.trustedGestures++
        }, true)
        addEventListener('pointerdown', event => {
          if (event.isTrusted && event.pointerType === 'touch' && window.__test?.mode === 'play' &&
              event.target?.closest?.('[data-testid="es2-dash"]')) evidence.trustedGestures++
        }, true)
        const draw = CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
          const api = window.__test
          if (evidence.trustedGestures && this.canvas.id === 'game' && api?.mode === 'play' && api.heroVisualPose === 'dash') {
            if (evidence.state.at(-1)?.tick !== api.frames && evidence.state.length < 300)
              evidence.state.push({ tick: api.frames, velocity: api.velocity })
            if (typeof image?.src === 'string' && image.src.includes(dir) && args.length === 4)
              evidence.decor.push({ file: new URL(image.src).pathname.split('/').at(-1), args, tick: api.frames })
            if (typeof image?.src === 'string' && image.src.includes(dir) && args.length === 8 && evidence.paints.length < 300)
              evidence.paints.push({ file: new URL(image.src).pathname.split('/').at(-1), args,
                tick: api.frames, velocity: api.velocity })
          }
          return draw.call(this, image, ...args)
        }
      }, path)
      await page.goto(target.href, { waitUntil: 'domcontentloaded' })
      const press = locator => touch ? locator.tap() : locator.click()
      const start = page.locator('.es2-start')
      await start.waitFor()
      const card = page.locator(`button[data-hero="${hero}"], button[data-hero-id="${hero}"]`)
      if (!await card.isVisible()) await press(page.locator('[data-es2-expedition-navigation]'))
      await press(card)
      assert.equal(await card.getAttribute('aria-pressed'), 'true')
      await press(start)
      await page.waitForFunction(() => window.__test?.mode === 'play')
      let accepted
      for (let attempt = 0; attempt < 9; attempt++) {
        if (await page.evaluate(() => window.__test.mode) === 'level')
          await press(page.locator('button.es2-choice:not([disabled]):visible').first())
        if (await page.evaluate(() => window.__test.mode) !== 'play') break
        const control = await startTravel(page, context, touch, axis)
        let before, walkSpeed, gestureCount
        try {
          const origin = await page.evaluate(() => window.__test.position)
          await page.waitForFunction(({ origin, axis }) => {
            const api = window.__test, here = api.position
            return api.mode !== 'play' || (here.x - origin.x) * axis.x + (here.y - origin.y) * axis.y > 105
          }, { origin, axis }, { timeout: 3500 }).catch(error => { if (error.name !== 'TimeoutError') throw error })
          if (await page.evaluate(() => window.__test.mode) !== 'play') continue
          walkSpeed = project(await page.evaluate(() => window.__test.velocity))
          const start = await page.evaluate(() => ({
            tick: window.__test.frames, gestures: window.__ordinaryDashEvidence.trustedGestures,
          }))
          before = start.tick
          gestureCount = start.gestures
          await control.dash()
          await page.waitForFunction(tick => {
            const api = window.__test, evidence = window.__ordinaryDashEvidence
            return api.mode !== 'play' || (evidence.state.some(s => s.tick > tick) && api.heroVisualPose !== 'dash')
          }, before, { timeout: 3000 }).catch(error => { if (error.name !== 'TimeoutError') throw error })
        } finally { await control.stop() }
        const capture = await page.evaluate(({ after, gestures }) => {
          const { paints, state, decor, trustedGestures } = window.__ordinaryDashEvidence
          const through = window.__test.frames
          const fromThisDash = sample => sample.tick > after && sample.tick <= through
          return { paints: paints.filter(fromThisDash), state: state.filter(fromThisDash),
            decor: decor.filter(fromThisDash), trusted: trustedGestures > gestures, through }
        }, { after: before, gestures: gestureCount })
        const frames = dashAttemptEvidence(capture.paints, expected.manifest, before, capture.through)
        const inputVerified = capture.trusted && capture.state.some(sample =>
          matches(sample.velocity) && project(sample.velocity) > Math.max(0, walkSpeed) * 1.35)
        attempts.push({ ...frames, inputVerified })
        if (frames.continuous && inputVerified) {
          accepted = { ...capture, inputVerified }
          break
        }
      }

      const { manifest, manifestSHA256 } = await proveCanvasSource(target.origin, path + 'manifest.json', checkout)
      assert.equal(manifestSHA256, expected.manifestSHA256)
      assert.ok(accepted, 'No single genuine directional dash painted all six exact cels continuously')
      const { paints, decor, inputVerified } = accepted
      const trace = [], ticks = new Set()
      for (const { file, args, tick, velocity } of paints) {
        assert.ok(matches(velocity), 'The body may paint only for the exact observed travel octant')
        assert.ok(!ticks.has(tick), 'One exact full body per live Battle tick')
        ticks.add(tick)
        const index = manifest.frames.findIndex(entry => manifest.pages[entry.page].file === file &&
          entry.rect.every((value, i) => value === args[i]))
        assert.ok(index >= 0)
        const { rect, anchor } = manifest.frames[index], s = manifest.scale
        assert.ok([-anchor[0] * s, 4 - anchor[1] * s, rect[2] * s, rect[3] * s]
          .every((value, i) => Math.abs(value - args[i + 4]) < 1e-5))
        trace.push({ tick, index })
      }
      const cosmeticNames = new Set((manifest.cosmetics ?? []).map(asset => asset.file))
      assert.ok(decor.every(sample => cosmeticNames.has(sample.file)), 'No unrelated decoration in a dash')
      for (const asset of manifest.cosmetics ?? []) {
        const samples = decor.filter(sample => sample.file === asset.file)
        assert.deepEqual(samples.map(sample => sample.tick), paints.map(paint => paint.tick))
        const geometry = [...asset.offset, asset.width * asset.scale, asset.height * asset.scale]
        assert.ok(samples.every(sample => geometry.every((v, i) => Math.abs(v - sample.args[i]) < 1e-5)))
      }
      assert.deepEqual(errors, [])
      const distinctFrames = new Set(trace.map(sample => sample.index)).size
      await page.screenshot({ path: `${output}/${profile}.png` })
      const continuousAction = hasContinuousAction(trace, 6)
      results.push({ profile, pass: distinctFrames === 6 && continuousAction, distinctFrames, trace, inputVerified,
        continuousAction, sourceVerified: true, manifestSHA256, attempts })
    } catch (error) {
      results.push({ profile, pass: false, error: String(error), errors, attempts })
    } finally {
      console.log(JSON.stringify(results.at(-1)))
      await context.close()
    }
  }
} finally {
  await browser.close()
  await writeFile(`${output}/report.json`, JSON.stringify({ provisional: true, ...checkout, results }, null, 2) + '\n')
  const records = results.map(r => ({
    ...checkout, scene: 'battle-canvas', route: 'ordinary', hero, direction, action: 'dash', profile: r.profile,
    pass: r.pass, distinctFrames: r.distinctFrames ?? 0, wholeFrame: r.pass, controlsVerified: r.inputVerified ?? false,
    sourceVerified: r.sourceVerified ?? false, manifestSHA256: r.manifestSHA256, continuousAction: r.continuousAction ?? false,
  }))
  await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
}
process.exitCode = results.length === 2 && results.every(r => r.pass) ? 0 : 1

async function startTravel(page, context, touch, axis) {
  if (!touch) {
    const keys = []
    if (axis.x) keys.push(axis.x > 0 ? 'ArrowRight' : 'ArrowLeft')
    if (axis.y) keys.push(axis.y > 0 ? 'ArrowDown' : 'ArrowUp')
    for (const key of keys) await page.keyboard.down(key)
    return { dash: () => page.keyboard.press('Space'),
      async stop() { for (const key of keys) await page.keyboard.up(key) } }
  }
  const stick = page.getByTestId('es2-stick'), dash = page.getByTestId('es2-dash')
  await stick.waitFor()
  await dash.waitFor()
  const area = await stick.boundingBox()
  assert.ok(area)
  const session = await context.newCDPSession(page)
  const reach = axis.x && axis.y ? .29 / Math.SQRT1_2 : .38
  const offset = [.5 + reach * axis.x, .5 + reach * axis.y]
  const thumb = { id: 0, x: area.x + area.width * offset[0], y: area.y + area.height * offset[1] }
  const send = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  await send('touchStart', [thumb])
  return {
    async dash() {
      const box = await dash.boundingBox()
      assert.ok(box)
      await send('touchStart', [thumb, { id: 1, x: box.x + box.width / 2, y: box.y + box.height / 2 }])
    },
    async stop() { try { await send('touchEnd', []) } finally { await session.detach() } },
  }
}
