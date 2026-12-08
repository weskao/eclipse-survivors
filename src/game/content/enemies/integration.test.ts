import { runMonsterKills, ES5_VARIANT_IDS } from '../../monster-catalog'
import { FACTION_VARIANT_RULES } from './runtime'
import { describe, expect, it } from 'vitest'
import { step } from '../../step'
import { createHero, createState } from '../../state'
import type { GameHooks, GameState, Mob, Shot } from '../../types'
import { ENEMY_DEFINITIONS, ELITE_AFFIXES } from './definitions'
import { createFactionBridge } from './integration'
import { resolveRunConfig } from '../difficulty/run-config'
import { healthCriticalVersion } from '../../health-impact'

const hooks: GameHooks = {
  sfx() {}, message() {}, offerUpgrades() {}, end() {},
}
function game(): GameState {
  const state = createState()
  state.mode = 'play'
  state.hero = createHero('knight')
  state.W = 960; state.H = 640
  return state
}
function frames(bridge: ReturnType<typeof createFactionBridge>, state: GameState, count: number): void {
  for (let i = 0; i < count; i++) bridge.tick(state, 0.05, hooks)
}

describe('faction runtime integration boundary', () => {
  it('excludes frontal and armored mitigation from overkill and counts the lethal hit only once', () => {
    const s = game(), bridge = createFactionBridge({ random: () => 0 })
    const enemy = bridge.spawn(s, 'shield-guardian', 150, 0, { affix: 'armored' })!
    enemy.hp = 10
    enemy.facingX = 1
    enemy.facingY = 0
    const weaponHooks: GameHooks = { ...hooks, hallSource: 'weapon' }
    expect(bridge.hitFaction(s, enemy, 100, 350, 0, weaponHooks)).toBe(10)
    expect(bridge.hitFaction(s, enemy, 100, 350, 0, weaponHooks)).toBe(0)
    expect(s.damageDealt).toBe(10)
    // The existing faction damage routine multiplies armor and frontal shield before applying HP damage.
    expect(s.combatTelemetry.overkill).toBeCloseTo(9.5)
    expect(s.combatTelemetry.damageBySource.weapon.effective).toBe(10)
    expect(s.combatTelemetry.damageBySource.weapon.overkill).toBeCloseTo(9.5)
    expect(s.kill).toBe(1)
    expect(s.stars).toHaveLength(1)
  })

  it('retains Build Lab faction kills and damage without spawning XP rewards', () => {
    const s = game(), bridge = createFactionBridge({ random: () => 0 })
    s.buildLab = true
    const enemy = bridge.spawn(s, 'berserker', 150, 0)!
    enemy.hp = 10
    expect(bridge.hitFaction(s, enemy, 100, 0, 0, hooks)).toBe(10)
    expect(s.kill).toBe(1)
    expect(s.damageDealt).toBe(10)
    expect(s.stars).toHaveLength(0)
  })

  it('supports all ten archetypes without impersonating legacy mobs', () => {
    const s = game(), bridge = createFactionBridge({ random: () => 0.2, lineOfSight: () => true })
    for (const [index, kind] of Object.keys(ENEMY_DEFINITIONS).entries())
      expect(bridge.spawn(s, kind as keyof typeof ENEMY_DEFINITIONS, 250, index * 3)).not.toBeNull()
    expect(bridge.runtime.enemies).toHaveLength(10)
    expect(s.mobs).toHaveLength(0)
    frames(bridge, s, 35)
    expect(bridge.runtime.enemies.every(enemy => Number.isFinite(enemy.x) && Number.isFinite(enemy.y))).toBe(true)
    expect(bridge.runtime.projectiles.length).toBeLessThanOrEqual(100)
    expect(bridge.runtime.zones.length).toBeLessThanOrEqual(64)
  })

  it('uses only injected RNG to select archetypes and elite affixes', () => {
    const s = game()
    const rolls = [0, 0, 0.99, 0.99]
    const bridge = createFactionBridge({ random: () => rolls.shift() ?? 0 })
    expect(bridge.spawnRandom(s, 100, 0, true)?.kind).toBe(Object.keys(ENEMY_DEFINITIONS)[0])
    expect(bridge.runtime.enemies[0]?.affix).toBe(ELITE_AFFIXES[0])
    expect(bridge.spawnRandom(s, 200, 0, true)?.kind).toBe(Object.keys(ENEMY_DEFINITIONS).at(-1))
    expect(bridge.runtime.enemies[1]?.affix).toBe(ELITE_AFFIXES.at(-1))
    expect(ELITE_AFFIXES).toHaveLength(6)
    expect(bridge.chooseKind()).toBe(Object.keys(ENEMY_DEFINITIONS)[0])
  })

  it('shares the 130-actor cap with living legacy monsters at the boundary', () => {
    const s = game(), bridge = createFactionBridge({ random: () => 0 })
    s.mobs = Array.from({ length: 125 }, () => ({ hp: 1 } as Mob))
    expect(bridge.availableSpawnSlots(s)).toBe(5)
    for (let i = 0; i < 20; i++) bridge.spawn(s, 'berserker', 180, i)
    expect(bridge.runtime.enemies).toHaveLength(5)
    expect(bridge.availableSpawnSlots(s)).toBe(0)
    expect(bridge.spawn(s, 'phantom', 200, 0)).toBeNull()
    s.mobs[0]!.hp = 0
    expect(bridge.spawn(s, 'phantom', 200, 0)).not.toBeNull()
  })

  it('blocks wall-hidden ranged attacks until line of sight opens', () => {
    const s = game()
    let visible = false
    const bridge = createFactionBridge({ random: () => 0, lineOfSight: () => visible })
    const e = bridge.spawn(s, 'dark-archer', 215, 0)!
    e.speed = 0
    frames(bridge, s, 80)
    expect(bridge.runtime.projectiles).toHaveLength(0)
    visible = true
    frames(bridge, s, 23)
    expect(bridge.runtime.projectiles.length).toBeGreaterThan(0)
  })

  it('resolves swept shots against the nearest legacy or faction actor exactly once', () => {
    const s = game(), bridge = createFactionBridge({ random: () => 0 })
    const e = bridge.spawn(s, 'shield-guardian', 120, 0)!
    const blocker = { x: 55, y: 0, r: 16, hp: 20 } as Mob
    s.mobs.push(blocker)
    const shot: Shot = { x: 170, y: 0, prevX: -20, prevY: 0, vx: 0, vy: 0, d: 12, r: 5, life: 1, kind: 'arrow' }
    expect(bridge.shotContact(s, shot)?.kind).toBe('legacy')
    blocker.hp = 0
    expect(bridge.shotContact(s, shot)).toMatchObject({ kind: 'faction', target: e })
    const hp = e.hp
    expect(bridge.resolveShot(s, shot, hooks, { x: -20, y: 0 })?.kind).toBe('faction')
    expect(e.hp).toBeLessThan(hp)
    expect(shot.life).toBe(0)
    expect(bridge.resolveShot(s, shot, hooks, { x: -20, y: 0 })).toBeNull()
  })

  it('uses launch origin for frontal shield mitigation and selects targets across both pools', () => {
    const s = game(), bridge = createFactionBridge({ random: () => 0 })
    const front = bridge.spawn(s, 'shield-guardian', 150, 0)!
    const back = bridge.spawn(s, 'shield-guardian', 250, 0)!
    front.facingX = back.facingX = 1
    front.facingY = back.facingY = 0
    const reduced = bridge.hitFaction(s, front, 40, 350, 0, hooks)
    const full = bridge.hitFaction(s, back, 40, 50, 0, hooks)
    expect(reduced).toBeLessThan(full)
    expect(bridge.nearestTarget(s, 150, 0, 50)).toMatchObject({ kind: 'faction', target: front })
    expect(bridge.factionsInRadius(150, 0, 0)).toContain(front)
  })

  it('does not damage phased targets or apply status through damage immunity', () => {
    const s = game(), bridge = createFactionBridge({ random: () => 0, lineOfSight: () => true })
    const phantom = bridge.spawn(s, 'phantom', 100, 0)!
    bridge.tick(s, 0.05, hooks)
    expect(phantom.state).toBe('phase')
    expect(bridge.hitFaction(s, phantom, 50, 0, 0, hooks)).toBe(0)
    s.hero!.inv = 5
    bridge.runtime.projectiles.push({ x: 0, y: 0, vx: 0, vy: 0, radius: 7, damage: 10,
      life: 1, sourceId: 99, kind: 'frost-wraith', status: 'freeze' })
    bridge.tick(s, 0.05, hooks)
    expect(bridge.statuses.freeze).toBeUndefined()
    expect(bridge.movementMultiplier).toBe(1)
  })

  it('expires status effects and never permanently changes hero movement stats', () => {
    const s = game(), bridge = createFactionBridge({ random: () => 0, lineOfSight: () => true })
    const originalSpeed = s.hero!.speed
    bridge.runtime.projectiles.push({ x: 0, y: 0, vx: 0, vy: 0, radius: 7, damage: 10,
      life: 1, sourceId: 99, kind: 'frost-wraith', status: 'freeze' })
    bridge.tick(s, 0.05, hooks)
    expect(bridge.movementMultiplier).toBeLessThan(1)
    expect(s.hero!.speed).toBe(originalSpeed)
    frames(bridge, s, 30)
    expect(bridge.statuses.freeze).toBeUndefined()
    expect(bridge.movementMultiplier).toBe(1)
  })

  it('awards exactly-once kill credit and collectible XP, including elite rewards', () => {
    const s = game(), rewards: number[] = []
    const bridge = createFactionBridge({ random: () => 0, onReward: r => rewards.push(r.xp) })
    const e = bridge.spawn(s, 'fire-imp', 30, 0, { affix: 'armored' })!
    expect(bridge.hitFaction(s, e, 9999, -30, 0, hooks)).toBeGreaterThan(0)
    expect(bridge.hitFaction(s, e, 20, -30, 0, hooks)).toBe(0)
    expect(s.kill).toBe(1)
    expect(s.stars).toHaveLength(1)
    expect(rewards).toEqual([s.stars[0]?.value])
    expect(bridge.defeated['fire-imp']).toBe(1)
    bridge.tick(s, 0.05, hooks)
    expect(bridge.runtime.enemies).toHaveLength(0)
  })

  it('freezes AI and hazards on pause and discards per-run data on reset', () => {
    const s = game(), bridge = createFactionBridge({ random: () => 0 })
    bridge.spawn(s, 'necromancer', 180, 0)
    bridge.runtime.projectiles.push({ x: 50, y: 0, vx: -100, vy: 0, radius: 7, damage: 8,
      life: 1, sourceId: 1, kind: 'dark-archer', status: undefined })
    s.mode = 'paused'
    const before = JSON.stringify(bridge.runtime)
    frames(bridge, s, 100)
    expect(JSON.stringify(bridge.runtime)).toBe(before)
    s.mode = 'play'
    bridge.tick(s, 0.05, hooks)
    expect(JSON.stringify(bridge.runtime)).not.toBe(before)
    bridge.reset()
    expect(bridge.runtime).toMatchObject({ nextId: 1, enemies: [], projectiles: [], zones: [] })
    expect(bridge.defeated).toEqual({})
    expect(bridge.statuses).toEqual({})
  })

  it('keeps dense seeded encounters deterministic with bounded actors, projectiles and zones', () => {
    function scenario() {
      const s = game(), bridge = createFactionBridge({ random: () => 0.1, lineOfSight: () => true })
      for (let i = 0; i < 180; i++) bridge.spawnRandom(s, 160 + i % 8, i % 12, i % 3 === 0)
      frames(bridge, s, 120)
      return JSON.stringify({ runtime: bridge.runtime, killed: s.kill, damageTaken: s.damageTaken })
    }
    expect(scenario()).toBe(scenario())
    const s = game(), bridge = createFactionBridge({ random: () => 0.1 })
    for (let i = 0; i < 200; i++) bridge.spawn(s, 'fire-imp', 120, i % 15)
    expect(bridge.runtime.enemies).toHaveLength(130)
    frames(bridge, s, 90)
    expect(bridge.runtime.projectiles.length).toBeLessThanOrEqual(100)
    expect(bridge.runtime.zones.length).toBeLessThanOrEqual(64)
  })
})

