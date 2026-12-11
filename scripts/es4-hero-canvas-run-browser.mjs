/** Exercise the new ten-cel run through the ordinary Battle page with no QA flags. */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { allRunProfilesPassed, checkpointRunProfile, chooseQuietRunHop, describePaintGaps, runProfiles, runReceiptDirectory } from './es4-hero-canvas-run-quiet.mjs'
import { checkoutStamp, hasContinuousCycle, proveCanvasSource } from './es4-hero-canvas-evidence.mjs'
import { selectOrdinaryRunChoice } from './es4-hero-canvas-basic-reward.mjs'
import { boundedBrowserOperation } from './es4-hero-canvas-browser-deadline.mjs'

const site = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
assert.ok(['http:', 'https:'].includes(site.protocol) &&
  ['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname) &&
  !site.search && !site.hash && !site.username && !site.password)
const hero = process.env.ES4_CANVAS_RUN_HERO ?? 'crimson-paladin'
const direction = process.env.ES4_CANVAS_RUN_DIRECTION ?? 's'
const expedition = process.env.ES4_CANVAS_RUN_MODE
assert.ok(expedition === undefined || ['quick', 'standard', 'endless', 'challenge'].includes(expedition))
const compass = new Map(Object.entries({ e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1],
  w: [-1, 0], nw: [-1, -1], n: [0, -1], ne: [1, -1] }))
const step = compass.get(direction)
assert.ok(step, 'Choose an authored run facing')
const [dx, dy] = step
const length = Math.hypot(dx, dy), axis = { x: dx / length, y: dy / length }
const speedToward = v => v ? v.x * axis.x + v.y * axis.y : 0
const exactTravel = v => v && speedToward(v) > 1 &&
  Math.abs(v.x * axis.y - v.y * axis.x) <= speedToward(v) * Math.tan(Math.PI / 8) + 1e-5
