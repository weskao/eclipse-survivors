import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as telemetry from '../../src/game/combat-telemetry.ts'

const state = (hp = 80) => ({ hero: { hp, max: 100 }, combatTelemetry: telemetry.emptyCombatTelemetry() })

test('healing counts only restored HP and caps at maximum', () => {
  const s = state()
  assert.equal(typeof telemetry.healHero, 'function')
  assert.equal(telemetry.healHero(s, 5), 5)
  assert.equal(telemetry.healHero(s, 50), 15)
  assert.equal(telemetry.healHero(s, 50), 0)
  assert.equal(s.hero.hp, 100)
  assert.equal(s.combatTelemetry.healing, 20)
})

test('invalid healing does not change HP and cannot resurrect a dead hero', () => {
  assert.equal(typeof telemetry.healHero, 'function')
  const s = state()
  for (const amount of [-1, NaN, Infinity, 0]) assert.equal(telemetry.healHero(s, amount), 0)
  assert.equal(s.hero.hp, 80)
  assert.equal(s.combatTelemetry.healing, 0)
  const dead = state(0)
  assert.equal(telemetry.healHero(dead, 10), 0)
  assert.equal(dead.hero.hp, 0)
  assert.equal(telemetry.healHero({ ...s, hero: null }, 10), 0)
})

test('shield absorption records only accepted damage, and reset does not carry totals', () => {
  const s = state()
  assert.equal(typeof telemetry.recordShieldAbsorption, 'function')
  for (const amount of [5, 9, 0, -2, NaN, Infinity]) telemetry.recordShieldAbsorption(s, amount)
  assert.equal(s.combatTelemetry.shieldAbsorbed, 14)
  assert.equal(s.hero.hp, 80)
  assert.equal(telemetry.emptyCombatTelemetry().shieldAbsorbed, 0)
  assert.equal(telemetry.emptyCombatTelemetry().healing, 0)
})