it('keeps previously dropped XP when a faction death crosses the gem budget', () => {
  const s = game(), bridge = createFactionBridge({ random: () => 0 })
  s.stars = Array.from({ length: 220 }, (_, i) => ({ x: 500 + i, y: 0, value: 3, t: 0 }))
  const enemy = bridge.spawn(s, 'berserker', 250, 0)!
  bridge.hitFaction(s, enemy, 10000, 0, 0, hooks)
  expect(s.kill).toBe(1)
  expect(s.stars.length).toBeLessThanOrEqual(220)
  expect(s.stars.reduce((sum, star) => sum + star.value, 0)).toBe(660 + ENEMY_DEFINITIONS.berserker.xp)
})

it('resolves final-lifetime swept contact with a faction enemy before removing a projectile', () => {
  const s = game(), bridge = createFactionBridge({ random: () => 0.2, lineOfSight: () => true })
  s.hero!.attack = 999
  s.spawnT = 999
  s.nextEventAt = Infinity
  const e = bridge.spawn(s, 'berserker', 60, 0)!
  e.speed = 0
  const hp = e.hp
  s.shots.push({ x: 0, y: 0, vx: 540, vy: 0, life: 0.1, d: 10, r: 5, kind: 'arrow' })
  step(s, 0.15, { x: 0, y: 0 }, hooks, undefined, undefined, bridge)
  expect(e.hp).toBeLessThan(hp)
  expect(s.shots).toHaveLength(0)
})

