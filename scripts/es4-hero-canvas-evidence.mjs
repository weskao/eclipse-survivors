import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

export const canvasEvidenceRoute = '/__es4_canvas_evidence_v1.json'
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

// Only check the authored asset family. Do not accept arbitrary paths from a
// manifest or from the browser as requests to the capture server.
const manifestPath = /^\/docs\/art-review\/es4-hero-canvas\/(knight|ranger|wizard|shadowblade|spirit-summoner|crimson-paladin)\/(idle|run|basic|q|dash|hurt|death|victory)-(e|se|s|sw|w|nw|n|ne)\/manifest\.json$/
const assetName = /^(?:page-[0-9]+|idle-(?:fox|staff-glint|hand-fringe))\.webp$/
const hex = /^[0-9a-f]{64}$/
const revisionFormat = /^[0-9a-f]{40}$/
const octants = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
const loopback = new Set(['127.0.0.1', 'localhost', '[::1]'])

export function checkoutStamp(cwd = process.cwd()) {
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  const revision = git('rev-parse', 'HEAD')
  if (!revisionFormat.test(revision)) throw new Error('Expected a complete Git revision')
  return { revision, clean: git('status', '--porcelain') === '' }
}

export function requireLoopback(target) {
  if (!['http:', 'https:'].includes(target.protocol) || !loopback.has(target.hostname) ||
      target.username || target.password)
    throw new Error('Battle evidence needs a loopback Vite server')
}

export async function fetchEvidenceBytes(origin, path, fetchImpl = fetch) {
  const target = new URL(path, origin)
  requireLoopback(target)
  if (target.origin !== origin) throw new Error('Cross-origin Battle evidence rejected')
  const response = await fetchImpl(target, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error(`Battle evidence request failed: ${path} (${response.status})`)
  return Buffer.from(await response.arrayBuffer())
}

export async function proveCanvasCheckout(origin, checkout, fetchImpl = fetch) {
  const heard = JSON.parse(await fetchEvidenceBytes(origin, canvasEvidenceRoute, fetchImpl))
  if (heard.format !== 1 || heard.revision !== checkout.revision || heard.clean !== checkout.clean) {
    throw new Error('The served Battle checkout does not match this capture checkout')
  }
}
 
export async function proveCanvasSource(origin, path, checkout, {
  cwd = process.cwd(), fetchImpl = fetch, readLocal = readFile,
} = {}) {
  const requested = manifestPath.exec(path)
  if (!requested) throw new Error('Unknown battle art manifest path')
  const [, heroId, pose, facing] = requested
  await proveCanvasCheckout(origin, checkout, fetchImpl)
  const [expected, actuallyServed] = await Promise.all([
    readLocal(cwd + path),
    fetchEvidenceBytes(origin, path, fetchImpl),
  ])
  const manifestSHA256 = sha256(expected)
  if (sha256(actuallyServed) !== manifestSHA256) throw new Error(`Served manifest differs: ${path}`)
  const manifest = JSON.parse(expected)
  if (manifest.version !== 1 || manifest.heroId !== heroId || manifest.pose !== pose ||
      manifest.direction !== octants.indexOf(facing)) {
    throw new Error(`Wrong Battle manifest identity or facing: ${path}`)
  }
  const directory = path.slice(0, path.lastIndexOf('/') + 1)
  const files = [...manifest.pages, ...(manifest.cosmetics ?? [])]
  for (const file of files) {
    const familiar = file.file === 'hurt-familiar.webp' && /\/spirit-summoner\/(?:hurt|dash)-se\/$/.test(directory)
    if ((!assetName.test(file.file) && !familiar) || !hex.test(file.sha256)) throw new Error('Bad Battle asset entry')
    if (sha256(await fetchEvidenceBytes(origin, directory + file.file, fetchImpl)) !== file.sha256)
      throw new Error(`Served Battle asset differs: ${file.file}`)
  }
  return { manifest, manifestSHA256 }
}

/** A complete ordered cycle must traverse every cel and return to its start,
 *  in live uninterrupted Battle renderer ticks. Distinct-cel coverage alone
 *  can come from multiple contexts and is not evidence of rhythmic timing. */
export function hasContinuousCycle(samples, count) {
  if (!Number.isInteger(count) || count < 2) return false
  let prior = null, changes = 0
  for (const sample of samples) {
    if (!Number.isInteger(sample.tick) || !Number.isInteger(sample.index) || sample.index < 0 || sample.index >= count) {
      prior = null
      changes = 0
      continue
    }
    if (!prior || sample.tick !== prior.tick + 1) changes = 0
    else if (sample.index !== prior.index) {
      if (sample.index !== (prior.index + 1) % count) changes = 0
      else if (++changes === count) return true
    }
    prior = sample
  }
  return false
}

/** Return the exact uninterrupted start-to-finish window of one native action.
 * Contact receipts are checked within that window, never across earlier, partial actions. */
export function findContinuousAction(samples, count, accept = () => true) {
  if (!Number.isInteger(count) || count < 2) return null
  let previous = null, start = null
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]
    if (!Number.isInteger(sample.tick) || !Number.isInteger(sample.index) ||
        sample.index < 0 || sample.index >= count) {
      previous = start = null
      continue
    }
    if (!previous || sample.tick !== previous.tick + 1 || sample.index < previous.index ||
        sample.index > previous.index + 1) start = null
    if (sample.index === 0 && start === null) start = i
    if (start !== null && sample.index === count - 1) {
      const action = samples.slice(start, i + 1)
      if (accept(action)) return action
      start = null
    }
    previous = sample
  }
  return null
}

