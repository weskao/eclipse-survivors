import { describe, expect, it } from 'vitest'
import { evaluateHeroTrial, FIRST_HERO_TRIALS, HERO_TRIAL_IDS, getHeroTrialDefinition, getHeroTrialCriteria, projectHeroTrialProgress, mergeTrialStars, validTrialRecords, type HeroTrialId } from './hero-trials'
import { MODES } from '../../../meta/modes'

const id = 'hero-trial:knight:1'
const rule = { roleTarget: 3, timeTargetSeconds: 150 }
const result = { id: 'run-1', hero: 'knight' as const, mode: 'quick' as const, victory: true, bossDefeated: true, seconds: 150, remainingHp: 20, monsterKills: { 'infernal-titan': 1 } }
describe('Hero Trial star evaluation', () => {
  it('projects exact simulation evidence without claiming a time star before clear', () => {
    const a = projectHeroTrialProgress(id, rule, 0, 0)
    expect(a).toMatchObject({ roleEvents: 0, roleAchieved: false, remainingSeconds: 150, timeAvailable: true })
    expect(projectHeroTrialProgress(id, rule, 4, 149.75)).toMatchObject({ roleEvents: 4, roleAchieved: true, remainingSeconds: 1, timeAvailable: true })
    expect(projectHeroTrialProgress(id, rule, 3, 150)).toMatchObject({ roleAchieved: true, remainingSeconds: 0, timeAvailable: true })
    expect(projectHeroTrialProgress(id, rule, 3, 150.001)).toMatchObject({ roleAchieved: true, remainingSeconds: 0, timeAvailable: false })
    expect(projectHeroTrialProgress(id, rule, 3, 150.001)).not.toHaveProperty('time')
  })
  it('defines all 18 actual tier-specific encounters without changing the first six IDs', () => {
    expect(HERO_TRIAL_IDS).toHaveLength(18)
    expect(new Set(HERO_TRIAL_IDS).size).toBe(18)
    for (const hero of Object.values(FIRST_HERO_TRIALS)) {
      const definitions = ([1,2,3] as const).map(tier => getHeroTrialDefinition(`hero-trial:${hero}:${tier}`))
      expect(definitions.map(d => d?.mode)).toEqual(['quick','challenge','standard'])
      expect(definitions.every(d => d?.hero === hero)).toBe(true)
      expect(new Set(definitions.map(d => d?.boss)).size).toBe(3)
      for (const d of definitions) {
        expect(getHeroTrialCriteria(d!.id)!.timeTargetSeconds).toBeGreaterThanOrEqual(MODES[d!.mode].duration!)
      }
    }
    expect(getHeroTrialDefinition('hero-trial:knight:4' as HeroTrialId)).toBeNull()
    expect(validTrialRecords({'hero-trial:knight:3': {clear:true,role:false,time:false}})).toBe(true)
    expect(validTrialRecords({'hero-trial:knight:4': {clear:true,role:false,time:false}})).toBe(false)
  })
  it('defines exactly six first-tier IDs and rejects foreign or unknown heroes', () => {
    expect(Object.keys(FIRST_HERO_TRIALS)).toHaveLength(6)
    expect(new Set(Object.values(FIRST_HERO_TRIALS)).size).toBe(6)
    expect(evaluateHeroTrial(id, rule, { ...result, hero: 'ranger' }, 3, 150)).toBeNull()
    expect(evaluateHeroTrial('constructor' as HeroTrialId, rule, result, 3, 150)).toBeNull()
    expect(evaluateHeroTrial('hero-trial:shadowblade:1', rule, { ...result, specializationId: 'shadowblade', monsterKills: { 'eclipse-seraph': 1 } }, 3, 150)?.clear).toBe(true)
  })
  it('evaluates clear and role independently, never rounds down a late clear', () => {
    expect(evaluateHeroTrial(id, rule, result, 3, 150)).toEqual({ trialId: id, runId: 'run-1', clear: true, role: true, time: true })
    expect(evaluateHeroTrial(id, rule, result, 1, 150)).toMatchObject({ clear: true, role: false, time: true })
    expect(evaluateHeroTrial(id, rule, result, 3, 150.1)).toMatchObject({ clear: true, role: true, time: false })
    expect(evaluateHeroTrial(id, rule, { ...result, victory: false }, 3, 150)).toMatchObject({ clear: false, role: true, time: false })
  })
  it('requires the actual assigned boss identity for a clear, while losses may still earn the role star', () => {
    expect(evaluateHeroTrial(id, rule, { ...result, monsterKills: undefined }, 3, 150)).toBeNull()
    expect(evaluateHeroTrial(id, rule, { ...result, monsterKills: { 'abyss-monarch': 1 } }, 3, 150)).toBeNull()
    expect(evaluateHeroTrial(id, rule, { ...result, monsterKills: { 'infernal-titan': 0 } }, 3, 150)).toBeNull()
    expect(evaluateHeroTrial(id, rule, { ...result, monsterKills: { 'infernal-titan': Infinity } }, 3, 150)).toBeNull()
    expect(evaluateHeroTrial(id, rule, { ...result, victory: false, bossDefeated: false, monsterKills: {} }, 3, 150)).toMatchObject({ clear: false, role: true, time: false })
  })
  it('rejects censored, contradictory, invalid or fabricated clock evidence', () => {
    expect(evaluateHeroTrial(id, rule, null, 3, 150)).toBeNull()
    expect(evaluateHeroTrial(id, rule, { ...result, bossDefeated: false }, 3, 150)).toBeNull()
    expect(evaluateHeroTrial(id, rule, { ...result, remainingHp: 0 }, 3, 150)).toBeNull()
    expect(evaluateHeroTrial(id, rule, result, NaN, 150)).toBeNull()
    expect(evaluateHeroTrial(id, rule, result, 3, 149)).toBeNull()
    expect(evaluateHeroTrial(id, { ...rule, roleTarget: -1 }, result, 3, 150)).toBeNull()
  })
  it('merges independently earned stars monotonically and idempotently without issuing rewards', () => {
    const first = evaluateHeroTrial(id, rule, result, 1, 150)!
    const later = evaluateHeroTrial(id, rule, { ...result, id: 'run-2', victory: false }, 3, 150)!
    const merged = mergeTrialStars(first, later)
    expect(merged).toEqual({ clear: true, role: true, time: true })
    expect(mergeTrialStars(merged, later)).toEqual(merged)
    expect(mergeTrialStars({ clear: false, role: false, time: false }, later)).toEqual({ clear: false, role: true, time: false })
  })
})

it('rejects cross-mode or prematurely completed receipts even when the correct boss was killed',()=>{
  expect(evaluateHeroTrial(id,rule,{...result,mode:'standard'},3,150)).toBeNull()
  expect(evaluateHeroTrial(id,rule,{...result,seconds:149},3,149)).toBeNull()
  expect(evaluateHeroTrial(id,rule,{...result,seconds:100,victory:false},3,100)?.role).toBe(true)
  expect(evaluateHeroTrial(id,rule,result,3,150)?.clear).toBe(true)
})