it('holds only the faction visual frame on heavy contact and keeps its gameplay timer advancing', () => {
  const s = game(), bridge = createFactionBridge({ random: () => .2, lineOfSight: () => true })
  const e = bridge.spawn(s, 'shield-guardian', 100, 0)!
  e.state = 'recover'; e.timer = .4
  bridge.hitFaction(s, e, 5, 0, 0, hooks)
  expect(e.visualHold).toBeGreaterThan(0)
  expect(e.visualFrame).toBe(4)
  bridge.tick(s, .02, hooks)
  expect(e.timer).toBeLessThan(.4)
  expect(e.visualFrame).toBe(4)
  bridge.tick(s, .1, hooks)
  expect(e.visualHold).toBe(0)
})

it('does not roll outgoing modifiers on phased actors and forwards real health for valid faction targets',()=>{
  const s=game(), bridge=createFactionBridge({random:()=>0})
  const e=bridge.spawn(s,'phantom',100,0)!
  let calls=0
  const h={...hooks,modifyOutgoingDamage:(amount:number,target?:{hp:number;max:number})=>{calls++;expect(target).toBe(e);return amount}}
  e.state='phase'
  expect(bridge.hitFaction(s,e,10,0,0,h)).toBe(0)
  expect(calls).toBe(0)
  e.state='recover'
  bridge.hitFaction(s,e,10,0,0,h)
  expect(calls).toBe(1)
  const before=e.x; e.speed=0; e.timer=.3
  bridge.tick(s,.05,h)
  expect(e.x).toBeGreaterThan(before)
})

