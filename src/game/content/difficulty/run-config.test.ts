import { resolveMasteryScreening } from './run-config'
import { describe, expect, it } from 'vitest'
import { getMode, MODES } from '../../../meta/modes'
import type { RunModeId } from '../../../meta/types'
import { resolveRunConfig, resolveMasteryRunConfig, type MasteryDifficultyId, type DifficultyId } from './run-config'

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

describe('Stage 04 isolated D3 mastery difficulty', () => {
  it('uses the authored tier values, immutable snapshot and raw faction modifiers', () => {
    const run = resolveMasteryRunConfig('standard', 'd3', ['d3'])
    expect(run.modifiers.enemyHp).toBeCloseTo(1.3)
    expect(run.modifiers.enemyDamage).toBeCloseTo(1.2)
    expect(run.modifiers.enemySpeed).toBeCloseTo(1.05)
    expect(run.modifiers.spawnFrequency).toBeCloseTo(1.16)
    expect(run.eligibleRewardBonus).toBe(.15)
    expect(Object.isFrozen(run)).toBe(true)
    expect(Object.isFrozen(run.modifiers)).toBe(true)
    expect(Object.isFrozen(run.unscaledModifiers)).toBe(true)
    expect(run.unscaledModifiers).toMatchObject({enemyHp:1.3,enemyDamage:1.2,enemySpeed:1.05,spawnFrequency:1.16})
  })
  it('adds mode and tier increments once rather than multiplying', () => {
    const run = resolveMasteryRunConfig('cursed-expedition', 'd3', ['d3'])
    expect(run.modifiers.enemyHp).toBeCloseTo(1.72)
    expect(run.modifiers.enemyDamage).toBeCloseTo(1.54)
    expect(run.modifiers.spawnFrequency).toBeCloseTo(1.45)
  })
  it('rejects locked, incompatible, unknown, future and unimplemented oath requests', () => {
    expect(() => resolveMasteryRunConfig('standard', 'd3', [])).toThrow(RangeError)
    expect(() => resolveMasteryRunConfig('quick', 'd3', ['d3'])).toThrow(RangeError)
    expect(() => resolveMasteryRunConfig('standard', 'd4' as MasteryDifficultyId, ['d4' as MasteryDifficultyId])).toThrow(RangeError)
    expect(() => resolveMasteryRunConfig('unknown' as RunModeId, 'd3', ['d3'])).toThrow(RangeError)
    expect(() => resolveMasteryRunConfig('standard', 'd3', ['d3'], ['iron-legion'])).toThrow(RangeError)
  })
})


describe('isolated Stage 04 Standard mastery screening host', () => {
  it('accepts only authored tier/boss and oath combinations', () => {
    expect(resolveMasteryScreening('d3','abyss-monarch')?.run.mode).toBe('standard')
    expect(resolveMasteryScreening('d3','infernal-titan')).toBeNull()
    expect(resolveMasteryScreening('d3','constructor' as never)).toBeNull()
    expect(resolveMasteryScreening('d3','frost-sovereign',[])?.bossId).toBe('frost-sovereign')
    expect(resolveMasteryScreening('d3','frost-sovereign',['unknown'])).toBeNull()
    expect(resolveMasteryScreening('d4' as never,'frost-sovereign')).toBeNull()
  })
})
