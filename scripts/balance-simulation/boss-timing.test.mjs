import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as telemetry from '../../src/game/combat-telemetry.ts'
const state = () => ({ time: 10, combatTelemetry: telemetry.emptyCombatTelemetry() })

test('actual phase skips and duplicate events do not fabricate dwell or duplicate kills', () => {
  const s = state()
  assert.equal(typeof telemetry.startBossTiming, 'function')
  telemetry.startBossTiming(s, 'abyss-monarch')
  s.time = 13
  telemetry.recordBossPhase(s, 'abyss-monarch', 3)
  s.time = 15
  telemetry.recordBossPhase(s, 'abyss-monarch', 3)
  s.time = 17
  telemetry.finishBossTiming(s, 'abyss-monarch', true)
  telemetry.finishBossTiming(s, 'abyss-monarch', true)
  assert.deepEqual(s.combatTelemetry.bossTimings['abyss-monarch'], { spawned: 1, killed: 1, unfinished: 0, killSeconds: 7, phaseSeconds: [3, 0, 4] })
})

test('unfinished encounters accrue dwell without producing a kill or TTK', () => {
  const s = state()
  assert.equal(typeof telemetry.startBossTiming, 'function')
  telemetry.startBossTiming(s, 'legacy')
  s.time = 12
  telemetry.recordBossPhase(s, 'legacy', 2)
  s.time = 20
  telemetry.finishBossTiming(s, 'legacy', false)
  assert.deepEqual(s.combatTelemetry.bossTimings.legacy, { spawned: 1, killed: 0, unfinished: 1, killSeconds: 0, phaseSeconds: [2, 8, 0] })
})

test('repeated encounters use a bounded identity aggregate and never retain actor references', () => {
  const s = state()
  assert.equal(typeof telemetry.startBossTiming, 'function')
  for (let i = 0; i < 100; i++) {
    telemetry.startBossTiming(s, 'frost-sovereign')
    s.time++
    telemetry.finishBossTiming(s, 'frost-sovereign', true)
  }
  assert.deepEqual(Object.keys(s.combatTelemetry.bossTimings), ['frost-sovereign'])
  assert.deepEqual(s.combatTelemetry.bossTimings['frost-sovereign'], { spawned: 100, killed: 100, unfinished: 0, killSeconds: 100, phaseSeconds: [100, 0, 0] })
  assert.equal(s.combatTelemetry.activeBossTiming, null)
  assert.deepEqual(telemetry.emptyCombatTelemetry().bossTimings, {})
})
