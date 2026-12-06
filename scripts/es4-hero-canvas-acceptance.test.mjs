import assert from 'node:assert/strict'
import test from 'node:test'
import { collectAcceptedReviews, confirmsArtAcceptance } from './es4-hero-canvas-acceptance.mjs'

const shared = { revision: 'b'.repeat(40), manifestSHA256: 'c'.repeat(64), hero: 'knight',
  direction: 's', action: 'run', profile: 'portrait', route: 'ordinary' }
const capture = { ...shared, sourceVerified: true, continuousLoop: true }
const reviewed = {
  ...shared, kind: 'canvas-clip-review', deviceClass: 'physical', device: 'Tester’s Android phone',
  deviceEvidenceRef: 'artifacts/cloud-review/ranger/portrait-recording-reference',
  visualEvidenceRef: 'artifacts/cloud-review/ranger/portrait-compare-reference', reviewer: 'Reviewer',
  reviewedAt: '2026-12-06T20:58:00+08:00',
  identityMatches: true, scaleAndAnchorsMatch: true, motionAndActionContinuity: true,
  noDuplicateBodyOrEffects: true,
}

test('separate physical art review binds to exact manifest and profile', () => {
  const approved = collectAcceptedReviews([reviewed])
  assert.equal(confirmsArtAcceptance(capture, approved), true)
  assert.equal(confirmsArtAcceptance({ ...capture, manifestSHA256: 'd'.repeat(64) }, approved), false)
  assert.equal(confirmsArtAcceptance({ ...capture, profile: 'desktop' }, approved), false)
})

test('a controlled fixture or crop-coverage-only capture cannot formally pass', () => {
  const approved = collectAcceptedReviews([reviewed])
  assert.equal(confirmsArtAcceptance({ ...capture, route: 'idle-isolation' }, approved), false)
  assert.equal(confirmsArtAcceptance({ ...capture, continuousLoop: false }, approved), false)
  assert.equal(confirmsArtAcceptance({ ...capture, sourceVerified: false }, approved), false)
})

test('emulation and unreviewed identity or scale never become accepted', () => {
  for (const record of [
    { ...reviewed, deviceClass: 'emulated' },
    { ...reviewed, deviceEvidenceRef: '' },
    { ...reviewed, scaleAndAnchorsMatch: false },
    { ...reviewed, motionAndActionContinuity: false },
  ]) assert.equal(confirmsArtAcceptance(capture, collectAcceptedReviews([record])), false)
})

test('ordinary completed one-shot actions do not need to loop', () => {
  const done = { ...capture, action: 'hurt', continuousLoop: false, continuousAction: true }
  const approved = collectAcceptedReviews([{ ...reviewed, action: 'hurt' }])
  assert.equal(confirmsArtAcceptance(done, approved), true)
  assert.equal(confirmsArtAcceptance({ ...done, continuousAction: false, continuousLoop: true }, approved), false)
})

test('a terminal action painted behind a result dialog is not a visible Battle approval', () => {
  for (const action of ['death', 'victory']) {
    const done = { ...capture, action, continuousLoop: false, continuousAction: true }
    const review = { ...reviewed, action }
    assert.equal(confirmsArtAcceptance(done, collectAcceptedReviews([review])), false)
    assert.equal(confirmsArtAcceptance(done, collectAcceptedReviews([{ ...review, battleActorVisible: false }])), false)
    assert.equal(confirmsArtAcceptance(done, collectAcceptedReviews([{ ...review, battleActorVisible: true }])), true)
  }
})