const checkout = checkoutStamp()
const { revision, clean } = checkout
const quietRun = process.env.ES4_CANVAS_RUN_QUIET === '1'
const requireOrdinaryCycle = process.env.ES4_CANVAS_REQUIRE_ORDINARY_LOOP === '1'
assert.ok(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'].includes(hero))
// Probe the checkout, not a failed browser request: a missing/invalid served
// native West candidate must fail rather than silently change its provenance.
const nativeWest = hero === 'shadowblade' && direction === 'w' &&
  existsSync('docs/art-review/es4-hero-canvas/shadowblade/run-w/manifest.json')
const reflected = hero === 'shadowblade' && direction === 'w' && !nativeWest
const expected = process.env.ES4_CANVAS_RUN_EXPECT_EXACT_SOURCE
if (expected !== undefined) {
  assert.equal(reflected ? 'east-reflection' : 'native', expected, 'The runner must match the declared source')
}
const sourceDirection = reflected ? 'e' : direction
const path = '/docs/art-review/es4-hero-canvas/' + hero + '/run-' + sourceDirection + '/'
const profile = process.env.ES4_CANVAS_RUN_PROFILE
const profiles = runProfiles(profile)
const output = runReceiptDirectory('artifacts/es4-hero-canvas-run-' + hero +
  (direction === 's' ? '' : '-' + direction) + (quietRun ? '-quiet' : ''), profile)
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'], headless: true,
})
const results = []
async function writeRunReceipt(name, data) {
  const file = `${output}/${name}.json`
  const temp = `${file}.${process.pid}.part`
  await writeFile(temp, JSON.stringify(data, null, 2) + '\n')
  await rename(temp, file)
}
async function persistProfiles(profilesSoFar) {
  await writeRunReceipt('report', { provisional: true, hero, direction, reflected, sourceDirection, expedition,
    revision, clean, requireOrdinaryCycle, quietRun, results: profilesSoFar })
  await writeRunReceipt('progress-evidence', profilesSoFar.map(result => ({
    revision, clean, scene: 'battle-canvas', route: 'ordinary', hero, profile: result.name,
    action: 'run', direction, reflected, sourceDirection, pass: result.pass, distinctFrames: result.cels ?? 0,
    wholeFrame: result.pass, controlsVerified: result.pass, sourceVerified: result.sourceVerified ?? false,
    manifestSHA256: result.manifestSHA256, continuousLoop: result.continuousLoop ?? false,
  })))
}
try {
  for (const name of profiles) {
    const touch = name === 'portrait'
    const context = await browser.newContext({
      viewport: touch ? { width: 402, height: 874 } : { width: 1200, height: 800 },
      deviceScaleFactor: touch ? 3 : 1, hasTouch: touch, isMobile: touch,
    })
    const errors = []
    let page
    const attempts = []
    let paintGaps
    try {
      const proof = await proveCanvasSource(site.origin, path + 'manifest.json', checkout)
      assert.equal(proof.manifest.direction, [...compass.keys()].indexOf(sourceDirection))
      assert.equal(proof.manifest.frames.length, 10)
      page = await context.newPage()
      await page.route('**/*', route => new URL(route.request().url()).origin === site.origin
        ? route.continue() : route.abort())
      page.on('pageerror', error => errors.push(error.message))
      await page.addInitScript(({route,quietRun}) => {
        window.__heroCanvasRunStates = []
        if(quietRun) {
          let last
          const sample=()=>{
            const a=window.__test
            if(a && a.frames!==last && window.__heroCanvasRunStates.length<2200) {
              last=a.frames
              window.__heroCanvasRunStates.push({tick:last,pose:a.heroVisualPose,aiming:a.heroCanvasSpacing?.aiming===true,velocity:a.velocity})
            }
            if(window.__heroCanvasRunStates.length<2200) requestAnimationFrame(sample)
          }
          requestAnimationFrame(sample)
        }
        window.__heroCanvasRunDraws = []
        window.__heroCanvasRunInput = false
        addEventListener('keydown', event => {
          if (event.isTrusted && event.code.startsWith('Arrow') && window.__test?.mode === 'play')
            window.__heroCanvasRunInput = true
        }, true)
        addEventListener('pointerdown', event => {
          if (event.isTrusted && event.pointerType === 'touch' && window.__test?.mode === 'play' &&
              event.target?.closest?.('[data-testid="es2-stick"]')) window.__heroCanvasRunInput = true
        }, true)
        const paint = CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
          const api = window.__test
          if (this.canvas.id === 'game' && api?.mode === 'play' && api.heroVisualPose === 'run' &&
              typeof image?.src === 'string' && image.src.includes(route) &&
              args.length === 8 && window.__heroCanvasRunDraws.length < 2400) {
            window.__heroCanvasRunDraws.push({ page: new URL(image.src).pathname.split('/').at(-1),
              args, frame: api.frames, velocity: api.velocity, canvasXScale: this.getTransform().a })
          }
          return paint.call(this, image, ...args)
        }
      }, {route:path,quietRun})
      await page.goto(site.href, { waitUntil: 'domcontentloaded' })
      const press = locator => touch ? locator.tap() : locator.click()
      const start = page.locator('.es2-start')
      await start.waitFor()
      const summary = page.locator('[data-es2-expedition-summary]')
      if (expedition && await summary.getAttribute('data-run-mode') !== expedition) {
        const mode = page.locator(`button[data-es2-mode-id="${expedition}"]`)
        if (!await mode.isVisible()) await press(summary)
        await press(mode)
        assert.equal(await summary.getAttribute('data-run-mode'), expedition)
      }
      const card = page.locator(`button[data-hero="${hero}"], button[data-hero-id="${hero}"]`)
      if (!await card.isVisible()) await press(page.locator('[data-es2-expedition-navigation]'))
      await press(card)
      assert.equal(await card.getAttribute('aria-pressed'), 'true')
      await press(start)
      await page.waitForFunction(() => window.__test?.mode === 'play')
      const choiceSelectors = {
        world: 'button[data-world-choice]',
        relic: 'button[data-relic-claim]',
        emptyRelic: '.relic-rewards:has([data-relic-empty]) .relic-rewards__actions button:not([data-relic-reroll])',
        level: 'button.es2-choice',
      }
      const readVisibleOffers = () => page.evaluate(selectors => {
        const state = { mode: window.__test?.mode }
        for (const [kind, selector] of Object.entries(selectors)) {
          const button = [...document.querySelectorAll(selector)].find(element =>
            !element.disabled && element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible')
          if (button) state[kind] = button.getAttribute('data-world-choice') ??
            button.getAttribute('data-relic-claim') ?? button.getAttribute('data-choice') ?? button.textContent?.trim()
        }
        return state
      }, choiceSelectors)
      const rewardArm = await page.evaluate(async () =>
        (await import('/src/components/es2/menu/model.ts')).CHOICE_ARM_MS)
      const resumeAfterVisibleOffers = async () => {
        for (let i = 0; i < 4; i++) {
          const selected = await selectOrdinaryRunChoice(readVisibleOffers, ms => page.waitForTimeout(ms), kind => {
            const target = page.locator(choiceSelectors[kind]).filter({ visible: true })
              .and(page.locator('button:not([disabled]):not([aria-disabled="true"])')).first()
            return touch ? target.tap({ timeout: 1800 }) : target.click({ timeout: 1800 })
          }, rewardArm)
          if (!selected) break
        }
      }
      // A normal attack, hurt or upgrade screen can interrupt one run cycle.
      // Keep playing through ordinary inputs and collect a fresh intact loop.
      for (let attempt = 0; attempt < (quietRun ? 12 : 9); attempt++) {
        await resumeAfterVisibleOffers()
        if (await page.evaluate(() => window.__test.mode) !== 'play') break
        const route = quietRun && await page.evaluate(() => {
          const a=window.__test, spacing=a.heroCanvasSpacing
          return spacing && {...spacing,position:a.position}
        }).then(state=>chooseQuietRunHop(state,[dx,dy]))
        if (route) {
          await travel(page,context,touch,...route,.66)
        } else if (attempt === 2 || attempt === 5 || attempt === 7) {
          // Collisions and attackers don't move just because a player lets go.
          // Move across the corridor before the next straight run.
          const side = attempt === 5 ? -1 : 1
          await travel(page, context, touch, -dy * side, dx * side, 1.05)
        }
        if (await page.evaluate(() => window.__test.mode) !== 'play') continue
        await travel(page, context, touch, dx, dy, 2.6)
        const { samples, position, time, mode } = await page.evaluate(() => ({
          samples: window.__heroCanvasRunDraws, position: window.__test.position,
          time: window.__test.time, mode: window.__test.mode,
        }))
        const trace = samples.map(sample => ({ tick: sample.frame, index: celIndex(proof.manifest, sample) }))
        attempts.push({ position, time, mode, ...(route?{hop:route}:{}), paints: trace.length, distinct: new Set(trace.map(s => s.index)).size })
        if (new Set(trace.map(sample => sample.index)).size === 10 &&
            (!requireOrdinaryCycle || hasContinuousCycle(trace, 10))) break
      }
      await page.screenshot({ path: `${output}/${name}.png` })

      const { draws, trusted } = await page.evaluate(() => ({
        draws: window.__heroCanvasRunDraws, trusted: window.__heroCanvasRunInput,
      }))
      assert.ok(trusted, 'A genuine keyboard or touch gesture started the run')
      const { manifest, manifestSHA256 } = await proveCanvasSource(site.origin, path + 'manifest.json', checkout)
      assert.equal(manifestSHA256, proof.manifestSHA256, 'Battle capture source changed during play')
      const observed = new Set(), frames = new Set(), trace = []
      for (const { page: file, args, frame, velocity, canvasXScale } of draws) {
        assert.ok(reflected ? canvasXScale < 0 : canvasXScale > 0, 'Canvas reflection only for the explicit source mapping')
        assert.ok(exactTravel(velocity), 'The authored run body always follows measured travel in its exact octant')
        const index = celIndex(manifest, { page: file, args })
        assert.ok(index >= 0, 'Exact known source rect')
        assert.ok(!frames.has(frame), 'A single full-body draw per game frame')
        observed.add(index)
        frames.add(frame)
        trace.push({ tick: frame, index })
        const { anchor, rect } = manifest.frames[index], scale = manifest.scale
        const expected = [-anchor[0] * scale, 4 - anchor[1] * scale, rect[2] * scale, rect[3] * scale]
        assert.ok(expected.every((value, i) => Math.abs(value - args[i + 4]) < 1e-5),
          'Single scale and unchanged authored ground anchor')
      }
      if (quietRun) paintGaps=describePaintGaps(trace,await page.evaluate(()=>window.__heroCanvasRunStates),[dx,dy])
      assert.equal(observed.size, 10)
      const continuousLoop = hasContinuousCycle(trace, 10)
      if (requireOrdinaryCycle) assert.ok(continuousLoop, 'No uninterrupted ordinary run cycle before combat or input changed the clip')
      assert.deepEqual(errors, [])
      results.push({ name, pass: true, cels: observed.size, sampleCount: draws.length, manifestSHA256, continuousLoop, sourceVerified: true, reflected, sourceDirection, attempts, paintGaps })
    } catch (error) {
      results.push({ name, pass: false, error: String(error), errors, attempts, paintGaps })
    } finally {
      console.log(JSON.stringify(results.at(-1)))
      const cleanupError = await checkpointRunProfile(results, persistProfiles, () => context.close())
      if (cleanupError) console.warn(cleanupError)
    }
  }
} finally {
  await boundedBrowserOperation('run browser close', () => browser.close(), 5000)
    .catch(error => console.warn(String(error)))
}
process.exitCode = allRunProfilesPassed(profiles, results) ? 0 : 1

