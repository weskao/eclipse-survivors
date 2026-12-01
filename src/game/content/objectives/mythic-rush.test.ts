import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../config'
import type { Mob } from '../../types'
import { createObjectiveRuntime } from './runtime'
import { createMythicRushRuntime } from './mythic-rush'

const ids=['abyss-monarch','frost-sovereign','infernal-titan','eclipse-seraph'] as const
const boss=(bossArtId:typeof ids[number])=>({type:'boss',bossArtId,hp:100} as Mob)
function fixture() {
  const mythic=new WeakSet<Mob>()
  const run=createMythicRushRuntime(actor=>mythic.has(actor))
  const ready=(id:typeof ids[number])=>{const actor=boss(id);mythic.add(actor);return actor}
  return {run,ready}
}
describe('isolated M02 Mythic Rush candidate',()=>{
  it('requires a registered mythic identity in order, no overlap or foreign kill',()=>{
    const {run:r,ready}=fixture()
    expect(r.nextBoss()).toBeNull()
    r.tick(25);expect(r.nextBoss()).toBe(ids[0])
    expect(r.registerBoss(boss(ids[0]))).toBe(false)
    expect(r.registerBoss(ready(ids[1]))).toBe(false)
    const a=ready(ids[0]);expect(r.registerBoss(a)).toBe(true)
    expect(r.nextBoss()).toBeNull();expect(r.registerBoss(ready(ids[0]))).toBe(false)
    const fake=ready(ids[0]);fake.hp=0;expect(r.defeatMob(fake)).toBe(false)
    expect(r.defeatMob(a)).toBe(false);a.hp=0
    expect(r.defeatMob(a)).toBe(true);expect(r.defeatMob(a)).toBe(false)
    expect(r.snapshot().clears).toBe(1)
  })
  it('pauses the clock and commits only one successful choice between encounters',()=>{
    const {run:r,ready}=fixture();r.tick(300)
    const a=ready(ids[0]);r.registerBoss(a);a.hp=0;r.defeatMob(a)
    r.tick(200);expect(r.snapshot().seconds).toBe(300);expect(r.nextBoss()).toBeNull()
    expect(r.chooseIntermission('heal',()=>false)).toBe(false)
    expect(r.chooseIntermission('heal',request=>{
      expect(request.healMissingFraction).toBe(.2)
      expect(r.chooseIntermission('relic',()=>true)).toBe(false)
      return true
    })).toBe(true)
    expect(r.chooseIntermission('upgrade',()=>true)).toBe(false)
    expect(r.nextBoss()).toBe(ids[1])
  })
  it('ends on four confirmed kills and three choices, and resets cleanly',()=>{
    const {run:r,ready}=fixture();r.tick(300)
    for(const id of ids){
      const a=ready(id);expect(r.nextBoss()).toBe(id)
      expect(r.registerBoss(a)).toBe(true);a.hp=0;expect(r.defeatMob(a)).toBe(true)
      if(id!==ids[3])expect(r.chooseIntermission('upgrade',()=>true)).toBe(true)
    }
    expect(r.snapshot()).toMatchObject({status:'victory',clears:4})
    expect(r.chooseIntermission('heal',()=>true)).toBe(false)
    r.tick(500);expect(r.snapshot().status).toBe('victory')
    r.reset();expect(r.snapshot()).toMatchObject({clears:0,seconds:0,status:'active'})
  })
  it('does not grant clear on pause, discarded living actor, or timeout',()=>{
    const {run:r,ready}=fixture();r.tick(25,false);expect(r.nextBoss()).toBeNull()
    r.tick(25);const a=ready(ids[0]);r.registerBoss(a);expect(r.discardBoss(a)).toBe(true)
    a.hp=0;expect(r.defeatMob(a)).toBe(false);expect(r.nextBoss()).toBe(ids[0])
    r.tick(455);expect(r.snapshot()).toMatchObject({status:'defeat',clears:0})
    expect(r.nextBoss()).toBeNull()
  })
  it('does not overwrite terminal states or consume a rejected choice',()=>{
    const {run:r,ready}=fixture();r.tick(300)
    const a=ready(ids[0]);r.registerBoss(a);a.hp=0;r.defeatMob(a)
    expect(r.chooseIntermission('relic',()=>{throw Error('rejected')})).toBe(false)
    expect(r.snapshot().intermission).toBe(true);r.withdraw()
    expect(r.chooseIntermission('relic',()=>true)).toBe(false);expect(r.snapshot().status).toBe('withdrawn')
    r.reset();expect(r.heroDefeated({hp:1})).toBe(false)
    expect(r.heroDefeated({hp:0})).toBe(true);expect(r.snapshot().status).toBe('defeat')
  })
  it('retains the original five Boss Rush gates and settlement',()=>{
    const run=createObjectiveRuntime('boss-rush');run.tick(300)
    expect(BALANCE.modes.objectives['boss-rush'].bossReadySeconds).toEqual([25,70,125,185,250])
    for(let stage=1;stage<=5;stage++){
      const a=boss(ids[0]);expect(run.spawnBoss(stage,a)).toBe(true);a.hp=0
      expect(run.defeatMob(a)).toBe(true)
      expect(run.snapshot().status).toBe(stage===5?'victory':'active')
    }
  })
})

describe('M02 intermission terminal-state precedence',()=>{
  for(const terminal of ['withdrawn','defeat'] as const) {
    it('does not acknowledge a choice if its host commit ends the run: '+terminal,()=>{
      const {run:r,ready}=fixture();r.tick(300)
      const a=ready(ids[0]);expect(r.registerBoss(a)).toBe(true);a.hp=0;expect(r.defeatMob(a)).toBe(true)
      expect(r.chooseIntermission('heal',()=>{
        if(terminal==='withdrawn') r.withdraw()
        else r.heroDefeated({hp:0})
        return true
      })).toBe(false)
      expect(r.snapshot()).toMatchObject({status:terminal,clears:1,intermission:false})
      expect(r.nextBoss()).toBeNull()
      expect(r.chooseIntermission('heal',()=>true)).toBe(false)
    })
  }
})
