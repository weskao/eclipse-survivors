import { afterEach, describe, expect, it, vi } from 'vitest'
import { sceneBonus, spawnInterval, spawnMob, spawnOpeningWave, tickSpawning, selectPursuitPulseKind } from './spawn'
import { resolveMasteryRunConfig } from './content/difficulty/run-config'
import { ENEMY_DEFINITIONS } from './content/enemies/definitions'
import { LEGACY_MONSTER_IDS } from './monster-catalog'
import { createFactionBridge } from './content/enemies/integration'
import { summonBossMinions } from './bosses/phases'
import { MAX_MOBS } from './constants'
import { dist, seeded, setRandom } from './math'
import { createHero, createState } from './state'
import type { GameHooks, GameState } from './types'
import { nearbyObstacles, pointIsClear } from './world'

const spyHooks = () => ({ sfx: vi.fn(), message: vi.fn(), offerUpgrades: vi.fn(), end: vi.fn() }) satisfies GameHooks

function setup(): GameState {
  const s = createState()
  s.hero = createHero('knight')
  s.mode = 'play'
  s.W = 800
  s.H = 600
  return s
}

afterEach(() => setRandom())

describe('spawnMob', () => {
  it.each([
    [0.1, { type: 'slime', hp: 41, r: 18, speed: 80, dmg: 13 }],
    [0.5, { type: 'bat', hp: 36, r: 18, speed: 111, dmg: 13 }],
    [0.6, { type: 'goblin', hp: 64, r: 20, speed: 72, dmg: 13 }],
    [0.9, { type: 'golem', hp: 164, r: 30, speed: 50, dmg: 13 }],
  ])('random %s at level 1 spawns %o', (v, expected) => {
    setRandom(() => v)
    const s = setup()
    s.time = 22
    spawnMob(s)
    expect(s.mobs[0]).toMatchObject({ ...expected, max: expected.hp, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0 })
  })
  it('places mobs on a ring of max(200, min(W,H)*.38)+[15,65] around the hero', () => {
    setRandom(() => 0.5)
    const s = setup()
    s.hero!.x = 100
    spawnMob(s)
    const m = s.mobs[0]!
    expect(dist(m.x - 100, m.y)).toBeCloseTo(228 + 40)
  })
  it('spawns a boss with 2000 + lvl*120 hp', () => {
    setRandom(seeded(3))
    const s = setup()
    s.time = 44
    spawnMob(s, 'boss')
    expect(s.mobs[0]).toMatchObject({ type: 'boss', hp: 2240, max: 2240, r: 48, speed: 51, dmg: 32 })
  })
  it('respects MAX_MOBS', () => {
    setRandom(seeded(4))
    const s = setup()
    for (let i = 0; i < MAX_MOBS + 10; i++) spawnMob(s)
    expect(s.mobs).toHaveLength(130)
  })
})

describe('spawnInterval', () => {
  it('shrinks with time and scene bonus, floored at .18', () => {
    expect([0, 1, 2, 3].map(sceneBonus)).toEqual([0, 0.05, 0, 0.08])
    expect(spawnInterval(0, 0)).toBeCloseTo(0.75)
    expect(spawnInterval(100, 0)).toBeCloseTo(0.45)
    expect(spawnInterval(100, 1)).toBeCloseTo(0.4)
    expect(spawnInterval(100, 3)).toBeCloseTo(0.37)
    expect(spawnInterval(300, 0)).toBe(0.18)
  })
})

describe('tickSpawning', () => {
  it('spawns when the timer runs out and resets it', () => {
    setRandom(seeded(5))
    const s = setup()
    tickSpawning(s, 0.016, spyHooks())
    expect(s.mobs).toHaveLength(1)
    expect(s.spawnT).toBeCloseTo(0.75)
    tickSpawning(s, 0.016, spyHooks())
    expect(s.mobs).toHaveLength(1)
    expect(s.spawnT).toBeCloseTo(0.734)
  })
  it('spawns the boss once after 92s with sfx and warning', () => {
    setRandom(seeded(6))
    const s = setup()
    s.spawnT = 99
    s.time = 92
    const hooks = spyHooks()
    tickSpawning(s, 0.016, hooks)
    expect(s.bossSpawned).toBe(false)
    s.time = 92.01
    tickSpawning(s, 0.016, hooks)
    tickSpawning(s, 0.016, hooks)
    expect(s.mobs.filter((m) => m.type === 'boss')).toHaveLength(1)
    expect(hooks.sfx).toHaveBeenCalledTimes(1)
    expect(hooks.sfx).toHaveBeenCalledWith('boss')
    expect(hooks.message).toHaveBeenCalledWith('⚠ 魔王降臨！')
  })
})

