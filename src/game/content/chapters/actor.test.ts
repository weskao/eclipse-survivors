import { describe, expect, it, vi } from 'vitest'
import { createHero, createState } from '../../state'
import { hit } from '../../combat'
import { tickSpawning } from '../../spawn'
import { tickEnemies } from '../../enemies/ai'
import { step } from '../../step'
import { sceneIndexAt } from '../../scene'
import { getMode } from '../../../meta/modes'
import type { GameHooks } from '../../types'
import { createChapterEncounterActor } from './actor'
import { createChapterWorld } from './world'
import { createEclipseWorld } from './eclipse-world'
import { BALANCE } from '../../config'
import { difficultyIds, resolveRunConfig } from '../difficulty/run-config'
const hooks = (): GameHooks => ({sfx:vi.fn(),message:vi.fn(),offerUpgrades:vi.fn(),end:vi.fn()})
const prepare = (id: 'celestial-archon' | 'eclipse-devourer', art=true) => {
 const state = createState()
 state.mode='play';state.runMode='standard';state.hero=createHero('knight');state.W=390;state.H=800;state.spawnT=9000
 state.time=getMode('standard').bossAt
 if(id==='celestial-archon')state.chapterWorld=createChapterWorld(0)
 else state.eclipseWorld=createEclipseWorld(0)
 const onAttackAudio=vi.fn(), cancelAttackAudio=vi.fn()
 const controller=createChapterEncounterActor({id,artReady:()=>art,onAttackAudio,cancelAttackAudio})
 return {state,controller,hooks:hooks(),onAttackAudio,cancelAttackAudio}
}
describe('chapter boss actor runs the authoritative spawn and damage path',()=>{
 it.each(['celestial-archon','eclipse-devourer'] as const)('lands %s contact damage through the combat step', id => {
   for (const difficulty of ['d1', 'd2'] as const) {
     const { state, controller, hooks } = prepare(id)
     const hero = state.hero!
     hero.attack = Infinity
     state.currentScene = sceneIndexAt(state.time)
     state.difficulty = resolveRunConfig('standard', difficulty, true, difficultyIds)
     if (state.chapterWorld) state.chapterWorld.nextAt = Infinity
     if (state.eclipseWorld) state.eclipseWorld.nextAt = Infinity
     controller.adapter.spawn(state, hooks)
     const boss = controller.snapshot(state)!.actor
     hero.x = boss.x
     hero.y = boss.y
     const tick = () => step(state, .02, { x: 0, y: 0 }, hooks, undefined, controller.adapter)
     tick()
     const damage = Math.round(BALANCE.enemies.contactDamage[id] * state.difficulty.modifiers.enemyDamage)
     expect(hero.max - hero.hp).toBe(damage)
     expect(state.combatTelemetry.bodyContactHits).toBe(1)
     tick()
     expect(hero.max - hero.hp).toBe(damage)
   }
 })
 it.each(['celestial-archon','eclipse-devourer'] as const)('naturally schedules exactly one correctly scoped %s',id=>{
   const {state,controller,hooks}=prepare(id)
   tickSpawning(state,.02,hooks,controller.adapter.spawn)
   expect(controller.snapshot(state)).toBeNull()
   state.time+=.01
   tickSpawning(state,.02,hooks,controller.adapter.spawn)
   tickSpawning(state,.02,hooks,controller.adapter.spawn)
   const snapshot=controller.snapshot(state)
   expect(snapshot?.actor).toMatchObject({chapterBossId:id,type:'boss',bossPhase:1})
   expect(snapshot?.actor.bossArtId).toBeUndefined()
   expect(state.mobs).toHaveLength(1)
   expect(state.mobs[0]).toBe(snapshot?.actor)
 })
 it('does not spawn with incomplete art, wrong chapter, or wrong mode',()=>{
   const ready=prepare('celestial-archon')
   delete ready.state.chapterWorld;ready.state.eclipseWorld=createEclipseWorld(0)
   ready.controller.adapter.spawn(ready.state,ready.hooks)
   expect(ready.state.mobs).toHaveLength(0)
   const notReady=prepare('celestial-archon',false)
   notReady.controller.adapter.spawn(notReady.state,notReady.hooks)
   expect(notReady.state.mobs).toHaveLength(0)
   const wrongMode=prepare('eclipse-devourer')
   wrongMode.state.runMode='quick'
   wrongMode.controller.adapter.spawn(wrongMode.state,wrongMode.hooks)
   expect(wrongMode.state.mobs).toHaveLength(0)
 })
 it('does not skip phase illustrations even with a lethal burst and finalizes genuine death',()=>{
  const {state,controller,hooks}=prepare('celestial-archon')
  controller.adapter.spawn(state,hooks)
  const actor=controller.snapshot(state)!.actor
  hit(state,actor,99999,hooks)
  expect(actor.hp).toBe(1)
  const initial=state.time
  state.time=initial+1.21
  tickEnemies(state,.02,hooks)
  expect(actor.bossPhase).toBe(1)
  controller.adapter.tick(state,.02,hooks)
  expect(actor.bossPhase).toBe(2)
  state.mode='paused';state.time=initial+2.57
  controller.adapter.tick(state,.02,hooks)
  expect(actor.bossPhase).toBe(2)
  state.mode='play';controller.adapter.tick(state,.02,hooks)
  expect(actor.bossPhase).toBe(3)
  expect(actor.hp).toBe(1)
  state.time=initial+3.94;controller.adapter.tick(state,.02,hooks)
  expect(actor.hp).toBe(0)
  expect(state.bossDefeated).toBe(true)
  expect(hooks.message).toHaveBeenLastCalledWith('🏆 Celestial Archon Defeated!')
  expect(state.combatTelemetry.bossTimings['celestial-archon']).toMatchObject({spawned:1,killed:1})
  expect(state.combatTelemetry.bossTimings.legacy).toBeUndefined()
  expect(state.fallenMobs).toContain(actor)
  expect(controller.snapshot(state)?.warning).toBeNull()
 })
 it.each([
   ['celestial-archon','light-verdict','Celestial Archon'],
   ['eclipse-devourer','corruption','Eclipse Devourer'],
 ] as const)('keeps %s in charge through the production step order', (id,attack,title) => {
   const {state,controller,hooks,onAttackAudio,cancelAttackAudio}=prepare(id)
   const hero=state.hero!
   hero.attack=9000
   hero.inv=0
   state.currentScene=sceneIndexAt(state.time)
   if(state.chapterWorld) state.chapterWorld.nextAt=Infinity
   if(state.eclipseWorld) state.eclipseWorld.nextAt=Infinity
   const tick=()=>step(state,.02,{x:0,y:0},hooks,undefined,controller.adapter)
   const until=(check:()=>boolean,limit=250)=>{
     for(let i=0;i<limit&&!check();i++)tick()
     expect(check()).toBe(true)
   }
   tick()
   const snapshot=controller.snapshot(state)!
   expect(snapshot.actor.bossPhase).toBe(1)
   expect(snapshot.actor.bossArtId).toBeUndefined()
   until(()=>!!controller.snapshot(state)?.warning)
   const warning=controller.snapshot(state)!.warning!
   expect(onAttackAudio.mock.calls).toEqual([[attack, 'warning']])
   expect(state.damageTaken).toBe(0)
   expect(warning.releasesAt).toBeGreaterThan(state.time)
   until(()=>state.time >= warning.releasesAt)
   expect(onAttackAudio.mock.calls).toEqual([[attack, 'warning'],[attack, 'release']])
   expect(state.damageTaken).toBeGreaterThan(0)
   const applied=state.damageTaken
   until(()=>!controller.snapshot(state)?.warning)
   expect(state.damageTaken).toBe(applied)
   expect(onAttackAudio).toHaveBeenCalledTimes(2)
   hit(state,snapshot.actor,99999,hooks)
   tick()
   expect(snapshot.actor.bossPhase).toBe(2)
   expect(snapshot.actor.ai?.timer).toBeGreaterThan(999_000)
   expect(snapshot.actor.hp).toBe(1)
   until(()=>snapshot.actor.bossPhase===3)
   expect(snapshot.actor.hp).toBe(1)
   until(()=>snapshot.actor.hp===0)
   expect(cancelAttackAudio).toHaveBeenCalledTimes(3)
   expect(onAttackAudio).toHaveBeenCalledTimes(2)
   expect(hooks.message).toHaveBeenLastCalledWith('🏆 '+title+' Defeated!')
   expect(state.combatTelemetry.bossTimings[id]).toMatchObject({spawned:1,killed:1,unfinished:0})
   expect(state.combatTelemetry.bossTimings.legacy).toBeUndefined()
   expect(state.enemyShots).toHaveLength(0)
   expect(state.fallenMobs).toContain(snapshot.actor)
   expect(state.bossDefeated).toBe(true)
 })

  it.each([
    ['celestial-archon', ['light-verdict','dark-verdict','broken-seal']],
    ['eclipse-devourer', ['corruption','devour','eclipse-ring']],
  ] as const)('dispatches each %s phase opener on the real combat clock and drops canceled releases', (id, ids) => {
    const {state, controller, hooks, onAttackAudio, cancelAttackAudio} = prepare(id)
    controller.adapter.spawn(state,hooks)
    const actor = controller.snapshot(state)!.actor
    const tick = (seconds: number) => {
      state.time += seconds
      controller.adapter.tick(state, .02, hooks)
    }
    tick(1.21)
    tick(controller.snapshot(state)!.warning!.releasesAt - state.time + .01)
    actor.hp = actor.max * .6
    tick(.02)
    tick(1.36)
    tick(controller.snapshot(state)!.warning!.releasesAt - state.time + .01)
    actor.hp = actor.max * .3
    tick(.02)
    tick(1.36)
    tick(controller.snapshot(state)!.warning!.releasesAt - state.time + .01)
    expect(onAttackAudio.mock.calls).toEqual(ids.flatMap(attack => [[attack,'warning'],[attack,'release']]))
    for(let i=0;i<300 && onAttackAudio.mock.calls.length===6;i++) tick(.02)
    expect(onAttackAudio).toHaveBeenCalledTimes(7)
    actor.hp=0
    tick(.02)
    tick(2)
    expect(onAttackAudio).toHaveBeenCalledTimes(7)
    expect(cancelAttackAudio).toHaveBeenCalledTimes(3)
  })

  it.each(['celestial-archon','eclipse-devourer'] as const)('%s and chapter terrain never begin simultaneous warnings',id=>{
    const {state,controller,hooks}=prepare(id)
    const hero=state.hero!
    hero.attack=9000;hero.inv=9000
    state.currentScene=sceneIndexAt(state.time)
    const world=(state.chapterWorld??state.eclipseWorld)!
    world.cycle=0
    world.nextAt=state.time+1.21
    let worldWindows=0,bossWindows=0
    let previousWorld=false,previousBoss=false,forced=false
    for(let i=0;i<560;i++){
     step(state,.02,{x:0,y:0},hooks,undefined,controller.adapter)
     const environment=!!world.hazard && world.hazard.clearAt>state.time
     const warning=controller.snapshot(state)?.warning
     const boss=!!warning&&warning.clearsAt>state.time
     if(environment && !previousWorld)worldWindows++
     if(boss && !previousBoss)bossWindows++
     expect(environment&&boss).toBe(false)
     if(boss&&!forced){
       world.cycle=0 // Chapter IV test has no faction bridge; use a damaging ring.
       world.nextAt=state.time
       forced=true
     }
     previousWorld=environment;previousBoss=boss
    }
    expect(forced).toBe(true)
    expect(worldWindows).toBeGreaterThanOrEqual(2)
    expect(bossWindows).toBeGreaterThanOrEqual(2)
  })

})
