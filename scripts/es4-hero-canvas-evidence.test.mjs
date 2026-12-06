import assert from 'node:assert/strict'
import test from 'node:test'
import { canvasEvidenceRoute, hasContinuousAction, hasContinuousCycle, proveCanvasSource, sha256 } from './es4-hero-canvas-evidence.mjs'

const path = '/docs/art-review/es4-hero-canvas/ranger/run-s/manifest.json'
const assetPath = path.replace('manifest.json', 'page-0.webp')
const checkout = { revision: 'f'.repeat(40), clean: true }
const page = Buffer.from('a Battle fixture asset')
const manifest = Buffer.from(JSON.stringify({ pages: [{ file: 'page-0.webp', sha256: sha256(page) }] }))
const origin = 'http://127.0.0.1:5173'

function fixtures(mutate = p => p) {
  const content = {
    [canvasEvidenceRoute]: JSON.stringify({ format: 1, ...checkout }),
    [path]: manifest,
    [assetPath]: page,
  }
  const served = mutate(content)
  return {
    readLocal: async () => manifest,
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
  const pack = Buffer.from(JSON.stringify({ pages: [], cosmetics: [{ file: decorative, sha256: sha256(page) }] }))
  const root = '/docs/art-review/es4-hero-canvas/spirit-summoner/'
  function packFixtures(manifestPath) {
    return {
      readLocal: async () => pack,
      fetchImpl: async url => new Response(url.pathname === canvasEvidenceRoute
        ? JSON.stringify({ format: 1, ...checkout })
        : url.pathname === manifestPath ? pack : page),
    }
  }
  for (const clip of ['hurt-se', 'dash-se']) {
    const scoped = root + clip + '/manifest.json'
    await proveCanvasSource(origin, scoped, checkout, packFixtures(scoped))
  }
  const south = root + 'dash-s/manifest.json'
  await assert.rejects(proveCanvasSource(origin, south, checkout, packFixtures(south)), /Bad Battle asset entry/)
  await assert.rejects(proveCanvasSource(origin, path, checkout, packFixtures(path)), /Bad Battle asset entry/)
})
