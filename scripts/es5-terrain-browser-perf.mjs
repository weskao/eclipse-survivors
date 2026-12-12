// Compare the same formal ES5 route against two built sites. Counts are Canvas
// API submissions, not GPU draw calls, timings, or device performance.
import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const before = process.env.BASELINE_URL
const after = process.env.EDITION_URL
assert.ok(before && after, 'Set BASELINE_URL and EDITION_URL to separately served ES5 builds')
const browser = await chromium.launch(process.env.CHROMIUM_PATH
  ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage'] }
  : {})
const presets = [
  { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 },
]
async function measure(url, preset) {
  const page = await browser.newPage({ ...preset, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.addInitScript(() => {
      const counters = window.terrainPerf = { frames: [], contact: 0 }
      let current
      const raf = window.requestAnimationFrame
      window.requestAnimationFrame = cb => raf.call(window, time => {
        const prev = current
        current = { ground: 0, rims: 0, bases: 0, pixels: 0 }
        try { cb(time) } finally {
          if (current.bases && current.ground && current.rims && counters.frames.length < 96) counters.frames.push(current)
          current = prev
        }
      })
      const prototype = CanvasRenderingContext2D.prototype
      const nativeDraw = prototype.drawImage, nativeFill = prototype.fillRect, nativeStroke = prototype.stroke
      prototype.drawImage = function (image, ...args) {
        if (current && args.length === 4) {
          if (args[2] === 384 && args[3] === 384) current.ground++
          if (image instanceof HTMLCanvasElement && [[384, 384], [304, 288]].some(([w,h])=>image.width===w&&image.height===h)
            && args[2] >= 66 && args[2] <= 126 && args[3] >= 65 && args[3] <= 126) {
            current.bases++; current.pixels = image.width * image.height
          }
        }
        return nativeDraw.call(this, image, ...args)
      }
      prototype.fillRect = function (...args) {
        if (current && this.fillStyle instanceof CanvasPattern) current.ground++
        return nativeFill.apply(this, args)
      }
      prototype.stroke = function (...args) {
        if (current && this.strokeStyle === '#d0bf87' && this.lineWidth === 1.5) current.rims++
        if (this.strokeStyle === '#fff5db' && this.lineWidth === 4) counters.contact++
        return nativeStroke.apply(this, args)
      }
    })
    await page.goto(url)
    await page.locator('[data-es5-open-modes]').click()
    await page.locator('[data-es5-campaign-chapter="seraph-standard"]').click()
    await page.locator('.es2-start').click()
    await page.locator('[data-es2-pause]:visible').waitFor()
    await page.waitForFunction(() => window.terrainPerf.frames.length >= 8)
    const result = await page.evaluate(() => {
      const frames = window.terrainPerf.frames.slice(-8)
      const counts = frames[0]
      return { counts, stable: frames.every(frame => JSON.stringify(frame) === JSON.stringify(counts)),
        qa: '__test' in window, contactBefore: window.terrainPerf.contact }
    })
    assert.equal(result.qa, false)
    assert.equal(result.stable, true)
    assert.equal(result.contactBefore, 0)
    if (preset.deviceScaleFactor === 1) {
      // Ordinary movement, no position injection: hit the nearest Dawn circle.
      await page.keyboard.down('ArrowLeft')
      await page.waitForTimeout(190)
      await page.keyboard.down('ArrowDown')
      await page.waitForFunction(() => window.terrainPerf.contact > 0, null, { timeout: 10000 })
      await page.keyboard.up('ArrowLeft'); await page.keyboard.up('ArrowDown')
    }
    assert.deepEqual(errors, [])
    return result.counts
  } finally { await page.close() }
}

try {
  for (const preset of presets) {
    const old = await measure(before, preset), next = await measure(after, preset)
    assert.ok(old.ground > 1 && old.rims > 1)
    assert.equal(next.ground, 1); assert.equal(next.rims, 1); assert.equal(next.bases, old.bases)
    assert.ok(next.pixels < old.pixels)
    console.log(JSON.stringify({ ...preset, baseline: old, optimized: next }))
  }
} finally { await browser.close() }
