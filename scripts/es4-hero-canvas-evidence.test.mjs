import assert from 'node:assert/strict'
import test from 'node:test'
import { canvasEvidenceRoute, dashAttemptEvidence, hasContinuousAction, hasContinuousCycle, hasVisibleTerminalAction, proveCanvasSource, sha256 } from './es4-hero-canvas-evidence.mjs'

const path = '/docs/art-review/es4-hero-canvas/ranger/run-s/manifest.json'
const assetPath = path.replace('manifest.json', 'page-0.webp')
const checkout = { revision: 'f'.repeat(40), clean: true }
const page = Buffer.from('a Battle fixture asset')
const declaration = { version: 1, heroId: 'ranger', pose: 'run', direction: 2,
  pages: [{ file: 'page-0.webp', sha256: sha256(page) }] }
const manifest = Buffer.from(JSON.stringify(declaration))
const origin = 'http://127.0.0.1:5173'

function fixtures(mutate = p => p, local = manifest) {
  const content = {
    [canvasEvidenceRoute]: JSON.stringify({ format: 1, ...checkout }),
    [path]: local,
    [assetPath]: page,
  }
  const served = mutate(content)
  return {
    readLocal: async () => local,
    fetchImpl: async url => new Response(served[url.pathname], { status: served[url.pathname] === undefined ? 404 : 200 }),
  }
}

test('a Battle capture proves its served revision, manifest and exact page bytes', async () => {
  const proof = await proveCanvasSource(origin, path, checkout, fixtures())
  assert.equal(proof.manifestSHA256, sha256(manifest))
})

test('wrong served revision and changed imagery fail closed', async () => {
  await assert.rejects(proveCanvasSource(origin, path, checkout, fixtures(p => ({
    ...p, [canvasEvidenceRoute]: JSON.stringify({ format: 1, ...checkout, revision: 'e'.repeat(40) }),
  }))), /served Battle checkout/)
  await assert.rejects(proveCanvasSource(origin, path, checkout, fixtures(p => ({
    ...p, [assetPath]: Buffer.from('different image body'),
  }))), /Served Battle asset differs/)
})

test('matching bytes for the wrong hero, action, heading or manifest version never count', async () => {
  for (const wrong of [{ heroId: 'wizard' }, { pose: 'dash' }, { direction: 6 }, { version: 99 }]) {
    const local = Buffer.from(JSON.stringify({ ...declaration, ...wrong }))
    await assert.rejects(proveCanvasSource(origin, path, checkout, fixtures(undefined, local)),
      /Wrong Battle manifest identity or facing/)
  }
})

test('remote origins and arbitrary manifest paths are not accepted', async () => {
  await assert.rejects(proveCanvasSource('https://example.com', path, checkout, fixtures()), /loopback/)
  await assert.rejects(proveCanvasSource(origin, '/../etc/passwd', checkout, fixtures()), /Unknown/)
})

test('cycle needs contiguous live ticks, sequential crops and a wrap', () => {
  const samples = [2, 2, 0, 0, 1, 2].map((index, i) => ({ tick: i + 3, index }))
  assert.equal(hasContinuousCycle(samples, 3), true)
  assert.equal(hasContinuousCycle(samples.slice(0, -1), 3), false)
  assert.equal(hasContinuousCycle(samples.map((sample, i) => ({ ...sample, tick: sample.tick + (i > 3 ? 2 : 0) })), 3), false)
  assert.equal(hasContinuousCycle([0, 2, 1, 0, 2, 1].map((index, tick) => ({ tick, index })), 3), false)
})

test('one-shot actions must run in order from cel 0 through the final cel, with no wrap requirement', () => {
  const samples = [0, 0, 1, 1, 2, 3, 3].map((index, tick) => ({ tick, index }))
  assert.equal(hasContinuousAction(samples, 4), true)
  assert.equal(hasContinuousCycle(samples, 4), false)
  assert.equal(hasContinuousAction(samples.slice(2), 4), false)
  assert.equal(hasContinuousAction(samples.filter(sample => sample.index !== 1), 4), false)
})

