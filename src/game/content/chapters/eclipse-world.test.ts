import { describe, expect, it, vi } from 'vitest'
import { BALANCE } from '../../config'
import { createHero, createState } from '../../state'
import type { GameHooks } from '../../types'
import { createFactionBridge } from '../enemies/integration'
import { createEclipseWorld, tickEclipseWorld, corruptionContains } from './eclipse-world'
const rule=BALANCE.world.totalEclipseCandidate
const hooks=():GameHooks=>({sfx:vi.fn(),message:vi.fn(),offerUpgrades:vi.fn(),end:vi.fn()})
function setup(seed=0){
  const state=createState();state.mode='play';state.hero=createHero('knight');state.eclipseWorld=createEclipseWorld(seed)
  return {state,hooks:hooks(),factions:createFactionBridge({random:()=>.4})}
}
describe('WLD05/WLD06 isolated live world rules',()=>{
  it('gives a full corruption warning, shared safe inner pocket, one actual damage and release cue',()=>{
    const {state,hooks,factions}=setup();state.time=100
    tickEclipseWorld(state,hooks,17,factions)
    const h=state.eclipseWorld!.hazard!
    expect(h.kind).toBe('corruption')
    if(h.kind!=='corruption')throw Error('expected corruption')
    expect(h.releaseAt-state.time).toBeCloseTo(rule.warningSeconds)
    expect(corruptionContains(h,h.x,h.y,17)).toBe(false)
    expect(corruptionContains(h,h.x+(h.innerRadius+h.radius)/2,h.y,17)).toBe(true)
    expect(corruptionContains(h,h.x+h.radius+18,h.y,17)).toBe(false)
    state.hero!.x=h.x+(h.innerRadius+h.radius)/2;state.hero!.y=h.y
    state.mode='paused';state.time=h.releaseAt;tickEclipseWorld(state,hooks,17,factions);expect(h.released).toBe(false)
    state.mode='play';tickEclipseWorld(state,hooks,17,factions);expect(state.damageTaken).toBeCloseTo(rule.corruptionDamage)
    state.hero!.inv=0;tickEclipseWorld(state,hooks,17,factions);expect(state.damageTaken).toBeCloseTo(rule.corruptionDamage)
    expect(hooks.sfx).toHaveBeenCalledWith('chapter-corruption-warning')
    expect(hooks.sfx).toHaveBeenCalledWith('chapter-corruption-release')
  })
  it('warns deterministic mixed spawn points, rejects a point approached by the player and respects actor cap',()=>{
    const {state,hooks,factions}=setup(1);state.time=rule.firstWarningAt
    tickEclipseWorld(state,hooks,17,factions,()=>true)
    const h=state.eclipseWorld!.hazard!
    if(h.kind!=='invasion')throw Error('expected invasion')
    expect(h.points).toHaveLength(rule.invasionCount)
    expect(new Set(h.points.map(p=>p.kind)).size).toBeGreaterThan(1)
    expect(factions.runtime.enemies).toHaveLength(0)
    const other=setup(1);other.state.time=rule.firstWarningAt;tickEclipseWorld(other.state,other.hooks,17,other.factions,()=>true)
    expect(other.state.eclipseWorld!.hazard).toEqual(h)
    state.hero!.x=h.points[0]!.x;state.hero!.y=h.points[0]!.y
    state.time=h.releaseAt;tickEclipseWorld(state,hooks,17,factions,()=>true)
    expect(factions.runtime.enemies.length).toBeGreaterThan(0)
    expect(factions.runtime.enemies.length).toBeLessThan(rule.invasionCount)
    const n=factions.runtime.enemies.length
    tickEclipseWorld(state,hooks,17,factions,()=>true);expect(factions.runtime.enemies).toHaveLength(n)
    const full=setup(1)
    full.state.time=rule.firstWarningAt;tickEclipseWorld(full.state,full.hooks,17,full.factions,()=>true)
    for(let i=0;i<BALANCE.world.maxMobs;i++)full.factions.spawn(full.state,'phantom',500+i*20,500)
    const before=full.factions.runtime.enemies.length
    full.state.time=full.state.eclipseWorld!.hazard!.releaseAt;tickEclipseWorld(full.state,full.hooks,17,full.factions,()=>true)
    expect(full.factions.runtime.enemies).toHaveLength(before)
    expect(full.factions.runtime.enemies.length).toBeLessThanOrEqual(BALANCE.world.maxMobs)
  })
  it('does not run on a legacy state or reserve any invisible actors',()=>{
    const {state,hooks,factions}=setup();delete state.eclipseWorld;state.time=100
    tickEclipseWorld(state,hooks,17,factions);expect(hooks.sfx).not.toHaveBeenCalled();expect(factions.runtime.enemies).toHaveLength(0)
  })
  it('discards expired corruption without invisible damage or release audio',()=>{
    const {state,hooks,factions}=setup();state.time=rule.firstWarningAt
    tickEclipseWorld(state,hooks,17,factions,()=>true)
    const h=state.eclipseWorld!.hazard!
    if(h.kind!=='corruption')throw Error('expected corruption')
    state.hero!.x=h.x+(h.innerRadius+h.radius)/2;state.hero!.y=h.y
    state.time=h.clearAt;tickEclipseWorld(state,hooks,17,factions,()=>true)
    expect(state.damageTaken).toBe(0)
    expect(state.eclipseWorld!.hazard).toBeUndefined()
    expect(hooks.sfx).toHaveBeenCalledTimes(1)
  })
  it('does not spawn a mixed invasion after its warning and release have expired',()=>{
    const {state,hooks,factions}=setup(1);state.time=rule.firstWarningAt
    tickEclipseWorld(state,hooks,17,factions,()=>true)
    const h=state.eclipseWorld!.hazard!
    if(h.kind!=='invasion')throw Error('expected invasion')
    state.time=h.clearAt;tickEclipseWorld(state,hooks,17,factions,()=>true)
    expect(factions.runtime.enemies).toHaveLength(0)
    expect(state.eclipseWorld!.hazard).toBeUndefined()
    state.time=state.eclipseWorld!.nextAt+rule.periodSeconds
    tickEclipseWorld(state,hooks,17,factions,()=>true)
    expect(state.eclipseWorld!.hazard!.start).toBe(state.time)
    expect(factions.runtime.enemies).toHaveLength(0)
  })
})
