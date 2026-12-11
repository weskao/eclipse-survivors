import assert from 'node:assert/strict'
import test from 'node:test'
import { canvasEvidenceRoute, dashAttemptEvidence, findContinuousAction, hasContinuousAction, hasContinuousCycle, hasVisibleTerminalAction, observeHurtSequence, proveCanvasSource, sha256, terminalControlBox, observeCanvasRequest } from './es4-hero-canvas-evidence.mjs'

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

const frames = Array.from({ length: 4 }, (_, i) => ({ file: 'valid.webp', rect: [i * 20, 0, 20, 30] }))
const draw = (tick, i, phase = i / 5) => ({
  file: frames[i].file, args: [...frames[i].rect, 1, 2, 3, 4], tick, recoil: { direction: 1, phase },
})
const hit = (tick, before = 90, after = 85) => ({ tick, before, after })
const run = (draws, healthDrops, mode = 'play') => observeHurtSequence({ frames, direction: 1, observed: { draws, healthDrops, mode } })
const full = [draw(12, 0), draw(13, 1), draw(14, 2), draw(15, 3)]

test('requires exact continuous cels and one real hit even when a later attempt succeeds', () => {
  const interrupted = [draw(4, 0), draw(5, 1), draw(8, 2), draw(9, 3)]
  assert.equal(run(interrupted, [hit(4), hit(8)]), null)
  assert.deepEqual(run([...interrupted, ...full], [hit(4), hit(8), hit(11)]), { first: 12, last: 15 })
  assert.equal(run(full, [hit(9)]), null)
  assert.equal(run(full, [hit(12, 85, 90)]), null)
  assert.deepEqual(run(full.slice(0,3), [hit(12)], 'level'), { interrupted: true })
  assert.deepEqual(run(full, [hit(12)], 'level'), { first: 12, last: 15 })
})

test('does not bridge a new recoil clock or a duplicate render tick', () => {
  assert.equal(run([draw(12, 0), draw(13, 1), draw(14, 2, .01), draw(15, 3)], [hit(12), hit(14)]), null)
  assert.equal(run([draw(12, 0), draw(13, 1), draw(13, 2), draw(14, 3)], [hit(12)]), null)
  assert.equal(run([...full, draw(15, 3)], [hit(12)]), null)
  assert.deepEqual(run([draw(12, 0), draw(13, 0, .04), draw(14, 1), draw(15, 2), draw(16, 3)],
    [hit(12)]), { first: 12, last: 16 })
})

test('never adopts another direction or unapproved source rectangle as the missing cel', () => {
  const badFacing = { ...full[1], recoil: { ...full[1].recoil, direction: 2 } }
  const badCrop = { ...full[1], args: [full[1].args[0] + 1, ...full[1].args.slice(1)] }
  const badPage = { ...full[1], file: 'unapproved.webp' }
  for (const sample of [badFacing, badCrop, badPage])
    assert.equal(run([full[0], sample, ...full.slice(2)], [hit(12)]), null)
})

test('terminal touch can hand back control if the joystick disappears during settlement or a choice', async () => {
  for (const state of [{mode:'result'}, {mode:'level'}, {mode:'play', worldChoice:true}]) {
    assert.equal(await terminalControlBox(async () => null, async () => state), null)
  }
})

test('a native joystick timeout can coincide with a real choice, but not hide a broken control', async () => {
  const timeout = Object.assign(new Error('locator timed out'), {name:'TimeoutError'})
  const other = new Error('page closed')
  const timedOut = async () => { throw timeout }
  for (const state of [{mode:'level'}, {mode:'result'}, {mode:'play',worldChoice:true}])
    assert.equal(await terminalControlBox(timedOut, async()=>state), null)
  await assert.rejects(terminalControlBox(timedOut, async()=>({mode:'play'})), error=>error===timeout)
  await assert.rejects(terminalControlBox(async()=>{throw other}, async()=>({mode:'level'})), error=>error===other)
})

test('terminal touch still requires a visible controller while Battle remains active', async () => {
  await assert.rejects(terminalControlBox(async () => null, async () => ({mode:'play'})), /movement control must be visible/)
  await assert.rejects(terminalControlBox(async () => null, async () => ({})), /movement control must be visible/)
  const box = {x:10,y:20,width:80,height:80}
  assert.equal(await terminalControlBox(async () => box, async () => assert.fail('No recheck needed')), box)
})

test('keeps exact idle asset observation alive while the hero moves into position', async () => {
  let deliver
  const wanted = 'http://127.0.0.1:5173/docs/art-review/es4-hero-canvas/ranger/idle-ne/manifest.json'
  const page = {
    waitForRequest(predicate, { timeout }) {
      assert.equal(timeout, 0, 'Only the bounded gameplay steps should time out')
      return new Promise(resolve => {
        deliver = url => {
          const request = {url: () => url}
          if (!predicate(request)) return false
          resolve(request)
          return true
        }
      })
    },
  }
  const observed = observeCanvasRequest(page, url => url.href === wanted)
  assert.equal(deliver(wanted.replace('idle-ne', 'idle-se')), false)
  assert.equal(deliver(wanted), true)
  assert.equal(await observed, true)
  assert.equal(await observeCanvasRequest({waitForRequest: async () => { throw new Error('page closed') }}, () => true), false)
})


test('finds only the complete action window after an interruption and keeps the actual release with it', () => {
  const partial = [0, 1, 2, 3, 4, 5].map((index, i) => ({ tick: 35 + i, index }))
  const complete = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((index, i) => ({ tick: 60 + i, index }))
  const trace = [...partial, ...complete]
  assert.deepEqual(findContinuousAction(trace, 12), complete)
  const releaseFrom = tick => samples => samples.find(x => x.index === 4)?.tick === tick
  assert.equal(findContinuousAction(trace, 12, releaseFrom(39)), null)
  assert.deepEqual(findContinuousAction(trace, 12, releaseFrom(65)), complete)
})

test('rejecting a complete action does not consume a later valid action with the right contact', () => {
  const first = [0, 1, 2, 3].map((index, i) => ({ tick: 25 + i, index }))
  const next = [0, 1, 2, 2, 3].map((index, i) => ({ tick: 29 + i, index }))
  const trace = [...first, ...next]
  assert.deepEqual(findContinuousAction(trace, 4, group => group.find(p => p.index === 2).tick === 31), next)
  assert.equal(findContinuousAction(trace, 4, () => false), null)
})
