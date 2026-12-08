import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { reviewLandmarks } from './es4-hero-canvas-landmarks.mjs'

const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const encode = value => Buffer.from(JSON.stringify(value))
function fixture() {
  const frame = { anchor: [170, 449], rect: [3, 3, 340, 450] }
  const canonical = 'd'.repeat(64)
  const original = { status: 'QA_APPROVED', heroId: 'ranger', canonicalBattleArtSHA256: canonical,
    pose: 'idle', direction: 2, scale: .3, frames: [frame, frame, frame] }
  const candidate = { ...original, status:'QA_PENDING', direction: 1, frames: [structuredClone(frame), structuredClone(frame)] }
  const marks = (index, crownY = 29, footY = 449) => ({
    index, upright: true, airborne: false, crown: [170, crownY], foot: [170, footY], contacts: [[170, footY]],
  })
  const review = { heroId: 'ranger', pose: 'idle', direction: 1,
    candidateSha256: digest(encode(candidate)), referenceSha256: digest(encode(original)),
    reference: [marks(0), marks(1, 39), marks(2, 19)], candidate: [marks(0), marks(1)] }
  return { original, candidate, review }
}
function run(input) {
  return reviewLandmarks(encode(input.candidate), encode(input.original), input.review)
}
function candidateChanged(input) {
  input.review.candidateSha256 = digest(encode(input.candidate))
}
test('checks physical ground and a same-hero original median before approval', () => {
  const result = run(fixture())
  assert.equal(result.referenceHeightCss, 126)
  assert.equal(result.candidate.length, 2)
  assert.equal(result.candidate[0].lengthCss, 126)
  assert.equal(result.candidate[0].contactOffsetsCss[0], 0)
  assert.deepEqual(result.errors, [])
  assert.equal(result.scope, 'art-preflight-only')
})
test('binds review to both real manifest byte sets and exact candidate octant', () => {
  let f = fixture()
  f.candidate.frames[0].anchor[1] = 448
  assert.throws(() => run(f), /candidate manifest hash/)
  f = fixture()
  f.original.scale = .29
  assert.throws(() => run(f), /reference manifest hash/)
  f = fixture()
  f.review.direction = 0
  assert.throws(() => run(f), /hero, pose or compass direction/)
  f = fixture()
  f.original = f.candidate
  f.review.referenceSha256 = f.review.candidateSha256
  assert.throws(() => run(f), /independent original/)
})
test('rejects changed proportions and hovering even though the sprite bounds have not changed', () => {
  const f = fixture()
  f.candidate.scale = .27
  f.candidate.frames[1].anchor[1] = 439
  candidateChanged(f)
  const result = run(f)
  assert.ok(result.errors.some(e => /cel 0.*body size/.test(e)))
  assert.ok(result.errors.some(e => /cel 1.*ground/.test(e)))
})
test('does not accept a jumping terminal or use a different hero as its size baseline', () => {
  const f = fixture()
  f.candidate.pose = f.review.pose = 'victory'
  f.review.candidate[0].airborne = true
  f.review.candidate[0].contacts = []
  f.review.candidate[0].foot = [170, 410]
  candidateChanged(f)
  assert.ok(run(f).errors.some(e => /airborne/.test(e)))
  f.original.heroId = 'wizard'
  f.review.referenceSha256 = digest(encode(f.original))
  assert.throws(() => run(f), /same original Battle hero/)
})
test('allows one authored airborne run transition without treating it as a planted sole', () => {
  const f = fixture()
  f.candidate.pose = f.review.pose = 'run'
  Object.assign(f.review.candidate[1], { airborne: true, upright: false, contacts: [], foot: [170, 416] })
  candidateChanged(f)
  assert.deepEqual(run(f).errors, [])
  f.review.candidate[1].foot = [170, 310]
  assert.ok(run(f).errors.some(e => /airborne clearance/.test(e)))
})
