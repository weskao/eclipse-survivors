/**
 * Observe Ranger's south idle and run in ordinary Quick Battle. The opening
 * crowd can leave Ranger no neutral time between auto-attack and preparation.
 * Use normal controls to retreat, then release the controls in a clear stretch
 * (Quick's first natural recovery is 40–48s). No fixtures or edits to game state.
 *
 * PREVIEW_URL=http://127.0.0.1:5173/ node scripts/es4-ranger-canvas-recovery-browser.mjs
 * Optional: PLAYWRIGHT_CHROMIUM_EXECUTABLE, ES4_RANGER_CANVAS_PROFILES=desktop,portrait
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { hasContinuousCycle, proveCanvasCheckout } from './es4-hero-canvas-evidence.mjs'

const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
assert.ok(['http:', 'https:'].includes(target.protocol) &&
  ['127.0.0.1', '[::1]', 'localhost'].includes(target.hostname) &&
  !target.search && !target.hash && !target.username && !target.password,
  'Use a loopback PREVIEW_URL with no query, fragment or credentials')
const root = 'docs/art-review/es4-hero-canvas/ranger'
const output = 'artifacts/es4-ranger-canvas-recovery'
const profiles = {
  desktop: { viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false },
  portrait: { viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
}
const requested = (process.env.ES4_RANGER_CANVAS_PROFILES ?? 'desktop,portrait').split(',')
assert.ok(new Set(requested).size === requested.length && requested.every(name => Object.hasOwn(profiles, name)),
  'Select distinct desktop and/or portrait profiles')
const actions = [['idle', 8], ['run', 10]]
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const clipKey = (file, rectangle) => file + ':' + rectangle.join(',')
const manifestPaths = actions.map(([pose]) => `${root}/${pose}-s/manifest.json`)
const clips = new Map()
const assetPaths = []
for (const [[pose, count], path] of actions.map((action, i) => [action, manifestPaths[i]])) {
  const manifest = JSON.parse(await readFile(path, 'utf8'))
  assert.ok(manifest.heroId === 'ranger' && manifest.pose === pose && manifest.direction === 2 &&
    manifest.frames.length === count, 'Unexpected Ranger south calibration manifest: ' + path)
  const entries = new Map(manifest.frames.map((frame, index) =>
    [clipKey(manifest.pages[frame.page].file, frame.rect), { frame, index }]))
  assert.equal(entries.size, count, 'Duplicate Ranger source rectangle')
  clips.set(pose, { manifest, entries, count })
  assetPaths.push(path, ...manifest.pages.map(page => `${root}/${pose}-s/${page.file}`))
}
const codePaths = ['src/game/engine.ts', 'src/game/render/animation.ts', 'src/game/render/characters.ts',
  'src/game/render/index.ts', 'src/game/render/es4-hero-canvas-review.ts']
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd()
async function provenance() {
  const status = git('status', '--porcelain=v1', '--untracked-files=all')
  return { revision: git('rev-parse', 'HEAD'), clean: !status, status,
    sha256: Object.fromEntries(await Promise.all([...codePaths, ...assetPaths].map(async path =>
      [path, sha256(await readFile(path))]))) }
}
await mkdir(output, { recursive: true })
const before = await provenance()
await proveCanvasCheckout(target.origin, before)

// Read-only getter snapshots and draw/input tracing. Do not sample or reset the
// animation clock, call QA methods, replace a game response or request an atlas early.
function observeRanger(root) {
  const trace = { draws: [], inputs: [], counts: { idle: new Set(), run: new Set() }, dropped: 0 }
  window.__rangerCanvasRecovery = trace
  for (const eventName of ['pointerdown', 'keydown']) addEventListener(eventName, event => {
    if (trace.inputs.length >= 512) return
    const control = event.target instanceof Element
      ? event.target.closest('[data-testid], [data-hero-special], button') : null
    trace.inputs.push({ event: eventName, trusted: event.isTrusted, pointerType: event.pointerType,
      key: event.code, control: control?.getAttribute('data-testid') ??
        (control?.hasAttribute('data-hero-special') ? 'hero-special' : undefined),
      time: window.__test?.time, mode: window.__test?.mode })
  }, true)
  const draw = CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
    const api = window.__test
    if (this.canvas.id === 'game' && api?.mode === 'play' && args.length === 8 &&
        typeof image?.src === 'string' && image.src.startsWith(location.origin + '/' + root + '/')) {
      const [pose, file] = new URL(image.src).pathname.slice(root.length + 2).split('/')
      const action = pose === 'idle-s' ? 'idle' : pose === 'run-s' ? 'run' : undefined
      if (action && /^page-\d+\.webp$/.test(file)) {
        if (trace.draws.length >= 8192) trace.dropped++
        else {
          const matrix = this.getTransform()
          const sourceRect = args.slice(0, 4)
          trace.draws.push({ action, file, sourceRect, destinationRect: args.slice(4),
            frame: api.frames, mode: api.mode, pose: api.heroVisualPose, time: api.time,
            position: api.position, velocity: api.velocity, clockMs: performance.now(),
            canvasTransform: [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f] })
          trace.counts[action].add(file + ':' + sourceRect.join(','))
        }
      }
    }
    return draw.call(this, image, ...args)
  }
}

function observeState() {
  const api = window.__test, trace = window.__rangerCanvasRecovery
  return { mode: api?.mode, time: api?.time, pose: api?.heroVisualPose, position: api?.position, hp: api?.hp,
    idle: trace?.counts.idle.size ?? 0, run: trace?.counts.run.size ?? 0,
    lastRun: trace?.draws.findLast(sample => sample.action === 'run')?.time ?? null }
}

function checkDraws(draws) {
  const frames = new Set(), errors = []
  const evidence = Object.fromEntries(actions.map(([pose, expected]) =>
    [pose, { expected, distinct: 0, paintCount: 0, exact: [], stationaryIdleIndices: [] }]))
  const exact = new Map(actions.map(([pose]) => [pose, new Map()]))
  const number = value => typeof value === 'number' && Number.isFinite(value)
  for (const sample of draws) {
    const { action, file, sourceRect, destinationRect, frame: renderFrame, pose, mode, time, position, velocity } = sample
    const clip = clips.get(action)
    const match = clip?.entries.get(clipKey(file, sourceRect))
    if (!match) { errors.push('Unrecognized source rectangle: ' + clipKey(file, sourceRect)); continue }
    const { index, frame } = match
    const { scale } = clip.manifest
    const expected = [-frame.anchor[0] * scale, 4 - frame.anchor[1] * scale,
      frame.rect[2] * scale, frame.rect[3] * scale]
    if (mode !== 'play' || pose !== action || !number(time) || !number(renderFrame) ||
        !position || ![position.x, position.y].every(number) || !velocity || ![velocity.x, velocity.y].every(number) ||
        !destinationRect.every((value, i) => Math.abs(value - expected[i]) < 1e-5) ||
        !sample.canvasTransform.every(number) ||
        (action === 'run' && (velocity.y <= 0 || Math.abs(velocity.x) > velocity.y * Math.tan(Math.PI / 8) + 1e-3))) {
      errors.push('Unexpected mode, motion direction or draw geometry at render frame ' + renderFrame)
      continue
    }
    if (frames.has(renderFrame)) { errors.push('Multiple candidate bodies at render frame ' + renderFrame); continue }
    frames.add(renderFrame)
    const item = evidence[action]
    item.paintCount++
    const stationary = action === 'idle' && Math.hypot(velocity.x, velocity.y) <= .1
    if (!exact.get(action).has(index) || (stationary &&
        Math.hypot(exact.get(action).get(index).velocity.x, exact.get(action).get(index).velocity.y) > .1)) {
      exact.get(action).set(index, { index, ...sample, expectedDestinationRect: expected })
    }
    if (stationary && !item.stationaryIdleIndices.includes(index)) item.stationaryIdleIndices.push(index)
  }
  for (const [pose, item] of Object.entries(evidence)) {
    item.exact = [...exact.get(pose).values()].sort((a, b) => a.index - b.index)
    item.stationaryIdleIndices.sort((a, b) => a - b)
    item.distinct = item.exact.length
    item.fullCelCoverage = item.distinct === item.expected
  }
  return { evidence, errors }
}

async function drive(context, page, profile) {
  const tap = locator => profile.hasTouch ? locator.tap() : locator.click()
  const start = page.locator('.es2-start')
  const summary = page.locator('[data-es2-expedition-summary]')
  await start.waitFor()
  if (await summary.getAttribute('data-run-mode') !== 'quick') {
    const quick = page.locator('button[data-es2-mode-id="quick"]')
    if (!await quick.isVisible()) await tap(summary)
    await tap(quick)
  }
  assert.equal(await summary.getAttribute('data-run-mode'), 'quick')
  const card = page.locator('button[data-hero="ranger"], button[data-hero-id="ranger"]')
  if (!await card.isVisible()) await tap(summary)
  await tap(card)
  assert.equal(await card.getAttribute('aria-pressed'), 'true')
  await tap(start)
  await page.waitForFunction(() => window.__test?.mode === 'play')
  const skill = page.locator('button[data-hero-special]')
  await skill.waitFor()
  if (await skill.isEnabled()) await tap(skill)
  const legs = []
  const keys = { e: 'ArrowRight', s: 'ArrowDown', w: 'ArrowLeft' }
  async function move(direction, distance) {
    const start = await page.evaluate(observeState)
    if (start.mode !== 'play' || !start.position) return
    const horizontal = direction !== 's'
    const sign = direction === 'w' ? -1 : 1
    const origin = start.position[horizontal ? 'x' : 'y']
    let release
    try {
      if (profile.hasTouch) {
        const stick = page.getByTestId('es2-stick'), dash = page.getByTestId('es2-dash')
        const pad = await stick.boundingBox()
        assert.ok(pad, 'Touch joystick is visible')
        const input = await context.newCDPSession(page)
        release = async () => {
          try { await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
          finally { await input.detach() }
        }
        const thumb = { id: 0, x: pad.x + pad.width * (direction === 'e' ? .88 : direction === 'w' ? .12 : .5),
          y: pad.y + pad.height * (horizontal ? .5 : .88) }
        await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [thumb] })
        if (distance >= 280 && await dash.isEnabled()) {
          const box = await dash.boundingBox()
          if (box) await input.send('Input.dispatchTouchEvent', { type: 'touchStart',
            touchPoints: [thumb, { id: 1, x: box.x + box.width / 2, y: box.y + box.height / 2 }] })
        }
      } else {
        release = () => page.keyboard.up(keys[direction])
        await page.keyboard.down(keys[direction])
        if (distance >= 280) await page.keyboard.press('Space')
      }
      await page.waitForFunction(({ axis, origin, sign, distance }) => {
        const api = window.__test
        return api?.mode !== 'play' || (api.position && (api.position[axis] - origin) * sign >= distance)
      }, { axis: horizontal ? 'x' : 'y', origin, sign, distance }, { timeout: profile.hasTouch ? 10500 : 6500 })
        .catch(error => { if (error.name !== 'TimeoutError') throw error })
    } finally {
      await release?.()
    }
    const end = await page.evaluate(observeState)
    legs.push({ direction, distance, before: start, after: end })
    return end.position ? (end.position[horizontal ? 'x' : 'y'] - origin) * sign : 0
  }
  async function settleChoice() {
    for (let i = 0; i < 4 && (await page.evaluate(observeState)).mode === 'level'; i++) {
      const choice = page.locator('button.es2-choice:not([disabled]):visible').first()
      await choice.waitFor({ timeout: 5500 })
      await tap(choice)
      await page.waitForTimeout(150)
    }
  }
  async function rest(seconds) {
    const start = await page.evaluate(observeState)
    if (start.mode !== 'play') return
    await page.waitForFunction(({ seconds, time }) => {
      const api = window.__test, trace = window.__rangerCanvasRecovery
      return api?.mode !== 'play' || api.time - time >= seconds ||
        (trace.counts.idle.size >= 8 && trace.counts.run.size >= 10)
    }, { seconds, time: start.time }, { timeout: 6500 })
      .catch(error => { if (error.name !== 'TimeoutError') throw error })
  }
  const deadline = Date.now() + 165000
  let dodge = false
  for (let leg = 0; leg < 44 && Date.now() < deadline; leg++) {
    await settleChoice()
    const state = await page.evaluate(observeState)
    if (state.mode !== 'play' || state.time >= 58 || (state.idle >= 8 && state.run >= 10)) break
    const recovery = state.time >= 40 && state.time < 48
    const sideStep = leg === 0 || dodge || (!recovery && leg % 6 === 3)
    if (sideStep) {
      await move(leg % 12 === 3 || (dodge && leg % 2) ? 'w' : 'e', leg === 0 ? 400 : 450)
      dodge = false
      continue
    }
    const gain = await move('s', recovery ? 380 : state.time >= 48 ? 140 : 360)
    dodge = Math.abs(gain ?? 0) < 75
    await settleChoice()
    const stopped = await page.evaluate(observeState)
    // A recent canvas run paint means the renderer found a true draw window.
    // Releasing the joystick/arrow is normal gameplay, not paused time.
    if (stopped.lastRun !== null && stopped.time - stopped.lastRun <= .35 && stopped.idle < 8) {
      await rest(recovery ? 2.05 : 1.55)
    } else if (recovery || state.time >= 48) {
      await rest(.18)
    }
  }
  return legs
}

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'], headless: true })
const results = []
try {
  for (const name of requested) {
    const profile = profiles[name]
    const context = await browser.newContext({ ...profile, serviceWorkers: 'block' })
    const page = await context.newPage()
    const errors = [], network = [], servedSha256 = {}
    let legs = [], finalState, screenshot
    try {
      await page.route('**/*', route => new URL(route.request().url()).origin === target.origin ? route.continue() : route.abort())
      page.on('pageerror', error => errors.push(error.message))
      page.on('response', response => {
        const path = new URL(response.url()).pathname
        if (path.startsWith('/' + root + '/')) network.push({ path, status: response.status() })
      })
      await page.addInitScript(observeRanger, root)
      await page.goto(target.href, { waitUntil: 'domcontentloaded' })
      assert.equal(page.url(), target.href, 'The browser must remain on the ordinary URL')
      legs = await drive(context, page, profile)
      finalState = await page.evaluate(observeState)
      assert.equal(page.url(), target.href, 'A different route is not evidence')
      screenshot = `${output}/${name}.png`
      await page.screenshot({ path: screenshot })
      // Explicit file inspection only after the actual gameplay; no warmup/fixture.
      for (const path of assetPaths) {
        const url = new URL('/' + path, target.origin)
        const response = await context.request.get(url.href, { maxRedirects: 0, timeout: 8000 })
        assert.ok(response.ok() && response.url() === url.href, 'Unable to verify served candidate: ' + path)
        servedSha256[path] = sha256(await response.body())
        assert.equal(servedSha256[path], before.sha256[path], 'Served bytes do not match local candidate: ' + path)
      }
    } catch (error) {
      errors.push(String(error))
    }
    try {
      const trace = await page.evaluate(() => {
        const current = window.__rangerCanvasRecovery
        return { draws: current?.draws ?? [], inputs: current?.inputs ?? [], dropped: current?.dropped ?? 0 }
      }).catch(error => {
        errors.push('Cannot read browser evidence: ' + String(error))
        return { draws: [], inputs: [], dropped: 0 }
      })
      const checked = checkDraws(trace.draws)
      const continuousCycles = Object.fromEntries(actions.map(([action, count]) => {
        const observed = trace.draws.filter(draw => draw.action === action &&
          (action !== 'idle' || (draw.velocity && Math.hypot(draw.velocity.x, draw.velocity.y) <= 0.15)))
        return [action, hasContinuousCycle(observed.map(draw => ({
          tick: draw.frame, index: clips.get(action).entries.get(clipKey(draw.file, draw.sourceRect))?.index,
        })), count)]
      }))
      const controlsVerified = profile.hasTouch
        ? ['es2-stick', 'es2-dash'].every(id => trace.inputs.some(input =>
          input.control === id && input.event === 'pointerdown' && input.trusted && input.pointerType === 'touch' && input.mode === 'play')) &&
          !trace.inputs.some(input => input.event === 'keydown' && input.mode === 'play')
        : ['ArrowDown', 'Space'].every(key => trace.inputs.some(input =>
          input.key === key && input.event === 'keydown' && input.trusted && input.mode === 'play'))
      const full = Object.values(checked.evidence).every(item => item.fullCelCoverage) &&
        checked.evidence.idle.stationaryIdleIndices.length > 0
      if (trace.dropped) errors.push('Trace cap reached: ' + trace.dropped + ' body paints not retained')
      errors.push(...checked.errors)
      results.push({ name, profile, finalState, legs, evidence: checked.evidence, controlsVerified,
        status: errors.length ? 'failed' : full && controlsVerified ? 'full-cel-coverage' : 'partial',
        continuousCycles, screenshot, servedSha256, network, ...trace, errors })
    } finally {
      await context.close()
    }
  }
} finally {
  await browser.close()
  const after = await provenance()
  await proveCanvasCheckout(target.origin, after)
  const stableRuntime = before.revision === after.revision &&
    JSON.stringify(before.sha256) === JSON.stringify(after.sha256)
  const report = { target: target.href, provisional: true, runMode: 'quick', route: 'ordinary',
    note: 'Complete source coverage and uninterrupted cycles are measured separately. Neither is a physical-device sign-off.',
    before, after, stableRuntime, results }
  await writeFile(`${output}/report.json`, JSON.stringify(report, null, 2) + '\n')
  const records = results.flatMap(result => actions.map(([action]) => ({
    revision: before.revision, clean: before.clean && after.clean,
    scene: 'battle-canvas', route: 'ordinary', hero: 'ranger', profile: result.name, action, direction: 's',
    pass: !result.errors.length && result.evidence[action].distinct > 0 && result.controlsVerified,
    distinctFrames: result.evidence[action].distinct, wholeFrame: true, controlsVerified: result.controlsVerified,
    sourceVerified: stableRuntime && assetPaths.every(path => result.servedSha256[path] === before.sha256[path]),
    manifestSHA256: before.sha256[`${root}/${action}-s/manifest.json`],
    continuousLoop: result.continuousCycles[action],
  })))
  await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
  for (const result of results) console.log(JSON.stringify({ profile: result.name,
    status: stableRuntime ? result.status : 'changed-under-test', controlsVerified: result.controlsVerified,
    idle: result.evidence.idle.distinct, run: result.evidence.run.distinct,
    stationaryIdle: result.evidence.idle.stationaryIdleIndices, errors: result.errors }))
  process.exitCode = requested.length === results.length && stableRuntime &&
    results.every(result => result.status === 'full-cel-coverage') ? 0 : 1
}
