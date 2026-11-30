import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advanceRunClock } from '../../src/game/math.ts'

for (const duration of [150, 210, 330, 420, 480, 900]) {
  test('60 Hz reaches the exact ' + duration + ' second gate, never a frame early', () => {
    let seconds = 0
    for (let i = 0; i < duration * 60 - 1; i++) seconds = advanceRunClock(seconds, 1 / 60)
    assert.ok(seconds < duration)
    assert.equal(advanceRunClock(seconds, 1 / 60), duration)
  })
}
test('preserves real overshoot and fractional progress', () => {
  assert.equal(advanceRunClock(479.99, .02), 479.99 + .02)
  assert.ok(advanceRunClock(1, 1e-12) > 1)
  assert.equal(advanceRunClock(.12, .03), .12 + .03)
})
