import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rand, random, seeded, setRandom } from '../../src/game/math.ts'

const draws = seed => {
  const rng = seeded(seed)
  return Array.from({ length: 64 }, () => rng())
}

test('the actual game RNG repeats for a uint32 seed and distinguishes other seeds', () => {
  for (const seed of [0, 1, 0xffffffff]) {
    const values = draws(seed)
    assert.deepEqual(values, draws(seed))
    assert.ok(values.every(value => value >= 0 && value < 1))
  }
  assert.notDeepEqual(draws(0), draws(1))
})

test('seeded rejects invalid seeds instead of silently aliasing valid streams', () => {
  for (const seed of [NaN, Infinity, -1, 1.5, 2 ** 32]) {
    assert.throws(() => seeded(seed), RangeError)
  }
})

test('existing gameplay RNG hook uses the chosen seed and restores the default', () => {
  const expected = seeded(7)
  setRandom(seeded(7))
  try {
    assert.equal(random(), expected())
    assert.equal(rand(2, 5), 2 + expected() * 3)
  } finally {
    setRandom()
  }
  setRandom(() => 2)
  try {
    assert.equal(random(), 2)
  } finally {
    setRandom()
  }
  assert.ok(random() >= 0 && random() < 1)
})
