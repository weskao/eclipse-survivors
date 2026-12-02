/**
 * Exercise the actual Battle Scene and attribute its Canvas paints to the loaded
 * hero artwork. Run against Vite DEV for review or a production preview for fallback.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { platform, release } from 'node:os'
import { posix } from 'node:path'
import { chromium, webkit } from 'playwright'

const mode = process.env.ES4_HERO_RIG_MODE ?? 'review'
assert.ok(['review', 'production', 'rollback'].includes(mode))
const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4178/')
target.searchParams.set('es4HeroRigQa', '1')
if (mode === 'review') target.searchParams.set('heroActiveVideoQa', '1')
const output = `artifacts/es4-hero-rig-browser/${mode}`
const engines = (process.env.ES4_HERO_RIG_ENGINES ?? 'chromium,webkit').split(',')
const onlyFacings = process.env.ES4_HERO_RIG_FACINGS?.toLowerCase().split(',')
const reportSuffix = [process.env.ES4_HERO_RIG_ENGINES, process.env.ES4_HERO_RIG_DEVICE, process.env.ES4_HERO_RIG_HERO,
  process.env.ES4_HERO_RIG_FACINGS]
  .filter(Boolean).map(value => value.replaceAll(',', '-')).join('-')
const reportPath = `${output}/report${reportSuffix ? '-' + reportSuffix : ''}.json`
const devices = [
  { name: 'desktop', width: 1440, height: 900, quality: 'high', dpr: 1, touch: false },
  { name: 'portrait-narrow', width: 320, height: 640, quality: 'low', dpr: 2, touch: true },
  { name: 'portrait', width: 402, height: 874, quality: 'low', dpr: 3, touch: true },
  { name: 'landscape', width: 874, height: 402, quality: 'medium', dpr: 2, touch: true },
  { name: 'tablet', width: 768, height: 1024, quality: 'high', dpr: 2, touch: true },
].filter(device => !process.env.ES4_HERO_RIG_DEVICE || device.name === process.env.ES4_HERO_RIG_DEVICE)
const heroes = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin']
  .filter(hero => !process.env.ES4_HERO_RIG_HERO || hero === process.env.ES4_HERO_RIG_HERO)
assert.ok(devices.length && heroes.length)
await mkdir(output, { recursive: true })
const manifestDirectory = 'docs/art-review/es4-hero-rig'
const manifests = new Map()
if (mode === 'review') {
  for (const entry of await readdir(manifestDirectory, { recursive: true })) {
    if (!entry.endsWith('manifest.json')) continue
    const path = `${manifestDirectory}/${entry}`
    const manifest = JSON.parse(await readFile(path, 'utf8'))
    if (!manifest.poses?.includes('idle')) continue
    const urlPath = `/${posix.dirname(path)}/hero-rig-atlas.webp`
    manifests.set(urlPath, { ...manifest, urlPath, primary: !entry.slice(0, -'/manifest.json'.length).includes('/') })
  }
}

function observeCanvas({ hero, classic, quality, noWebgl }) {
  localStorage.setItem('eclipse-survivors.accessibility.v1', JSON.stringify({ quality, skipRewardReveal: true }))
  if (noWebgl) {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null
      return getContext.call(this, type, ...options)
    }
  }
  const exact = new RegExp(`(?:/${hero}(?:/|[-.]))`)
  const isRig = src => typeof src === 'string' && src.includes('/es4-hero-rig/') && src.endsWith('/hero-rig-atlas.webp')
  // Production bundling omits specialization directories in the generic atlas names.
  const genericPose = /\/(?:idle-ready|run-attack|special)@3x-[^/]+\.webp$/
  const isFallback = src => src.endsWith('.webp') && !isRig(src) && (
    (exact.test(src) && (classic ? /\/(?:src\/)?assets\/[^/]+\.webp$/.test(src) : src.includes('/heroes/') || src.includes('@3x-')))
    || (!classic && genericPose.test(src))
  )
  const lineage = new WeakMap()
  const renders = new Map()
  const published = new WeakSet()
  const decoded = new Map()
  const changes = []
  const rigSources = new WeakMap()
  let imageInstances = 0
  window.__heroRigQa = { renders, decoded, changes, get imageInstances() { return imageInstances } }
  const source = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    ...source,
    set(url) {
      const previous = rigSources.get(this)
      if (isRig(url)) {
        rigSources.set(this, url)
        changes.push({ load: url, mode: window.__test?.mode })
      } else if (previous) {
        rigSources.delete(this)
        changes.push({ clear: previous, mode: window.__test?.mode })
      }
      source.set.call(this, url)
    },
  })
  const prior = CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage = function (image, ...rect) {
    const src = image.currentSrc || image.src || lineage.get(image) || ''
    if (isFallback(src) && this.canvas.id !== 'game') lineage.set(this.canvas, src)
    const frame = window.__test?.frames
    if (frame && window.__test.mode === 'play' && this.canvas.id === 'game') {
      let draw = renders.get(frame)
      if (!draw) {
        draw = { at: performance.now(), count: 0, rig: [], fallback: [], pose: window.__test.pose }
        renders.set(frame, draw)
        if (renders.size > 120) renders.delete(renders.keys().next().value)
      }
      draw.count++
      if (isRig(src)) {
        const transform = this.getTransform()
        draw.rig.push({
          src, rect: rect.slice(0, 4).join(','),
          mirrored: transform.a * transform.d - transform.b * transform.c < 0,
          angle: Math.atan2(transform.b, transform.a),
        })
        if (!published.has(image)) {
          published.add(image)
          imageInstances++
          decoded.set(src, [image.naturalWidth, image.naturalHeight])
        }
      } else if (isFallback(src)) draw.fallback.push(src)
    }
    return prior.call(this, image, ...rect)
  }
}

const facingInput = {
  0: [['ArrowRight'], 1, 0],
  1: [['ArrowRight', 'ArrowDown'], 1, 1],
  2: [['ArrowDown'], 0, 1],
  3: [['ArrowLeft', 'ArrowDown'], -1, 1],
  4: [['ArrowLeft'], -1, 0],
  5: [['ArrowLeft', 'ArrowUp'], -1, -1],
  6: [['ArrowUp'], 0, -1],
  7: [['ArrowRight', 'ArrowUp'], 1, -1],
}
async function move(page, direction, touch, during) {
  const [keys, dx, dy] = facingInput[direction]
  const before = await page.evaluate(() => window.__test.position)
  if (touch) {
    await page.locator('[data-testid="es2-stick"]').evaluate((el, [dx, dy]) => {
      const bounds = el.getBoundingClientRect()
      el.dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, cancelable: true, pointerType: 'touch', pointerId: 41, isPrimary: true,
        clientX: bounds.x + bounds.width * (.5 + dx * .42), clientY: bounds.y + bounds.height * (.5 + dy * .42),
      }))
    }, [dx, dy])
  } else if (keys.length === 1) await page.keyboard.down(keys[0])
  else await dispatchDiagonalKeys(page, keys, 'keydown')
  try {
    await page.waitForFunction(({ before, dx, dy }) => {
      const { x, y } = window.__test.position
      return window.__test.pose === 'run' && (!dx || dx * (x - before.x) > 8) && (!dy || dy * (y - before.y) > 8)
    }, { before, dx, dy }, { timeout: 5000 })
    await during?.()
  } finally {
    if (touch) await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 41, pointerType: 'touch' })))
    else if (keys.length === 1) await page.keyboard.up(keys[0])
    else await dispatchDiagonalKeys(page, keys, 'keyup')
  }
}

// Release both directions in one browser task; splitting them across two round trips
// can let a frame latch the remaining cardinal direction instead of the diagonal.
async function dispatchDiagonalKeys(page, keys, type) {
  await page.evaluate(({ keys, type }) => {
    for (const key of keys) window.dispatchEvent(new KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true }))
  }, { keys, type })
}

async function waitForPaint(page, after, { path, pose, timeout = 8000 } = {}) {
  await page.waitForFunction(({ path, pose, after }) => [...window.__heroRigQa.renders].some(([id, draw]) =>
    id > after && (!pose || draw.pose === pose) && (path
      ? draw.rig.some(part => part.src.endsWith(path))
      : draw.fallback.length && !draw.rig.length)),
  { path, pose, after }, { timeout })
}

async function sample(page, after) {
  await page.waitForFunction(after => window.__test.frames > after + 24, after, { timeout: 10000 })
  return page.evaluate(after => {
    const { renders, decoded, imageInstances } = window.__heroRigQa
    const recent = [...renders].filter(([id]) => id > after).map(([, frame]) => frame)
    return {
      recent, decoded: [...decoded], imageInstances,
      canvas: [document.querySelector('#game').width, document.querySelector('#game').height],
      dpr: window.devicePixelRatio,
      quality: document.documentElement.dataset.es2Quality,
      reduced: document.documentElement.dataset.es2ReduceMotion,
    }
  }, after)
}

function frameTimes(draws) {
  const times = draws.slice(1).flatMap((draw, index) => draws[index].capture ? [] : [draw.at - draws[index].at]).sort((a, b) => a - b)
  const percentile = value => Math.round(times[Math.floor((times.length - 1) * value)] * 100) / 100
  const average = times.reduce((sum, time) => sum + time, 0) / times.length
  return { samples: times.length, p50Ms: percentile(.50), p95Ms: percentile(.95), fps: Math.round(10000 / average) / 10 }
}

async function startBattle(page, hero, touch) {
  const start = page.locator('.es2-start')
  await start.waitFor({ state: 'visible', timeout: 30000 })
  const card = page.locator(`button[data-hero="${hero}"], button[data-hero-id="${hero}"]`)
  if (!await card.isVisible()) await page.locator('[data-es2-expedition-navigation]').click()
  if (touch) await card.tap()
  else await card.click()
  assert.equal(await card.getAttribute('aria-pressed'), 'true', hero)
  if (touch) await start.tap()
  else await start.click()
  await page.waitForFunction(() => window.__test?.mode === 'play', null, { timeout: 30000 })
  await page.locator(`.es2-hero-special[data-hero="${hero}"]`).waitFor()
}

async function exerciseSwitching(page, hero) {
  // Use the real pause/leave confirmation and select a second hero in the same
  // page. A reload would hide retained images or stale renderer selection.
  for (const selected of ['shadowblade', hero]) {
    const before = await page.evaluate(() => window.__heroRigQa.changes.length)
    await page.locator('[data-es2-pause]').click()
    await page.locator('#leave').click()
    await page.locator('[data-es2-home-accept]').click()
    await page.waitForFunction(() => window.__test.mode === 'menu')
    const menuFrame = await page.evaluate(() => window.__test.frames)
    await page.waitForFunction(frame => window.__test.frames > frame + 8, menuFrame)
    const lifecycle = await page.evaluate(before => window.__heroRigQa.changes.slice(before), before)
    assert.ok(lifecycle.some(change => change.clear), `leaving battle must release the old atlas before selecting ${selected}`)
    assert.ok(lifecycle.every(change => !change.load), 'menu must not reload the old atlas')
    await startBattle(page, selected, false)
    assert.equal(await page.evaluate(() => window.__test.prepareHeroActiveVideo()), true)
    const path = [...manifests.values()].find(clip => clip.hero === selected && clip.direction === 0).urlPath
    const battleFrame = await page.evaluate(() => window.__test.frames - 1)
    await waitForPaint(page, battleFrame, { path })
    const painted = await page.evaluate(frame => [...window.__heroRigQa.renders]
      .find(([id, draw]) => id > frame && draw.rig.length)?.[1], battleFrame)
    assert.ok(painted?.rig.every(part => part.src.includes(`/${selected}/`)), `stale atlas after selecting ${selected}`)
  }
  const changes = await page.evaluate(() => window.__heroRigQa.changes)
  assert.equal(changes.filter(change => change.load).length, 3)
  assert.equal(changes.filter(change => change.clear).length, 2)
  return changes
}

const octants = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
function battleLabel(engine, device, hero, kind, manifest) {
  return [engine, device.name, hero, kind, manifest && octants[manifest.direction]].filter(Boolean).join('-')
}

async function runBattle(browser, engine, device, hero, kind, manifest) {
  const { width, height, quality, dpr, touch } = device
  const reduced = kind === 'reduced'
  const expectRig = kind === 'rig' || kind === 'no-webgl'
  const label = battleLabel(engine, device, hero, kind, manifest)
  const requests = []
  const errors = []
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: dpr, isMobile: touch, hasTouch: touch,
    reducedMotion: reduced ? 'reduce' : 'no-preference', locale: 'en',
  })
  const page = await context.newPage()
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (request.resourceType() === 'image' && path.includes('/es4-hero-rig/')) requests.push(path)
  })
  page.on('pageerror', error => errors.push(error.message))
  if (kind === 'failed') await page.route('**/hero-rig-atlas.webp', route => route.abort())
  try {
    await page.addInitScript(observeCanvas, {
      hero, quality, classic: ['knight', 'ranger', 'wizard'].includes(hero), noWebgl: kind === 'no-webgl',
    })
    const url = new URL(target)
    if (kind === 'no-opt-in') url.searchParams.delete('es4HeroRigQa')
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await page.locator('.es2-start').waitFor({ state: 'visible', timeout: 30000 })
    assert.deepEqual(requests, [], `${label} loaded rig images in the menu`)
    await startBattle(page, hero, touch)
    assert.equal(await page.locator('#game').count(), 1)
    // Select each authored direction through ordinary desktop or joystick input.
    if (mode === 'review') assert.equal(await page.evaluate(() => window.__test.prepareHeroActiveVideo()), true)
    if (manifest) await move(page, manifest.direction, touch)
    const startFrame = await page.evaluate(() => window.__test.frames - 1)
    const path = expectRig ? manifest.urlPath : undefined
    await waitForPaint(page, startFrame, { path })
    const shot = await page.evaluate(path => new Promise((resolve, reject) => {
      const deadline = performance.now() + 4000
      const nextFrame = () => {
        const canvas = document.querySelector('#game')
        const draw = window.__heroRigQa.renders.get(window.__test.frames)
        if (draw && (path ? draw.rig.some(part => part.src.endsWith(path)) : draw.fallback.length && !draw.rig.length)) {
          draw.capture = true
          const screenshot = document.createElement('canvas')
          screenshot.width = Math.round(canvas.getBoundingClientRect().width)
          screenshot.height = Math.round(canvas.getBoundingClientRect().height)
          screenshot.getContext('2d').drawImage(canvas, 0, 0, screenshot.width, screenshot.height)
          resolve(screenshot.toDataURL())
        } else if (performance.now() < deadline) requestAnimationFrame(nextFrame)
        else reject(new Error('No matching Battle Scene frame available for screenshot'))
      }
      nextFrame()
    }), path)
    await writeFile(`${output}/${label}.png`, Buffer.from(shot.split(',')[1], 'base64'))
    const data = await sample(page, startFrame)
    assert.equal(data.quality, quality, label)
    assert.equal(data.reduced, String(reduced), label)
    const canvasDpr = Math.min(dpr, { low: 1, medium: 1.5, high: 2 }[quality])
    assert.deepEqual(data.canvas, [Math.round(width * canvasDpr), Math.round(height * canvasDpr)], label)
    assert.ok(data.recent.length >= 12, `${label} yielded too few battle frames`)
    const painted = data.recent.filter(draw => draw.rig.length)
    const fallback = data.recent.filter(draw => draw.fallback.length)
    let runFallback = false
    if (expectRig) {
      assert.ok(painted.some(draw => draw.rig[0].src.endsWith(path)), `${label} had no paints for the requested direction`)
      for (const draw of painted) {
        const { pathname } = new URL(draw.rig[0].src)
        const matching = manifests.get(pathname)
        assert.equal(matching?.hero, hero, `${label} used another hero's atlas`)
        const expected = matching.bones.filter(bone => bone.rect).map(bone => bone.rect.join(','))
        assert.equal(draw.fallback.length, 0, `${label} painted both bodies in the same frame`)
        assert.deepEqual(draw.rig.map(part => part.rect), expected, `${label} incorrect part order or repeated draw`)
        assert.ok(draw.rig.every(part => !part.mirrored && part.src.endsWith(pathname)), label)
      }
      assert.equal(data.imageInstances, data.decoded.length, `${label} re-created a rig image`)
      for (const [src, dimensions] of data.decoded) {
        assert.deepEqual(dimensions, manifests.get(new URL(src).pathname)?.atlas, label)
      }
      // Running is intentionally supplied by the existing renderer on review clips.
      await move(page, 4, touch, async () => {
        const after = await page.evaluate(() => window.__test.frames)
        await waitForPaint(page, after, { pose: 'run', timeout: 4000 })
        runFallback = true
      })
    } else {
      assert.ok(fallback.length, `${label} had no same-character fallback draws`)
      assert.equal(painted.length, 0, `${label} unexpectedly painted the rig`)
    }
    const initialization = await page.evaluate(() => window.__heroRigQa.changes)
    if (expectRig || kind === 'failed') {
      assert.ok(requests.includes(manifest.urlPath), `${label} never requested the selected atlas`)
      assert.equal(new Set(requests).size, requests.length, `${label} requested an atlas repeatedly`)
      assert.ok(requests.every(path => manifests.get(path)?.hero === hero), `${label} requested another hero's atlas`)
      assert.ok(initialization.every(change => !change.load || change.mode === 'play'), `${label} loaded an atlas outside battle`)
    } else {
      assert.deepEqual(requests, [], `${label} unexpectedly requested a rig image`)
      assert.deepEqual(initialization, [], `${label} unexpectedly initialized a rig image`)
    }
    const switching = expectRig && kind === 'no-webgl' ? await exerciseSwitching(page, hero) : undefined
    assert.deepEqual(errors, [], label)
    return {
      label, hero, direction: manifest?.direction, browser: browser.version(), device, decoded: data.decoded, canvas: data.canvas,
      devicePixelRatio: data.dpr, reduced, requests, rigFrames: painted.length,
      fallbackFrames: fallback.length, drawImageMax: Math.max(...data.recent.map(draw => draw.count)),
      fallbackSources: [...new Set(fallback.flatMap(draw => draw.fallback))],
      rigDrawsPerFrame: [...new Set(painted.map(draw => draw.rig.length))],
      rigDecodedBytes: data.decoded.reduce((sum, [, [width, height]]) => sum + width * height * 4, 0),
      frameTiming: frameTimes(data.recent), runFallback, switching,
    }
  } catch (error) {
    const diagnostics = await page.evaluate(() => ({
      mode: window.__test?.mode, pose: window.__test?.pose, time: window.__test?.time, hp: window.__test?.hp,
      images: window.__heroRigQa?.changes, lastPaint: [...(window.__heroRigQa?.renders ?? [])].at(-1)?.[1]?.rig[0]?.src,
    })).catch(() => ({ pageClosed: page.isClosed() }))
    throw new Error(`${error.message}\n${JSON.stringify({ requests, errors, ...diagnostics })}`, { cause: error })
  } finally {
    if (browser.isConnected()) await context.close()
  }
}