it('marks only landed faction crits and preserves actual HP loss', () => {
  const s = game(), bridge = createFactionBridge({ random: () => .2, lineOfSight: () => true })
  const enemy = bridge.spawn(s, 'fire-imp', 250, 0)!
  const before = enemy.hp
  expect(bridge.hitFaction(s, enemy, 1, 0, 0, { ...hooks, consumeCriticalHit: () => true })).toBe(1)
  expect(enemy.hp).toBe(before - 1)
  expect(healthCriticalVersion(enemy)).toBeGreaterThan(0)
})


it('resolves both actors crossed by a piercing arrow in the same swept segment', () => {
  const s=game(), bridge=createFactionBridge({random:()=>0})
  const first={x:35,y:0,r:10,hp:100,max:100,type:'slime',hit:0,stagger:0,kx:0,ky:0} as Mob
  s.mobs.push(first)
  const second=bridge.spawn(s,'berserker',110,0)!
  const hp=second.hp
  const shot: Shot={x:180,y:0,prevX:0,prevY:0,vx:0,vy:0,d:10,r:5,life:1,kind:'arrow',hallPierce:1,hallVisited:new Set()}
  bridge.resolveShot(s,shot,hooks,{x:0,y:0})
  expect(first.hp).toBe(90)
  expect(second.hp).toBeLessThan(hp)
  expect(shot.life).toBe(0)
  expect(bridge.resolveShot(s,shot,hooks,{x:0,y:0})).toBeNull()
})


it('selects the Ironwall candidate only through D2 armored faction spawning and preserves one reward',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>0})
  const legacy=bridge.spawn(s,'dark-archer',100,0,{affix:'armored'})!
  expect(legacy.ironwallPhase).toBeUndefined()
  s.runMode='standard'
  s.difficulty=resolveRunConfig('standard','d2',true,['d0','d1','d2'])
  const elite=bridge.spawn(s,'dark-archer',100,0,{affix:'armored'})!
  expect(elite.ironwallPhase).toBe(0)
  expect(bridge.spawn(s,'dark-archer',100,0,{affix:'swift'})!.ironwallPhase).toBeUndefined()
  expect(bridge.hitFaction(s,elite,10,200,0,hooks)).toBeCloseTo(10)
  expect(bridge.hitFaction(s,elite,1000,200,0,hooks)).toBeGreaterThan(0)
  expect(bridge.hitFaction(s,elite,1000,200,0,hooks)).toBe(0)
  expect(s.kill).toBe(1)
  expect(s.stars).toHaveLength(1)
})

it('allows explicit Fury candidate spawning only in D2 without changing the legacy random pool',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>.99})
  expect(ELITE_AFFIXES).not.toContain('fury')
  expect(bridge.spawn(s,'dark-archer',100,0,{affix:'fury'})).toBeNull()
  s.runMode='standard'
  s.difficulty=resolveRunConfig('standard','d2',true,['d0','d1','d2'])
  expect(bridge.spawn(s,'dark-archer',100,0,{affix:'fury'})?.affix).toBe('fury')
  expect(bridge.spawn(s,'necromancer',100,0,{affix:'fury'})).toBeNull()
  expect(bridge.chooseAffix()).toBe('arcane')
})

