/**
 * Exercise the actual Battle Scene and attribute its Canvas paints to the loaded
 * hero artwork. Run against Vite DEV for review or a production preview for fallback.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFile, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { platform, release } from 'node:os'
import { posix } from 'node:path'
import { chromium, webkit } from 'playwright'

const mode = process.env.ES4_HERO_RIG_MODE ?? 'review'
const compare = process.env.ES4_HERO_RIG_COMPARE === '1'
const turns = process.env.ES4_HERO_RIG_TURNS === '1'
const compareTransforms = process.env.ES4_HERO_RIG_COMPARE_TRANSFORMS === '1'
assert.ok(['review', 'production', 'rollback'].includes(mode))
const target = new URL(process.env.PREVIEW_URL ?? 'http://127.0.0.1:4178/')
assert.ok(['http:', 'https:'].includes(target.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname),
  'Battle QA requires a loopback PREVIEW_URL; live services are out of scope')
const normalTarget = new URL(target)
assert.ok(!compare || (mode === 'review' && !/[?#]/.test(target.href) && !target.username && !target.password),
  'ES4_HERO_RIG_COMPARE requires Vite DEV review mode and a plain, no-query PREVIEW_URL')
assert.ok(!compareTransforms || compare, 'ES4_HERO_RIG_COMPARE_TRANSFORMS=1 requires comparison mode')
target.searchParams.set('es4HeroRigQa', '1')
if (mode === 'review' && !compare) {
  target.searchParams.set('heroActiveVideoQa', '1')
  target.searchParams.set('es4HeroRigActionQa', '1')
}
const output = `artifacts/es4-hero-rig-browser/${turns ? 'turns' : compare ? 'comparison' : mode}`
const engines = (process.env.ES4_HERO_RIG_ENGINES ?? 'chromium,webkit').split(',')
const onlyFacings = process.env.ES4_HERO_RIG_FACINGS?.toLowerCase().split(',')
const onlyPoses = process.env.ES4_HERO_RIG_POSES?.toLowerCase().split(',') ?? (compare ? ['idle', 'run'] : undefined)
const impactPoses = ['hurt', 'death']
const preparationPoses = ['windup', 'hold']
const actionPoses = ['attack', 'cast', 'special', 'dash', ...impactPoses, 'victory', ...preparationPoses]
const reviewPoses = ['idle', 'run', ...actionPoses]
const actionFallbackOnly = process.env.ES4_HERO_RIG_ACTION_FALLBACK === '1'
assert.ok(!onlyPoses || (mode === 'review' && onlyPoses.every(pose => reviewPoses.includes(pose))),
  'ES4_HERO_RIG_POSES must select idle, run, attack, cast, special, dash, hurt, death, victory, windup and/or hold in review mode')
assert.ok(!actionFallbackOnly || (onlyPoses?.length && onlyPoses.every(pose => actionPoses.includes(pose))),
  'ES4_HERO_RIG_ACTION_FALLBACK=1 requires explicit attack, cast, special, dash, hurt, death, victory, windup and/or hold pose filters')
// Pin one or more exact facings for each named hero in a single browser session.
const allHeroes = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin']
const matrix = process.env.ES4_HERO_RIG_MATRIX?.toLowerCase()
const matrixFacings = new Map()
const positiveOnly = process.env.ES4_HERO_RIG_POSITIVE_ONLY === '1'
const warmAssets = process.env.ES4_HERO_RIG_WARM_ASSETS === '1'
assert.ok(!compare || (!actionFallbackOnly && !positiveOnly && !warmAssets &&
  onlyPoses?.length && onlyPoses.every(pose => pose === 'idle' || pose === 'run')),
'Comparison isolates ordinary idle/run only; do not use action fallback, positive-only, or warm-assets modes')
assert.ok(!(positiveOnly || warmAssets) || (matrix && mode === 'review'),
  'Positive-only sharding and warm assets require an explicit development review matrix')
if (matrix) {
  assert.ok(mode === 'review' && !onlyFacings && !process.env.ES4_HERO_RIG_HERO &&
    !actionFallbackOnly && onlyPoses?.length, 'A review matrix requires explicit poses and replaces individual facing/hero filters')
  for (const entry of matrix.split(',')) {
    const [hero, facings, extra] = entry.split(':')
    const facingList = facings?.split('+') ?? []
    assert.ok(!extra && allHeroes.includes(hero) && !matrixFacings.has(hero) &&
      facingList.length && new Set(facingList).size === facingList.length &&
      facingList.every(facing => /^(e|se|s|sw|w|nw|n|ne)$/.test(facing)), 'Invalid review matrix entry: ' + entry)
    matrixFacings.set(hero, facingList)
  }
}
assert.ok(!turns || (mode === 'review' && !compare && !onlyFacings && !onlyPoses && !matrix), 'Continuous turns operate one real battle per hero')
const reportSuffix = [process.env.ES4_HERO_RIG_ENGINES, process.env.ES4_HERO_RIG_DEVICE, process.env.ES4_HERO_RIG_HERO,
  process.env.ES4_HERO_RIG_FACINGS, process.env.ES4_HERO_RIG_POSES, matrix && matrix.replace(/[+:]/g, '-'), actionFallbackOnly && 'action-fallback', positiveOnly && 'positive-only', warmAssets && 'warm-assets', compareTransforms && 'transforms']
  .filter(Boolean).map(value => value.replaceAll(',', '-')).join('-')
const reportPath = `${output}/report${reportSuffix ? '-' + reportSuffix : ''}.json`
const devices = [
  { name: 'desktop', width: 1440, height: 900, quality: 'high', dpr: 1, touch: false },
  { name: 'portrait-narrow', width: 320, height: 640, quality: 'low', dpr: 2, touch: true },
  { name: 'portrait', width: 402, height: 874, quality: 'low', dpr: 3, touch: true },
  { name: 'landscape', width: 874, height: 402, quality: 'medium', dpr: 2, touch: true },
  { name: 'tablet', width: 768, height: 1024, quality: 'high', dpr: 2, touch: true },
].filter(device => !process.env.ES4_HERO_RIG_DEVICE || device.name === process.env.ES4_HERO_RIG_DEVICE)
const heroes = allHeroes.filter(hero => matrix ? matrixFacings.has(hero)
  : !process.env.ES4_HERO_RIG_HERO || hero === process.env.ES4_HERO_RIG_HERO)
assert.ok(devices.length && heroes.length)
await mkdir(output, { recursive: true })
const manifestDirectory = 'docs/art-review/es4-hero-rig'
const manifests = new Map()
const sidePath = '/' + manifestDirectory + '/shadowblade/side-stage/shadowblade-side-stage.webp'
const sideStage = mode === 'review' ? JSON.parse(await readFile(
  manifestDirectory + '/shadowblade/side-stage/frames.json', 'utf8')) : undefined
const stridePath = '/' + manifestDirectory + '/shadowblade/run-stage/shadowblade-run-stage.webp'
const stride = mode === 'review' ? JSON.parse(await readFile(
  manifestDirectory + '/shadowblade/run-stage/stride.json', 'utf8')) : undefined
const strideRects = direction => stride?.tracks[direction === 4 ? 0 : direction]?.map(frame => frame.rect.join(',')) ?? []
const sideStagePoses = new Set(['idle', 'windup', 'hold', 'attack', 'cast', 'special', 'dash', 'hurt', 'death', 'victory'])
const bodyPath = (clip, pose) => clip?.hero !== 'shadowblade' ? clip?.urlPath : pose === 'run' && (clip.direction === 0 || clip.direction === 4) ? stridePath
  : (clip.direction === 0 || clip.direction === 4) && sideStagePoses.has(pose) ? sidePath : clip?.urlPath
const stagedBody = path => path === sidePath ? sideStage : path === stridePath ? stride : undefined
const bodyAtlas = path => stagedBody(path) ? { hero: 'shadowblade', atlas: stagedBody(path).atlas } : manifests.get(path)
const bodySignature = draw => draw.rig.map(part => part.rect + ':' + part.angle.toFixed(4)).join(',')
const capeRects = ([x, y, w, h]) => Array.from({ length: 9 }, (_, i) => {
  const start = Math.floor(i * h / 9)
  return [x, y + start, w, Math.floor((i + 1) * h / 9) - start].join(',')
})
function capeShape(draw, expected) {
  const bands = expected.map(rect => draw.rig.find(part => part.rect === rect)?.matrix)
  if (bands.some(matrix => !matrix)) return undefined
  const [a, b, c, d] = bands[0]
  const det = a * d - b * c
  if (Math.abs(det) < 1e-9) return undefined
  // Remove the common body transform; measure the actual local cloth shape.
  return bands.slice(1).map(([, , cc, dd]) => [
    ((d * cc - c * dd) / det).toFixed(3), ((a * dd - b * cc) / det).toFixed(3),
  ]).flat().join(',')
}
if (mode === 'review') {
  for (const entry of await readdir(manifestDirectory, { recursive: true })) {
    if (!entry.endsWith('manifest.json')) continue
    const path = `${manifestDirectory}/${entry}`
    const bytes = await readFile(path)
    const manifest = JSON.parse(bytes)
    if (!manifest.poses?.length) continue
    const manifestSha256 = createHash('sha256').update(bytes).digest('hex')
    const urlPath = `/${posix.dirname(path)}/hero-rig-atlas.webp`
    manifests.set(urlPath, { ...manifest, urlPath, manifestSha256, primary: !entry.slice(0, -'/manifest.json'.length).includes('/') })
  }
}

const poseTrackHash = (manifest, pose) => createHash('sha256').update(JSON.stringify({
  hero: manifest.hero, direction: manifest.direction, pose,
  bones: manifest.bones.map(bone => [bone.name, bone.angles?.[pose] ?? null]),
})).digest('hex')
const reviewImageCache = new Map()
let reviewImageBytes = 0
const reviewImageLimit = 8 * 1024 * 1024
const reviewImageMaxEntry = 1024 * 1024
const reviewImageCacheStats = { served: 0, populated: 0, evictions: 0 }
function cacheVerifiedReviewImage(url, image) {
  if (image.body.length > reviewImageMaxEntry || reviewImageCache.has(url)) return
  while (reviewImageBytes + image.body.length > reviewImageLimit) {
    const [key, entry] = reviewImageCache.entries().next().value
    reviewImageBytes -= entry.body.length
    reviewImageCache.delete(key)
    reviewImageCacheStats.evictions++
  }
  reviewImageCache.set(url, image)
  reviewImageBytes += image.body.length
  reviewImageCacheStats.populated++
}

function observeCanvas({ hero, classic, quality, noWebgl, combat, impact, victory, compareBody, transforms }) {
  localStorage.setItem('eclipse-survivors.accessibility.v1', JSON.stringify(
    compareBody ? { quality } : { quality, skipRewardReveal: true },
  ))
  if (noWebgl) {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null
      return getContext.call(this, type, ...options)
    }
  }
  const exact = new RegExp(`(?:/${hero}(?:/|[-.]))`)
  const isRig = src => typeof src === 'string' && src.includes('/es4-hero-rig/') && (src.endsWith('/hero-rig-atlas.webp') || src.endsWith('/shadowblade-side-stage.webp') || src.endsWith('/shadowblade-run-stage.webp'))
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
  const comparison = compareBody ? { anchors: new Map(), transforms, captureAfter: Infinity } : undefined
  window.__heroRigQa = { renders, decoded, changes, comparison, get imageInstances() { return imageInstances } }
  if (comparison) {
    const ellipse = CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse = function (x, y, rx, ry, rotation, start, end, ...rest) {
      // drawCharacter's hero-only aura (x, y + 2, 35, 11); use the actual current
      // backing-store matrix, including camera origin already applied to x/y.
      const api = window.__test
      if (this.canvas.id === 'game' && api?.mode === 'play' && api.frames &&
          rx === 35 && ry === 11 && rotation === 0 && start === 0 && end === Math.PI * 2) {
        const { a, b, c, d, e, f } = this.getTransform()
        const centers = comparison.anchors.get(api.frames) ?? []
        centers.push({ actor: [x, y - 2], backing: [a * x + c * (y - 2) + e, b * x + d * (y - 2) + f],
          canvasTransform: [a, b, c, d, e, f] })
        comparison.anchors.set(api.frames, centers)
        if (comparison.anchors.size > 120) comparison.anchors.delete(comparison.anchors.keys().next().value)
      }
      return ellipse.call(this, x, y, rx, ry, rotation, start, end, ...rest)
    }
  }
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
    const api = window.__test
    const frame = api?.frames
    // A genuinely completed run keeps painting the Battle Canvas below the
    // result dialog. Observe that Canvas only for the requested result cases.
    if (frame && this.canvas.id === 'game' &&
        (api.mode === 'play' || ((impact === 'death' || victory) && api.mode === 'result'))) {
      let draw = renders.get(frame)
      if (!draw) {
        const velocity = api.velocity
        const direction = velocity && Math.hypot(velocity.x, velocity.y) > 1
          ? (Math.round(Math.atan2(velocity.y, velocity.x) * 4 / Math.PI) + 8) % 8 : null
        const snapshot = combat ? api.heroRigAction : null
        const prep = (snapshot?.pose === 'idle' || snapshot?.pose === 'run') &&
          (snapshot.actionStage === 'windup' || snapshot.actionStage === 'hold')
        const shotKind = hero === 'ranger' ? 'arrow' : ['wizard', 'spirit-summoner'].includes(hero) ? 'magic' : null
        const exactImpact = snapshot && snapshot.damageTakenDelta > 0 &&
          snapshot.impactDirection === (snapshot.direction + 4) % 8
        const action = snapshot && { ...snapshot, effect: snapshot.pose === 'dash' ? direction !== null
          : snapshot.pose === 'special' ? snapshot.specialCooldown > 0 && snapshot.specialEffects.includes(`combat-vfx:hero-${hero}`)
          : snapshot.pose === 'hurt' ? !!exactImpact && api.mode === 'play' && api.hp > 0
          : snapshot.pose === 'death' ? !!exactImpact && api.mode === 'result' && api.hp === 0 && snapshot.outcome === 'defeat'
          : snapshot.pose === 'victory' ? api.mode === 'result' && api.hp > 0 && snapshot.outcome === 'victory' &&
              snapshot.bossDefeated && snapshot.resultKills > 0 && snapshot.targetHp === 0 &&
              snapshot.damageDelta > 0 && snapshot.victoryEffectActive
          : snapshot.pose === 'attack' || snapshot.pose === 'cast'
            ? shotKind ? snapshot.shots.some(shot => shot.kind === shotKind && shot.direction === snapshot.direction)
              : snapshot.swipes.some(swipe => swipe.direction === snapshot.direction) && snapshot.damageDelta > 0
            : false }

        draw = { at: performance.now(), count: 0, rig: [], fallback: [],
          pose: prep ? snapshot.actionStage : action?.pose ?? api.heroVisualPose ?? api.pose, direction, action,
          hp: impact || victory ? api.hp : undefined, mode: impact || victory ? api.mode : undefined,
          speed: velocity ? Math.hypot(velocity.x, velocity.y) : 0, vfx: api.vfxCount }
        if (comparison) {
          draw.world = { time: api.time, position: api.position, velocity, hp: api.hp, sceneArtLoaded: api.sceneArtLoaded }
        }
        const cycle = window.__heroRigQa.attackCycle
        if (cycle?.active && action) {
          // Later drawImage calls complete this Canvas frame object.
          if (!cycle.released && (prep || action.effect && action.actionStage === 'release' &&
              (draw.pose === 'attack' || draw.pose === 'cast'))) {
            cycle.frames.push({ frame, draw })
            if (!prep) {
              cycle.released = true
              cycle.projectiles = action.shots.map(shot => shot.traceId)
            }
          }
        }
        renders.set(frame, draw)
        if (renders.size > 120) renders.delete(renders.keys().next().value)
      }
      draw.count++
      const rig = isRig(src)
      const fallback = isFallback(src)
      const trace = comparison?.transforms && frame > comparison.captureAfter && (rig || fallback)
      // Keep per-bone matrix allocation out of timed A/B windows. The two
      // single-draw Shadowblade stages still verify their actual reflection.
      const singleBody = rig && /shadowblade-(?:run|side)-stage\.webp$/.test(src)
      const transform = (!comparison && rig) || singleBody || trace ? this.getTransform() : null
      if (rig) {
        draw.rig.push({
          src, rect: rect.slice(0, 4).join(','),
          ...(transform ? {
            mirrored: transform.a * transform.d - transform.b * transform.c < 0,
            angle: Math.atan2(transform.b, transform.a),
            ...(!comparison ? { matrix: [transform.a, transform.b, transform.c, transform.d] } : {}),
          } : {}),
        })
        if (!published.has(image)) {
          published.add(image)
          imageInstances++
          decoded.set(src, [image.naturalWidth, image.naturalHeight])
        }
      } else if (fallback) draw.fallback.push(src)
      if (trace) {
        const { a, b, c, d, e, f } = transform
        const pixels = [image.naturalWidth ?? image.width, image.naturalHeight ?? image.height]
        ;(draw.actorDraws ??= []).push({
          source: src, sourcePixels: pixels,
          sourceRect: rect.length === 8 ? rect.slice(0, 4) : [0, 0, ...pixels],
          destinationRect: rect.length === 8 ? rect.slice(4) : rect.length === 4 ? rect : [...rect, ...pixels],
          backingTransform: [a, b, c, d, e, f], mirrored: a * d - b * c < 0,
        })
      }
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
async function holdDirection(page, [keys, dx, dy], touch) {
  if (!touch) {
    // Send concurrently so the diagonal does not spend a browser round trip
    // with only one key held when releasing.
    await Promise.all(keys.map(key => page.keyboard.down(key)))
    return {
      release: async () => { await Promise.all(keys.map(key => page.keyboard.up(key))) },
      pressDash: () => page.keyboard.press('Space'),
    }
  }
  const stickControl = page.locator('[data-testid="es2-stick"]')
  await stickControl.waitFor({ state: 'visible', timeout: 12000 })
  const bounds = await stickControl.boundingBox({ timeout: 12000 })
  assert.ok(bounds, 'on-screen movement control is unavailable')
  const radius = Math.min(bounds.width, bounds.height) * .38 / Math.hypot(dx, dy)
  const x = bounds.x + bounds.width / 2 + dx * radius
  const y = bounds.y + bounds.height / 2 + dy * radius
  const context = page.context()
  if (context.browser()?.browserType().name() === 'chromium') {
    const session = await context.newCDPSession(page)
    const stick = { x, y, id: 0 }
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick] })
    return {
      pressDash: async () => {
        const box = await page.locator('[data-testid="es2-dash"]').boundingBox()
        assert.ok(box, 'on-screen dash control is unavailable')
        // Keep the joystick's first native touch held and add a second
        // thumb; the game's dash control fires on its trusted pointerdown.
        const second = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [stick, second] })
      },
      release: async () => {
        try {
          await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        } finally {
          await session.detach()
        }
      },
    }
  }
  // Playwright WebKit only exposes tap, not a sustained touch. Use trusted
  // Playwright pointer input on the same visible joystick at mobile size.
  await page.mouse.move(x, y)
  await page.mouse.down()
  return {
    release: () => page.mouse.up(),
    pressDash: () => page.locator('[data-testid="es2-dash"]').tap(),
  }
}

async function move(page, direction, touch, during, distance = 8) {
  const input = facingInput[direction]
  const [, dx, dy] = input
  const before = await page.evaluate(() => window.__test?.position)
  assert.ok(before, 'hero position unavailable before directional input')
  const held = await holdDirection(page, input, touch)
  try {
    await page.waitForFunction(({ before, dx, dy, direction, distance }) => {
      const at = window.__test?.position
      const velocity = window.__test?.velocity
      return at && velocity && window.__test.pose === 'run' && Math.hypot(velocity.x, velocity.y) > 1 &&
        (Math.round(Math.atan2(velocity.y, velocity.x) * 4 / Math.PI) + 8) % 8 === direction &&
        (!dx || dx * (at.x - before.x) > distance) && (!dy || dy * (at.y - before.y) > distance)
    }, { before, dx, dy, direction, distance }, { timeout: 12000 })
    await during?.(held)
  } finally {
    await held.release()
  }
}

async function waitForPaint(page, after, { path, pose, direction, combat = false, stateDirection, timeout = 8000 } = {}) {
  const match = await page.waitForFunction(({ path, pose, direction, after, combat, stateDirection }) =>
    [...window.__heroRigQa.renders].find(([id, draw]) => id > after && (!pose || draw.pose === pose) &&
      (stateDirection === undefined || draw.action?.direction === stateDirection) &&
      (combat ? draw.action?.effect && (pose === 'dash' ? draw.direction : draw.action.direction) === direction
        : direction === undefined || draw.direction === direction) &&
      (path ? draw.rig.some(part => part.src.endsWith(path)) : draw.fallback.length && !draw.rig.length)),
  { path, pose, direction, after, combat, stateDirection }, { timeout })
  try {
    return (await match.jsonValue())[1]
  } finally {
    await match.dispose()
  }
}

async function captureFrame(page, { path, pose, combat, direction, after = 0, arm = false }) {
  return page.evaluate(({ path, pose, combat, direction, after, arm }) => {
    const capture = new Promise((resolve, reject) => {
      const deadline = performance.now() + (arm ? 10000 : 4000)
      const nextFrame = () => {
        const canvas = document.querySelector('#game')
        const frame = window.__test.frames
        const draw = window.__heroRigQa.renders.get(frame)
        if (frame > after && draw && (!pose || draw.pose === pose) &&
            (!combat || draw.action?.effect && (pose === 'dash' ? draw.direction : draw.action.direction) === direction) &&
            (path ? draw.rig.some(part => part.src.endsWith(path)) : draw.fallback.length && !draw.rig.length)) {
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
    })
    if (!arm) return capture
    window.__heroRigQa.pendingCapture = capture
    void capture.catch(() => {}) // Queried after the real action has been triggered.
  }, { path, pose, combat, direction, after, arm })
}

async function captureAttackCycle(page, direction, pose, path) {
  return page.evaluate(({ direction, pose, path }) => new Promise((resolve, reject) => {
    const qa = window.__heroRigQa
    const cycle = qa.attackCycle = { active: true, frames: [], released: false }
    const deadline = performance.now() + 7000
    let capture
    let capturedAt
    let lastSeen
    const stop = (error, result) => {
      cycle.active = false
      if (error) reject(new Error(error))
      else resolve(result)
    }
    const next = () => {
      if (!cycle.active) return
      const frame = window.__test.frames
      const draw = qa.renders.get(frame)
      if (!capture && draw && draw.action?.direction === direction && draw.pose === pose &&
          (path ? draw.rig[0]?.src.endsWith(path) && !draw.fallback.length : !draw.rig.length && draw.fallback.length)) {
        const canvas = document.querySelector('#game')
        capture = document.createElement('canvas')
        capture.width = Math.round(canvas.getBoundingClientRect().width)
        capture.height = Math.round(canvas.getBoundingClientRect().height)
        capture.getContext('2d').drawImage(canvas, 0, 0, capture.width, capture.height)
        capturedAt = frame
      }
      const action = window.__test.heroRigAction
      // A long-range projectile can still be in flight when the next cooldown
      // enters windup. Finish on the original shot's disappearance and the
      // canonical target's HP loss, not on a later release's visuals.
      const firstResolved = cycle.projectiles?.every(id => Number.isInteger(id) &&
        !action?.shots.some(shot => shot.traceId === id))
      if (cycle.released && firstResolved && action?.damageDelta > 0) {
        if (!capture) stop('No exact Canvas paint for the requested preparation stage')
        else stop(null, { frames: cycle.frames, baselineHp: cycle.baselineHp,
          action, capturedAt, shot: capture.toDataURL() })
      } else if (performance.now() >= deadline) {
        stop('Timed out observing natural preparation and hit: ' + JSON.stringify(lastSeen))
      } else {
        lastSeen = { frame, stage: action?.actionStage, damage: action?.damageDelta,
          trackedStages: cycle.frames.map(({ draw }) => draw.action.actionStage) }
        requestAnimationFrame(next)
      }
    }
    // Wait for naturally expiring pre-fixture invulnerability. Losing health
    // on the way to the intended facing must not require rewriting that state.
    const stage = () => {
      if (window.__test.prepareHeroRigAttackCycle(direction)) {
        cycle.baselineHp = window.__test.heroRigAction?.targetHp
        requestAnimationFrame(next)
      } else if (performance.now() < deadline - 4500) requestAnimationFrame(stage)
      else stop('Could not stage the canonical attack preparation fixture')
    }
    stage()
  }), { direction, pose, path })
}

const minimumRunPaints = 4
async function sample(page, after, run, combat) {
  // Keep motion evidence and idle frame-timing samples separate. A long run
  // lets ordinary combat aim relatch the facing before the release check.
  if (!combat) await page.waitForFunction(({ after, run, minimumRunPaints, expectedRects }) => {
    if (!run) return window.__test.frames > after + 24
    const paints = [...window.__heroRigQa.renders].filter(([id, draw]) =>
      id > after && draw.pose === 'run' && draw.direction === run.direction &&
      (run.path ? draw.rig.some(part => part.src.endsWith(run.path)) : draw.fallback.length && !draw.rig.length))
    if (paints.length < minimumRunPaints) return false
    // Discrete artwork can correctly paint one contact for several game
    // ticks. Keep holding the real input until the entire registered stride
    // has been seen instead of judging it from the first few paints.
    if (!expectedRects.length) return true
    const rects = new Set(paints.flatMap(([, draw]) => draw.rig
      .filter(part => part.src.endsWith(run.path)).map(part => part.rect)))
    return expectedRects.every(rect => rects.has(rect))
  }, { after, run, minimumRunPaints, expectedRects: run?.path === stridePath ? strideRects(run.direction) : [] },
  { timeout: 10000 })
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

async function startBattle(page, hero, touch, quick = false, verifySpecialControl = true) {
  const start = page.locator('.es2-start')
  await start.waitFor({ state: 'visible', timeout: 30000 })
  const card = page.locator(`button[data-hero="${hero}"], button[data-hero-id="${hero}"]`)
  if (!await card.isVisible()) await page.locator('[data-es2-expedition-navigation]').click()
  if (touch) await card.tap()
  else await card.click()
  assert.equal(await card.getAttribute('aria-pressed'), 'true', hero)
  if (quick) {
    const mode = page.locator('[data-mode="quick"]')
    const board = page.locator('[data-es2-expedition-navigation]')
    if (!await mode.isVisible()) {
      if (touch) await board.tap()
      else await board.click()
    }
    if (touch) await mode.tap()
    else await mode.click()
    assert.equal(await mode.getAttribute('aria-checked'), 'true', 'normal Quick mode selection')
    assert.equal(await board.getAttribute('data-run-mode'), 'quick', 'Quick mode in expedition summary')
  }
  if (touch) await start.tap()
  else await start.click()
  await page.waitForFunction(() => window.__test?.mode === 'play', null, { timeout: 30000 })
  if (verifySpecialControl) await page.locator(`.es2-hero-special[data-hero="${hero}"]`).waitFor()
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
    const path = bodyPath([...manifests.values()].find(clip => clip.hero === selected && clip.direction === 0), 'idle')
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
function battleLabel(engine, device, hero, kind, manifest, pose) {
  return [engine, device.name, hero, kind, pose !== 'idle' && pose, manifest && octants[manifest.direction]]
    .filter(Boolean).join('-')
}

function assertRigPaint(draw, hero, label) {
  const { pathname } = new URL(draw.rig[0].src)
  if (pathname === stridePath) {
    assert.equal(hero, 'shadowblade', label)
    assert.equal(draw.pose, 'run', label)
    assert.equal(draw.fallback.length, 0, label + ': a second body was painted')
    assert.equal(draw.rig.length, 1, label + ': run must be one Canvas draw')
    assert.ok(strideRects(draw.direction).includes(draw.rig[0].rect), label + ': wrong directional stride track')
    assert.equal(draw.rig[0].mirrored, draw.direction === 4, label)
    return
  }
  if (pathname === sidePath) {
    assert.ok(hero === 'shadowblade' && sideStagePoses.has(draw.pose), label + ': wrong side artwork state')
    assert.equal(draw.fallback.length, 0, label + ': painted two bodies')
    assert.equal(draw.rig.length, 1, label + ': side artwork must be a single Canvas paint')
    assert.ok(sideStage.frames.some(frame => frame.rect.join(',') === draw.rig[0].rect), label + ': unknown frame')
    const direction = draw.action?.direction ?? draw.direction
    if (direction === 0 || direction === 4) assert.equal(draw.rig[0].mirrored, direction === 4, label)
    return
  }
  const matching = manifests.get(pathname)
  assert.equal(matching?.hero, hero, `${label} used another hero's atlas`)
  assert.ok(matching.poses.includes(draw.pose), `${label} painted a rig in the wrong pose ${draw.pose}`)
  const drawnRects = draw.rig.map(part => part.rect)
  assert.equal(draw.fallback.length, 0, `${label} painted both bodies in the same frame`)
  let cursor = 0
  for (const bone of matching.bones.filter(bone => bone.rect)) {
    if (drawnRects[cursor] === bone.rect.join(',')) {
      cursor++
      continue
    }
    // Cape bands must partition the original row interval exactly, and the
    // atlas and body-part paint order must still be the same.
    assert.ok(bone.role === 'cloth' && bone.name === 'cape' && hero !== 'spirit-summoner',
      label + ': incorrect bone part order')
    for (const row of capeRects(bone.rect)) {
      assert.equal(drawnRects[cursor++], row, label + ': wrong cape row')
    }
  }
  assert.equal(cursor, drawnRects.length, label + ': unexpected repeated draw')
  assert.ok(draw.rig.every(part => !part.mirrored && part.src.endsWith(pathname)), label)
}

const comparisonPaints = 6
const comparisonVisualPaints = 3
async function captureComparison(page, { path, pose, direction, after, startPosition, requireMovementLatch, settledOriginalSource }) {
  return page.evaluate(({ path, pose, direction, after, startPosition, requireMovementLatch, settledOriginalSource, comparisonPaints, comparisonVisualPaints }) => new Promise((resolve, reject) => {
    const qa = window.__heroRigQa
    const probe = qa.comparison
    const deadline = performance.now() + 6000
    const [dx, dy] = [Math.cos(direction * Math.PI / 4), Math.sin(direction * Math.PI / 4)]
    let snapshot
    let capturedAt
    let inspected = after
    let cohort = []
    let visual = []
    let best = []
    probe.captureAfter = after
    const active = (id, data) => {
      const d = data.world?.position
      const moved = !startPosition || (d && dx * (d.x - startPosition.x) + dy * (d.y - startPosition.y) > 1)
      return data.pose === pose && (pose !== 'run' || (data.direction === direction && moved)) &&
        data.world?.sceneArtLoaded === true && probe.anchors.get(id)?.length === 1 && (path
          ? data.rig.length > 0 && data.rig.every(part => part.src.endsWith(path)) && !data.fallback.length
          : data.fallback.length > 0 && !data.rig.length &&
            (!settledOriginalSource || data.fallback.every(src => src.endsWith(settledOriginalSource))))
    }
    const contradicted = draw => ['attack', 'cast', 'dash', 'hurt'].includes(draw.pose) || (draw.pose === 'run' && draw.direction !== direction)
    const done = (error, timingReason) => {
      probe.captureAfter = Infinity
      if (error) reject(new Error(error))
      else resolve({ ...snapshot,
        timed: best.map(([id, draw]) => ({ frame: id, at: draw.at, draws: draw.count,
          rigDraws: draw.rig.length, fallbackDraws: draw.fallback.length, direction: draw.direction,
          speed: draw.speed, vfx: draw.vfx, ...draw.world })), timingReason,
      })
    }
    const next = () => {
      const api = globalThis.window.__test
      if (api.mode !== 'play') return done(!snapshot && 'Battle left play before the requested matched natural frame',
        'Battle left play after the crop')
      const entries = [...qa.renders].filter(([id]) => id > inspected)
      if (requireMovementLatch && entries.some(([, draw]) => contradicted(draw)))
        return done(!snapshot && 'Intervening attack or different movement direction invalidated the idle facing latch',
          'A natural attack or different movement ended the idle timing window')
      if (snapshot) {
        for (const entry of entries) {
          const [id, draw] = entry
          inspected = id
          // Skip the screenshot frame AND the immediately following frame:
          // neither PNG work nor the resulting inter-frame delay is measured.
          if (id <= snapshot.frame + 1) continue
          if (!active(id, draw)) cohort = []
          else {
            if (cohort.length && id !== cohort.at(-1)[0] + 1) cohort = []
            cohort.push(entry)
            if (cohort.length > best.length) best = cohort.slice()
            if (best.length === comparisonPaints) return done(null)
          }
        }
        if (performance.now() - capturedAt >= 600)
          return done(null, 'No longer consecutive matching window in the next 600 ms of natural play')
        return requestAnimationFrame(next)
      }
      if (performance.now() >= deadline) {
        const candidateStates = [...qa.renders].slice(-40).map(([, d]) =>
          [d.pose, d.direction, d.rig.length, d.fallback.length, d.world?.sceneArtLoaded])
        return done('No exact matching actual Battle frame; recent [pose, octant, rig, original, art]: ' +
          JSON.stringify([...new Set(candidateStates.map(v => v.join(':')))]))
      }
      const id = api.frames
      const draw = qa.renders.get(id)
      for (const [n, data] of entries) {
        inspected = n
        if (!active(n, data)) visual = []
        else {
          if (visual.length && n !== visual.at(-1) + 1) visual = []
          visual.push(n)
          if (visual.length > comparisonVisualPaints) visual.shift()
        }
      }
      if (id <= after || visual.length !== comparisonVisualPaints || visual.at(-1) !== id ||
          !draw || !active(id, draw) || (probe.transforms && !draw.actorDraws?.length))
        return requestAnimationFrame(next)
      const actor = probe.anchors.get(id)[0]
      const canvas = document.querySelector('#game')
      const css = canvas.getBoundingClientRect()
      const scale = [canvas.width / css.width, canvas.height / css.height]
      const feet = [actor.backing[0] / scale[0], actor.backing[1] / scale[1]]
      const size = [208, 200]
      const left = Math.round(feet[0]) - 104
      const top = Math.round(feet[1]) - 164
      if (left < 0 || top < 0 || left + size[0] > css.width || top + size[1] > css.height)
        return done('Actor-centered 1× crop would extend beyond the actual Battle viewport')
      const cropBacking = [left * scale[0], top * scale[1], size[0] * scale[0], size[1] * scale[1]]
      const capture = document.createElement('canvas')
      capture.width = size[0]
      capture.height = size[1]
      const ctx = capture.getContext('2d')
      ctx.imageSmoothingEnabled = scale[0] !== 1 || scale[1] !== 1
      ctx.drawImage(canvas, ...cropBacking, 0, 0, ...size)
      const shot = capture.toDataURL('image/png')
      snapshot = {
        shot, draw, frame: id, visualFrames: visual, decoded: [...qa.decoded],
        viewport: [innerWidth, innerHeight], devicePixelRatio,
        quality: document.documentElement.dataset.es2Quality,
        reducedMotion: document.documentElement.dataset.es2ReduceMotion,
        crop: {
          source: 'actual #game canvas; no DOM HUD or isolated sprite',
          anchorEvidence: 'hero-only aura ellipse center minus its 2px y offset',
          canvasCss: [css.left, css.top, css.width, css.height], canvasBacking: [canvas.width, canvas.height],
          backingPerCssPixel: scale, actorCanvasCss: feet, actorBacking: actor.backing,
          actorCanvasUserSpace: actor.actor, canvasTransform: actor.canvasTransform,
          cropCss: [left, top, ...size], cropBacking, output: size,
          actorOutput: [feet[0] - left, feet[1] - top],
          cropBackingToOutput: [1 / scale[0], 0, 0, 1 / scale[1], -left, -top],
          smoothing: ctx.imageSmoothingEnabled,
        },
      }
      capturedAt = performance.now()
      probe.captureAfter = Infinity
      return requestAnimationFrame(next)
    }
    requestAnimationFrame(next)
  }), { path, pose, direction, after, startPosition, requireMovementLatch, settledOriginalSource, comparisonPaints, comparisonVisualPaints })
}

const usesSideRunReference = (hero, pose, direction) => hero === 'shadowblade' && pose === 'run' && (direction === 0 || direction === 4)

async function compareBattlePaint(page, device, engine, hero, kind, manifest, pose, url, label, requests, modules, errors, blockedOrigins) {
  const direction = manifest.direction
  const path = kind === 'compare-rig' ? bodyPath(manifest, pose) : undefined
  // Capture after the ordinary decode crossfade on both fresh browsers.
  const settledOriginalSource = usesSideRunReference(hero, pose, direction) ? '/east-2026-11-23/run-east-4frames@3x.webp' : undefined
  const current = () => page.evaluate(() => ({ frame: window.__test.frames, position: window.__test.position }))
  let comparison
  let takeAttempts = 1
  if (pose === 'run') {
    const { frame: after, position: startPosition } = await current()
    assert.ok(startPosition, label)
    const held = await holdDirection(page, facingInput[direction], device.touch)
    try {
      comparison = await captureComparison(page, { path, pose, direction, after, startPosition, settledOriginalSource })
    } finally {
      await held.release()
    }
  } else {
    for (; takeAttempts <= 3; takeAttempts++) {
      let latch
      await move(page, direction, device.touch, async () => { latch = (await current()).frame }, 2)
      try {
        comparison = await captureComparison(page, { path, pose, direction, after: latch, requireMovementLatch: true })
        break
      } catch (error) {
        if (takeAttempts === 3 || !error.message.includes('invalidated the idle facing latch')) throw error
        // Re-latch with ordinary movement after a naturally occurring attack.
      }
    }
  }
  const { shot, timed, draw, crop, frame, visualFrames, decoded, quality, viewport, devicePixelRatio, reducedMotion, timingReason } = comparison
  assert.deepEqual(new URL(page.url()).search, url.search, label + ': page navigation changed the comparison query')
  assert.deepEqual(viewport, [device.width, device.height], label)
  assert.equal(devicePixelRatio, device.dpr, label)
  assert.equal(quality, device.quality, label)
  assert.equal(reducedMotion, 'false', label)
  assert.deepEqual(visualFrames, [frame - 2, frame - 1, frame], label)
  assert.ok(pose === draw.pose && (pose !== 'run' || draw.direction === direction), label)
  assert.ok(timed.every((sample, i) => sample.frame > frame + 1 && (!i || sample.frame === timed[i - 1].frame + 1) &&
    (pose !== 'run' || sample.direction === direction)), label)
  await page.locator(`.es2-hero-special[data-hero="${hero}"]`).waitFor()
  if (path) {
    assertRigPaint(draw, hero, label)
    assert.ok(modules.length && requests.includes(path), label + ': opted-in exact review asset was not loaded')
    for (const [src, dims] of decoded) assert.deepEqual(dims, bodyAtlas(new URL(src).pathname)?.atlas, label)
  } else {
    assert.ok(draw.fallback.length && !draw.rig.length, label)
    assert.deepEqual(requests, [], label + ': plain baseline requested review art')
    assert.deepEqual(modules, [], label + ': plain baseline imported the review loader')
    assert.deepEqual(await page.evaluate(() => window.__heroRigQa.changes), [], label + ': baseline initialized a review image')
  }
  assert.deepEqual(errors, [], label)
  const file = `${output}/${label}-actor-1x.png`
  const bytes = Buffer.from(shot.split(',')[1], 'base64')
  await writeFile(file, bytes)
  const series = timed.map((entry, index) => ({
    ...entry, at: entry.at - timed[0].at, intervalMs: index ? entry.at - timed[index - 1].at : null,
  }))
  return {
    label, variant: kind === 'compare-rig' ? 'native-dev-review' : 'plain-original-baseline',
    engine, hero, device, direction, underlyingPose: pose, url: page.url(),
    facingEvidence: pose === 'run' ? 'matching live velocity octant in every sampled frame'
      : 'last successfully observed direction sent with ordinary movement; no observed intervening attack or different movement',
    input: device.touch ? engine === 'chromium' ? 'touch joystick' : 'pointer joystick' : 'keyboard',
    image: { file, sha256: createHash('sha256').update(bytes).digest('hex'), frame, visualFrames, crop },
    frameTiming: timed.length >= 2 ? frameTimes(timed) : null, series, timingReason, takeAttempts,
    worldAtCapture: draw.world, decoded, reviewArtRequests: requests, reviewModuleRequests: modules,
    body: {
      fallbackSources: [...new Set(draw.fallback)], rigSources: [...new Set(draw.rig.map(part => part.src))],
      ...(draw.actorDraws ? { transforms: draw.actorDraws } : {}),
      ...(stagedBody(path) ? { atlasSha256: stagedBody(path).sha256, fullBody: true } : path ? { manifestSha256: manifest.manifestSha256,
        atlasSha256: manifest.integrity?.webpSha256 ?? manifest.provenance?.atlasSha256 } : {}),
    },
    blockedOrigins: [...blockedOrigins].sort(),
  }
}

// Use a single uninterrupted keyboard or joystick gesture per orbit. Keep
// the shared key(s) depressed on desktop, and move the same touch on mobile.
async function runContinuousTurns(page, hero, device, label) {
  // Use the same stock capture setup as real Q tests, which suppresses XP
  // interrupts but does not fabricate input, invulnerability, or movement.
  assert.equal(await page.evaluate(() => window.__test.prepareHeroActiveVideo()), true)
  const hitboxes = await page.evaluate(() => {
    const rect = selector => {
      const r = document.querySelector(selector)?.getBoundingClientRect()
      if (!r) return null
      return [r.x, r.y, r.width, r.height]
    }
    return { dash: rect('[data-testid="es2-dash"]'), stick: rect('[data-testid="es2-stick"]'),
      skill: rect('.es2-hero-special [data-hero-special]') }
  })
  assert.ok(hitboxes.skill, label + ': active skill control is missing')
  const prompt = await page.evaluate(() => ({
    touch: matchMedia('(pointer: coarse) and (hover: none)').matches,
    text: document.querySelector('.es2-hero-special__hint')?.textContent?.trim(),
    ready: document.querySelector('[data-hero-special]')?.getAttribute('data-ready'),
  }))
  assert.equal(prompt.ready, 'true', label + ': ability not ready at startup')
  assert.ok(prompt.text, label + ': the ready-state input prompt is missing')
  if (device.touch) assert.equal(prompt.touch, true, label + ': mobile test did not expose coarse touch')

  if (device.touch) for (const box of Object.values(hitboxes)) {
    assert.ok(box && box[0] >= 0 && box[1] >= 0 && box[0] + box[2] <= device.width + 1 &&
      box[1] + box[3] <= device.height + 1, label + ': a touch input is off-screen')
    assert.ok(box[2] >= 40 && box[3] >= 40, label + ': a touch input is too small')
  }
  const browser = page.context().browser()
  const cdps = device.touch && browser.browserType().name() === 'chromium'
    ? await page.context().newCDPSession(page) : undefined
  const keys = new Set()
  let pressing = false
  const point = (dx, dy) => {
    const [x, y, w, h] = hitboxes.stick
    const r = Math.min(w, h) * .38 / Math.hypot(dx, dy)
    return { x: x + w / 2 + dx * r, y: y + h / 2 + dy * r }
  }
  const apply = async direction => {
    const [desired, dx, dy] = facingInput[direction]
    if (!device.touch) {
      for (const key of keys) if (!desired.includes(key)) { await page.keyboard.up(key); keys.delete(key) }
      for (const key of desired) if (!keys.has(key)) { await page.keyboard.down(key); keys.add(key) }
    } else {
      const p = point(dx, dy)
      if (cdps) await cdps.send('Input.dispatchTouchEvent', {
        type: pressing ? 'touchMove' : 'touchStart', touchPoints: [{ ...p, id: 0 }],
      })
      else {
        await page.mouse.move(p.x, p.y)
        if (!pressing) await page.mouse.down()
      }
      pressing = true
    }
  }
  const evidence = []
  try {
    await page.waitForFunction(() => window.__test.sceneArtLoaded)
    for (const direction of [0, 1, 2, 3, 4, 5, 6, 7, 0]) {
      const after = await page.evaluate(() => window.__test.frames)
      const clip = [...manifests.values()].find(m => m.hero === hero && m.direction === direction)
      const path = bodyPath(clip, 'run')
      await apply(direction)
      const settle = await page.waitForFunction(({ after, direction, path, rects }) => {
        const frames = [...window.__heroRigQa.renders].filter(([id, draw]) => id > after &&
          draw.pose === 'run' && draw.direction === direction)
        const ready = frames.filter(([, draw]) => draw.rig.some(part => part.src.endsWith(path) &&
          (!rects.length || rects.includes(part.rect) && part.mirrored === (direction === 4))) && !draw.fallback.length)
        if (ready.length < 3) return false
        return {
          inputs: frames.length, ripe: ready.length, firstAngle: ready[0][1].rig[0]?.angle,
          mixed: frames.filter(([, draw]) => draw.rig.length && draw.fallback.length).length,
          bodySources: [...new Set(ready.flatMap(([, draw]) => draw.rig.length
            ? draw.rig.map(part => part.src) : draw.fallback))],
          readyDraws: ready.map(([, draw]) => draw),
        }
      }, { after, direction, path, rects: path === stridePath ? strideRects(direction) : [] }, { timeout: 12000 })
      const { readyDraws, ...cycle } = await settle.jsonValue()
      await settle.dispose()
      assert.equal(cycle.mixed, 0, label + ': two body renderers painted during a turn')
      for (const draw of readyDraws) assertRigPaint(draw, hero, label)
      const cape = clip.bones.find(bone => bone.name === 'cape' && bone.rect)
      const capeShapes = cape && hero !== 'spirit-summoner' && path !== stridePath
        ? new Set(readyDraws.map(draw => capeShape(draw, capeRects(cape.rect))).filter(Boolean)).size
        : undefined
      if (capeShapes !== undefined) assert.ok(capeShapes >= 2, label + ': cape motion did not follow the turn')
      evidence.push({ direction, ...cycle, capeShapes })
    }
  } finally {
    for (const key of keys) await page.keyboard.up(key)
    if (cdps) {
      if (pressing) await cdps.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await cdps.detach()
    } else if (pressing) await page.mouse.up()
  }
  await page.waitForFunction(() => window.__test.heroVisualPose === 'idle', null, { timeout: 8000 })
  const path = `${output}/${label}.png`
  await page.screenshot({path})
  return {label, hero, device, input: device.touch ? 'one continuous joystick gesture' : 'continuous keyboard headings', hitboxes, prompt, evidence, path}
}

async function runBattle(browser, engine, device, hero, kind, manifest, pose) {
  const { width, height, quality, dpr, touch } = device
  const reduced = kind === 'reduced'
  const expectRig = kind === 'rig' || kind === 'no-webgl'
  const combat = actionPoses.includes(pose)
  const preparation = preparationPoses.includes(pose)
  const impact = impactPoses.includes(pose) ? pose : undefined
  const victory = pose === 'victory'
  const label = battleLabel(engine, device, hero, kind, manifest, pose)
  const requests = []
  const reviewModules = []
  const errors = []
  const blockedOrigins = new Set()
  let stage = 'start battle'
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: dpr, isMobile: touch, hasTouch: touch,
    reducedMotion: reduced ? 'reduce' : 'no-preference', locale: 'en', serviceWorkers: 'block',
  })
  // Asset verification is self-contained. Keep analytics, cloud sync and
  // every other third-party service outside the browser test boundary.
  let closingContext = false
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== target.origin) {
      blockedOrigins.add(url.origin)
      return route.abort('blockedbyclient')
    }
    // Inspect redirects before the browser sees them. Some browser engines
    // only invoke a route's handler for the initial URL of a redirect chain.
    const deadRoute = error => closingContext || !browser.isConnected() ||
      /Target (?:page, context or browser )?(?:has been )?closed|Target crashed|Request context disposed/i.test(String(error))
    const rejectLocal = async error => {
      if (deadRoute(error)) return
      errors.push(`Loopback asset ${url.pathname}: ${error.message}`)
      try { await route.abort('failed') } catch (abortError) {
        if (!deadRoute(abortError)) errors.push(String(abortError))
      }
    }
    const request = route.request()
    const eligible = warmAssets && request.method() === 'GET' && request.resourceType() === 'image' &&
      !request.headers().range && !url.search &&
      /^\/(?:src\/assets\/|docs\/art-review\/es4-hero-rig\/).+\.(?:webp|png|svg|jpe?g)$/i.test(url.pathname)
    const warm = eligible && reviewImageCache.get(url.href)
    if (warm) {
      reviewImageCache.delete(url.href)
      reviewImageCache.set(url.href, warm)
      reviewImageCacheStats.served++
      try { await route.fulfill({ status: 200, ...warm }) } catch (error) { await rejectLocal(error) }
      return
    }
    let response
    try {
      // Retry only a transient loopback connection reset. Never follow a redirect.
      response = await route.fetch({ maxRedirects: 0, maxRetries: 1 })
    } catch (error) {
      await rejectLocal(error)
      return
    }
    try {
      const redirect = response.headers().location
      if (response.status() >= 300 && response.status() < 400 && redirect) {
        const origin = new URL(redirect, url).origin
        if (origin !== target.origin) blockedOrigins.add(origin)
        return await route.abort('blockedbyclient')
      }
      const headers = response.headers()
      const len = Number(headers['content-length'])
      if (eligible && response.status() === 200 && !headers['set-cookie'] &&
          headers['content-type']?.startsWith('image/') && Number.isSafeInteger(len) && len > 0 && len <= reviewImageMaxEntry) {
        const body = await response.body()
        const contentType = headers['content-type']
        cacheVerifiedReviewImage(url.href, { body, contentType })
        return await route.fulfill({ status: 200, contentType, body })
      }
      return await route.fulfill({ response })
    } catch (error) {
      await rejectLocal(error)
    } finally {
      try {
        await response.dispose()
      } catch (error) {
        // A delayed local asset can outlive a closing/crashed Playwright
        // context. Leave the guard active through teardown; do not turn a
        // disposal-only rejection into an uncaught process failure.
        if (!deadRoute(error)) errors.push(String(error))
      }
    }
  })
  await context.routeWebSocket('**/*', socket => {
    const origin = new URL(socket.url().replace(/^ws(s?):/, 'http$1:')).origin
    if (origin === target.origin) return socket.connectToServer()
    blockedOrigins.add(origin)
    return socket.close({ code: 1008, reason: 'External connections are disabled in Battle QA' })
  })
  const page = await context.newPage()
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (request.resourceType() === 'image' && path.includes('/es4-hero-rig/')) requests.push(path)
    if (compare && /\/hero-skeleton-review(?:\.ts|\.js)$/.test(path)) reviewModules.push(path)
  })
  page.on('pageerror', error => errors.push(error.message))
  if (kind === 'failed') await page.route(/\/(?:hero-rig-atlas|shadowblade-(?:side|run)-stage)\.webp$/, route => route.abort())
  try {
    await page.addInitScript(observeCanvas, {
      hero, quality, classic: ['knight', 'ranger', 'wizard'].includes(hero), noWebgl: kind === 'no-webgl', combat, impact, victory,
      compareBody: compare, transforms: compareTransforms,
    })
    const url = new URL(kind === 'compare-baseline' ? normalTarget : target)
    if (kind === 'no-opt-in') url.searchParams.delete('es4HeroRigQa')
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await page.locator('.es2-start').waitFor({ state: 'visible', timeout: 30000 })
    assert.deepEqual(requests, [], `${label} loaded rig images in the menu`)
    await startBattle(page, hero, touch, victory, !compare)
    assert.equal(await page.locator('#game').count(), 1)
    if (kind === 'turns') {
      stage = 'one continuous turn through all eight real directions'
      const result = await runContinuousTurns(page, hero, device, label)
      assert.deepEqual(errors, [], label)
      return result
    }
    if (compare) {
      stage = 'paired natural Battle sampling without fixture'
      return { ...await compareBattlePaint(page, device, engine, hero, kind, manifest, pose, url, label,
        requests, reviewModules, errors, blockedOrigins), browser: browser.version() }
    }
    // Select each authored direction through ordinary desktop or joystick input.
    const stageBattle = async () => {
      if (mode === 'review') assert.equal(await page.evaluate(scene =>
        window.__test.prepareHeroActiveVideo(scene), kind === 'no-opt-in' ? 'combat' : 'movement'), true)
    }
    // Combat scenarios stage their own canonical target after trusted movement.
    // Isolate both held gait and directional idle from automatic aim, so an
    // attack immediately after input release cannot change the tested facing.
    if (!combat) await stageBattle()
    const path = expectRig ? bodyPath(manifest, pose) : undefined
    const idleManifest = combat ? [...manifests.values()].find(clip =>
      clip.hero === hero && clip.direction === manifest.direction && clip.poses.includes('idle')) : undefined
    const idlePath = combat ? bodyPath(idleManifest, 'idle') : manifest?.poses.includes('idle') ? bodyPath(manifest, 'idle') : undefined
    const capture = async () => {
      const startFrame = await page.evaluate(() => window.__test.frames - 1)
      await waitForPaint(page, startFrame, { path, pose, direction: pose === 'run' ? manifest.direction : undefined })
      const shot = await captureFrame(page, { path, pose })
      const run = pose === 'run' ? { path, direction: manifest.direction } : undefined
      return { shot, data: await sample(page, startFrame, run) }
    }
    const waitForIdle = async stateDirection => {
      const after = await page.evaluate(() => window.__test.frames)
      const idle = await waitForPaint(page, after, { path: idlePath, pose: 'idle', stateDirection })
      if (idlePath) assertRigPaint(idle, hero, label)
      return idle.rig.length
    }
    let captured
    let runIdleFallback = null
    let idleOwnership
    let actionOutcome
    let dashBaseline
    let impactBaseline
    let finalImpactHp
    let resultMotion
    let attackCycle
    if (preparation) {
      stage = 'move with real controls to the exact attack preparation facing'
      // Wait for the side stage to decode at the selected idle direction
      // before placing the real attack-cycle target. Ambient enemies can
      // otherwise re-aim the hero or open a reward before that setup.
      if (path === sidePath) await stageBattle()
      await move(page, manifest.direction, touch)
      if (path === sidePath) await waitForIdle()
      stage = 'arm the Canvas; await the natural preparation, release and hit'
      const after = await page.evaluate(() => window.__test.frames)
      attackCycle = await captureAttackCycle(page, manifest.direction, pose, path)
      const data = await sample(page, after, undefined, true)
      captured = { shot: attackCycle.shot, data: { ...data, recent: attackCycle.frames.map(({ draw }) => draw) } }
    } else if (victory) {
      stage = 'move to the exact pre-victory facing'
      await move(page, manifest.direction, touch)
      stage = 'isolate the real target and confirm exact idle before victory'
      assert.equal(await page.evaluate(direction => window.__test.prepareHeroRigAction(direction, 'special'), manifest.direction), true)
      const before = await waitForIdle(manifest.direction)
      const baseline = await page.evaluate(() => ({
        frame: window.__test.frames, mode: window.__test.mode, hp: window.__test.hp,
        bossDefeated: window.__test.heroRigAction?.bossDefeated, outcome: window.__test.heroRigAction?.outcome,
      }))
      assert.ok(baseline.mode === 'play' && baseline.hp > 0 && baseline.bossDefeated === false && baseline.outcome === null,
        `${label} had a pre-existing result or defeated boss`)
      stage = 'arm Canvas and stage the real final boss attack'
      const criteria = { path, pose, combat, direction: manifest.direction }
      await captureFrame(page, { ...criteria, after: baseline.frame, arm: true })
      assert.equal(await page.evaluate(direction => window.__test.prepareHeroRigVictory(direction), manifest.direction), true,
        `${label} could not stage the genuine Quick victory scenario`)
      await waitForPaint(page, baseline.frame, criteria)
      const shot = await page.evaluate(() => window.__heroRigQa.pendingCapture)
      stage = 'confirm the real Quick-mode victory result and Canvas motion'
      const result = page.locator('.es2-result.es2-result--victory')
      await result.waitFor({ state: 'visible' })
      assert.equal(await page.locator('.es2-dialog-result .es2-dialog-header .es2-result-mode').getAttribute('data-es2-mode-theme'), 'quick', label)
      await result.locator('[data-es2-victory-celebration]').waitFor({ state: 'attached' })
      const progressed = await page.waitForFunction(({ after, dir, path }) => {
        const paints = [...window.__heroRigQa.renders].filter(([id, draw]) => id > after &&
          draw.pose === 'victory' && draw.action?.direction === dir && draw.action.effect &&
          (path ? draw.rig.some(part => part.src.endsWith(path)) : draw.fallback.length && !draw.rig.length))
        return new Set(paints.map(([, draw]) => draw.action.phase.toFixed(4))).size >= 3 &&
          (!path || new Set(paints.map(([, draw]) => draw.rig.map(part => part.rect + ':' + part.angle.toFixed(4)).join(','))).size >= 2)
      }, { after: baseline.frame, dir: manifest.direction, path }, { timeout: 8000 })
      await progressed.dispose()
      idleOwnership = { before, after: null }
      actionOutcome = await page.evaluate(() => window.__test.heroRigAction)
      captured = { shot, data: await sample(page, baseline.frame, undefined, true) }
      stage = 'verify that the victory phase completes and repeats'
      const wrap = await page.waitForFunction(({ after, dir, path }) => {
        const samples = [...window.__heroRigQa.renders].filter(([id, draw]) => id > after &&
          draw.pose === 'victory' && draw.action?.direction === dir && draw.action.effect &&
          (path ? draw.rig.some(part => part.src.endsWith(path)) && !draw.fallback.length
            : draw.fallback.length && !draw.rig.length))
        for (let i = 1; i < samples.length; i++) {
          const previous = samples[i - 1][1].action.phase
          const current = samples[i][1].action.phase
          if (previous >= .90 && current <= .10) return { before: previous, after: current }
        }
        return false
      }, { after: baseline.frame, dir: manifest.direction, path }, { timeout: 15000 })
      resultMotion = { wrap: await wrap.jsonValue() }
      await wrap.dispose()
    } else if (impact) {
      stage = 'move to the pre-impact facing'
      await move(page, manifest.direction, touch)
      stage = 'isolate the real impact source and confirm exact idle'
      assert.equal(await page.evaluate(direction => window.__test.prepareHeroRigAction(direction, 'special'), manifest.direction), true)
      const before = await waitForIdle(manifest.direction)
      impactBaseline = await page.evaluate(() => ({ frame: window.__test.frames, hp: window.__test.hp }))
      assert.ok(Number.isFinite(impactBaseline.hp) && impactBaseline.hp > 0, `${label} started without a living actor`)
      stage = 'arm capture and apply the real incoming hit'
      const criteria = { path, pose, combat, direction: manifest.direction }
      await captureFrame(page, { ...criteria, after: impactBaseline.frame, arm: true })
      assert.equal(await page.evaluate(({ direction, impact }) => window.__test.prepareHeroRigImpact(direction, impact),
        { direction: manifest.direction, impact }), true, `${label} failed to apply the guarded incoming hit`)
      await waitForPaint(page, impactBaseline.frame, criteria)
      const shot = await page.evaluate(() => window.__heroRigQa.pendingCapture)
      if (impact === 'hurt') {
        stage = 'confirm survival and exact idle recovery'
        const after = await waitForIdle(manifest.direction)
        idleOwnership = { before, after }
      } else {
        stage = 'confirm real defeat and progressing death paints'
        await page.locator('.es2-result:not(.es2-result--victory)').waitFor({ state: 'visible' })
        const progressed = await page.waitForFunction(({ after, direction }) => {
          const sameDeath = [...window.__heroRigQa.renders].filter(([id, draw]) => id > after &&
            draw.pose === 'death' && draw.action?.direction === direction && draw.action.effect)
          return new Set(sameDeath.map(([, draw]) => draw.action.phase.toFixed(4))).size >= 2
        }, { after: impactBaseline.frame, direction: manifest.direction }, { timeout: 7000 })
        await progressed.dispose()
        idleOwnership = { before, after: null }
      }
      actionOutcome = await page.evaluate(() => window.__test.heroRigAction)
      finalImpactHp = await page.evaluate(() => window.__test.hp)
      captured = { shot, data: await sample(page, impactBaseline.frame, undefined, true) }
      if (impact === 'death') {
        stage = 'verify the exact defeat pose settles and holds'
        const stable = await page.waitForFunction(({ after, dir, path }) => {
          const samples = [...window.__heroRigQa.renders].filter(([id, draw]) => id > after &&
            draw.pose === 'death' && draw.action?.direction === dir && draw.action.effect && draw.action.phase === 1 &&
            (path ? draw.rig.some(part => part.src.endsWith(path)) && !draw.fallback.length
              : draw.fallback.length && !draw.rig.length))
          if (samples.length < 3) return false
          const last = samples.slice(-3)
          const signature = draw => draw.rig.map(part => part.rect + ':' + part.angle.toFixed(4)).join(',')
          return last.every(([, draw]) => signature(draw) === signature(last[0][1]))
            ? { phase: 1, settledFrames: last.map(([id]) => id) } : false
        }, { after: impactBaseline.frame, dir: manifest.direction, path }, { timeout: 15000 })
        resultMotion = { defeat: await stable.jsonValue() }
        await stable.dispose()
      }
    } else if (pose === 'dash') {
      stage = 'move to the pre-dash facing'
      await move(page, manifest.direction, touch)
      stage = 'isolate real target before dash'
      assert.equal(await page.evaluate(direction => window.__test.prepareHeroRigAction(direction, 'special'), manifest.direction), true)
      const before = await waitForIdle(manifest.direction)
      stage = 'hold exact travel and use the actual dash control'
      await move(page, manifest.direction, touch, async ({ pressDash }) => {
        dashBaseline = await page.evaluate(() => {
          const { x, y } = window.__test.velocity
          return { frame: window.__test.frames, speed: Math.hypot(x, y), vfx: window.__test.vfxCount }
        })
        const criteria = { path, pose, combat, direction: manifest.direction }
        await captureFrame(page, { ...criteria, after: dashBaseline.frame, arm: true })
        await pressDash()
        await waitForPaint(page, dashBaseline.frame, criteria)
        const shot = await page.evaluate(() => window.__heroRigQa.pendingCapture)
        // Keep both controls in their real active state across the short dash.
        await page.waitForFunction(({ frame, direction }) => [...window.__heroRigQa.renders].filter(([id, draw]) =>
          id > frame && draw.pose === 'dash' && draw.direction === direction).length >= 3,
        { frame: dashBaseline.frame, direction: manifest.direction }, { timeout: 4000 })
        captured = { shot, data: await sample(page, dashBaseline.frame, undefined, true) }
      })
      stage = 'verify dash recovery to exact idle'
      const after = await waitForIdle(manifest.direction)
      idleOwnership = { before, after }
      actionOutcome = await page.evaluate(() => window.__test.heroRigAction)
    } else if (combat) {
      const stageAction = async () => {
        const staged = await page.evaluate(({ direction, pose }) =>
          window.__test.prepareHeroRigAction(direction, pose === 'special' ? 'special' : 'basic'),
        { direction: manifest.direction, pose })
        assert.equal(staged, true, `${label} failed to stage its real action`)
      }
      stage = 'move to the pre-action facing'
      await move(page, manifest.direction, touch)
      // For Q the existing fixture primes aim through a real attack and
      // isolates one stationary target. Let that priming attack recover
      // first, then observe exact idle independently of auto-aiming mobs.
      stage = 'prime exact aim before real action'
      if (pose === 'special') await stageAction()
      else assert.equal(await page.evaluate(direction => window.__test.prepareHeroRigAction(direction, 'special'),
        manifest.direction), true, label + " failed to aim-prime the canonical idle")
      stage = 'verify pre-action idle'
      const before = await waitForIdle(manifest.direction)
      const action = page.locator(`.es2-hero-special[data-hero="${hero}"] [data-hero-special]`)
      if (pose === 'special') assert.equal(await action.getAttribute('data-ready'), 'true', `${label} Q not ready`)
      stage = 'armed real action capture'
      const startFrame = await page.evaluate(() => window.__test.frames)
      const criteria = { path, pose, combat, direction: manifest.direction }
      await captureFrame(page, { ...criteria, after: startFrame, arm: true })
      if (pose !== 'special') await stageAction()
      if (pose === 'special') {
        if (touch) await action.tap()
        else await page.keyboard.press('KeyQ')
        await page.waitForFunction(() => document.querySelector('[data-hero-special]')?.getAttribute('data-ready') === 'false')
      }
      const shot = await page.evaluate(() => window.__heroRigQa.pendingCapture)
      await waitForPaint(page, startFrame, criteria)
      stage = 'verify recovery to idle'
      const after = await waitForIdle(manifest.direction)
      idleOwnership = { before, after }
      if (pose !== 'special') {
        stage = 'verify real target damage'
        await page.waitForFunction(() => window.__test.heroRigAction?.damageDelta > 0, null, { timeout: 3000 })
      }
      actionOutcome = await page.evaluate(() => window.__test.heroRigAction)
      captured = { shot, data: await sample(page, startFrame, undefined, true) }
    } else if (pose === 'run') {
      // Point the hero first, then observe the exact facing at rest, held in
      // motion, and back at rest. Only registered states may own the body.
      stage = 'point toward run facing'
      await move(page, manifest.direction, touch)
      stage = 'idle before run'
      const before = await waitForIdle()
      stage = 'held run'
      await stageBattle()
      await move(page, manifest.direction, touch, async () => { captured = await capture() })
      stage = 'idle after release'
      const after = await waitForIdle()
      idleOwnership = { before, after }
      runIdleFallback = !idlePath
    } else {
      stage = 'idle/fallback capture'
      if (manifest) await move(page, manifest.direction, touch)
      captured = await capture()
    }
    stage = 'validate capture'
    const { shot, data } = captured
    await writeFile(`${output}/${label}.png`, Buffer.from(shot.split(',')[1], 'base64'))
    assert.equal(data.quality, quality, label)
    assert.equal(data.reduced, String(reduced), label)
    const canvasDpr = Math.min(dpr, { low: 1, medium: 1.5, high: 2 }[quality])
    assert.deepEqual(data.canvas, [Math.round(width * canvasDpr), Math.round(height * canvasDpr)], label)
    assert.ok(data.recent.length >= (combat ? 2 : pose === 'run' ? minimumRunPaints : 12),
      `${label} yielded too few battle frames`)
    const selected = combat ? data.recent.filter(draw => draw.pose === pose &&
      (pose === 'dash' ? draw.direction : draw.action?.direction) === manifest.direction) : pose === 'run'
      ? data.recent.filter(draw => draw.pose === 'run' && draw.direction === manifest.direction) : data.recent
    const painted = selected.filter(draw => draw.rig.length)
    const fallback = selected.filter(draw => draw.fallback.length)
    let actionEvidence
    if (preparation) {
      const { frames, baselineHp, action, capturedAt } = attackCycle
      const windup = frames.filter(({ draw }) => draw.pose === 'windup')
      const hold = frames.filter(({ draw }) => draw.pose === 'hold')
      const [release] = frames.filter(({ draw }) => draw.action.actionStage === 'release')
      assert.ok(windup.length && hold.length && release && windup.at(-1).frame < hold[0].frame &&
        hold.at(-1).frame < release.frame && frames.filter(({ draw }) => draw.action.effect).length === 1,
      label + ' did not paint first natural windup, hold and release in order: ' + JSON.stringify(
        frames.map(({ frame, draw }) => [frame, draw.pose, draw.action.actionStage, draw.action.actionPhase, draw.action.effect])))
      // A 30ms hold can validly yield one paint. Never stretch it to get more.
      for (const samples of [windup, hold]) {
        assert.ok(samples.every(({ draw }, index) => index === 0 ||
          draw.action.actionPhase >= samples[index - 1].draw.action.actionPhase),
          `${label} preparation phase went backwards`)
      }
      for (const { draw } of [...windup, ...hold]) {
        assert.ok(Number.isFinite(draw.action.actionPhase) && draw.action.actionPhase >= 0 &&
          draw.action.actionPhase <= 1 && !draw.action.shots.length && !draw.action.swipes.length &&
          !draw.action.effect && !draw.action.specialEffects.length && draw.action.damageDelta === 0 &&
          draw.action.targetHp === baselineHp,
        label + ' emitted damage or an attack effect during preparation')
      }
      assert.ok(release.draw.action.effect && Number.isFinite(baselineHp) && action.targetHp < baselineHp &&
        action.damageDelta > 0, label + ' did not release the actual directional attack and damage the target')
      for (const { draw } of frames) {
        assert.equal(draw.action.direction, manifest.direction, label + ' prepared/released in another octant')
        const owner = [...manifests.values()].find(clip => clip.hero === hero &&
          clip.direction === manifest.direction && clip.poses.includes(draw.pose))
        if (owner) {
          assert.ok(draw.rig[0]?.src.endsWith(bodyPath(owner, draw.pose)), label + ' did not use the exact ' + draw.pose + ' atlas')
          assertRigPaint(draw, hero, label)
        } else assert.ok(draw.fallback.length && !draw.rig.length, label + ' did not fall back for unsupported ' + draw.pose)
      }
      const reported = frames.find(({ frame }) => frame === capturedAt)?.draw
      assert.equal(reported?.pose, pose, label + ' preview is not the requested real preparation frame')
      const phaseSamples = list => new Set(list.map(({ draw }) => draw.action.actionPhase.toFixed(4))).size
      const angleSamples = list => new Set(list.filter(({ draw }) => draw.rig.length)
        .map(({ draw }) => bodySignature(draw))).size
      actionEvidence = {
        direction: manifest.direction, windupFrames: windup.length, holdFrames: hold.length, releaseFrames: 1,
        orderedFrames: [windup[0].frame, hold[0].frame, release.frame],
        windupPhaseSamples: phaseSamples(windup), holdPhaseSamples: phaseSamples(hold),
        windupAngleSamples: angleSamples(windup), holdAngleSamples: angleSamples(hold),
        releasePose: release.draw.pose, releaseShots: release.draw.action.shots.length,
        releaseSwipes: release.draw.action.swipes.length, targetHpBefore: baselineHp,
        targetHpAfter: action.targetHp, damageDelta: action.damageDelta,
      }
    } else if (combat) {
      const live = selected.filter(draw => draw.action.effect)
      assert.ok(live.length >= 2, `${label} had too few exact action frames with an independent combat effect`)
      const owners = expectRig ? live.filter(draw => draw.rig.length) : live.filter(draw => draw.fallback.length && !draw.rig.length)
      assert.ok(owners.length >= 1, `${label} used the wrong body owner while combat ran`)
      actionEvidence = {
        frames: live.length, ownedEffectFrames: owners.length,
        phaseSamples: new Set(live.map(draw => draw.action.phase.toFixed(4))).size,
        actionStages: [...new Set(live.map(draw => draw.action.actionStage))],
        maxShots: Math.max(...live.map(draw => draw.action.shots.length)),
        maxSwipes: Math.max(...live.map(draw => draw.action.swipes.length)),
        damageDelta: actionOutcome.damageDelta,
        targetHp: actionOutcome.targetHp,
        barrier: actionOutcome.barrier,
        stealth: actionOutcome.stealth,
        companions: actionOutcome.companions,
        specialEffects: [...new Set(live.flatMap(draw => draw.action.specialEffects))],
        cooldown: Math.max(...live.map(draw => draw.action.specialCooldown)),
      }
      if (victory) {
        assert.ok(actionOutcome.outcome === 'victory' && actionOutcome.bossDefeated && actionOutcome.targetHp === 0 &&
          actionOutcome.damageDelta > 0 && actionOutcome.resultKills > 0 && actionOutcome.victoryEffectActive &&
          live.every(draw => draw.mode === 'result' && draw.hp > 0),
        `${label} never observed a genuine boss kill and Quick victory`)
        const angleSamples = expectRig ? new Set(owners.map(bodySignature)).size : null
        assert.ok(actionEvidence.phaseSamples >= 3 && (!expectRig || angleSamples >= 2),
          `${label} did not progress through actual victory paints`)
        actionEvidence = { frames: live.length, ownedEffectFrames: owners.length, phaseSamples: actionEvidence.phaseSamples,
          angleSamples, mode: 'quick', outcome: actionOutcome.outcome, bossDefeated: actionOutcome.bossDefeated,
          bossHp: actionOutcome.targetHp, resultKills: actionOutcome.resultKills, damageDelta: actionOutcome.damageDelta,
          victoryEffectActive: actionOutcome.victoryEffectActive }
      } else if (impact) {
        const damage = actionOutcome.damageTakenDelta
        const expectedRecoil = (manifest.direction + 4) % 8
        assert.ok(impactBaseline.hp - finalImpactHp > 0 && Number.isFinite(damage) &&
          Math.abs((impactBaseline.hp - finalImpactHp) - damage) < 1e-7, `${label} did not lose real HP from the hit`)
        assert.ok(live.every(draw => draw.action.impactDirection === expectedRecoil &&
          draw.action.damageTakenDelta > 0), `${label} did not observe the exact incoming recoil`)
        assert.ok(actionEvidence.phaseSamples >= 2, `${label} did not progress through its real impact pose`)
        const activeFrames = live.filter(draw => draw.action.impactActive).length
        if (impact === 'hurt') {
          assert.ok(finalImpactHp > 0 && actionOutcome.pose === 'idle' && actionOutcome.outcome === null &&
            live.every(draw => draw.hp > 0 && draw.mode === 'play') && activeFrames > 0,
          `${label} did not react to the real hit and recover alive`)
        } else {
          assert.ok(finalImpactHp === 0 && actionOutcome.outcome === 'defeat' &&
            live.every(draw => draw.hp === 0 && draw.mode === 'result' && draw.action.outcome === 'defeat'),
          `${label} did not render a genuine zero-HP defeat`)
        }
        actionEvidence = { frames: live.length, ownedEffectFrames: owners.length, phaseSamples: actionEvidence.phaseSamples,
          hpBefore: impactBaseline.hp, hpAfter: finalImpactHp, damageTaken: damage, recoilDirection: expectedRecoil,
          activeImpactFrames: activeFrames, outcome: actionOutcome.outcome }
      } else if (pose === 'dash') {
        const dashSpeed = Math.max(...live.map(draw => draw.speed))
        const dashVfx = Math.max(...live.map(draw => draw.vfx))
        assert.ok(dashSpeed > dashBaseline.speed * 1.25, `${label} did not accelerate during the real dash`)
        assert.ok(dashVfx > dashBaseline.vfx, `${label} did not emit independent dash VFX`)
        actionEvidence = { frames: live.length, ownedEffectFrames: owners.length, dashSpeed, dashVfx,
          preDashSpeed: dashBaseline.speed, preDashVfx: dashBaseline.vfx, dashControl: touch ? 'HUD' : 'Space' }
      } else assert.ok(actionEvidence.phaseSamples >= 2, `${label} did not progress through the real action phase`)
      // Check every observed rig-painted frame before and after the action,
      // not only the one captured for the report.
      for (const draw of data.recent.filter(draw => draw.rig.length)) assertRigPaint(draw, hero, label)
    }
    let runFallback = null
    let motionFrames = 0
    let motionSamples = 0
    if (expectRig) {
      assert.ok(painted.some(draw => draw.rig[0].src.endsWith(path)), `${label} had no paints for the requested direction`)
      for (const draw of painted) assertRigPaint(draw, hero, label)
      assert.equal(data.imageInstances, data.decoded.length, `${label} re-created a rig image`)
      for (const [src, dimensions] of data.decoded) {
        assert.deepEqual(dimensions, bodyAtlas(new URL(src).pathname)?.atlas, label)
      }
      if (pose === 'run') {
        const running = painted.filter(draw => draw.pose === 'run')
        motionFrames = running.length
        assert.ok(motionFrames >= minimumRunPaints, `${label} had too few held run paints`)
        assert.ok(running.every(draw => draw.rig[0].src.endsWith(path) && draw.direction === manifest.direction),
          `${label} drew without the intended run direction`)
        motionSamples = new Set(running.map(bodySignature)).size
        assert.ok(motionSamples >= (path === stridePath ? strideRects(manifest.direction).length : 2),
          `${label} did not advance through the expected running artwork`)
        const cape = manifest.bones?.find(bone => bone.name === 'cape' && bone.rect)
        if (cape && hero !== 'spirit-summoner' && path !== stridePath) {
          const rows = capeRects(cape.rect)
          const shapes = new Set(running.map(frame => capeShape(frame, rows)).filter(Boolean))
          assert.ok(shapes.size >= 2, label + ': cape did not change shape independently of the body')
        }
      }
      // Verify unsupported run fallback without assuming a specific facing
      // always uses it; authored run clips may be registered in any octant.
      const unsupported = !combat && [4, 0, 1, 2, 3, 5, 6, 7].find(direction =>
        ![...manifests.values()].some(clip => clip.hero === hero && clip.direction === direction && clip.poses.includes('run')))
      if (typeof unsupported === 'number') {
        stage = 'unsupported run fallback'
        await stageBattle()
        await move(page, unsupported, touch, async () => {
          const after = await page.evaluate(() => window.__test.frames)
          await waitForPaint(page, after, { pose: 'run', direction: unsupported, timeout: 4000 })
          runFallback = true
        })
      }
    } else {
      assert.ok(fallback.length, `${label} had no same-character fallback draws`)
      assert.equal(painted.length, 0, `${label} unexpectedly painted the rig`)
    }
    const initialization = await page.evaluate(() => window.__heroRigQa.changes)
    if (expectRig || kind === 'failed' || combat) {
      if (expectRig || kind === 'failed') assert.ok(requests.includes(path ?? bodyPath(manifest, pose)), `${label} never requested the selected atlas`)
      assert.equal(new Set(requests).size, requests.length, `${label} requested an atlas repeatedly`)
      assert.ok(requests.every(path => bodyAtlas(path)?.hero === hero), `${label} requested another hero's atlas`)
      assert.ok(initialization.every(change => !change.load || change.mode === 'play' ||
        ((impact === 'death' || victory) && change.mode === 'result' && expectRig && change.load.endsWith(path))),
      `${label} loaded an atlas outside battle or its canonical result`)
    } else {
      assert.deepEqual(requests, [], `${label} unexpectedly requested a rig image`)
      assert.deepEqual(initialization, [], `${label} unexpectedly initialized a rig image`)
    }
    stage = 'verify atlas lifecycle'
    const switching = expectRig && kind === 'no-webgl' ? await exerciseSwitching(page, hero) : undefined
    assert.deepEqual(errors, [], label)
    return {
      label, hero, direction: manifest?.direction, pose, browser: browser.version(), device, decoded: data.decoded, canvas: data.canvas,
      ...(expectRig && stagedBody(path) ? { exactSource: { path, atlasSha256: stagedBody(path).sha256, fullBody: true } }
      : expectRig && manifest?.manifestSha256 ? { exactSource: {
        path: manifest.urlPath, manifestSha256: manifest.manifestSha256,
        atlasSha256: manifest.integrity?.webpSha256 ?? manifest.provenance?.atlasSha256,
        poseTrackSha256: poseTrackHash(manifest, pose),
        ...(preparation ? { joinedPrepTrackSha256: poseTrackHash(manifest, pose === 'windup' ? 'hold' : 'windup') } : {}),
      } } : {}),
      devicePixelRatio: data.dpr, reduced, requests, rigFrames: painted.length,
      fallbackFrames: fallback.length, drawImageMax: Math.max(...data.recent.map(draw => draw.count)),
      fallbackSources: [...new Set(fallback.flatMap(draw => draw.fallback))],
      rigDrawsPerFrame: [...new Set(painted.map(draw => draw.rig.length))],
      rigDecodedBytes: data.decoded.reduce((sum, [, [width, height]]) => sum + width * height * 4, 0),
      frameTiming: combat ? undefined : frameTimes(data.recent),
      runFallback, runIdleFallback, idleOwnership, motionFrames, motionSamples, actionEvidence,
      ...(resultMotion ? { resultMotion } : {}),
      input: touch ? engine === 'chromium' ? 'touch joystick' : 'pointer joystick' : 'keyboard',
      blockedOrigins: [...blockedOrigins].sort(), switching,
    }
  } catch (error) {
    const diagnostics = await page.evaluate(() => ({
      mode: window.__test?.mode, pose: window.__test?.pose, time: window.__test?.time, hp: window.__test?.hp,
      action: window.__test?.heroRigAction,
      images: window.__heroRigQa?.changes, lastPaint: [...(window.__heroRigQa?.renders ?? [])].at(-1)?.[1]?.rig[0]?.src,
    })).catch(() => ({ pageClosed: page.isClosed() }))
    throw new Error(`${error.message}\n${JSON.stringify({ stage, requests, errors, blockedOrigins: [...blockedOrigins].sort(), ...diagnostics })}`, { cause: error })
  } finally {
    closingContext = true
    if (browser.isConnected()) await context.close().catch(error => { if (!rendererClosed(error)) throw error })
  }
}

