import assert from 'node:assert/strict'
import test from 'node:test'
import { heroCanvasProgress } from './es4-hero-canvas-progress.mjs'

const revision='a'.repeat(40)
const proof = (overrides = {}) => ({
  revision, clean:true, sourceVerified:true, scene:'battle-canvas', route:'ordinary', hero:'knight', direction:'s',
  action:'run', profile:'desktop', distinctFrames:10, pass:true,
  wholeFrame:true, controlsVerified:true, ...overrides,
})

test('requires both layouts and counts one hero-direction-action, not separate frames', () => {
  const all = [proof(), proof(), proof({ profile:'portrait' })]
  const result = heroCanvasProgress(revision, all)
  assert.deepEqual(result.fullLoopPreview, { slots:1, total:384, percent:0.26 })
  assert.deepEqual(result.ordinaryBattleObserved, result.fullLoopPreview)
  assert.equal(result.formallyAccepted.slots, 0)
})

test('isolated complete loops do not count as plain no-query observations', () => {
  const result = heroCanvasProgress(revision, [
    proof({ route:'idle-isolation', action:'idle', distinctFrames:8 }),
    proof({ route:'idle-isolation', action:'idle', distinctFrames:8, profile:'portrait' }),
    proof({ action:'idle', distinctFrames:1 }),
  ])
  assert.equal(result.fullLoopPreview.slots, 1)
  assert.equal(result.ordinaryBattleObserved.slots, 0)
})

test('rejects older revisions, dirty work, skeleton states and incomplete clips', () => {
  const result = heroCanvasProgress(revision, [
    proof(),
    proof({ profile:'portrait', revision:'b'.repeat(40) }),
    proof({ profile:'portrait', clean:false }),
    proof({ profile:'portrait', scene:'es4HeroRigQa' }),
    proof({ profile:'portrait', route:'rig-review' }),
    proof({ profile:'portrait', distinctFrames:4 }),
  ])
  assert.equal(result.fullLoopPreview.slots, 0)
  assert.equal(result.ordinaryBattleObserved.slots, 1)
})

test('cannot call a clip formally accepted without independent paired review', () => {
  const manifestSHA256 = 'c'.repeat(64)
  const makeCapture = profile => proof({ manifestSHA256, continuousLoop: true, profile })
  const desktop = makeCapture('desktop'), portrait = makeCapture('portrait')
  const pair = [desktop, portrait]
  const reviews = pair.map(r => ({
    ...r, kind: 'canvas-clip-review', deviceClass: 'physical', device: 'Reviewed device',
    deviceEvidenceRef: 'review:actual-device', visualEvidenceRef: 'review:visual-pair',
    reviewer: 'Tester', reviewedAt: '2026-12-06T13:00:00Z', identityMatches: true,
    scaleAndAnchorsMatch: true, motionAndActionContinuity: true, noDuplicateBodyOrEffects: true,
  }))
  assert.equal(heroCanvasProgress(revision, pair, reviews).formallyAccepted.slots, 1)
  assert.equal(heroCanvasProgress(revision, pair, reviews.slice(0, 1)).formallyAccepted.slots, 0)
  assert.equal(heroCanvasProgress(revision, [desktop, { ...portrait, continuousLoop: false }], reviews).formallyAccepted.slots, 0)
})

test('authoritative failure dominates stale success for the same profile', () => {
  const result = heroCanvasProgress(revision, [
    proof(), proof({ profile:'portrait' }),
    proof({ profile:'portrait', pass:false, authoritativeFailure:true, distinctFrames:0 }),
  ])
  assert.equal(result.fullLoopPreview.slots, 0)
})