it('accepts explicit Soul-link only on D2 necromancers without altering the random affix pool',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>.99})
  expect(ELITE_AFFIXES).not.toContain('soul-link')
  expect(bridge.spawn(s,'necromancer',150,0,{affix:'soul-link'})).toBeNull()
  s.runMode='standard'
  s.difficulty=resolveRunConfig('standard','d2',true,['d0','d1','d2'])
  expect(bridge.spawn(s,'necromancer',150,0,{affix:'soul-link'})?.affix).toBe('soul-link')
  expect(bridge.spawn(s,'shield-guardian',150,0,{affix:'soul-link'})).toBeNull()
  expect(bridge.chooseAffix()).toBe('arcane')
})

it('allows explicit Frost candidate only on D2 frost wraiths without changing random affixes',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>.99})
  expect(ELITE_AFFIXES).not.toContain('frost')
  expect(bridge.spawn(s,'frost-wraith',150,0,{affix:'frost'})).toBeNull()
  s.runMode='standard'
  s.difficulty=resolveRunConfig('standard','d2',true,['d0','d1','d2'])
  expect(bridge.spawn(s,'frost-wraith',150,0,{affix:'frost'})?.affix).toBe('frost')
  expect(bridge.spawn(s,'necromancer',150,0,{affix:'frost'})).toBeNull()
  expect(bridge.chooseAffix()).toBe('arcane')
})


it('admits the explicit Spellguard candidate only through D2 and never via random spawn', () => {
  const s = game(), bridge = createFactionBridge({ random: () => .4 })
  expect(bridge.spawn(s, 'shield-guardian', 100, 0, { variant: 'spellguard' })).toBeNull()
  s.difficulty = resolveRunConfig('standard', 'd2', true, ['d0', 'd1', 'd2'])
  bridge.reset(s.difficulty.unscaledModifiers)
  expect(bridge.spawn(s, 'shield-guardian', 100, 0, { variant: 'spellguard' })).toMatchObject({ variant: 'spellguard' })
  expect(bridge.spawnRandom(s, 200, 0)?.variant).toBeUndefined()
})


it.each([['dark-archer','night-sniper'],['plague-carrier','corruption-apostle']] as const)('restricts %s variant to explicit D2 spawning', (kind, variant) => {
  const s = game(), bridge = createFactionBridge({ random: () => .25 })
  expect(bridge.spawn(s, kind, 100, 0, { variant })).toBeNull()
  s.difficulty = resolveRunConfig('standard', 'd2', true, ['d0', 'd1', 'd2'])
  bridge.reset(s.difficulty.unscaledModifiers)
  expect(bridge.spawn(s, kind, 100, 0, { variant })).toMatchObject({ variant })
  expect(bridge.spawnRandom(s, 200, 0)?.variant).toBeUndefined()
})


it('replaces eligible same-role actors only in explicit D2 screening, without consuming the gameplay RNG', () => {
  const s=game(), random=()=>{throw Error('explicit spawn must not consume random')}
  const bridge=createFactionBridge({random,candidateVariantShare:1})
  s.difficulty=resolveRunConfig('standard','d1',true,['d1','d2'])
  expect(bridge.spawn(s,'dark-archer',100,0)?.variant).toBeUndefined()
  s.difficulty=resolveRunConfig('standard','d2',true,['d1','d2'])
  bridge.reset(s.difficulty.unscaledModifiers)
  expect(bridge.spawn(s,'dark-archer',100,0)).toMatchObject({kind:'dark-archer',variant:'night-sniper'})
  expect(bridge.spawn(s,'dark-archer',100,0,{affix:'armored'})?.variant).toBeUndefined()
  const baseline=createFactionBridge({random})
  expect(baseline.spawn(s,'dark-archer',100,0)?.variant).toBeUndefined()
})


it('emits variant warning and release exactly once from live simulation and no cue for an interrupted attack',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>.4,lineOfSight:()=>true})
  s.difficulty=resolveRunConfig('standard','d2',true,['d2'])
  const actor=bridge.spawn(s,'dark-archer',s.hero!.x+200,s.hero!.y,{variant:'night-sniper'})!
  actor.speed=0
  const calls: unknown[][]=[]
  const cueHooks={...hooks,sfx:(...args: Parameters<GameHooks['sfx']>)=>{calls.push(args)}}
  bridge.tick(s,.01,cueHooks)
  expect(calls.filter(x=>x[0]==='es5-variant-warning')).toEqual([['es5-variant-warning',2]])
  s.mode='paused';bridge.tick(s,2,cueHooks);s.mode='play'
  expect(calls.filter(x=>x[0]==='es5-variant-release')).toHaveLength(0)
  bridge.tick(s,2,cueHooks)
  expect(calls.filter(x=>x[0]==='es5-variant-release')).toEqual([['es5-variant-release',2]])
  bridge.tick(s,.01,cueHooks)
  expect(calls.filter(x=>x[0]==='es5-variant-release')).toHaveLength(1)
})


