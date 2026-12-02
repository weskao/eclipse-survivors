import { describe, expect, it, vi } from 'vitest'
import { BALANCE } from '../../config'
import { createHero, createState } from '../../state'
import type { GameHooks } from '../../types'
import { createChapterWorld, tickChapterWorld, chapterHazardContains } from './world'
const rule=BALANCE.world.shatteredHeavenCandidate
const hooks=():GameHooks=>({sfx:vi.fn(),message:vi.fn(),offerUpgrades:vi.fn(),end:vi.fn()})
function setup(seed=0){
  const state=createState();state.mode='play';state.hero=createHero('knight');state.chapterWorld=createChapterWorld(seed)
  return {state,hooks:hooks()}
}
describe('WLD01/WLD02 isolated chapter world',()=>{
  it('does not affect the ordinary host',()=>{
    const {state,hooks}=setup();delete state.chapterWorld;state.time=100
    tickChapterWorld(state,hooks,17);expect(hooks.sfx).not.toHaveBeenCalled();expect(state.damageTaken).toBe(0)
  })
  it('locks warning geometry, gives a full warning, applies exactly one collision and plays the matching cue',()=>{
    const {state,hooks}=setup();state.time=rule.firstWarningAt
    tickChapterWorld(state,hooks,17)
    const hazard=state.chapterWorld!.hazard!
    expect(hazard.kind).toBe('light')
    expect(hazard.releaseAt-hazard.start).toBeCloseTo(rule.warningSeconds)
    expect(hooks.sfx).toHaveBeenCalledWith('chapter-inversion')
    expect(state.damageTaken).toBe(0)
    state.time=hazard.releaseAt-.01;tickChapterWorld(state,hooks,17);expect(state.damageTaken).toBe(0)
    state.mode='paused';state.time=hazard.releaseAt;tickChapterWorld(state,hooks,17);expect(hazard.released).toBe(false)
    state.mode='play';tickChapterWorld(state,hooks,17);expect(state.damageTaken).toBeCloseTo(rule.damage.light)
    state.hero!.inv=0;state.time+=.01;tickChapterWorld(state,hooks,17);expect(state.damageTaken).toBeCloseTo(rule.damage.light)
    expect(hazard.released).toBe(true)
  })
  it('uses alternating inversion/rift geometry, with a reachable pocket or outside route',()=>{
    const {state,hooks}=setup(2);state.time=rule.firstWarningAt;tickChapterWorld(state,hooks,17)
    const dark=state.chapterWorld!.hazard!
    expect(dark.kind).toBe('dark')
    expect(chapterHazardContains(dark,dark.x,dark.y,17)).toBe(false)
    expect(chapterHazardContains(dark,dark.x+(dark.innerRadius+dark.radius)/2,dark.y,17)).toBe(true)
    expect(chapterHazardContains(dark,dark.x+dark.radius+18,dark.y,17)).toBe(false)
    expect(rule.radius+17).toBeLessThan(172*rule.warningSeconds)
    state.time=dark.releaseAt;tickChapterWorld(state,hooks,17);expect(state.damageTaken).toBe(0)
    state.time=state.chapterWorld!.nextAt;tickChapterWorld(state,hooks,17)
    const rift=state.chapterWorld!.hazard!
    expect(rift.kind).toBe('rift');expect(hooks.sfx).toHaveBeenCalledWith('chapter-rift-warning')
    state.hero!.x=rift.x+rift.radius+18;state.hero!.y=rift.y
    state.time=rift.releaseAt;tickChapterWorld(state,hooks,17)
    expect(state.damageTaken).toBe(0);expect(hooks.sfx).toHaveBeenCalledWith('chapter-rift-release')
  })
  it('does not catch up invisible attacks after a long simulation jump',()=>{
    const {state,hooks}=setup();state.time=100
    tickChapterWorld(state,hooks,17)
    expect(state.chapterWorld!.hazard!.releaseAt).toBeCloseTo(100+rule.warningSeconds)
    expect(state.damageTaken).toBe(0);expect(hooks.sfx).toHaveBeenCalledTimes(1)
  })
  it('discards expired warnings without unseen damage or a stale release cue',()=>{
    const {state,hooks}=setup();state.time=rule.firstWarningAt
    tickChapterWorld(state,hooks,17)
    const h=state.chapterWorld!.hazard!
    state.time=h.clearAt;tickChapterWorld(state,hooks,17)
    expect(state.damageTaken).toBe(0)
    expect(state.chapterWorld!.hazard).toBeUndefined()
    expect(hooks.sfx).toHaveBeenCalledTimes(1)
    state.time=state.chapterWorld!.nextAt+rule.periodSeconds
    tickChapterWorld(state,hooks,17)
    expect(state.chapterWorld!.hazard!.start).toBe(state.time)
    expect(state.damageTaken).toBe(0)
  })
})
