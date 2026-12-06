import assert from 'node:assert/strict'
import test from 'node:test'
import { heroCanvasProgress } from './es4-hero-canvas-progress.mjs'

const revision='a'.repeat(40)
const proof = (overrides = {}) => ({
  revision, clean:true, scene:'battle-canvas', route:'ordinary', hero:'knight', direction:'s',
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

test('cannot call a clip formally accepted without all actual gates', () => {
  const accepted = { artApproved:true, neutralAndActionContinuityVerified:true, physicalProfileVerified:true }
  assert.equal(heroCanvasProgress(revision, [proof(accepted), proof({ ...accepted, profile:'portrait' })]).formallyAccepted.slots, 1)
  assert.equal(heroCanvasProgress(revision, [proof(accepted), proof({ ...accepted, profile:'portrait', physicalProfileVerified:false })]).formallyAccepted.slots, 0)
})

test('authoritative failure dominates stale success for the same profile', () => {
  const result = heroCanvasProgress(revision, [
    proof(), proof({ profile:'portrait' }),
    proof({ profile:'portrait', pass:false, authoritativeFailure:true, distinctFrames:0 }),
  ])
  assert.equal(result.fullLoopPreview.slots, 0)
})
