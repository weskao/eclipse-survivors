import { describe, expect, it, vi } from 'vitest'
import { BALANCE } from '../../config'
import { createHero, createState, resetRun } from '../../state'
import type { GameHooks } from '../../types'
import { tickAbyssHazard, abyssHazardContains } from './abyss-hazard'

const rule=BALANCE.modes.endlessAbyss.hazard
function setup(candidate=true){
  const s=createState()
  s.mode='play';s.runMode='endless-eclipse';s.hero=createHero('knight')
  if(candidate)s.endgameModifiers={enemyHp:1,enemyDamage:1.2,spawnFrequency:1,activeModifier:'hazard'}
  const hooks:GameHooks={sfx:vi.fn(),message:vi.fn(),offerUpgrades:vi.fn(),end:vi.fn()}
  return {s,hooks}
}
describe('M03 isolated hazard epoch',()=>{
  it('warns only during the candidate hazard epoch and preserves the safe pocket',()=>{
    const {s,hooks}=setup()
    s.time=719;tickAbyssHazard(s,hooks)
    expect(s.abyssHazard).toBeUndefined()
    s.time=720;tickAbyssHazard(s,hooks)
    s.time+=rule.firstWarningAt;tickAbyssHazard(s,hooks)
    const h=s.abyssHazard!.warning!
    expect(abyssHazardContains(h,h.x,h.y,17)).toBe(false)
    expect(abyssHazardContains(h,h.x+100,h.y,17)).toBe(true)
    s.time=h.releaseAt;tickAbyssHazard(s,hooks)
    expect(s.damageTaken).toBe(0)
    s.time=s.abyssHazard!.nextAt;tickAbyssHazard(s,hooks)
    const next=s.abyssHazard!.warning!
    s.hero!.x=next.x+100
    s.time=next.releaseAt;tickAbyssHazard(s,hooks)
    expect(s.damageTaken).toBeCloseTo(rule.damage*1.2)
    s.hero!.inv=0;tickAbyssHazard(s,hooks)
    expect(s.damageTaken).toBeCloseTo(rule.damage*1.2)
  })
  it('discards expired, paused, boss and epoch boundary attacks',()=>{
    const {s,hooks}=setup();s.time=720;tickAbyssHazard(s,hooks)
    s.time+=rule.firstWarningAt;tickAbyssHazard(s,hooks)
    const h=s.abyssHazard!.warning!;s.hero!.x=h.x+100
    s.mode='paused';s.time=h.releaseAt;tickAbyssHazard(s,hooks)
    expect(h.released).toBe(false)
    s.mode='play';s.time=h.clearAt;tickAbyssHazard(s,hooks)
    expect(s.damageTaken).toBe(0)
    expect(s.abyssHazard!.warning).toBeUndefined()
    s.time=s.abyssHazard!.nextAt;tickAbyssHazard(s,hooks)
    s.bossSpawned=true;tickAbyssHazard(s,hooks)
    expect(s.abyssHazard!.warning).toBeUndefined()
    s.bossDefeated=true;s.time=899;tickAbyssHazard(s,hooks)
    expect(s.abyssHazard!.warning).toBeUndefined()
    s.time=900;tickAbyssHazard(s,hooks)
    expect(s.abyssHazard).toBeUndefined()
    expect(s.damageTaken).toBe(0)
  })
  it('does not admit ordinary Endless and clears scene and reset state',()=>{
    const legacy=setup(false);legacy.s.time=724;tickAbyssHazard(legacy.s,legacy.hooks)
    expect(legacy.s.abyssHazard).toBeUndefined()
    const {s,hooks}=setup();s.time=720;tickAbyssHazard(s,hooks)
    s.time=724;tickAbyssHazard(s,hooks)
    expect(s.abyssHazard!.warning).toBeDefined()
    s.currentScene++;tickAbyssHazard(s,hooks)
    expect(s.abyssHazard!.warning).toBeUndefined()
    resetRun(s);expect(s.abyssHazard).toBeUndefined()
  })
})
