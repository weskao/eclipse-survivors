import { describe, expect, it, vi } from 'vitest'
import { resolveMasteryRunConfig, resolveRunConfig } from './run-config'
import { createHero, createState } from '../../state'
import { spawnMob } from '../../spawn'
import { BALANCE } from '../../config'

describe('isolated mastery and effective stat oaths', () => {
  it('rejects locked/quick/unknown/duplicate selections, and never exposes future tiers through the original selector', () => {
    expect(()=>resolveMasteryRunConfig('quick','d3',['d3'],[])).toThrow()
    expect(()=>resolveMasteryRunConfig('standard','d3',[],[])).toThrow()
    expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['furious-legion','furious-legion'])).toThrow()
    expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['awakened-kings'])).toThrow()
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
})