const results = []
const failures = []
for (const engine of engines) for (const device of devices) {
  const driver = { chromium, webkit }[engine]
  assert.ok(driver, `Unknown browser ${engine}`)
  const browser = await driver.launch({ headless: true, ...(engine === 'chromium' ? { args: ['--no-sandbox'] } : {}) })
  try {
    for (const hero of heroes) {
      const clips = [...manifests.values()].filter(clip => clip.hero === hero)
      const primary = clips.find(clip => clip.primary)
      if (mode === 'review') assert.ok(primary, `No primary idle review manifest for ${hero}`)
      const selectedClips = onlyFacings ? clips.filter(clip => onlyFacings.includes(octants[clip.direction]))
        : device.name === 'desktop' ? clips : [primary]
      if (mode === 'review' && onlyFacings) assert.ok(selectedClips.length, `No requested review facing for ${hero}`)
      const cases = mode === 'review' ? selectedClips.map(clip => ['rig', clip]) : [['fallback']]
      if (mode === 'review' && device.name === 'desktop' && !onlyFacings) {
        cases.push(['failed', primary], ['reduced', primary])
        if (hero === 'knight') cases.push(['no-webgl', primary], ['no-opt-in', primary])
      }
      for (const [kind, manifest] of cases) {
        try {
          const result = await runBattle(browser, engine, device, hero, kind, manifest)
          results.push(result)
          console.log('PASS', result.label, result.rigFrames, 'rig frames', result.fallbackFrames, 'fallback frames')
        } catch (error) {
          const label = battleLabel(engine, device, hero, kind, manifest)
          failures.push({ label, error: error.message })
          console.error('FAIL', label, error.message)
        }
      }
    }
  } finally {
    await browser.close()
  }
}
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
await writeFile(reportPath, JSON.stringify({
  revision: git('rev-parse', 'HEAD'), workingTree: git('status', '--short', '--untracked-files=no'),
  host: `${platform()} ${release()}`, target: target.href, mode, results, failures,
}, null, 2) + '\n')
assert.equal(failures.length, 0, `${failures.length} browser cases failed. See ${reportPath}`)
