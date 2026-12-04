import { describe, expect, it, vi } from 'vitest'
import { resolveMasteryRunConfig } from '../difficulty/run-config'
import { installHallRun } from '../meta/hall-runtime'
import { seeded } from '../../math'
import { MAX_MOBS } from '../../constants'
import { createHero, createState, resetRun } from '../../state'
import { RELICS } from '../relics/catalog'
import { acquireRelic, inventorySnapshot } from '../relics/runtime'
import { createLegacyEventWorld } from './adapters'
import { WORLD_EVENT_DEFINITIONS, CHAPTER_III_EVENT_DEFINITIONS } from './definitions'
import { BALANCE } from '../../config'
import { createLiveWorldEvents } from './runtime'
import type { GameHooks } from '../../types'

const hooks = (): GameHooks => ({
  sfx: vi.fn(), message: vi.fn(), offerUpgrades: vi.fn(), end: vi.fn(), content: vi.fn(),
})

function setup() {
  const state = createState()
  state.hero = createHero('knight')
  state.mode = 'play'
  state.hero.hp = state.hero.max = 500
  state.hero.xp = 1000
  const actions = hooks()
  const live = createLiveWorldEvents(state, actions, { random: () => 0.5 })
  const spawn = (kind: (typeof WORLD_EVENT_DEFINITIONS)[number]['id']) => {
    const marker = live.director.spawn(kind, createLegacyEventWorld(state), { x: 0, y: 0 })
    expect(marker).not.toBeNull()
    return marker!
  }
  return { state, actions, live, spawn }
}

