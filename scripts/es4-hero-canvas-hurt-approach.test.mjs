import assert from 'node:assert/strict'
import test from 'node:test'
import { ordinaryHurtRetreat } from './es4-hero-canvas-hurt-approach.mjs'

test('creates space opposite the requested horizontal recoil before moving back toward real enemies', () => {
  assert.deepEqual(ordinaryHurtRetreat('ranger', 'w', 0), { direction: [1, 0], distance: 175, window: 1650 })
  assert.deepEqual(ordinaryHurtRetreat('wizard', 'e', 3), { direction: [-1, 0], distance: 175, window: 1650 })
  assert.deepEqual(ordinaryHurtRetreat('shadowblade', 'e', 6), { direction: [-1, 0], distance: 145, window: 950 })
  assert.equal(ordinaryHurtRetreat('ranger', 'w', 1), null)
  assert.equal(ordinaryHurtRetreat('wizard', 'ne', 0), null)
  assert.equal(ordinaryHurtRetreat('knight', 'w', 0), null)
  assert.equal(ordinaryHurtRetreat('shadowblade', 'w', 0), null)
})