/** One-shot actions never wrap or join cels from disconnected gameplay ticks. */
export function hasContinuousAction(samples, count) {
  return findContinuousAction(samples, count) !== null
}

/** Read only the Canvas paints belonging to one real dash gesture. */
export function dashAttemptEvidence(paints, manifest, afterTick, throughTick) {
  if (!Number.isInteger(afterTick) || !Number.isInteger(throughTick) || throughTick <= afterTick)
    return { distinctFrames: 0, continuous: false }
  const trace = paints.filter(({ tick }) => tick > afterTick && tick <= throughTick)
    .map(({ file, args, tick }) => ({
      tick,
      index: manifest.frames.findIndex(entry => manifest.pages[entry.page].file === file &&
        entry.rect.every((value, i) => value === args[i])),
    }))
  return {
    distinctFrames: new Set(trace.filter(sample => sample.index >= 0).map(sample => sample.index)).size,
    continuous: trace.every(sample => sample.index >= 0) &&
      new Set(trace.map(sample => sample.tick)).size === trace.length &&
      hasContinuousAction(trace, manifest.frames.length),
  }
}

/** Serializable read-only observer: one real hit must own all four authored cels. */
export function observeHurtSequence({ frames, direction, observed }) {
  const mode = observed?.mode ?? globalThis.__test?.mode
  const draws = observed?.draws ?? globalThis.__canvasHurtDraws ?? []
  const healthDrops = observed?.healthDrops ?? globalThis.__canvasHurtHealthDrops ?? []
  const seen = new Set(), duplicated = new Set()
  for (const {tick} of draws) {
    if (seen.has(tick)) duplicated.add(tick)
    else seen.add(tick)
  }
  let previous, first
  for (const { file, args, tick, recoil } of draws) {
    const index = frames.findIndex(frame => frame.file === file && frame.rect.every((v, i) => v === args[i]))
    if (!Number.isInteger(tick) || duplicated.has(tick) || !recoil || recoil.direction !== direction ||
        !Number.isFinite(recoil.phase) || recoil.phase < 0 || recoil.phase >= 1 || index < 0) {
      first = previous = undefined
      continue
    }
    const adjacent = previous && tick === previous.tick + 1 &&
      recoil.phase >= previous.phase && (index === previous.index || index === previous.index + 1)
    if (!adjacent) {
      first = undefined
      if (index === 0 && healthDrops.some(drop =>
        tick - drop.tick >= 0 && tick - drop.tick <= 2 && drop.before > drop.after))
        first = tick
    }
    if (first !== undefined && index === frames.length - 1) return { first, last: tick }
    previous = { tick, phase: recoil.phase, index }
  }
  return mode === 'play' ? null : { interrupted: true }
}

/** Require one uninterrupted, unoccluded Battle body playback before results.
 * A missing, hidden or duplicated tick invalidates the sequence rather than
 * stitching together two partial plays. An absent reveal is not a full flow. */
export function hasVisibleTerminalAction(samples, count, resultDialogTick) {
  if (!Number.isInteger(resultDialogTick) || resultDialogTick < 1 ||
      !Number.isInteger(count) || count < 2 || samples[0]?.index !== 0 ||
      samples.at(-1)?.index !== count - 1) return false
  let prior
  for (const sample of samples) {
    const { tick, index, inBattleScene, inViewport, unoccluded } = sample
    if (inBattleScene !== true || inViewport !== true || unoccluded !== true ||
        !Number.isInteger(tick) || tick < 0 || tick >= resultDialogTick ||
        !Number.isInteger(index) || index < 0 || index >= count ||
        prior && (tick !== prior.tick + 1 || index < prior.index || index > prior.index + 1)) return false
    prior = sample
  }
  return true
}

// Resolve the joystick immediately before native touch input.
export async function terminalControlBox(readBox, readBattleState) {
  let box, timeout
  try { box = await readBox() }
  catch (error) {
    if (error?.name !== 'TimeoutError') throw error
    timeout = error
  }
  if (box) return box
  // A hit or choice can unmount the native control before touch. Distinguish
  // the actual modal transition from a joystick missing during active play.
  const { mode, worldChoice } = await readBattleState()
  if (mode === 'result' || mode === 'level' || worldChoice) return null
  if (timeout) throw timeout
  throw new Error('Actual mobile movement control must be visible')
}

// Watch from before input starts until the bounded gameplay attempts end.
// A long approach must not expire the observer before the genuine request.
export function observeCanvasRequest(page, matches) {
  return page.waitForRequest(request => matches(new URL(request.url())), { timeout: 0 })
    .then(() => true, () => false)
}
