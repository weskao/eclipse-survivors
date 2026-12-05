import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, webkit } from 'playwright'

const origin = new URL(process.env.PREVIEW_URL ?? 'http://localhost:5173')
const engine = process.env.PIXI_SCENE_QA_ENGINE ?? 'chromium'
const output = process.env.PIXI_SCENE_QA_OUTPUT
if (output) await mkdir(output, { recursive: true })
assert.ok(['chromium', 'webkit'].includes(engine))
const browser = engine === 'webkit' ? await webkit.launch() : await chromium.launch({
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
})
try {
  for (const config of [
    { name: 'baseline', enabled: false, viewport: { width: 1000, height: 700 } },
    { name: 'desktop', enabled: true, viewport: { width: 1000, height: 700 } },
    { name: 'phone', enabled: true, viewport: { width: 390, height: 844 }, mobile: true },
    { name: 'reduced', enabled: true, viewport: { width: 390, height: 844 }, mobile: true, reduced: true },
    { name: 'blocked', enabled: true, viewport: { width: 390, height: 844 }, mobile: true, block: true },
  ]) {
    const { name, enabled, viewport, mobile, reduced, block } = config
    if (process.env.PIXI_SCENE_QA_CASE && process.env.PIXI_SCENE_QA_CASE !== name) continue
    const context = await browser.newContext({
      viewport, deviceScaleFactor: mobile ? 3 : 1, isMobile: !!mobile, hasTouch: !!mobile,
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    })
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === origin.origin ? route.continue() : route.abort())
      const page = await context.newPage()
      page.setDefaultTimeout(60_000)
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.addInitScript(block => {
        const getContext = HTMLCanvasElement.prototype.getContext
        const gpuCanvases = new WeakSet()
        window.compositedGpuCanvases = new Set()
        const drawImage = CanvasRenderingContext2D.prototype.drawImage
        CanvasRenderingContext2D.prototype.drawImage = function (image, ...args) {
          if (gpuCanvases.has(image) && window.__test?.mode === 'play') window.compositedGpuCanvases.add(image)
          return drawImage.call(this, image, ...args)
        }
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
          const gpu = ['webgl', 'experimental-webgl', 'webgl2', 'webgpu'].includes(type)
          if (block && gpu) return null
          const result = getContext.call(this, type, ...rest)
          if (result && gpu) gpuCanvases.add(this)
          return result
        }
      }, !!block)
      const url = new URL('/?showcase=1', origin)
      url.searchParams.set('es4HeroRigQa', '1')
      if (enabled) url.searchParams.set('es4PixiSceneQa', '1')
      await page.goto(url.href)
      await page.locator('.es2-start').click()
      await page.waitForFunction(() => window.__test?.mode === 'play' && window.__test.frames > 20)
      if (enabled && !reduced && !block) {
        await page.waitForFunction(() => window.__test?.pixiVfx?.scenePasses > 2)
      } else {
        const stats = await page.evaluate(() => window.__test.pixiVfx)
        assert.equal(stats.scenePasses, 0)
        if (block) assert.ok(stats.sceneFallbacks > 0)
        else assert.equal(stats.sceneFallbacks, 0)
      }
      if (!block && !reduced && !mobile) {
        for (const index of [0, 1, 2, 3]) {
          const previous = await page.evaluate(() => [window.__test.frames, window.__test.pixiVfx.scenePasses])
          await page.evaluate(index => window.__test.previewBiome(index), index)
          await page.waitForFunction(([frames, passes, enabled]) => window.__test.frames > frames + 5 &&
            (!enabled || window.__test.pixiVfx.scenePasses > passes + 3), [...previous, enabled])
          if (output) await page.screenshot({ path: `${output}/${engine}-${name}-${index}.png` })
        }
      }
      if (name === 'phone') {
        if (output) await page.screenshot({ path: `${output}/${engine}-phone.png`, scale: 'css' })
        const before = await page.evaluate(() => {
          for (const canvas of window.compositedGpuCanvases) {
            canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }))
          }
          return { ...window.__test.pixiVfx, frames: window.__test.frames, contexts: window.compositedGpuCanvases.size }
        })
        assert.equal(before.contexts, 1, 'only one shared WebGL canvas')
        await page.waitForFunction(o => window.__test.frames > o.frames + 5 &&
          window.__test.pixiVfx.sceneFallbacks > o.sceneFallbacks, before)
        assert.equal(await page.evaluate(() => window.__test.pixiVfx.scenePasses), before.scenePasses)
        assert.equal(await page.evaluate(() => window.__test.mode), 'play')
      }
      assert.deepEqual(errors, [])
      console.log('PASS', engine, name)
    } finally { await context.close() }
  }
} finally { await browser.close() }