describe('world-event live integration', () => {
  it.each(WORLD_EVENT_DEFINITIONS)('activates $title as a real event without auto-claiming', definition => {
    const { state, live, spawn } = setup()
    const marker = spawn(definition.id)
    const options = live.options(marker.id)
    expect(options).toHaveLength(definition.choices.length)
    expect(options.every(c => c.title && c.risk && c.reward && Array.isArray(c.costs))).toBe(true)
    const selected = options.find(c => c.id !== 'leave' && c.available)!
    expect(selected).toBeDefined()
    expect(live.director.active).toHaveLength(1)
    expect(live.choose(marker.id, selected.id)).toBe('applied')
    expect(live.choose(marker.id, selected.id)).toBe('unavailable')
    expect(live.director.active).toHaveLength(0)
    expect(state.hero).not.toBeNull()
  })


  it('replays a deterministic relic grant and transaction outcome from identical run state', () => {
    const replay = () => {
      const { state, live, spawn } = setup()
      const marker = spawn('events:treasure-vault')
      const selected = live.choose(marker.id, 'unlock')
      return {
        marker: { id: marker.id, kind: marker.kind, expiresAt: marker.expiresAt },
        selected,
        level: state.hero!.level,
        experience: state.hero!.xp,
        hp: state.hero!.hp,
        relics: inventorySnapshot(state).items,
      }
    }
    expect(replay()).toEqual(replay())
  })

  it('previews reach, pause and HP/XP costs; exactly 64 units is in range', () => {
    const { state, live, spawn } = setup()
    const marker = spawn('events:cursed-altar')
    state.hero!.x = 65
    expect(live.options(marker.id).find(c => c.id === 'invoke')?.reason).toMatch(/range/i)
    expect(live.choose(marker.id, 'invoke')).toBe('out-of-range')
    state.hero!.x = 64
    state.hero!.hp = 18
    expect(live.options(marker.id).find(c => c.id === 'invoke')?.available).toBe(false)
    expect(live.options(marker.id).find(c => c.id === 'invoke')?.costs).toContain('18 HP')
    state.hero!.hp = 80
    state.mode = 'paused'
    expect(live.options(marker.id).every(c => !c.available)).toBe(true)
    expect(live.choose(marker.id, 'invoke')).toBe('unavailable')
    state.mode = 'play'
    expect(live.choose(marker.id, 'invoke')).toBe('applied')
  })

  it('does not deduct XP when loot has no capacity and offers an alternate action', () => {
    const { state, live, spawn } = setup()
    for (const relic of RELICS.slice(0, 10)) {
      for (let i = 0; i < relic.maxStacks; i++) {
        expect(acquireRelic(state, relic.id)).toBe(true)
      }
    }
    const marker = spawn('events:wandering-merchant')
    const xpBefore = state.hero!.xp
    expect(live.choose(marker.id, 'trade')).toBe('retry')
    expect(state.hero!.xp).toBe(xpBefore)
    expect(inventorySnapshot(state).items).toHaveLength(10)
    expect(live.director.active).toHaveLength(1)
    expect(live.choose(marker.id, 'restock')).toBe('applied')
  })

  it('grants actual inventory relics and never pays twice for a claimed marker', () => {
    const { state, live, spawn } = setup()
    const marker = spawn('events:treasure-vault')
    const before = state.hero!.xp
    expect(live.choose(marker.id, 'unlock')).toBe('applied')
    expect(state.hero!.xp).toBe(before - 8)
    expect(inventorySnapshot(state).items).toHaveLength(1)
    expect(live.choose(marker.id, 'unlock')).toBe('unavailable')
    expect(inventorySnapshot(state).items).toHaveLength(1)
  })

  it('fails the entire transaction if the shared 130-actor cap cannot fit the encounter', () => {
    const { state, live, spawn } = setup()
    const marker = spawn('events:monster-ambush')
    state.mobs = Array.from({ length: MAX_MOBS - 2 }, () => ({
      x: 900, y: 900, type: 'slime' as const, hp: 10, max: 10, r: 10,
      speed: 0, dmg: 0, phase: 0, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0,
    }))
    expect(live.choose(marker.id, 'fight')).toBe('retry')
    expect(state.mobs).toHaveLength(MAX_MOBS - 2)
    state.mobs.length = 0
    expect(live.choose(marker.id, 'fight')).toBe('applied')
    expect(state.mobs).toHaveLength(3)
  })

  it('credits only unique tagged, confirmed deaths from the matching event', () => {
    const { state, live, spawn } = setup()
    const marker = spawn('events:monster-ambush')
    expect(live.choose(marker.id, 'fight')).toBe('applied')
    expect(live.director.objectives[0]?.target).toBe(3)
    const enemies = [...state.mobs]
    const untagged = { ...enemies[0]!, hp: 0 }
    state.mobs.push(untagged)
    live.onContentEvent({ type: 'kill', mob: untagged, damage: 10 })
    expect(live.director.objectives[0]?.count).toBe(0)
    enemies[0]!.hp = 0
    live.onContentEvent({ type: 'kill', mob: enemies[0]!, damage: 10 })
    live.onContentEvent({ type: 'kill', mob: enemies[0]!, damage: 10 })
    expect(live.director.objectives[0]?.count).toBe(1)
    for (const mob of enemies.slice(1)) {
      mob.hp = 0
      live.onContentEvent({ type: 'kill', mob, damage: 10 })
    }
    expect(live.director.objectives[0]?.count).toBe(3)
    const level = state.hero!.level
    live.tick()
    expect(state.hero!.level).toBeGreaterThan(level)
    const after = { level: state.hero!.level, xp: state.hero!.xp }
    live.tick()
    expect({ level: state.hero!.level, xp: state.hero!.xp }).toEqual(after)
    expect(live.director.objectives).toHaveLength(0)
  })

  it('does not accept ordinary kills as elite-hunt objective evidence', () => {
    const { state, live, spawn } = setup()
    const marker = spawn('events:elite-hunt')
    expect(live.choose(marker.id, 'hunt')).toBe('applied')
    const elite = state.mobs[0]!
    expect(elite.elite).toBe(true)
    live.onContentEvent({ type: 'kill', mob: elite, damage: 10 })
    expect(live.director.objectives[0]?.count).toBe(0)
    elite.hp = 0
    live.onContentEvent({ type: 'kill', mob: elite, damage: 10 })
    expect(live.director.objectives[0]?.count).toBe(1)
  })

  it('applies temporary buffs and releases them on expiration, scene change and reset', () => {
    const { state, live, spawn } = setup()
    const base = state.hero!.damage
    const altar = spawn('events:cursed-altar')
    expect(live.choose(altar.id, 'invoke')).toBe('applied')
    expect(state.hero!.damage).toBeGreaterThan(base)
    state.time = 15
    live.tick()
    expect(state.hero!.damage).toBeCloseTo(base)
    const next = spawn('events:ancient-forge')
    expect(live.choose(next.id, 'overheat')).toBe('applied')
    expect(state.hero!.damage).toBeGreaterThan(base)
    state.currentScene = 1
    live.tick()
    expect(state.hero!.damage).toBeCloseTo(base)
    live.reset()
    resetRun(state)
    expect(live.director.active).toHaveLength(0)
    expect(live.director.objectives).toHaveLength(0)
  })


  it('preserves a later protection buff when an overlapping one expires', () => {
    const { state, live, spawn } = setup()
    const long = spawn('events:divine-shrine')
    expect(live.choose(long.id, 'ward')).toBe('applied')
    state.time = 2
    const short = spawn('events:cursed-altar')
    expect(live.choose(short.id, 'purify')).toBe('applied')
    state.time = 10
    live.tick()
    expect(state.hero!.inv).toBeGreaterThanOrEqual(2)
    state.time = 12
    live.tick()
    expect(state.hero!.inv).toBeLessThanOrEqual(1)
  })

  it('includes actors owned by faction runtimes in the encounter cap', () => {
    const { state } = setup()
    const live = createLiveWorldEvents(state, hooks(), {
      random: () => 0.5, otherActors: () => MAX_MOBS - 2,
    })
    const marker = live.director.spawn('events:monster-ambush', createLegacyEventWorld(state),
      { x: 0, y: 0 })!
    expect(marker).not.toBeNull()
    expect(live.choose(marker.id, 'fight')).toBe('retry')
    expect(state.mobs).toHaveLength(0)
    expect(live.director.objectives).toHaveLength(0)
  })



  it('removes event-spawned actors and pending objectives on reset, leaving unrelated mobs', () => {
    const { state, live, spawn } = setup()
    const unrelated = {
      x: 500, y: 500, type: 'slime' as const, hp: 10, max: 10, r: 10,
      speed: 0, dmg: 0, phase: 0, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0,
    }
    state.mobs.push(unrelated)
    const marker = spawn('events:monster-ambush')
    expect(live.choose(marker.id, 'fight')).toBe('applied')
    expect(state.mobs).toHaveLength(4)
    live.reset()
    expect(state.mobs).toEqual([unrelated])
    expect(live.director.objectives).toHaveLength(0)
    expect(live.director.active).toHaveLength(0)
  })

  it('cleans scene-owned markers, buffs and event actors even when scene changes while paused', () => {
    const { state, live, spawn } = setup()
    const unrelated = {
      x: 0, y: 0, type: 'slime' as const, hp: 10, max: 10, r: 10,
      speed: 0, dmg: 0, phase: 0, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0,
    }
    const marker = spawn('events:monster-ambush')
    expect(live.choose(marker.id, 'fight')).toBe('applied')
    state.mobs.push(unrelated)
    expect(state.mobs).toHaveLength(4)
    state.mode = 'paused'
    state.currentScene = 1
    live.sceneChange()
    expect(state.mobs).toEqual([unrelated])
    expect(live.director.active).toHaveLength(0)
    expect(live.director.objectives).toHaveLength(0)
    state.mode = 'play'
    state.time = 1
    live.tick()
    expect(live.director.active).toHaveLength(0)
  })

  it('holds the world director still while paused and expires markers when play resumes', () => {
    const { state, live, spawn } = setup()
    const marker = spawn('events:divine-shrine')
    state.mode = 'paused'
    state.time = marker.expiresAt + 1
    live.tick()
    expect(live.director.active).toHaveLength(1)
    state.mode = 'play'
    live.tick()
    expect(live.director.active).toHaveLength(0)
  })


  it('rejects corrupted hero coordinates and resources without consuming events', () => {
    const { state, live, spawn } = setup()
    const marker = spawn('events:healing-fountain')
    state.hero!.x = Number.NaN
    expect(live.choose(marker.id, 'drink')).toBe('unavailable')
    expect(live.director.active).toHaveLength(1)
    state.hero!.x = 0
    state.hero!.hp = Number.NaN
    expect(live.choose(marker.id, 'drink')).toBe('unavailable')
    state.hero!.hp = 100
    state.hero!.xp = Number.NaN
    expect(live.choose(marker.id, 'drink')).toBe('unavailable')
    expect(live.director.active).toHaveLength(1)
  })

  it('keeps encounter rewards absent on failed, expired objectives', () => {
    const { state, live, spawn } = setup()
    const marker = spawn('events:monster-ambush')
    expect(live.choose(marker.id, 'fight')).toBe('applied')
    const oldXp = state.hero!.xp
    state.time = 19
    for (const mob of state.mobs) {
      mob.hp = 0
      live.onContentEvent({ type: 'kill', mob, damage: 10 })
    }
    live.tick()
    expect(state.hero!.xp).toBe(oldXp)
    expect(live.director.objectives).toHaveLength(0)
  })

  it('announces meaningful event and choice titles rather than leaking internal IDs', () => {
    const { actions, live, spawn } = setup()
    const marker = spawn('events:healing-fountain')
    expect(live.choose(marker.id, 'drink')).toBe('applied')
    expect(actions.message).toHaveBeenCalledWith('✦ Healing Fountain · Drink restorative water')
  })
})

