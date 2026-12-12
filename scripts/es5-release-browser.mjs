// Smoke the built publication artifact through the ordinary player entry point.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const url = new URL(process.env.EDITION_URL || 'http://127.0.0.1:4183/eclipse-survivors/')
const assets = new URL('../dist-es5/assets/', import.meta.url)
const manifest = JSON.parse(readFileSync(new URL('../src/assets/es5/evolved-distinct/manifest.json', import.meta.url), 'utf8'))
const bodies = new Map(Object.entries(manifest.assets).map(([id, art]) => [art.body.sha256, id]))
const targets = {}
for (const file of readdirSync(assets).filter(file => /@3x-.*\.webp$/.test(file))) {
  const id = bodies.get(createHash('sha256').update(readFileSync(new URL(file, assets))).digest('hex'))
  if (id) targets[file] = id
}
assert.deepEqual(new Set(Object.values(targets)), new Set(Object.keys(manifest.assets)), 'Packaged game is missing ES5 bodies')

const browser = await chromium.launch(process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] }
  : {})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, serviceWorkers: 'block' })
  const errors = []
  const external = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    const target = new URL(route.request().url())
    if (target.origin === url.origin && target.pathname.startsWith(url.pathname)) return route.continue()
    external.push(target.href)
    return route.abort()
  })
  await page.addInitScript(names => {
    localStorage.setItem('eclipse-survivors-locale', 'zh-TW')
    window.es5ReleaseBodyDraws = {}
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
      const id = names[image?.src?.split('/').at(-1)]
      if (id && args.length === 8 && args[2] > 0) {
        const body = window.es5ReleaseBodyDraws[id] ??= []
        const frame = args[0] / args[2]
        if (!body.includes(frame)) body.push(frame)
      }
      return draw.apply(this, [image, ...args])
    }
  }, targets)
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  await page.locator('[data-es5-open-modes]').click()
  await page.locator('[data-es5-integrated-mode="evolved-enemies"]').click()
  await page.locator('.es2-start').click()
  await page.locator('[data-es2-pause]:visible').waitFor()
  await page.waitForFunction(() => Object.values(window.es5ReleaseBodyDraws)
    .some(frames => frames.includes(0) && frames.includes(1) && frames.includes(2) &&
      frames.includes(3) && frames.includes(5)), null, { timeout: 75000 })
  const evidence = await page.evaluate(() => ({
    draws: window.es5ReleaseBodyDraws, hasDevHooks: '__test' in window,
  }))
  assert.equal(evidence.hasDevHooks, false)
  assert.deepEqual(errors, [])
  assert.deepEqual(external, [])
  if (process.env.EVIDENCE_PATH) await page.screenshot({ path: process.env.EVIDENCE_PATH, timeout: 10000 })
  console.log('Release ES5 D2 actual Canvas movement, wind-up, attack and special:', evidence.draws)
} finally {
  await browser.close()
}
