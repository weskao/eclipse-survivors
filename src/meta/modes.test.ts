import { describe, expect, it } from 'vitest'
import { getMode, hasWonRun, modeIds } from './modes'
import { advanceRunClock } from '../game/math'

describe('explicit game modes', () => {
  it('provides four configurable run modes', () => {
    expect(modeIds).toEqual(['quick', 'standard', 'endless', 'challenge'])
    expect(getMode('quick').duration).toBe(150)
    expect(getMode('standard').duration).toBe(480)
    expect(getMode('endless').duration).toBeNull()
    expect(getMode('challenge').modifiers.enemyDamage).toBeGreaterThan(1)
  })
  it('never wins while the required boss is alive', () => {
    expect(hasWonRun('quick', { seconds: 151, bossSpawned: true, bossDefeated: false })).toBe(false)
    expect(hasWonRun('quick', { seconds: 151, bossSpawned: true, bossDefeated: true })).toBe(true)
    expect(hasWonRun('quick', { seconds: 151, bossSpawned: false, bossDefeated: false })).toBe(false)
    expect(hasWonRun('standard', { seconds: 151, bossSpawned: true, bossDefeated: true })).toBe(false)
    expect(hasWonRun('standard', { seconds: 481, bossSpawned: true, bossDefeated: true })).toBe(true)
  })
  it('endless never ends from time, challenge requires a boss defeat', () => {
    expect(hasWonRun('endless', { seconds: 9999, bossSpawned: true, bossDefeated: true })).toBe(false)
    expect(hasWonRun('challenge', { seconds: 300, bossSpawned: true, bossDefeated: false })).toBe(false)
    expect(hasWonRun('challenge', { seconds: 300, bossSpawned: true, bossDefeated: true })).toBe(true)
  })
})

it('Standard clears at the exact final 60 Hz tick, only with a defeated boss', () => {
  let seconds = 0
  for (let i = 0; i < 480 * 60 - 1; i++) seconds = advanceRunClock(seconds, 1 / 60)
  const run = { seconds, bossSpawned: true, bossDefeated: true }
  expect(hasWonRun('standard', run)).toBe(false)
  run.seconds = advanceRunClock(seconds, 1 / 60)
  expect(hasWonRun('standard', run)).toBe(true)
  expect(hasWonRun('standard', { ...run, bossDefeated: false })).toBe(false)
})
