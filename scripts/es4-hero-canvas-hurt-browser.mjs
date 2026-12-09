/** Observe a real landed hit and independently painted recoil with ordinary controls. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { ordinaryHurtRetreat } from './es4-hero-canvas-hurt-approach.mjs'
import { checkoutStamp, hasContinuousAction, proveCanvasSource, observeHurtSequence, requireLoopback } from './es4-hero-canvas-evidence.mjs'

const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
requireLoopback(target)
assert.ok(target.pathname === '/' && !target.search && !target.hash, 'Use the ordinary Battle URL with no query or fragment')
const hero = process.env.ES4_CANVAS_HURT_HERO ?? 'knight'
const direction = process.env.ES4_CANVAS_HURT_DIRECTION ?? 's'
assert.ok(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'].includes(hero))
const octant = new Map(Object.entries({
  e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1],
  w: [-1, 0], nw: [-1, -1], n: [0, -1], ne: [1, -1],
}))
const vector = octant.get(direction)
assert.ok(vector, 'Choose an authored reaction facing')
const rangedHorizontal = ['e', 'w'].includes(direction) && ['ranger', 'wizard', 'spirit-summoner'].includes(hero)
const shadowEast = direction === 'e' && hero === 'shadowblade'
const checkout = checkoutStamp()
const path = '/docs/art-review/es4-hero-canvas/' + hero + '/hurt-' + direction + '/'
const expedition = process.env.ES4_CANVAS_HURT_MODE
assert.ok(expedition === undefined || ['quick', 'standard', 'endless', 'challenge'].includes(expedition))
const profileOnly = process.env.ES4_CANVAS_HURT_PROFILE
assert.ok(profileOnly === undefined || ['desktop', 'portrait'].includes(profileOnly))
const profiles = profileOnly === undefined ? [false, true] : [profileOnly === 'portrait']
const output = 'artifacts/es4-hero-canvas-hurt-' + hero + '-' + direction + (profileOnly ? '-' + profileOnly : '')
await mkdir(output, { recursive: true })
const startProof = await proveCanvasSource(target.origin, path + 'manifest.json', checkout)
assert.ok(startProof.manifest.frames.length === 4)
assert.equal(startProof.manifest.direction, [...octant.keys()].indexOf(direction))
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'], headless: true,
})
const results = []
try {
  for (const touch of profiles) {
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
      await page.addInitScript(dir => {
        window.__canvasHurtDraws = []
        window.__canvasHurtTicks = []
        window.__canvasHurtDecor = []
        window.__canvasHurtHealthDrops = []
        window.__canvasHurtInput = false
        let health, healthFrame
        addEventListener('keydown', event => {
          if (event.isTrusted && event.code.startsWith('Arrow') && window.__test?.mode === 'play')
            window.__canvasHurtInput = true
        }, true)
        addEventListener('pointerdown', event => {
          if (event.isTrusted && event.pointerType === 'touch' && window.__test?.mode === 'play' &&
              event.target?.closest?.('[data-testid="es2-stick"]')) window.__canvasHurtInput = true
        }, true)
        const paint = CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
          const api = window.__test
          const playing = this.canvas.id === 'game' && api?.mode === 'play'
          if (playing && healthFrame !== api.frames && Number.isFinite(api.hp)) {
            if (Number.isFinite(health) && api.hp < health)
              window.__canvasHurtHealthDrops.push({ tick: api.frames, before: health, after: api.hp })
            health = api.hp
            healthFrame = api.frames
          }
          const realHurt = playing && api.heroVisualPose === 'hurt'
          if (realHurt && window.__canvasHurtTicks.at(-1)?.tick !== api.frames) {
            window.__canvasHurtTicks.push({ tick: api.frames, hp: api.hp, velocity: api.velocity,
              recoil: api.heroCanvasRecoil })
          }
          if (realHurt && typeof image?.src === 'string' && image.src.includes(dir) && args.length === 4)
            window.__canvasHurtDecor.push({ file: new URL(image.src).pathname.split('/').at(-1), args, tick: api.frames })
          if (realHurt && typeof image?.src === 'string' && image.src.includes(dir) &&
              args.length === 8 && window.__canvasHurtDraws.length < 800) {
            window.__canvasHurtDraws.push({ file: new URL(image.src).pathname.split('/').at(-1),
              args, tick: api.frames, hp: api.hp, recoil: api.heroCanvasRecoil })
          }
          return paint.call(this, image, ...args)
        }
      }, path)
      await page.goto(target.href, { waitUntil: 'domcontentloaded' })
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
      const spec = { direction: startProof.manifest.direction,
        frames: startProof.manifest.frames.map(frame => ({
          file: startProof.manifest.pages[frame.page].file, rect: frame.rect,
        })) }
      async function waitForHurt(timeout) {
        let handle
        try {
          handle = await page.waitForFunction(observeHurtSequence, spec, { timeout })
          return await handle.jsonValue()
        } catch (error) {
          if (error.name !== 'TimeoutError') throw error
          return null
        } finally { await handle?.dispose() }
      }
      let impact
      // A normal upgrade can interrupt recoil; choose from the visible
      // picker and try another real contact rather than counting that cut.
      for (let i = 0; i < 14; i++) {
        for (let choice = 0; choice < 4 && await page.evaluate(() => window.__test.mode) === 'level'; choice++) {
          await press(page.locator('button.es2-choice:not([disabled]):visible').first())
        }
        if (await page.evaluate(() => window.__test.mode) !== 'play') break
        const retreat = ordinaryHurtRetreat(hero, direction, i)
        if (retreat) {
          // Re-open room using the real controls, then run toward the
          // desired side. Neither enemies nor aim are repositioned by QA.
          const origin = await page.evaluate(() => window.__test.position.x)
          const turn = await steer(page, context, touch, retreat.direction)
          try {
            await page.waitForFunction(({ origin, distance, sign }) => window.__test.mode !== 'play' ||
              (window.__test.position.x - origin) * sign > distance,
              { origin, distance: retreat.distance, sign: retreat.direction[0] }, { timeout: 2100 })
              .catch(error => { if (error.name !== 'TimeoutError') throw error })
          } finally { await turn() }
          if (await page.evaluate(() => window.__test.mode) !== 'play') continue
        }
        const stop = await steer(page, context, touch, vector)
        try {
          impact = await waitForHurt(retreat?.window ?? (rangedHorizontal ? 1650 : shadowEast ? 640 :
            direction === 'se' ? 1300 : (i % 3 === 0 ? 880 : 480)))
        } finally { await stop() }
        if (!impact) impact = await waitForHurt(2500)
        if (impact?.first !== undefined) break
      }
      const { draws, hurtTicks, decor, healthDrops, trusted } = await page.evaluate(impact => {
        const fromOneHit = ({ tick }) => impact && tick >= impact.first && tick <= impact.last
        return { draws: window.__canvasHurtDraws.filter(fromOneHit), hurtTicks: window.__canvasHurtTicks,
          decor: window.__canvasHurtDecor.filter(fromOneHit),
          healthDrops: window.__canvasHurtHealthDrops, trusted: window.__canvasHurtInput }
      }, impact)
      assert.ok(trusted, 'Battle movement came from a genuine controller gesture')
      const { manifest, manifestSHA256 } = await proveCanvasSource(target.origin, path + 'manifest.json', checkout)
      assert.equal(manifestSHA256, startProof.manifestSHA256)
      const trace = []
      for (const { file, args, tick, recoil } of draws) {
        assert.equal(recoil?.direction, manifest.direction, 'The painted body retains its real recoil heading')
        assert.ok(recoil.phase >= 0 && recoil.phase < 1, 'An actual hit clock, not just invulnerability, owns the recoil')
        const index = manifest.frames.findIndex(entry => manifest.pages[entry.page].file === file &&
          entry.rect.every((value, i) => value === args[i]))
        assert.ok(index >= 0, 'Exact authored crop')
        if (index === 0 && trace.at(-1)?.index !== 0) {
          assert.ok(healthDrops.some(hit => tick - hit.tick >= 0 && tick - hit.tick <= 2 && hit.before > hit.after),
            'The first recoil cel follows a real same-moment HP loss, including after a normal heal or upgrade')
        }
        const { anchor, rect } = manifest.frames[index], scale = manifest.scale
        const expected = [-anchor[0] * scale, 4 - anchor[1] * scale, rect[2] * scale, rect[3] * scale]
        assert.ok(expected.every((value, i) => Math.abs(value - args[i + 4]) < 1e-5))
        trace.push({ tick, index })
      }
      const cosmeticNames = new Set((manifest.cosmetics ?? []).map(asset => asset.file))
      assert.ok(decor.every(sample => cosmeticNames.has(sample.file)), 'Only the original passive decoration paints')
      for (const asset of manifest.cosmetics ?? []) {
        const samples = decor.filter(sample => sample.file === asset.file)
        assert.deepEqual(samples.map(sample => sample.tick), draws.map(draw => draw.tick),
          'Passive companion paints exactly once with each complete body, never over fallback')
        const expected = [...asset.offset, asset.width * asset.scale, asset.height * asset.scale]
        assert.ok(samples.every(sample => expected.every((v, i) => Math.abs(v - sample.args[i]) < 1e-5)))
      }
      assert.deepEqual(errors, [])
      const distinctFrames = new Set(trace.map(sample => sample.index)).size
      await page.screenshot({ path: `${output}/${profile}.png` })
      await writeFile(`${output}/${profile}-hurt-ticks.json`, JSON.stringify(hurtTicks, null, 2) + '\n')
      const continuousAction = hasContinuousAction(trace, 4)
      const impactFacings = Object.fromEntries([...octant.keys()].map((name, i) => [name,
        hurtTicks.filter(tick => tick.recoil?.direction === i).length]))
      results.push({ profile, pass: distinctFrames === 4 && continuousAction, distinctFrames, trace, sampleCount: trace.length,
        continuousAction, hurtTicks: hurtTicks.length, impactFacings, sourceVerified: true, manifestSHA256 })
    } catch (error) {
      results.push({ profile, pass: false, error: String(error), errors })
    } finally {
      console.log(JSON.stringify(results.at(-1)))
      await context.close()
    }
  }
} finally {
  await browser.close()
  await writeFile(`${output}/report.json`, JSON.stringify({ provisional: true, hero, direction, expedition, ...checkout, results }, null, 2) + '\n')
  const records = results.map(result => ({
    ...checkout, scene: 'battle-canvas', route: 'ordinary', hero, profile: result.profile, action: 'hurt',
    direction, pass: result.pass, distinctFrames: result.distinctFrames ?? 0,
    wholeFrame: result.pass, controlsVerified: result.pass, sourceVerified: result.sourceVerified ?? false,
    manifestSHA256: result.manifestSHA256, continuousAction: result.continuousAction ?? false,
  }))
  await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
}
process.exitCode = results.length === profiles.length && results.every(test => test.pass) ? 0 : 1

async function steer(page, context, touch, [dx, dy]) {
  if (!touch) {
    const keys = []
    if (dx) keys.push(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
    if (dy) keys.push(dy > 0 ? 'ArrowDown' : 'ArrowUp')
    for (const key of keys) await page.keyboard.down(key)
    return async () => { for (const key of keys) await page.keyboard.up(key) }
  }
  const stick = page.getByTestId('es2-stick')
  await stick.waitFor()
  const box = await stick.boundingBox()
  assert.ok(box)
  const session = await context.newCDPSession(page)
  const reach = dx && dy ? .29 : .38
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ id: 0, x: box.x + box.width * (.5 + dx * reach),
      y: box.y + box.height * (.5 + dy * reach) }],
  })
  return async () => {
    try { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
    finally { await session.detach() }
  }
}