it('dangerous vault pays a legendary relic only after three confirmed guardians die', () => {
  const { state, live, spawn } = setup()
  const marker = spawn('events:treasure-vault')
  expect(live.choose(marker.id, 'force')).toBe('applied')
  expect(inventorySnapshot(state).items).toHaveLength(0)
  expect(state.mobs).toHaveLength(3)
  for (const mob of state.mobs) { mob.hp = 0; live.onContentEvent({ type: 'kill', mob, damage: 10 }) }
  live.tick()
  expect(inventorySnapshot(state).items).toHaveLength(1)
  const item = inventorySnapshot(state).items[0]!
  expect(RELICS.find(relic => relic.id === item.id)?.rarity).toBe('legendary')
  live.tick()
  expect(inventorySnapshot(state).items).toHaveLength(1)
})

it('applies Hunt Sustain to a claimed fountain once, not to paid merchant healing', () => {
  const {state,live,spawn}=setup()
  installHallRun(state,{hero:state.heroId,ranks:{'hunt-sustain':5}})
  state.hero!.hp=100
  const fountain=spawn('events:healing-fountain')
  expect(live.choose(fountain.id,'drink')).toBe('applied')
  expect(state.hero!.hp).toBeCloseTo(149.5)
  expect(live.choose(fountain.id,'drink')).toBe('unavailable')
  expect(state.hero!.hp).toBeCloseTo(149.5)
  const merchant=spawn('events:wandering-merchant')
  expect(live.choose(merchant.id,'restock')).toBe('applied')
  expect(state.hero!.hp).toBeCloseTo(173.5)
})

