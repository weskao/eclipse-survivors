import { describe, expect, it } from 'vitest'
import { getMode, MODES } from '../../../meta/modes'
import type { RunModeId } from '../../../meta/types'
import { resolveDifficultyPreview, resolveRunConfig, type DifficultyId } from './run-config'

const initial = ['d0', 'd1'] as const
const all = ['d0', 'd1', 'd2'] as const

describe('Stage 02 candidate difficulty snapshot', () => {
  it.each(Object.keys(MODES) as RunModeId[])('D1 preserves %s exactly', mode => {
    expect(resolveRunConfig(mode, 'd1', true, initial).modifiers).toEqual({ ...getMode(mode).modifiers, enemySpeed: 1 })
  })
  it('disabled mode never activates candidate modifiers', () => {
    expect(resolveRunConfig('challenge', 'd2', false, [])).toMatchObject({
      difficulty: 'd1', modifiers: { enemyHp: 1.25, enemyDamage: 1.3, spawnFrequency: 1.28, enemySpeed: 1 }, eligibleRewardBonus: 0,
    })
  })
  it('adds existing candidate increments once, rather than multiplying mode and tier', () => {
    const easy = resolveRunConfig('quick', 'd0', true, initial)
    expect(easy.modifiers.enemyHp).toBeCloseTo(.85)
    expect(easy.modifiers.enemyDamage).toBeCloseTo(.8)
    expect(easy.modifiers.enemySpeed).toBeCloseTo(.95)
    const veteran = resolveRunConfig('cursed-expedition', 'd2', true, all)
    expect(veteran.modifiers.enemyHp).toBeCloseTo(1.57)
    expect(veteran.modifiers.enemyDamage).toBeCloseTo(1.44)
    expect(veteran.modifiers.spawnFrequency).toBeCloseTo(1.37)
    expect(veteran.eligibleRewardBonus).toBe(.08)
  })
  it('rejects locked, incompatible, unknown and future selections', () => {
    expect(() => resolveRunConfig('quick', 'd2', true, initial)).toThrow(RangeError)
    expect(() => resolveRunConfig('challenge', 'd0', true, initial)).toThrow(RangeError)
    expect(() => resolveRunConfig('quick', 'd3' as DifficultyId, true, all)).toThrow(RangeError)
    expect(() => resolveRunConfig('unknown' as RunModeId, 'd1', true, initial)).toThrow(RangeError)
  })
  it('freezes a detached run snapshot and its modifiers', () => {
    const unlocked: DifficultyId[] = [...all]
    const run = resolveRunConfig('quick', 'd2', true, unlocked)
    unlocked.length = 0
    expect(run.difficulty).toBe('d2')
    expect(Object.isFrozen(run)).toBe(true)
    expect(Object.isFrozen(run.modifiers)).toBe(true)
    expect(getMode('quick').modifiers.enemyHp).toBe(1)
  })
})

describe('isolated player difficulty preview', () => {
  it('matches the real resolver for all 22 compatible pairs', () => {
    let count = 0
    for (const mode of Object.keys(MODES) as RunModeId[]) {
      for (const tier of all) {
        let expected
        try { expected = resolveRunConfig(mode, tier, true, all) } catch { continue }
        expect(resolveDifficultyPreview(mode, tier)).toEqual(expected)
        count++
      }
    }
    expect(count).toBe(22)
  })
  it.each(['challenge', 'boss-rush', 'endless-eclipse', 'cursed-expedition', 'chaos-arena'] as const)('rejects incompatible D0 %s without a fallback', mode => {
    expect(resolveDifficultyPreview(mode, 'd0')).toBeNull()
  })
  it('rejects unknown modes and tiers', () => {
    expect(resolveDifficultyPreview('unknown' as RunModeId, 'd1')).toBeNull()
    expect(resolveDifficultyPreview('quick', 'd3' as DifficultyId)).toBeNull()
  })
  it('returns an immutable candidate snapshot', () => {
    const preview = resolveDifficultyPreview('quick', 'd2')!
    expect(preview.difficulty).toBe('d2')
    expect(Object.isFrozen(preview)).toBe(true)
    expect(Object.isFrozen(preview.modifiers)).toBe(true)
    expect(preview.modifiers.enemyHp).toBeCloseTo(1.15)
  })
})