function celIndex(manifest, sample) {
  return manifest.frames.findIndex(entry => manifest.pages[entry.page].file === sample.page &&
    entry.rect.every((value, i) => value === sample.args[i]))
}

async function travel(page, context, touch, dx, dy, duration) {
  const start = await page.evaluate(() => window.__test.time)
  let stop
  try {
    if (touch) {
      const stick = page.getByTestId('es2-stick')
      await stick.waitFor()
      const box = await stick.boundingBox()
      assert.ok(box, 'Movement control is present')
      const session = await context.newCDPSession(page)
      const reach = dx && dy ? .29 : .38
      stop = async () => {
        try { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
        finally { await session.detach() }
      }
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ id: 0, x: box.x + box.width * (.5 + dx * reach),
          y: box.y + box.height * (.5 + dy * reach) }],
      })
    } else {
      const keys = []
      if (dx) keys.push(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
      if (dy) keys.push(dy > 0 ? 'ArrowDown' : 'ArrowUp')
      stop = async () => { for (const key of keys) await page.keyboard.up(key) }
      for (const key of keys) await page.keyboard.down(key)
    }
    await page.waitForFunction(({ start, duration }) => window.__test.mode !== 'play' ||
      !!document.querySelector('.world-event-panel,.relic-rewards') || window.__test.time - start >= duration, { start, duration }, { timeout: 8500 })
      .catch(error => { if (error.name !== 'TimeoutError') throw error })
  } finally { await stop?.() }
}