describe('boss-cap regression', () => {
  it('still spawns the required boss when the ordinary mob cap is full', () => {
    const s = setup()
    s.spawnT = 999
    s.time = 93
    for (let i = 0; i < MAX_MOBS; i++) spawnMob(s)
    const hooks = spyHooks()
    tickSpawning(s, 0.016, hooks)
    expect(s.bossSpawned).toBe(true)
    expect(s.mobs.filter(m => m.type === 'boss')).toHaveLength(1)
    expect(hooks.message).toHaveBeenCalledWith('⚠ 魔王降臨！')
  })
})

describe('ES3 live encounter pacing', () => {
  it('intensifies ordinary assault spawns and eases the reward phase without changing the underlying spawn curve', () => {
    const s = setup()
    setRandom(seeded(12))
    s.time = 20
    tickSpawning(s, 0.016, spyHooks())
    expect(s.spawnT).toBeLessThan(spawnInterval(s.time, s.currentScene))
    s.time = 35; s.spawnT = 0
    tickSpawning(s, 0.016, spyHooks())
    expect(s.spawnT).toBeGreaterThan(spawnInterval(s.time, s.currentScene))
    s.time = 42; s.spawnT = 0
    const count = s.mobs.length
    tickSpawning(s, 0.016, spyHooks())
    expect(s.mobs).toHaveLength(count)
  })
})

describe('ES3 ordinary encounter composition reaches live spawning', () => {
  it('actually spawns lightweight swarm foes and later elite heavy foes instead of using random legacy composition', () => {
    const s = setup()
    s.runMode = 'endless'
    s.bossSpawned = true
    setRandom(() => 0.99)
    s.time = 20
    tickSpawning(s, 0.016, spyHooks())
    expect(s.mobs.length).toBeGreaterThan(0)
    expect(s.mobs.every(mob => mob.type === 'slime' || mob.type === 'bat')).toBe(true)
    s.mobs = []; s.spawnT = 0; s.time = 110
    tickSpawning(s, 0.016, spyHooks())
    expect(s.mobs.some(mob => mob.elite && mob.type === 'golem')).toBe(true)
  })
})

describe('ES3 single live ordinary spawn owner', () => {
  it('only schedules faction reinforcements from a spawn pulse, never during recovery or beyond the shared cap', () => {
    const s = setup(), bridge = createFactionBridge({ random: seeded(9) })
    setRandom(seeded(8))
    s.time = 8.1; s.spawnT = 1
    tickSpawning(s, .016, spyHooks(), undefined, 0, bridge)
    expect(bridge.runtime.enemies).toHaveLength(0)
    s.spawnT = 0
    tickSpawning(s, .016, spyHooks(), undefined, 0, bridge)
    expect(bridge.runtime.enemies).toHaveLength(1)
    s.time = 42; s.spawnT = 0
    tickSpawning(s, .016, spyHooks(), undefined, 1, bridge)
    expect(bridge.runtime.enemies).toHaveLength(1)
    s.time = 49; s.spawnT = 0
    while (s.mobs.length < MAX_MOBS - 1) spawnMob(s, undefined, 1)
    tickSpawning(s, .016, spyHooks(), undefined, 1, bridge)
    expect(s.mobs.length + bridge.runtime.enemies.length).toBe(MAX_MOBS)
  })
})

it('reserves the shared actor budget for boss summons including faction actors', () => {
  const s = setup(); spawnMob(s, 'boss')
  const boss = s.mobs[0]!
  summonBossMinions(s, boss, MAX_MOBS - 1)
  expect(s.mobs).toHaveLength(1)
})

it('drives all seven assault compositions and recovery through the production spawn pulse', () => {
  for (let cycle = 0; cycle < 7; cycle++) {
    const s = setup(); s.runMode = 'endless'; s.bossSpawned = true; s.time = cycle * 48 + 20
    setRandom(seeded(42 + cycle))
    for (let i = 0; i < 8; i++) { s.spawnT = 0; tickSpawning(s, .016, spyHooks()); s.time += .2 }
    const expected = [['slime','bat'],['goblin'],['golem','goblin'],['slime','warlock'],['golem'],['goblin'],['goblin','warlock']][cycle]!
    expect(s.mobs.length).toBeGreaterThan(0)
    expect(s.mobs.every(m => expected.includes(m.type))).toBe(true)
    if (cycle === 5) expect(s.mobs.every(m => m.rewardXpMultiplier === 1.5)).toBe(true)
  }
  const s = setup(); s.runMode = 'endless'; s.time = 42; s.spawnT = 0; tickSpawning(s,.016,spyHooks()); expect(s.mobs).toHaveLength(0)
})

