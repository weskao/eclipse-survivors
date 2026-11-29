import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildMatrix } from './matrix.mjs'

// Fixture shape matches the authoritative heroes.json and modes.json domains.
const heroes = { classic: { knight: {}, ranger: {}, wizard: {} }, special: { shadowblade: {}, 'spirit-summoner': {}, 'crimson-paladin': {} } }
const modes = { classic: { quick: { duration: 150 }, standard: { duration: 480 }, endless: { duration: null }, challenge: { duration: 210 } }, objectives: { 'boss-rush': { timeLimitSeconds: 480 }, 'endless-eclipse': { timeLimitSeconds: null }, 'relic-hunt': { timeLimitSeconds: 480 }, 'cursed-expedition': { timeLimitSeconds: 420 }, 'chaos-arena': { timeLimitSeconds: 330 } } }
const seeds = Array.from({ length: 10 }, (_, i) => i + 1)

test('enumerates 8100 unique screening scenarios in stable order', () => {
  const rows = buildMatrix(heroes, modes, seeds)
  assert.equal(rows.length, 8100)
  assert.equal(new Set(rows.map(r => JSON.stringify(r))).size, 8100)
  assert.deepEqual(rows, buildMatrix(heroes, modes, seeds))
  assert.equal(new Set(rows.map(r => r.heroId)).size, 6)
  assert.equal(new Set(rows.map(r => r.stage)).size, 5)
  assert.equal(new Set(rows.map(r => r.mode)).size, 9)
  assert.equal(new Set(rows.map(r => r.policy)).size, 3)
})

test('uses a 900-second horizon for both endless modes, configured limits otherwise', () => {
  const rows = buildMatrix(heroes, modes, [1])
  assert.equal(rows.length, 810)
  for (const row of rows) {
    const config = modes.classic[row.mode] ?? modes.objectives[row.mode]
    assert.equal(row.horizonSeconds, config.duration ?? config.timeLimitSeconds ?? 900)
  }
})

test('rejects empty, duplicate or non-uint32 seeds rather than silently aliasing RNG streams', () => {
  for (const invalid of [[], [1, 1], [-1], [NaN], [1.5], [2 ** 32]]) {
    assert.throws(() => buildMatrix(heroes, modes, invalid), RangeError)
  }
})