test('the passive diagonal familiar is scoped to exact Summoner Southeast clips', async () => {
  const decorative = 'hurt-familiar.webp'
  const root = '/docs/art-review/es4-hero-canvas/spirit-summoner/'
  function packFixtures(manifestPath, pose, direction, heroId = 'spirit-summoner') {
    const pack = Buffer.from(JSON.stringify({ version: 1, heroId, pose, direction,
      pages: [], cosmetics: [{ file: decorative, sha256: sha256(page) }] }))
    return {
      readLocal: async () => pack,
      fetchImpl: async url => new Response(url.pathname === canvasEvidenceRoute
        ? JSON.stringify({ format: 1, ...checkout })
        : url.pathname === manifestPath ? pack : page),
    }
  }
  for (const clip of ['hurt-se', 'dash-se']) {
    const scoped = root + clip + '/manifest.json'
    await proveCanvasSource(origin, scoped, checkout, packFixtures(scoped, clip.split('-')[0], 1))
  }
  const south = root + 'dash-s/manifest.json'
  await assert.rejects(proveCanvasSource(origin, south, checkout, packFixtures(south, 'dash', 2)), /Bad Battle asset entry/)
  await assert.rejects(proveCanvasSource(origin, path, checkout, packFixtures(path, 'run', 2, 'ranger')), /Bad Battle asset entry/)
})

test('terminal evidence needs a single visible body and all eight consecutive cels before the dialog', () => {
  const trace = [0,0,1,2,2,3,4,5,6,6,7].map((index, i) => ({
    index, tick: 30+i, inBattleScene: true, inViewport: true, unoccluded: true,
  }))
  assert.equal(hasVisibleTerminalAction(trace, 8, 41), true)
  assert.equal(hasVisibleTerminalAction(trace, 8, 40), false)
  assert.equal(hasVisibleTerminalAction(trace, 8, undefined), false)
  assert.equal(hasVisibleTerminalAction(trace.slice(1).filter(s => s.index !== 3), 8, 41), false)
  assert.equal(hasVisibleTerminalAction([...trace, trace[5]], 8, 41), false)
  const restarted = [
    ...trace.slice(0,4),
    ...trace.map(s => ({ ...s, tick: s.tick + 4 })),
  ]
  assert.equal(hasVisibleTerminalAction(restarted, 8, 46), false)
  for (const field of ['inBattleScene', 'inViewport', 'unoccluded']) {
    const hidden = trace.map(s => s.index === 3 ? { ...s, [field]: false } : s)
    assert.equal(hasVisibleTerminalAction(hidden, 8, 41), false)
  }
})

test('dash retries require one complete real gesture, not a union of two interrupted dashes', () => {
  const manifest = { pages: [{ file: 'a.webp' }], frames: Array.from({ length: 6 }, (_, i) =>
    ({ page: 0, rect: [10 * i, 0, 10, 10] })) }
  const paint = (tick, i, file = 'a.webp') => ({ file, tick, args: [10 * i, 0, 10, 10, 1, 2, 3, 4] })
  const partial = [paint(5, 0), paint(6, 1), paint(7, 2), paint(13, 3), paint(14, 4), paint(15, 5)]
  assert.deepEqual(dashAttemptEvidence(partial, manifest, 4, 15), { distinctFrames: 6, continuous: false })
  assert.deepEqual(dashAttemptEvidence(partial, manifest, 12, 15), { distinctFrames: 3, continuous: false })
  const full = Array.from({ length: 6 }, (_, i) => paint(17 + i, i))
  assert.deepEqual(dashAttemptEvidence([...partial, ...full], manifest, 16, 22), { distinctFrames: 6, continuous: true })
  assert.equal(dashAttemptEvidence(full, manifest, 17, 22).continuous, false)
  assert.equal(dashAttemptEvidence(full, manifest, 16, 21).continuous, false)
  assert.equal(dashAttemptEvidence([...full, paint(23, 5, 'unexpected.webp')], manifest, 16, 23).continuous, false)
  assert.equal(dashAttemptEvidence([...full, paint(22, 5)], manifest, 16, 22).continuous, false)
})
