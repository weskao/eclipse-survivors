import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseIdleSpacing } from './es4-hero-canvas-idle-approach.mjs'

test('finds a diagonal corridor between two genuine enemy flanks', () => {
  const info = { range: 160, aiming: false, targets: [
    { x: -115, y: 0, radius: 18 },
    { x: 0, y: 115, radius: 18 },
  ] }
  const plan = chooseIdleSpacing({ x: 0, y: 0 }, info, 12, 150, [-1, 0])
  assert.equal(plan.quiet, false)
  assert.ok(plan.route.dx > 0 && plan.route.dy < 0, 'the firmest natural exit is northeast')
  assert.ok(Math.abs(Math.hypot(plan.route.dx, plan.route.dy) - 1) < 1e-10)
})