it('uses seeded live encounter selection rather than always using seed zero',()=>{
  const s=setup(); s.runMode='endless'; s.directorSeed=4; s.time=20; s.bossSpawned=true
  setRandom(seeded(9)); tickSpawning(s,.016,spyHooks())
  expect(s.mobs.length).toBeGreaterThan(0)
  expect(s.mobs.every(m=>m.type==='golem')).toBe(true)
})
it('gives treasure-rush faction enemies the same advertised reward multiplier',()=>{
  const s=setup(), bridge=createFactionBridge({random:seeded(1)})
  s.runMode='endless';s.bossSpawned=true;s.time=5*48+20
  setRandom(seeded(8))
  tickSpawning(s,.016,spyHooks(),undefined,0,bridge)
  const e=bridge.runtime.enemies[0]!
  expect(e.rewardXpMultiplier).toBe(1.5)
  const before=s.stars.length
  bridge.hitFaction(s,e,10000,s.hero!.x,s.hero!.y,spyHooks())
  expect(s.stars.length).toBe(before+1)
  expect(s.stars.at(-1)!.value).toBeGreaterThan(0)
})

it('keeps opening legacy and faction actors clear of authored terrain without moving the hero', () => {
  const obstacle = nearbyObstacles(0, 0, 0, 1000)[0]!
  expect(obstacle).toBeDefined()
  // Force the original first legacy candidate directly into the obstacle.
  const legacy = setup(); legacy.hero!.x = obstacle.x - 243; legacy.hero!.y = obstacle.y
  setRandom(() => 0)
  spawnOpeningWave(legacy)
  expect(legacy.mobs).toHaveLength(12)
  expect(legacy.mobs.every(mob => pointIsClear(0, mob, mob.r))).toBe(true)
  expect(legacy.hero!.x).toBe(obstacle.x - 243)
  // The old cardinal faction placement independently hits the same obstacle.
  const faction = setup(); faction.hero!.x = obstacle.x - 320; faction.hero!.y = obstacle.y
  const bridge = createFactionBridge({ random: seeded(9) })
  setRandom(seeded(12))
  spawnOpeningWave(faction, bridge)
  expect(bridge.runtime.enemies).toHaveLength(4)
  expect(bridge.runtime.enemies.every(enemy => pointIsClear(0, enemy, enemy.radius))).toBe(true)
  expect(faction.hero!.x).toBe(obstacle.x - 320)
})

it('makes all fifteen non-boss catalog identities reachable through ordinary production spawn pulses', () => {
  const legacy = new Set<string>(), factions = new Set<string>()
  for (const seed of [0, 1, 4]) {
    const s = setup(), bridge = createFactionBridge({ random: seeded(seed + 42) })
    s.runMode = 'endless'; s.directorSeed = seed; s.bossSpawned = true
    setRandom(seeded(seed + 9))
    spawnOpeningWave(s, bridge)
    for (let time = 1; time <= 480; time++) {
      for (const mob of s.mobs) legacy.add(mob.type)
      for (const enemy of bridge.runtime.enemies) factions.add(enemy.kind)
      // Simulate cleared waves, not a fabricated spawn: the real scheduler
      // still decides the kind, timing, composition and safe placement.
      s.mobs = []; bridge.runtime.enemies.length = 0
      s.time = time; s.spawnT = 0
      tickSpawning(s, .016, spyHooks(), undefined, 0, bridge)
    }
  }
  expect([...legacy].sort()).toEqual(LEGACY_MONSTER_IDS.filter(id => id !== 'boss').sort())
  expect([...factions].sort()).toEqual(Object.keys(ENEMY_DEFINITIONS).sort())
})

it('spawns the exact accepted objective actor and delays aggression', () => {
  const s = setup()
  const point = Array.from({ length: 16 }, (_, i) => ({ x: 400 + i * 50, y: 300 })).find(p => pointIsClear(s.currentScene, p, 32))!
  expect(point).toBeDefined()
  const actor = spawnMob(s, undefined, 0, { type: 'slime', elite: false, point, objectiveWave: true, telegraphSeconds: 1.2 })
  expect(actor).toBe(s.mobs[0])
  expect(actor).toMatchObject({ ...point, objectiveWave: true, ai: { state: 'recover', timer: 1.2 } })
})
it('Chaos Arena leaves subsequent waves to its objective scheduler', () => {
  const s = setup(); s.runMode = 'chaos-arena'; s.time = 15
  tickSpawning(s, .016, spyHooks())
  expect(s.mobs).toHaveLength(0)
})

