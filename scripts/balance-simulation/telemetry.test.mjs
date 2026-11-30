import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as telemetry from '../../src/game/combat-telemetry.ts'

const state = () => ({ combatTelemetry: telemetry.emptyCombatTelemetry(), damageDealt: 0, damageTaken: 0, time: 0, kill: 0, mobs: [], hero: { hp: 80, max: 100 } })

test('effective damage and post-mitigation overkill are counted separately by source', () => {
  const s = state()
  assert.equal(typeof telemetry.recordOutgoingDamage, 'function')
  telemetry.recordOutgoingDamage(s, 100, 30, 'basic')
  telemetry.recordOutgoingDamage(s, 24, 24, 'proc')
  telemetry.recordOutgoingDamage(s, 20, 5)
  assert.equal(s.damageDealt, 59)
  assert.equal(s.combatTelemetry.overkill, 85)
  assert.deepEqual(s.combatTelemetry.damageBySource.basic, { effective: 30, overkill: 70 })
  assert.deepEqual(s.combatTelemetry.damageBySource.proc, { effective: 24, overkill: 0 })
  assert.deepEqual(s.combatTelemetry.damageBySource.unclassified, { effective: 5, overkill: 15 })
})

test('rejected hits do not create damage or overkill', () => {
  const s = state()
  assert.equal(typeof telemetry.recordOutgoingDamage, 'function')
  for (const [potential, effective] of [[100, 0], [NaN, 1], [5, NaN], [5, 8], [-2, 1]]) {
    telemetry.recordOutgoingDamage(s, potential, effective, 'weapon')
  }
  assert.equal(s.damageDealt, 0)
  assert.equal(s.combatTelemetry.overkill, 0)
  assert.deepEqual(s.combatTelemetry.damageBySource.weapon, { effective: 0, overkill: 0 })
})

test('samples retain actual health, damage taken and overkill while remaining bounded', () => {
  const s = state()
  s.mobs.push({ hp: 5 }, { hp: 0 })
  assert.equal(typeof telemetry.recordOutgoingDamage, 'function')
  telemetry.recordOutgoingDamage(s, 100, 30, 'hero')
  s.damageTaken = 20
  s.kill = 1
  for (let i = 1; i <= 130; i++) {
    s.time = i * 10
    telemetry.sampleCombat(s, [{ hp: 3 }, { hp: 0 }])
  }
  assert.equal(s.combatTelemetry.samples.length, 120)
  assert.equal(s.combatTelemetry.samples[0].seconds, 110)
  assert.deepEqual(s.combatTelemetry.samples.at(-1), { seconds: 1300, xp: 0, kills: 1, dps: 30 / 1300, enemies: 2, killsPerMinute: 60 / 1300, hp: 80, maxHp: 100, damageTaken: 20, overkill: 70 })
  assert.equal(telemetry.emptyCombatTelemetry().overkill, 0)
})

test('body contact counts only effective HP lost and never double counts total damage', () => {
  const s = state()
  telemetry.recordIncomingDamage(s, 7, true)
  telemetry.recordIncomingDamage(s, 13, false)
  telemetry.recordIncomingDamage(s, 2.5, true)
  for (const value of [0, -1, NaN, Infinity]) telemetry.recordIncomingDamage(s, value, true)
  assert.equal(s.damageTaken, 22.5)
  assert.equal(s.combatTelemetry.bodyContactDamage, 9.5)
  assert.equal(s.combatTelemetry.bodyContactHits, 2)
  const fresh = telemetry.emptyCombatTelemetry()
  assert.equal(fresh.bodyContactDamage, 0)
  assert.equal(fresh.bodyContactHits, 0)
})
