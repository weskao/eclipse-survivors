/** Follow one real, natural Knight attack in ordinary Battle; never stage a target. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { checkoutStamp, hasContinuousAction, proveCanvasSource, requireLoopback } from './es4-hero-canvas-evidence.mjs'

const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
requireLoopback(target)
assert.ok(!target.search && !target.hash, 'Use the ordinary Battle URL with no query')
const checkout = checkoutStamp()
const clip = '/docs/art-review/es4-hero-canvas/knight/basic-s/'
const profileOnly = process.env.ES4_CANVAS_BASIC_PROFILE
assert.ok(profileOnly === undefined || ['desktop','portrait'].includes(profileOnly), 'Choose a supported profile')
const output = 'artifacts/es4-hero-canvas-knight-basic-s' + (profileOnly ? '-' + profileOnly : '')
const maximumAttempts = Number(process.env.ES4_CANVAS_BASIC_ATTEMPTS ?? 10)
assert.ok(Number.isInteger(maximumAttempts) && maximumAttempts > 0 && maximumAttempts <= 16)
await mkdir(output, { recursive: true })
const { manifest, manifestSHA256 } = await proveCanvasSource(target.origin, clip + 'manifest.json', checkout)
assert.ok(manifest.heroId === 'knight' && manifest.pose === 'basic' && manifest.direction === 2 && manifest.frames.length === 12)
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: ['--no-sandbox', '--disable-dev-shm-usage'], headless: true })
const results = []
try {
  for (const touch of [false, true]) {
    const profile = touch ? 'portrait' : 'desktop'
    if (profileOnly && profile !== profileOnly) continue
    const errors = [], attempts = []
    let passing
    for (let attempt = 0; attempt < maximumAttempts && !passing; attempt++) {
      const context = await browser.newContext({
        viewport: touch ? { width: 402, height: 874 } : { width: 1200, height: 800 },
        hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 3 : 1,
      })
      try {
        const page = await context.newPage()
        const candidates = []
        page.on('response', response => {
          const path = new URL(response.url()).pathname
          if (path.startsWith(clip)) candidates.push({ file: path.split('/').at(-1), status: response.status() })
        })
        await page.route('**/*', route => new URL(route.request().url()).origin === target.origin ? route.continue() : route.abort())
        page.on('pageerror', error => errors.push(error.message))
        await page.addInitScript(path => {
          const trace = { paints: [], swipes: [], trusted: false }
          window.__ordinaryKnightBasic = trace
          function trusted(event) {
            if (!event.isTrusted || window.__test?.mode !== 'play') return
            if (event.code?.startsWith('Arrow') || event.target?.closest?.('[data-testid="es2-stick"]')) trace.trusted = true
          }
          addEventListener('keydown', trusted, true)
          addEventListener('pointerdown', trusted, true)
          const draw = CanvasRenderingContext2D.prototype.drawImage
          CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
            const api = window.__test
            if (this.canvas.id === 'game' && api?.mode === 'play' && typeof image?.src === 'string') {
              const tick = api.frames, pose = api.heroVisualPose
              if (image.src.includes(path) && args.length === 8) {
                trace.paints.push({ file: new URL(image.src).pathname.split('/').at(-1), args, tick, pose })
              } else if (pose === 'attack' && image.src.includes('attack-knight.svg') && args.length === 4) {
                const m = this.getTransform(), alpha = this.globalAlpha
                // Undo the ordinary ribbon's visual sweep, not its simulation.
                const angle = Math.atan2(m.b, m.a) - ((1 - alpha ** (1 / .75)) - .5) * .68
                trace.swipes.push({ tick, angle, alpha })
              }
            }
            return draw.call(this, image, ...args)
          }
        }, clip)
        await page.goto(target.href, { waitUntil: 'domcontentloaded' })
        const use = locator => touch ? locator.tap() : locator.click()
        const start = page.locator('.es2-start'), menu = page.locator('[data-es2-expedition-summary]')
        await start.waitFor()
        if (await menu.getAttribute('data-run-mode') !== 'quick') {
          const quick = page.locator('button[data-es2-mode-id="quick"]')
          if (!await quick.isVisible()) await use(menu)
          await use(quick)
        }
        const card = page.locator('button[data-hero="knight"],button[data-hero-id="knight"]')
        if (!await card.isVisible()) await use(menu)
        await use(card)
        assert.equal(await card.getAttribute('aria-pressed'), 'true')
        await use(start)
        await page.waitForFunction(() => window.__test?.mode === 'play')
        // Vary how far north to walk, then let naturally spawned mobs close.
        // On later attempts first give the normal opening pack time to approach.
        const route = [105, 185, 240, 145, 65][attempt % 5]
        if (attempt >= 5) await page.waitForFunction(() => window.__test.mode !== 'play' || window.__test.time > 1.5)
        await walkNorth(page, context, touch, route)
        const initial = await page.evaluate(() => window.__test.time)
        let after = initial
        for (let round = 0; round < 3; round++) {
          await page.waitForFunction(from => {
            const t = window.__ordinaryKnightBasic
            return window.__test.mode !== 'play' || window.__test.time > from + 5.5 ||
              !!document.querySelector('.world-event-panel') ||
              (t.paints.filter(p => p.pose === 'attack').length > 18 && window.__test.heroVisualPose === 'idle')
          }, after, { timeout: 14000 }).catch(error => { if (error.name !== 'TimeoutError') throw error })
          const mode = await page.evaluate(() => window.__test.mode)
          const reward = mode === 'level' ? page.locator('button.es2-choice:not([disabled]):visible').first()
            : page.locator('button[data-world-choice]:visible:not(:disabled)').first()
          if (!await reward.isVisible()) break
          // The player's real reward could cut off a swing. Resolve it
          // normally and look for the next genuine complete sequence.
          await use(reward)
          await page.waitForFunction(() => ['play','result'].includes(window.__test.mode))
          if (await page.evaluate(() => window.__test.mode) !== 'play') break
          after = await page.evaluate(() => window.__test.time)
        }
        const { trusted, paints, swipes } = await page.evaluate(() => window.__ordinaryKnightBasic)
        const trace = [], ticks = new Set()
        for (const { file, args, tick, pose } of paints) {
          assert.ok(!ticks.has(tick), 'Exactly one body per observed tick')
          ticks.add(tick)
          const index = manifest.frames.findIndex(entry => manifest.pages[entry.page].file === file &&
            entry.rect.every((value, i) => value === args[i]))
          assert.ok(index >= 0, 'Exact authored source rectangle')
          assert.equal(pose, index < 4 ? 'idle' : 'attack', 'Prep is visibly before the true strike')
          const { anchor, rect } = manifest.frames[index], scale = manifest.scale
          const expected = [-anchor[0] * scale, 4 - anchor[1] * scale, rect[2] * scale, rect[3] * scale]
          assert.ok(expected.every((value, i) => Math.abs(value - args[i + 4]) < 1e-5), 'Single measured anchor and scale')
          trace.push({ tick, index })
        }
        const south = swipes.filter(s => s.angle >= 3 * Math.PI / 8 && s.angle < 5 * Math.PI / 8)
        const complete = trace.some((sample, i) => sample.index === 0 && trace.slice(i, i + 40).some((end, j) => {
          if (end.index !== 11) return false
          const cycle = trace.slice(i, i + j + 1)
          const contact = cycle.find(p => p.index === 4)
          const match = south.find(s => s.tick === contact?.tick && s.alpha > .90)
          return new Set(cycle.map(p => p.index)).size === 12 && hasContinuousAction(cycle, 12) &&
            match && !south.some(s => s.tick === match.tick - 1 && s.alpha <= match.alpha && s.alpha > .9)
        }))
        const pass = trusted && complete
        attempts.push({ trace, time: initial, trusted, pass, swipes: swipes.length, south: south.length, southTrace: south, candidates })
        if (pass) {
          await page.screenshot({ path: `${output}/${profile}.png` })
          passing = { trace, distinctFrames: 12 }
        }
      } catch (error) {
        attempts.push({ error: String(error) })
      } finally { await context.close() }
    }
    results.push({ profile, pass: !!passing && errors.length === 0, attempts, errors, distinctFrames: passing?.distinctFrames ?? 0 })
    console.log(JSON.stringify({ profile, pass: !!passing, attempts: attempts.map(a =>
      ({ frames: a.trace?.length, south: a.south, assets: a.candidates?.length, trusted: a.trusted, error: a.error })), errors }))
  }
} finally {
  await browser.close()
  await writeFile(`${output}/report.json`, JSON.stringify({ provisional: true, ...checkout, results }, null, 2) + '\n')
  const records = results.map(r => ({
    ...checkout, scene: 'battle-canvas', route: 'ordinary', hero: 'knight', profile: r.profile, action: 'basic',
    direction: 's', pass: r.pass, distinctFrames: r.distinctFrames,
    wholeFrame: r.pass, controlsVerified: r.pass, sourceVerified: true, manifestSHA256, continuousAction: r.pass,
  }))
  await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
}
process.exitCode = results.every(r => r.pass) ? 0 : 1

async function walkNorth(page, context, touch, distance) {
  const origin = await page.evaluate(() => window.__test.position.y)
  let release
  try {
    if (touch) {
      const stick = await page.getByTestId('es2-stick').boundingBox()
      assert.ok(stick)
      const session = await context.newCDPSession(page)
      release = async () => {
        try { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) } finally { await session.detach() }
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart',
        touchPoints: [{ id: 0, x: stick.x + stick.width / 2, y: stick.y + stick.height * .12 }] })
    } else {
      release = () => page.keyboard.up('ArrowUp')
      await page.keyboard.down('ArrowUp')
    }
    await page.waitForFunction(({ origin, distance }) => window.__test.mode !== 'play' ||
      origin - window.__test.position.y >= distance, { origin, distance }, { timeout: 5500 })
      .catch(error => { if (error.name !== 'TimeoutError') throw error })
  } finally { await release?.() }
}
