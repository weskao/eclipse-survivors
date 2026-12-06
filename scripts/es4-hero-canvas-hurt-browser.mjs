/** Observe a real landed hit and independently painted recoil with ordinary controls. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { checkoutStamp, hasContinuousAction, proveCanvasSource, requireLoopback } from './es4-hero-canvas-evidence.mjs'

const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
requireLoopback(target)
assert.ok(!target.search && !target.hash, 'Use the ordinary Battle URL with no query or fragment')
const hero = process.env.ES4_CANVAS_HURT_HERO ?? 'knight'
const direction = process.env.ES4_CANVAS_HURT_DIRECTION ?? 's'
assert.ok(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'].includes(hero))
assert.ok(['s', 'se'].includes(direction))
const checkout = checkoutStamp()
const path = '/docs/art-review/es4-hero-canvas/' + hero + '/hurt-' + direction + '/'
const profileOnly = process.env.ES4_CANVAS_HURT_PROFILE
assert.ok(profileOnly === undefined || ['desktop', 'portrait'].includes(profileOnly))
const profiles = profileOnly === undefined ? [false, true] : [profileOnly === 'portrait']
const output = 'artifacts/es4-hero-canvas-hurt-' + hero + '-' + direction + (profileOnly ? '-' + profileOnly : '')
await mkdir(output, { recursive: true })
const startProof = await proveCanvasSource(target.origin, path + 'manifest.json', checkout)
assert.ok(startProof.manifest.frames.length === 4)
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
        const paint = CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
          const api = window.__test
          const playing = this.canvas.id === 'game' && api?.mode === 'play'
          const realHurt = playing && api.heroVisualPose === 'hurt'
          if (realHurt && window.__canvasHurtTicks.at(-1)?.tick !== api.frames) {
            window.__canvasHurtTicks.push({ tick: api.frames, hp: api.hp, velocity: api.velocity })
          }
          if (realHurt && typeof image?.src === 'string' && image.src.includes(dir) && args.length === 4)
            window.__canvasHurtDecor.push({ file: new URL(image.src).pathname.split('/').at(-1), args, tick: api.frames })
          if (realHurt && typeof image?.src === 'string' && image.src.includes(dir) &&
              args.length === 8 && window.__canvasHurtDraws.length < 800) {
            window.__canvasHurtDraws.push({ file: new URL(image.src).pathname.split('/').at(-1),
              args, tick: api.frames, hp: api.hp })
          }
          return paint.call(this, image, ...args)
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
      const initialHp = await page.evaluate(() => window.__test.hp)
      // A normal upgrade can interrupt recoil; choose from the visible
      // picker and try another real contact rather than counting that cut.
      for (let i = 0; i < 14; i++) {
        for (let choice = 0; choice < 4 && await page.evaluate(() => window.__test.mode) === 'level'; choice++) {
          await press(page.locator('button.es2-choice:not([disabled]):visible').first())
        }
        if (await page.evaluate(() => window.__test.mode) !== 'play') break
        const stop = await steer(page, context, touch, direction)
        try {
          await page.waitForFunction(() => window.__test.mode !== 'play' ||
            new Set(window.__canvasHurtDraws.map(d => d.file + ':' + d.args.slice(0, 4).join(','))).size >= 4,
          null, { timeout: direction === 'se' ? 1300 : (i % 3 === 0 ? 880 : 480) })
            .catch(error => { if (error.name !== 'TimeoutError') throw error })
        } finally { await stop() }
        const completed = () => new Set(window.__canvasHurtDraws
          .map(d => d.file + ':' + d.args.slice(0, 4).join(','))).size >= 4
        await page.waitForFunction(() => window.__test.mode !== 'play' ||
          new Set(window.__canvasHurtDraws.map(d => d.file + ':' + d.args.slice(0, 4).join(','))).size >= 4,
        null, { timeout: 2500 }).catch(error => { if (error.name !== 'TimeoutError') throw error })
        if (await page.evaluate(completed)) break
      }
      const { draws, hurtTicks, decor } = await page.evaluate(() => ({
        draws: window.__canvasHurtDraws, hurtTicks: window.__canvasHurtTicks, decor: window.__canvasHurtDecor,
      }))
      const { manifest, manifestSHA256 } = await proveCanvasSource(target.origin, path + 'manifest.json', checkout)
      assert.equal(manifestSHA256, startProof.manifestSHA256)
      const trace = []
      for (const { file, args, tick, hp } of draws) {
        assert.ok(hp < initialHp, 'Reaction must follow an actual HP loss')
        const index = manifest.frames.findIndex(entry => manifest.pages[entry.page].file === file &&
          entry.rect.every((value, i) => value === args[i]))
        assert.ok(index >= 0, 'Exact authored crop')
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
      results.push({ profile, pass: distinctFrames === 4, distinctFrames, trace, sampleCount: trace.length,
        continuousAction: hasContinuousAction(trace, 4), hurtTicks: hurtTicks.length, sourceVerified: true, manifestSHA256 })
    } catch (error) {
      results.push({ profile, pass: false, error: String(error), errors })
    } finally {
      console.log(JSON.stringify(results.at(-1)))
      await context.close()
    }
  }
} finally {
  await browser.close()
  await writeFile(`${output}/report.json`, JSON.stringify({ provisional: true, hero, direction, ...checkout, results }, null, 2) + '\n')
  const records = results.map(result => ({
    ...checkout, scene: 'battle-canvas', route: 'ordinary', hero, profile: result.profile, action: 'hurt',
    direction, pass: result.pass, distinctFrames: result.distinctFrames ?? 0,
    wholeFrame: result.pass, controlsVerified: result.pass, sourceVerified: result.sourceVerified ?? false,
    manifestSHA256: result.manifestSHA256, continuousAction: result.continuousAction ?? false,
  }))
  await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
}
process.exitCode = results.length === profiles.length && results.every(test => test.pass) ? 0 : 1

async function steer(page, context, touch, direction) {
  if (!touch) {
    const keys = direction === 'se' ? ['ArrowRight', 'ArrowDown'] : ['ArrowDown']
    for (const key of keys) await page.keyboard.down(key)
    return async () => { for (const key of keys) await page.keyboard.up(key) }
  }
  const stick = page.getByTestId('es2-stick')
  await stick.waitFor()
  const box = await stick.boundingBox()
  assert.ok(box)
  const session = await context.newCDPSession(page)
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ id: 0, x: box.x + box.width * (direction === 'se' ? .79 : .5),
      y: box.y + box.height * (direction === 'se' ? .79 : .88) }],
  })
  return async () => {
    try { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
    finally { await session.detach() }
  }
}
