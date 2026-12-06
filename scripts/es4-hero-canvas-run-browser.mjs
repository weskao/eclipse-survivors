/** Exercise the new ten-cel run through the ordinary Battle page with no QA flags. */
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { checkoutStamp, hasContinuousCycle, proveCanvasSource } from './es4-hero-canvas-evidence.mjs'

const site = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
assert.ok(['http:', 'https:'].includes(site.protocol) &&
  ['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname) &&
  !site.search && !site.hash && !site.username && !site.password)
const hero = process.env.ES4_CANVAS_RUN_HERO ?? 'crimson-paladin'
const checkout = checkoutStamp()
const { revision, clean } = checkout
const requireOrdinaryCycle = process.env.ES4_CANVAS_REQUIRE_ORDINARY_LOOP === '1'
assert.ok(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'].includes(hero))
const path = '/docs/art-review/es4-hero-canvas/' + hero + '/run-s/'
const output = 'artifacts/es4-hero-canvas-run-' + hero
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'], headless: true,
})
const results = []
try {
  for (const touch of [false, true]) {
    const name = touch ? 'portrait' : 'desktop'
    const context = await browser.newContext({
      viewport: touch ? { width: 402, height: 874 } : { width: 1200, height: 800 },
      deviceScaleFactor: touch ? 3 : 1, hasTouch: touch, isMobile: touch,
    })
    const errors = []
    try {
      const proof = await proveCanvasSource(site.origin, path + 'manifest.json', checkout)
      const page = await context.newPage()
      await page.route('**/*', route => new URL(route.request().url()).origin === site.origin
        ? route.continue() : route.abort())
      page.on('pageerror', error => errors.push(error.message))
      await page.addInitScript(route => {
        window.__heroCanvasRunDraws = []
        const paint = CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
          if (this.canvas.id === 'game' && window.__test?.mode === 'play' &&
              typeof image?.src === 'string' && image.src.includes(route) &&
              args.length === 8 && window.__heroCanvasRunDraws.length < 1000) {
            window.__heroCanvasRunDraws.push({ page: new URL(image.src).pathname.split('/').at(-1),
              args, frame: window.__test.frames })
          }
          return paint.call(this, image, ...args)
        }
      }, path)
      await page.goto(site.href, { waitUntil: 'domcontentloaded' })
      const press = locator => touch ? locator.tap() : locator.click()
      const start = page.locator('.es2-start')
      await start.waitFor()
      const card = page.locator(`button[data-hero="${hero}"], button[data-hero-id="${hero}"]`)
      if (!await card.isVisible()) await press(page.locator('[data-es2-expedition-navigation]'))
      await press(card)
      assert.equal(await card.getAttribute('aria-pressed'), 'true')
      await press(start)
      await page.waitForFunction(() => window.__test?.mode === 'play')
      let stop
      try {
        if (touch) {
          const stick = page.getByTestId('es2-stick')
          await stick.waitFor()
          const box = await stick.boundingBox()
          assert.ok(box, 'Movement control is present')
          const session = await context.newCDPSession(page)
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchStart', touchPoints: [{ id: 0, x: box.x + box.width / 2, y: box.y + box.height * .88 }],
          })
          stop = async () => {
            try { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
            finally { await session.detach() }
          }
        } else {
          await page.keyboard.down('ArrowDown')
          stop = () => page.keyboard.up('ArrowDown')
        }
        await page.waitForFunction(() => new Set(window.__heroCanvasRunDraws.map(sample =>
          sample.page + ':' + sample.args.slice(0, 4).join(','))).size === 10, null, { timeout: 22000 })
        if (requireOrdinaryCycle) await page.waitForTimeout(1000)
        await page.screenshot({ path: `${output}/${name}.png` })
      } finally { await stop?.() }

      const draws = await page.evaluate(() => window.__heroCanvasRunDraws)
      const { manifest, manifestSHA256 } = await proveCanvasSource(site.origin, path + 'manifest.json', checkout)
      assert.equal(manifestSHA256, proof.manifestSHA256, 'Battle capture source changed during play')
      const observed = new Set(), frames = new Set(), trace = []
      for (const { page: file, args, frame } of draws) {
        const index = manifest.frames.findIndex(entry => manifest.pages[entry.page].file === file &&
          entry.rect.every((value, i) => value === args[i]))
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
      assert.equal(observed.size, 10)
      const continuousLoop = hasContinuousCycle(trace, 10)
      if (requireOrdinaryCycle) assert.ok(continuousLoop, 'No uninterrupted ordinary run cycle before combat or input changed the clip')
      assert.deepEqual(errors, [])
      results.push({ name, pass: true, cels: observed.size, sampleCount: draws.length, manifestSHA256, continuousLoop, sourceVerified: true })
    } catch (error) {
      results.push({ name, pass: false, error: String(error), errors })
    } finally {
      console.log(JSON.stringify(results.at(-1)))
      await context.close()
    }
  }
} finally {
  await browser.close()
  await writeFile(`${output}/report.json`, JSON.stringify({ provisional: true, hero, revision, clean, requireOrdinaryCycle, results }, null, 2) + '\n')
  const records = results.map(result => ({
    revision, clean, scene: 'battle-canvas', route: 'ordinary', hero, profile: result.name,
    action: 'run', direction: 's', pass: result.pass, distinctFrames: result.cels ?? 0,
    wholeFrame: result.pass, controlsVerified: result.pass, sourceVerified: result.sourceVerified ?? false,
    manifestSHA256: result.manifestSHA256, continuousLoop: result.continuousLoop ?? false,
  }))
  await writeFile(`${output}/progress-evidence.json`, JSON.stringify(records, null, 2) + '\n')
}
process.exitCode = results.length === 2 && results.every(test => test.pass) ? 0 : 1