const results = []
const failures = []
const transientFailures = []
const caseJournal = reportPath.replace(/\.json$/, '-cases.jsonl')
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const revision = git('rev-parse', 'HEAD')
const workingTree = git('status', '--short', '--untracked-files=no')
await writeFile(caseJournal, JSON.stringify({ revision, workingTree, target: target.href, mode,
  ...(compare ? { baseline: normalTarget.href } : {}),
}) + '\n')
const logCase = entry => appendFile(caseJournal, JSON.stringify(entry) + '\n')
const rendererClosed = error => /Target (?:page, context or browser )?(?:has been )?closed|Target crashed|Browser closed|Connection closed|ECONNRESET/i.test(String(error.message).split('\n')[0])
for (const engine of engines) for (const device of devices) {
  const driver = { chromium, webkit }[engine]
  assert.ok(driver, `Unknown browser ${engine}`)
  const args = ['--no-sandbox']
  const lowMemory = engine === 'chromium' && process.env.ES4_HERO_RIG_LOW_MEMORY === '1'
  if (lowMemory) args.push('--disable-gpu', '--disable-accelerated-2d-canvas', '--disable-dev-shm-usage', '--renderer-process-limit=2')
  const launch = () => driver.launch({ headless: true, ...(engine === 'chromium' ? { args } : {}) })
  let browser
  try {
    for (const hero of heroes) {
      const clips = [...manifests.values()].filter(clip => clip.hero === hero)
      const primary = clips.find(clip => clip.primary && clip.poses.includes('idle'))
      if (mode === 'review') assert.ok(primary, `No primary idle review manifest for ${hero}`)
      const selectedFacings = matrixFacings.get(hero) ?? onlyFacings
      const selectedClips = clips.filter(clip => !selectedFacings || selectedFacings.includes(octants[clip.direction]))
      const baseAction = ['wizard', 'spirit-summoner'].includes(hero) ? 'cast' : 'attack'
      if (matrix) for (const facing of selectedFacings) {
        const selected = selectedClips.find(clip => octants[clip.direction] === facing)
        const required = onlyPoses.filter(pose => !['cast', 'attack'].includes(pose) || pose === baseAction)
        assert.ok(required.length && required.every(pose => selected?.poses.includes(pose)),
          'Missing exact review pose for ' + hero + ':' + facing + ' (' + required.join(', ') + ')')
      }
      const cases = turns ? [['turns', primary, 'run']] : mode === 'review' ? selectedClips.flatMap(clip =>
        (onlyPoses ?? reviewPoses).filter(pose => !actionFallbackOnly && clip.poses.includes(pose) &&
          (onlyFacings || onlyPoses || device.name === 'desktop' || clip === primary || pose !== 'idle'))
          .map(pose => ['rig', clip, pose])) : [['fallback']]
      if (compare) {
        cases.splice(0, cases.length, ...cases.flatMap(([, clip, pose]) =>
          [['compare-baseline', clip, pose], ['compare-rig', clip, pose]]))
      }
      if (mode === 'review' && !positiveOnly && !compare && !turns) {
        const verifyFallback = actionFallbackOnly ? onlyPoses.filter(pose => pose === 'special' || pose === 'dash' || pose === 'victory' ||
          impactPoses.includes(pose) || preparationPoses.includes(pose) || pose === baseAction)
          : [...new Set(cases.map(([, , pose]) => pose).filter(pose => actionPoses.includes(pose)))]
        for (const pose of verifyFallback) {
          const unsupported = octants.flatMap((facing, direction) =>
            ((!actionFallbackOnly || !onlyFacings || onlyFacings.includes(facing)) &&
              !clips.some(clip => clip.direction === direction && clip.poses.includes(pose))) ? [direction] : [])
          for (const direction of actionFallbackOnly && onlyFacings ? unsupported : unsupported.slice(0, 1)) {
            cases.push(['action-fallback', { hero, direction, poses: [] }, pose])
          }
        }
      }
      if (mode === 'review' && (selectedFacings || onlyPoses)) {
        // A pose may legitimately be present for only some selected heroes.
        if (matrix || process.env.ES4_HERO_RIG_HERO || (onlyFacings && !onlyPoses)) {
          assert.ok(cases.length, `No requested review facing/pose for ${hero}`)
        }
      }
      if (mode === 'review' && device.name === 'desktop' && !onlyFacings && !onlyPoses && !turns) {
        cases.push(['failed', primary, 'idle'], ['reduced', primary, 'idle'])
        if (hero === 'knight') cases.push(['no-webgl', primary, 'idle'], ['no-opt-in', primary, 'idle'])
      }
      for (const [kind, manifest, pose] of cases) {
        const label = battleLabel(engine, device, hero, kind, manifest, pose)
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            if (!browser?.isConnected()) browser = await launch()
            const result = await runBattle(browser, engine, device, hero, kind, manifest, pose)
            results.push(result)
            await logCase({ result, attempt })
            if (turns) console.log('PASS', result.label, result.evidence.length, 'continuous headings')
            else if (compare) console.log('PASS', result.label, result.frameTiming?.samples ?? 0, 'natural frame intervals')
            else console.log('PASS', result.label, result.rigFrames, 'rig frames', result.fallbackFrames, 'fallback frames')
            break
          } catch (error) {
            if (!attempt && (rendererClosed(error) || browser && !browser.isConnected())) {
              const transient = { label, error: error.message }
              transientFailures.push(transient)
              await logCase({ transient })
              console.warn('RETRY', label, 'after transient browser/transport closure')
              await browser?.close().catch(() => {})
              browser = undefined
            } else {
              const failure = { label, error: error.message }
              failures.push(failure)
              await logCase({ failure, attempt })
              console.error('FAIL', label, error.message)
              break
            }
          } finally {
            // Keep large review matrices independent at process level as
            // well as context level; release native textures between cases.
            if ((matrix || compare) && browser) { await browser.close().catch(() => {}); browser = undefined }
          }
        }
      }
    }
  } finally {
    await browser?.close().catch(() => {})
  }
}
function comparisonPairs(results, failures) {
  const entries = new Map()
  for (const record of results) {
    const key = [record.engine, record.device.name, record.hero, record.direction, record.underlyingPose].join(':')
    const pair = entries.get(key) ?? {}
    pair[record.variant] = record
    entries.set(key, pair)
  }
  const pairs = []
  for (const [key, pair] of entries) {
    const a = pair['plain-original-baseline']
    const b = pair['native-dev-review']
    if (!a || !b) {
      failures.push({ label: key, error: 'Only one side of the paired comparison completed' })
      continue
    }
    assert.deepEqual(a.device, b.device, key)
    for (const field of ['canvasBacking', 'output'])
      assert.deepEqual(a.image.crop[field], b.image.crop[field], key)
    // The browser may report subpixel DOM dimensions during initial HUD/scene
    // settling. Keep exact canvas/output sizes and only tolerate float noise.
    assert.ok(a.image.crop.backingPerCssPixel.every((scale, i) =>
      Math.abs(scale - b.image.crop.backingPerCssPixel[i]) < 0.0001), key + ': scale mismatch')
    assert.equal(a.browser, b.browser, key)
    pairs.push({ key, baseline: a.label, native: b.label,
      frameIntervals: { baseline: a.frameTiming, native: b.frameTiming },
      meanDrawImageCallsPerSample: Object.fromEntries([a, b].map(item => [item.variant, item.series.length ? {
        attributedActor: item.series.reduce((sum, entry) => sum + entry.rigDraws + entry.fallbackDraws, 0) / item.series.length,
        canvas2d: item.series.reduce((sum, entry) => sum + entry.draws, 0) / item.series.length,
      } : null])),
    })
  }
  return pairs
}
const pairs = compare ? comparisonPairs(results, failures) : undefined
await writeFile(reportPath, JSON.stringify({
  revision, workingTree,
  host: `${platform()} ${release()}`, target: target.href, mode,
  chromiumSoftwareProfile: process.env.ES4_HERO_RIG_LOW_MEMORY === '1',
  results, failures, transientFailures, positiveOnly,
  ...(compare ? { comparison: {
    baseline: normalTarget.href, native: target.href, pairs, pairedOrder: 'fresh browser A, then fresh browser B',
    unit: 'actual primary Canvas draw-start interval in a separate natural window after the crop; short descriptive sample, or null if combat interrupted it; not GPU or physical-device timing',
    scope: 'no QA fixture or seeded combat; environmental actors can vary. Idle/run labels are the engine’s underlying state; natural attack prep may still affect the body. No phase or pixel-equivalence claim.',
  } } : {}),
  ...(warmAssets ? { warmAssets: { ...reviewImageCacheStats, retainedBytes: reviewImageBytes } } : {}),
}, null, 2) + '\n')
assert.equal(failures.length, 0, `${failures.length} browser cases failed. See ${reportPath}`)
assert.ok(results.length, `No browser cases matched the selected facing/pose. See ${reportPath}`)