it('uses a single variant death cue instead of ordinary kill audio and never repeats a settled kill',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>.4,lineOfSight:()=>true})
  s.difficulty=resolveRunConfig('standard','d2',true,['d2'])
  const actor=bridge.spawn(s,'dark-archer',150,0,{variant:'night-sniper'})!
  const calls: unknown[][]=[]
  const cueHooks={...hooks,sfx:(...args: Parameters<GameHooks['sfx']>)=>{calls.push(args)}}
  bridge.hitFaction(s,actor,10000,0,0,cueHooks)
  bridge.hitFaction(s,actor,10000,0,0,cueHooks)
  expect(s.kill).toBe(1)
  expect(calls.filter(x=>x[0]==='es5-variant-death')).toEqual([['es5-variant-death',2]])
  expect(calls.filter(x=>x[0]==='kill')).toHaveLength(0)
})

it('selects the periodic Swift only for D2 swift faction spawns',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>0})
  expect(bridge.spawn(s,'plague-carrier',100,0,{affix:'swift'})!.swiftPhase).toBeUndefined()
  s.runMode='standard'
  s.difficulty=resolveRunConfig('standard','d2',true,['d0','d1','d2'])
  expect(bridge.spawn(s,'plague-carrier',100,0,{affix:'swift'})!.swiftPhase).toBe(0)
  expect(bridge.spawn(s,'plague-carrier',100,0,{affix:'armored'})!.swiftPhase).toBeUndefined()
})

it('accepts explicit Revenge only for compatible D2 actors without changing random affixes',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>.99})
  expect(ELITE_AFFIXES).not.toContain('revenge')
  expect(bridge.spawn(s,'berserker',100,0,{affix:'revenge'})).toBeNull()
  s.runMode='standard'
  s.difficulty=resolveRunConfig('standard','d2',true,['d0','d1','d2'])
  expect(bridge.spawn(s,'berserker',100,0,{affix:'revenge'})?.affix).toBe('revenge')
  expect(bridge.spawn(s,'fire-imp',100,0,{affix:'revenge'})).toBeNull()
  expect(bridge.chooseAffix()).toBe('arcane')
})

describe('EL06 Erosion integration',()=>{
  function fixture() {
    const s=game(),bridge=createFactionBridge({random:()=>.99,lineOfSight:()=>true})
    s.hero!.x=s.hero!.y=0
    const strike=(status:'erosion'|'freeze')=>{
      s.hero!.inv=0
      bridge.runtime.projectiles.push({x:0,y:0,vx:0,vy:0,radius:7,damage:1,life:1,sourceId:99,kind:status==='freeze'?'frost-wraith':'dark-archer',status})
      bridge.tick(s,.01,hooks)
    }
    return {s,bridge,strike}
  }
  it('allows only explicit compatible D2 candidate spawns, leaving the legacy random pool intact',()=>{
    const {s,bridge}=fixture()
    expect(ELITE_AFFIXES).not.toContain('erosion')
    expect(bridge.spawn(s,'dark-archer',300,0,{affix:'erosion'})).toBeNull()
    s.runMode='standard'
    s.difficulty=resolveRunConfig('standard','d2',true,['d0','d1','d2'])
    expect(bridge.spawn(s,'dark-archer',300,0,{affix:'erosion'})?.affix).toBe('erosion')
    expect(bridge.spawn(s,'frost-wraith',300,0,{affix:'erosion'})).toBeNull()
    expect(bridge.chooseAffix()).toBe('arcane')
  })
  it('refreshes one 10% slow for two seconds without DoT and pauses/resets with the run',()=>{
    const {s,bridge,strike}=fixture()
    strike('erosion')
    expect(bridge.movementMultiplier).toBe(.9)
    bridge.tick(s,1,hooks)
    strike('erosion')
    expect(bridge.statuses.erosion?.remaining).toBe(2)
    expect(bridge.movementMultiplier).toBe(.9)
    const hp=s.hero!.hp
    s.mode='paused'
    bridge.tick(s,5,hooks)
    expect(bridge.statuses.erosion?.remaining).toBe(2)
    s.mode='play'
    for(let i=0;i<119;i++) bridge.tick(s,1/60,hooks)
    expect(bridge.movementMultiplier).toBe(.9)
    bridge.tick(s,1/60,hooks)
    expect(bridge.movementMultiplier).toBe(1)
    expect(s.hero!.hp).toBe(hp)
    strike('erosion')
    bridge.reset()
    expect(bridge.statuses).toEqual({})
  })
  it('never stacks slow with freeze or queues slow behind freeze',()=>{
    const {s,bridge,strike}=fixture()
    strike('erosion')
    strike('freeze')
    expect(bridge.movementMultiplier).toBe(.6)
    expect(bridge.statuses.erosion).toBeUndefined()
    strike('erosion')
    expect(bridge.statuses.erosion).toBeUndefined()
    bridge.tick(s,1.3,hooks)
    expect(bridge.movementMultiplier).toBe(1)
  })
  it('does not install erosion when a projectile is blocked by immunity',()=>{
    const {s,bridge}=fixture()
    s.hero!.inv=5
    bridge.runtime.projectiles.push({x:0,y:0,vx:0,vy:0,radius:7,damage:10,life:1,sourceId:99,kind:'dark-archer',status:'erosion'})
    bridge.tick(s,.01,hooks)
    expect(bridge.statuses.erosion).toBeUndefined()
    expect(bridge.movementMultiplier).toBe(1)
  })
})

