import { describe, expect, it } from 'vitest'
import { resolveMasteryRunConfig, resolveRunConfig } from './run-config'
import { createHero, createState } from '../../state'
import { spawnMob } from '../../spawn'
import { BALANCE } from '../../config'
import { healHero } from '../../combat-telemetry'

describe('isolated mastery and effective stat oaths', () => {
  it('rejects locked/quick/unknown/duplicate selections, and never exposes future tiers through the original selector', () => {
    expect(()=>resolveMasteryRunConfig('quick','d3',['d3'],[])).toThrow()
    expect(()=>resolveMasteryRunConfig('standard','d3',[],[])).toThrow()
    expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['furious-legion','furious-legion'])).toThrow()
    expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['unknown-oath'])).toThrow()
    expect(()=>resolveRunConfig('standard','d3' as never,true,['d1'])).toThrow()
  })
  it('resolves capped mode plus tier plus effective oath exactly once in the real spawn path', () => {
    const config=resolveMasteryRunConfig('cursed-expedition','d5',['d5'],['furious-legion','iron-legion','night-hunt'])
    expect(config.modifiers.enemyHp).toBeCloseTo(2.3)
    expect(config.modifiers.enemyDamage).toBeCloseTo(1.99)
    expect(config.modifiers.spawnFrequency).toBeCloseTo(1.61)
    expect(config.modifiers.enemySpeed).toBeCloseTo(1.2)
    expect(config.eligibleRewardBonus).toBeCloseTo(.49)
    const s=createState();s.hero=createHero('knight');s.mode='play';s.runMode='cursed-expedition';s.difficulty=config
    const boss=spawnMob(s,'boss')!
    expect(boss.hp).toBe(Math.round(BALANCE.enemies.baseHp.boss*config.modifiers.enemyHp))
    expect(boss.dmg).toBe(Math.round(BALANCE.enemies.bossDamage*config.modifiers.enemyDamage))
  })
  it('freezes snapshot and leaves lower tiers unchanged', () => {
    const selected=['furious-legion']
    const config=resolveMasteryRunConfig('standard','d3',['d3'],selected)
    selected.push('night-hunt')
    expect(config.oaths).toEqual(['furious-legion'])
    expect(Object.isFrozen(config.oaths)).toBe(true)
    expect(Object.isFrozen(config.modifiers)).toBe(true)
    expect(resolveRunConfig('standard','d1',true,['d1']).modifiers.enemyDamage).toBe(1)
  })

  it('resolves Barren Land once and assigns only its candidate reward points', () => {
    const selected=['barren-land']
    const config=resolveMasteryRunConfig('standard','d3',['d3'],selected)
    selected.length=0
    expect(config.oaths).toEqual(['barren-land'])
    expect(config.healingMultiplier).toBe(.8)
    expect(config.eligibleRewardBonus).toBeCloseTo(.21)
    expect(Object.isFrozen(config)).toBe(true)
    expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['barren-land','barren-land'])).toThrow()
  })
  it('applies Barren Land at the shared heal owner and records only restored HP', () => {
    const s=createState(); const hero=createHero('knight'); s.hero=hero; hero.hp=30
    s.difficulty=resolveMasteryRunConfig('standard','d3',['d3'],['barren-land'])
    expect(healHero(s,12)).toBeCloseTo(9.6)
    expect(hero.hp).toBeCloseTo(39.6)
    expect(s.combatTelemetry.healing).toBeCloseTo(9.6)
    hero.relicHealingMultiplier=.5
    expect(healHero(s,12)).toBeCloseTo(4.8)
    expect(healHero(s,50,8)).toBeCloseTo(6.4)
    for(const amount of [-2,0,NaN,Infinity]) expect(healHero(s,amount)).toBe(0)
    hero.hp=0
    expect(healHero(s,12)).toBe(0)
  })
  it('preserves healing for lower tiers, no oath and absent difficulty', () => {
    const s=createState(); const hero=createHero('knight'); s.hero=hero; hero.hp=30
    s.difficulty=resolveMasteryRunConfig('standard','d3',['d3'],[])
    expect(healHero(s,12)).toBe(12)
    s.difficulty=resolveRunConfig('standard','d1',true,['d1'])
    expect(healHero(s,12)).toBe(12)
    delete s.difficulty
    expect(healHero(s,12)).toBe(12)
  })
})

it('resolves Eternal Hunter only in compatible mastery modes with two candidate points',()=>{
  const a=resolveMasteryRunConfig('standard','d3',['d3'],[])
  const b=resolveMasteryRunConfig('standard','d3',['d3'],['eternal-hunter'])
  expect(b.eternalHunter).toBe(true)
  expect(a.eternalHunter).toBe(false)
  expect(b.modifiers).toEqual(a.modifiers)
  expect(b.eligibleRewardBonus).toBeCloseTo(.21)
  for(const mode of ['boss-rush','chaos-arena','relic-hunt','cursed-expedition','endless-eclipse'] as const)
    expect(()=>resolveMasteryRunConfig(mode,'d3',['d3'],['eternal-hunter'])).toThrow()
  expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['eternal-hunter','eternal-hunter'])).toThrow()
})

it('admits A07 and A10 only as mutually exclusive Standard candidates, with effective points and no stat change',()=>{
  const base=resolveMasteryRunConfig('standard','d3',['d3'],[])
  for(const [id,bonus] of [['soul-sanctum',.21],['eclipse-corruption',.24]] as const){
    const config=resolveMasteryRunConfig('standard','d3',['d3'],[id])
    expect(config.modifiers).toEqual(base.modifiers)
    expect(config.eligibleRewardBonus).toBeCloseTo(bonus)
    for(const mode of ['quick','endless','boss-rush','chaos-arena','relic-hunt'] as const)
      expect(()=>resolveMasteryRunConfig(mode,'d3',['d3'],[id])).toThrow()
  }
  expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['soul-sanctum','eclipse-corruption'])).toThrow()
})

it('admits A09 and A12 only in isolated Standard and requires A09 for A12',()=>{
  const baseline=resolveMasteryRunConfig('standard','d3',['d3'],[])
  const a=resolveMasteryRunConfig('standard','d3',['d3'],['awakened-kings'])
  const b=resolveMasteryRunConfig('standard','d3',['d3'],['final-trial','awakened-kings'])
  expect(a.modifiers).toEqual(baseline.modifiers)
  expect(b.modifiers).toEqual(baseline.modifiers)
  expect(a.eligibleRewardBonus).toBeCloseTo(.24)
  expect(b.eligibleRewardBonus).toBeCloseTo(.36)
  expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['final-trial'])).toThrow()
  expect(()=>resolveMasteryRunConfig('endless','d3',['d3'],['awakened-kings'])).toThrow()
  expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['awakened-kings','final-trial','soul-sanctum','chaos-gate','iron-legion'])).toThrow()
})
