/** Provisional E-run smoke for the intact-frame migration, not an art-approval matrix. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4173/')
assert.ok(['http:', 'https:'].includes(target.protocol) &&
  ['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname) &&
  !target.search && !target.hash && !target.username && !target.password,
'Run this against a plain loopback Vite dev URL, with no skeleton or action fixture')
const output = 'artifacts/es4-hero-canvas-smoke'
const heroes = ['shadowblade', 'spirit-summoner', 'crimson-paladin']
const profiles = [
  { name: 'desktop', viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 },
  { name: 'portrait', viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
]
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const clean = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trim() === ''
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage'], headless: true,
})
const results = []
try {
  for (const { name, ...options } of profiles) {
    for (const hero of heroes) {
      const label = `${hero}-${name}`
      const context = await browser.newContext(options)
      try {
        await context.route('**/*', route => new URL(route.request().url()).origin === target.origin
          ? route.continue()
          : route.abort())
        const page = await context.newPage()
        const errors = []
        page.on('pageerror', error => errors.push(error.message))
        await page.addInitScript(id => {
          const draws = window.__heroCanvasSmoke = []
          const original = CanvasRenderingContext2D.prototype.drawImage
          CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
            const src = source?.src
            if (draws.length < 1800 && args.length === 8 && this.canvas.id === 'game' &&
                window.__test?.mode === 'play' && typeof src === 'string' && src.includes('/' + id + '/') &&
                (src.includes('idle-ready@3x') || src.includes('run-east-4frames@3x'))) {
              draws.push({ frame: window.__test.frames, src, args })
            }
            return original.call(this, source, ...args)
          }
        }, hero)
        await page.goto(target.href, { waitUntil: 'domcontentloaded' })
        const card = page.locator(`button[data-hero="${hero}"], button[data-hero-id="${hero}"]`)
        const start = page.locator('.es2-start')
        await start.waitFor()
        const press = locator => options.hasTouch ? locator.tap() : locator.click()
        if (!await card.isVisible()) await press(page.locator('[data-es2-expedition-navigation]'))
        await press(card)
        assert.equal(await card.getAttribute('aria-pressed'), 'true', 'Selected the intended hero')
        await press(start)
        await page.waitForFunction(() => window.__test?.mode === 'play')
        await page.waitForFunction(() => window.__heroCanvasSmoke.some(s => s.src.includes('idle-ready@3x')))

        const stop = await moveEast(page, context, options.hasTouch)
        try {
          await page.waitForFunction(() => new Set(window.__heroCanvasSmoke
            .filter(s => s.src.includes('run-east-4frames@3x'))
            .map(s => s.args.slice(0, 2).join(','))).size === 4, null, { timeout: 16000 })
          await page.screenshot({ path: `${output}/${label}.png` })
        } finally { await stop() }

        const samples = await page.evaluate(() => window.__heroCanvasSmoke)
        const turns = new Set()
        for (const sample of samples) {
          assert.ok(!turns.has(sample.frame), 'One complete hero draw per rendered Battle frame')
          turns.add(sample.frame)
        }
        const run = samples.filter(s => s.src.includes('run-east-4frames@3x'))
        assert.deepEqual([...new Set(run.map(s => s.args.slice(0, 4).join(',')))].sort(),
          ['0,0,704,704', '0,704,704,704', '704,0,704,704', '704,704,704,704'])
        assert.equal(new Set(run.map(s => s.args.slice(4).join(','))).size, 1, 'Stable destination footprint')
        assert.deepEqual(errors, [], 'No uncaught game errors')
        results.push({ label, pass: true, samples: samples.length, candidateRunCells: 4 })
      } catch (error) {
        results.push({ label, pass: false, error: String(error) })
      } finally {
        console.log(JSON.stringify(results.at(-1)))
        await context.close()
      }
    }
  }
} finally {
  await browser.close()
  await writeFile(`${output}/report.json`, JSON.stringify({
    revision, clean, provisional: true, countsTowardRelease: false, results,
  }, null, 2) + '\n')
}
process.exitCode = results.length === 6 && results.every(item => item.pass) ? 0 : 1

async function moveEast(page, context, touch) {
  if (!touch) {
    await page.keyboard.down('ArrowRight')
    return () => page.keyboard.up('ArrowRight')
  }
  const stick = page.getByTestId('es2-stick')
  await stick.waitFor()
  const box = await stick.boundingBox()
  assert.ok(box, 'Phone joystick is visible')
  const session = await context.newCDPSession(page)
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ id: 0, x: box.x + box.width * .88, y: box.y + box.height / 2 }],
  })
  return async () => {
    try { await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) }
    finally { await session.detach() }
  }
}