describe('A04 Blood Moon Horde candidate', () => {
  function run(oath: boolean, time = 20, seed = 0) {
    const s=setup()
    s.runMode='endless'; s.directorSeed=seed; s.bossSpawned=true; s.time=time; s.spawnT=0
    s.difficulty=resolveMasteryRunConfig('endless','d3',['d3'],oath?['blood-moon-horde']:[])
    const bridge=createFactionBridge({random:seeded(8)})
    setRandom(seeded(12))
    tickSpawning(s,.016,spyHooks(),undefined,0,bridge)
    return {s,bridge}
  }
  it('replaces a scheduled swarm pulse for both actor owners, keeping cadence and population',()=>{
    const a=run(false), b=run(true)
    expect(a.s.mobs.length).toBeGreaterThan(0)
    expect(b.s.mobs).toHaveLength(a.s.mobs.length)
    expect(b.s.spawnT).toBe(a.s.spawnT)
    expect(a.s.mobs.every(m=>!m.elite&&['slime','bat'].includes(m.type))).toBe(true)
    expect(b.s.mobs.every(m=>m.elite&&['golem','goblin'].includes(m.type))).toBe(true)
    expect(a.bridge.runtime.enemies).toHaveLength(1)
    expect(b.bridge.runtime.enemies).toHaveLength(1)
    expect(['shield-guardian','berserker']).toContain(b.bridge.runtime.enemies[0]!.kind)
  })
  it('does not replace other encounters or recovery',()=>{
    const a=run(false,20,2),b=run(true,20,2)
    expect(b.s.mobs).toEqual(a.s.mobs)
    expect(run(true,42).s.mobs).toHaveLength(0)
  })
  it('only awards candidate points for compatible modes, and rejects duplicates',()=>{
    const a=resolveMasteryRunConfig('standard','d3',['d3'],[])
    const b=resolveMasteryRunConfig('standard','d3',['d3'],['blood-moon-horde'])
    expect(b.bloodMoonHorde).toBe(true)
    expect(b.modifiers).toEqual(a.modifiers)
    expect(b.eligibleRewardBonus).toBeCloseTo(.21)
    for(const mode of ['boss-rush','chaos-arena'] as const)
      expect(()=>resolveMasteryRunConfig(mode,'d3',['d3'],['blood-moon-horde'])).toThrow()
    expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['blood-moon-horde','blood-moon-horde'])).toThrow()
  })
})

describe('A08 Eternal Hunter candidate', () => {
  it('replaces exactly one eligible slot in ten and preserves rosters already at or above the cap',()=>{
    const kinds=['shadow-assassin','phantom']
    const count=(xs:readonly string[])=>xs.filter(x=>kinds.includes(x)).length
    const plan=(roster:Parameters<typeof selectPursuitPulseKind>[0], enabled:boolean, start=0)=>Array.from({length:10},(_,i)=>selectPursuitPulseKind(roster,start+i,enabled))
    const ranged=['dark-archer','frost-wraith'] as const
    expect(count(plan(ranged,false))).toBe(0)
    expect(count(plan(ranged,true))).toBe(1)
    expect(plan(ranged,true).filter((kind,i)=>kind!==plan(ranged,false)[i])).toHaveLength(1)
    const mixed=Object.keys(ENEMY_DEFINITIONS) as (keyof typeof ENEMY_DEFINITIONS)[]
    expect(count(plan(mixed,false))).toBe(2)
    expect(count(plan(mixed,true))).toBe(3)
    expect(count(plan(mixed,true,10))).toBe(3)
    for(const roster of [['phantom','dark-archer'],['phantom','shadow-assassin'],['fire-imp','frost-wraith','dark-archer']] as const)
      expect(plan(roster,true)).toEqual(plan(roster,false))
  })
  it('uses the real faction pulse without changing cadence, ordinary mobs or population',()=>{
    function run(enabled:boolean,sequence:number) {
      const s=setup();s.runMode='endless';s.bossSpawned=true;s.time=3*48+20;s.spawnT=0;s.factionSpawnSequence=sequence
      s.difficulty=resolveMasteryRunConfig('endless','d3',['d3'],enabled?['eternal-hunter']:[])
      const bridge=createFactionBridge({random:seeded(8)})
      setRandom(seeded(12))
      tickSpawning(s,.016,spyHooks(),undefined,0,bridge)
      expect(bridge.runtime.enemies).toHaveLength(1)
      return {kind:bridge.runtime.enemies[0]!.kind,mobs:s.mobs,timer:s.spawnT}
    }
    let added=0
    for(let sequence=0;sequence<10;sequence++){
      const a=run(false,sequence),b=run(true,sequence)
      expect(b.mobs).toEqual(a.mobs)
      expect(b.timer).toBe(a.timer)
      if(a.kind!==b.kind){expect(b.kind).toBe('shadow-assassin');added++}
    }
    expect(added).toBe(1)
  })
})