describe('Chapter III live event screening', () => {
  const rules = BALANCE.events.shatteredHeavenCandidate
  const chapterSetup = () => {
    const { state, actions } = setup()
    const live = createLiveWorldEvents(state, actions, {
      random: () => 0.5, definitions: [...WORLD_EVENT_DEFINITIONS, ...CHAPTER_III_EVENT_DEFINITIONS],
    })
    return { state, actions, live }
  }
  it('spends actual run XP and restores HP through the soul altar once', () => {
    const { state, actions, live } = chapterSetup()
    state.hero!.hp = 100
    const marker = live.director.spawn('events:soul-altar', createLegacyEventWorld(state), { x: 0, y: 0 })!
    expect(marker).not.toBeNull()
    const xp = state.hero!.xp
    expect(live.options(marker.id).find(c => c.id === 'restore-soul')?.available).toBe(true)
    expect(live.choose(marker.id, 'restore-soul')).toBe('applied')
    expect(state.hero!.xp).toBe(xp - rules.altarXpCost)
    expect(state.hero!.hp).toBe(100 + rules.altarHeal)
    expect(live.choose(marker.id, 'restore-soul')).toBe('unavailable')
    expect(actions.sfx).toHaveBeenCalledWith('chapter-altar')
  })
  it('spawns real tagged guardians and ignores unrelated or repeated deaths', () => {
    const { state, live } = chapterSetup()
    const marker = live.director.spawn('events:heaven-seal', createLegacyEventWorld(state), { x: 0, y: 0 })!
    expect(marker).not.toBeNull()
    expect(live.choose(marker.id, 'break-seal')).toBe('applied')
    expect(state.mobs).toHaveLength(rules.sealGuardianCount)
    const guardians = [...state.mobs]
    const unrelated = { ...guardians[0]!, hp: 0 }
    state.mobs.push(unrelated)
    live.onContentEvent({ type: 'kill', mob: unrelated, damage: 10 })
    expect(live.director.objectives[0]?.count).toBe(0)
    guardians[0]!.hp = 0
    live.onContentEvent({ type: 'kill', mob: guardians[0]!, damage: 10 })
    live.onContentEvent({ type: 'kill', mob: guardians[0]!, damage: 10 })
    expect(live.director.objectives[0]?.count).toBe(1)
    for (const mob of guardians.slice(1)) {
      mob.hp = 0
      live.onContentEvent({ type: 'kill', mob, damage: 10 })
    }
    live.tick()
    expect(live.director.objectives).toHaveLength(0)
    const after = { level: state.hero!.level, xp: state.hero!.xp }
    live.tick()
    expect({ level: state.hero!.level, xp: state.hero!.xp }).toEqual(after)
  })
})