it('allows explicit Quake only for D2 berserkers without changing random selection',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>.99})
  expect(ELITE_AFFIXES).not.toContain('quake')
  expect(bridge.spawn(s,'berserker',100,0,{affix:'quake'})).toBeNull()
  s.runMode='standard'
  s.difficulty=resolveRunConfig('standard','d2',true,['d0','d1','d2'])
  expect(bridge.spawn(s,'berserker',100,0,{affix:'quake'})?.affix).toBe('quake')
  expect(bridge.spawn(s,'phantom',100,0,{affix:'quake'})).toBeNull()
  expect(bridge.chooseAffix()).toBe('arcane')
})


it('admits the explicit Molten Bomber candidate only in isolated D2 and never via random spawn', () => {
  const s = game(), bridge = createFactionBridge({ random: () => .65 })
  expect(bridge.spawn(s, 'fire-imp', 100, 0, { variant: 'molten-bomber' })).toBeNull()
  s.difficulty = resolveRunConfig('standard', 'd2', true, ['d0', 'd1', 'd2'])
  bridge.reset(s.difficulty.unscaledModifiers)
  expect(bridge.spawn(s, 'fire-imp', 100, 0, { variant: 'molten-bomber' })).toMatchObject({ variant: 'molten-bomber' })
  expect(bridge.spawnRandom(s, 200, 0)?.variant).toBeUndefined()
})


it('emits one bounded world impact for a Molten Bomber release without requiring a hit', () => {
  const s = game(), bridge = createFactionBridge({ random: () => .4, lineOfSight: () => false })
  bridge.runtime.zones.push({ x: 120, y: 40, radius: 82, damage: 16, life: 1, delay: 1, interval: .65, tick: 0, kind: 'fire-imp', sourceId: 1, singleBurst: true, attackRank: 'ordinary', status: undefined })
  bridge.tick(s, .99, hooks)
  expect(s.impactWaves).toHaveLength(0)
  bridge.tick(s, .01, hooks)
  expect(s.impactWaves).toHaveLength(1)
  expect(s.impactWaves[0]).toMatchObject({ x: 120, y: 40, size: 164, color: '#ff956f', life: .38 })
  bridge.tick(s, .05, hooks)
  expect(s.impactWaves).toHaveLength(1)
})


it.each([['berserker','ragebreaker'],['crystal-sentinel','astral-artillery']] as const)('restricts %s variant to explicit D2 spawning', (kind,variant) => {
  const s=game(), bridge=createFactionBridge({random:()=>.85})
  expect(bridge.spawn(s,kind,100,0,{variant})).toBeNull()
  s.difficulty=resolveRunConfig('standard','d2',true,['d0','d1','d2'])
  bridge.reset(s.difficulty.unscaledModifiers)
  expect(bridge.spawn(s,kind,100,0,{variant})).toMatchObject({variant})
  expect(bridge.spawnRandom(s,200,0)?.variant).toBeUndefined()
})


it('applies frost slow at 15% without stacking or surviving a reset',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>.4,lineOfSight:()=>true})
  const hero=s.hero!
  const strike=(status:'frost-slow'|'erosion'|'freeze')=>{
    hero.inv=0
    bridge.runtime.projectiles.push({x:hero.x,y:hero.y,vx:0,vy:0,radius:7,damage:1,life:1,sourceId:99,kind:'frost-wraith',status})
    bridge.tick(s,.01,hooks)
  }
  strike('frost-slow')
  expect(bridge.movementMultiplier).toBe(.85)
  expect(bridge.statuses['frost-slow']?.remaining).toBe(2)
  strike('erosion')
  expect(bridge.movementMultiplier).toBe(.85)
  strike('freeze')
  expect(bridge.movementMultiplier).toBe(.6)
  expect(bridge.statuses['frost-slow']).toBeUndefined()
  strike('frost-slow')
  expect(bridge.statuses['frost-slow']).toBeUndefined()
  bridge.reset()
  expect(bridge.movementMultiplier).toBe(1)
})