it('Chaos Gate is opt-in via the immutable compatible mastery snapshot',()=>{
  const noOath=resolveMasteryRunConfig('standard','d3',['d3'],[])
  const oath=resolveMasteryRunConfig('standard','d3',['d3'],['chaos-gate'])
  expect(noOath.chaosGate).toBe(false)
  expect(oath.chaosGate).toBe(true)
  expect(oath.eligibleRewardBonus).toBeCloseTo(.24)
  expect(oath.modifiers).toEqual(noOath.modifiers)
  for(const mode of ['boss-rush','chaos-arena','relic-hunt','endless-eclipse','cursed-expedition'] as const)
    expect(()=>resolveMasteryRunConfig(mode,'d3',['d3'],['chaos-gate'])).toThrow()
  expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['chaos-gate','chaos-gate'])).toThrow()
  function run(enabled:boolean,seed:number) {
    const {state,actions}=setup();state.runMode='standard';state.difficulty=enabled?oath:noOath
    const live=createLiveWorldEvents(state,actions,{random:seeded(seed)})
    state.time=3;live.tick()
    return live.director.active
  }
  const paired=Array.from({length:32},(_,seed)=>[run(false,seed),run(true,seed)] as const)
  expect(paired.every(([normal,extra])=>normal.length<=1&&extra.length<=2)).toBe(true)
  expect(paired.some(([normal,extra])=>normal.length===1&&extra.length===2&&normal[0]!.kind===extra[0]!.kind)).toBe(true)
})