it('replaces eligible same-role actors only in explicit D2 screening, without consuming the gameplay RNG', () => {
  const s=game(), random=()=>{throw Error('explicit spawn must not consume random')}
  const bridge=createFactionBridge({random,candidateVariantShare:1})
  s.difficulty=resolveRunConfig('standard','d1',true,['d1','d2'])
  expect(bridge.spawn(s,'fire-imp',100,0)?.variant).toBeUndefined()
  s.difficulty=resolveRunConfig('standard','d2',true,['d1','d2'])
  bridge.reset(s.difficulty.unscaledModifiers)
  expect(bridge.spawn(s,'fire-imp',100,0)).toMatchObject({kind:'fire-imp',variant:'molten-bomber'})
  expect(bridge.spawn(s,'fire-imp',100,0,{affix:'armored'})?.variant).toBeUndefined()
  const baseline=createFactionBridge({random})
  expect(baseline.spawn(s,'fire-imp',100,0)?.variant).toBeUndefined()
})


it('emits variant warning and release once from simulation and freezes cues during pause',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>.4,lineOfSight:()=>true})
  s.difficulty=resolveRunConfig('standard','d2',true,['d2'])
  const actor=bridge.spawn(s,'crystal-sentinel',s.hero!.x+200,s.hero!.y,{variant:'astral-artillery'})!
  actor.speed=0
  const calls: unknown[][]=[]
  const cueHooks={...hooks,sfx:(...args: Parameters<GameHooks['sfx']>)=>{calls.push(args)}}
  bridge.tick(s,.01,cueHooks)
  expect(calls.filter(x=>x[0]==='es5-variant-warning')).toEqual([['es5-variant-warning',9]])
  s.mode='paused';bridge.tick(s,2,cueHooks);s.mode='play'
  expect(calls.filter(x=>x[0]==='es5-variant-release')).toHaveLength(0)
  bridge.tick(s,2,cueHooks)
  expect(calls.filter(x=>x[0]==='es5-variant-release')).toEqual([['es5-variant-release',9]])
})
it('emits Molten Bomber impact audio at the delayed explosion, not at arming',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>.4,lineOfSight:()=>true})
  s.difficulty=resolveRunConfig('standard','d2',true,['d2'])
  const actor=bridge.spawn(s,'fire-imp',s.hero!.x+100,s.hero!.y,{variant:'molten-bomber'})!
  actor.speed=0
  const calls: unknown[][]=[]
  const cueHooks={...hooks,sfx:(...args: Parameters<GameHooks['sfx']>)=>{calls.push(args)}}
  actor.state='windup';actor.timer=.01;actor.aimX=s.hero!.x;actor.aimY=s.hero!.y
  bridge.tick(s,.02,cueHooks)
  expect(calls.filter(x=>x[0]==='es5-variant-release')).toHaveLength(0)
  bridge.tick(s,.99,cueHooks)
  expect(calls.filter(x=>x[0]==='es5-variant-release')).toHaveLength(0)
  bridge.tick(s,.01,cueHooks)
  expect(calls.filter(x=>x[0]==='es5-variant-release')).toEqual([['es5-variant-release',6]])
})


it('plays exactly one dedicated death cue for the actual settled variant kill',()=>{
  const s=game(),bridge=createFactionBridge({random:()=>.4,lineOfSight:()=>true})
  s.difficulty=resolveRunConfig('standard','d2',true,['d2'])
  const actor=bridge.spawn(s,'fire-imp',150,0,{variant:'molten-bomber'})!
  const calls: unknown[][]=[]
  const cueHooks={...hooks,sfx:(...args: Parameters<GameHooks['sfx']>)=>{calls.push(args)}}
  bridge.hitFaction(s,actor,10000,0,0,cueHooks)
  bridge.hitFaction(s,actor,10000,0,0,cueHooks)
  expect(s.kill).toBe(1)
  expect(calls.filter(x=>x[0]==='es5-variant-death')).toEqual([['es5-variant-death',6]])
  expect(calls.filter(x=>x[0]==='kill')).toHaveLength(0)
})


it.each(ES5_VARIANT_IDS)('credits exactly one combat defeat to the evolved identity %s', variant => {
  const state = game()
  state.difficulty = resolveRunConfig('standard', 'd2', true, ['d2'])
  const bridge = createFactionBridge({ random: () => 0 })
  const { base } = FACTION_VARIANT_RULES[variant]
  const enemy = bridge.spawn(state, base, 150, 0, { variant })!
  expect(bridge.hitFaction(state, enemy, 100_000, -150, 0, hooks)).toBeGreaterThan(0)
  expect(bridge.hitFaction(state, enemy, 100_000, -150, 0, hooks)).toBe(0)
  expect(runMonsterKills({}, bridge.defeated, {}, bridge.defeatedVariants)).toEqual({ boss: 0, [base]: 0, [variant]: 1 })
})
