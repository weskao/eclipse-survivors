import { describe, expect, it } from 'vitest'
import { createContentRegistry } from '../registry'
import { ENEMY_FACTIONS_PACK } from '../packs/enemies'
import { ENEMY_DEFINITIONS } from './definitions'
import { BALANCE } from '../../config'
import {
  createFactionRuntime, spawnFactionEnemy, tickFactionEnemies,
  damageFactionEnemy, cleanupFactionEnemies, factionWindupSeconds,
  type FactionArena, type FactionRuntime,
} from './runtime'

function arena(runtime: FactionRuntime, hero = { x: 0, y: 0 }): FactionArena {
  return { runtime, hero, width: 960, height: 640, onHeroDamage: () => true }
}
function advance(a: FactionArena, frames = 50): void {
  for (let i = 0; i < frames; i++) tickFactionEnemies(a, 0.05)
}

describe('enemy factions metadata and isolated registration', () => {
  it('registers ten globally unique namespaced enemies without touching the shared pack manifest', () => {
    const registry = createContentRegistry([ENEMY_FACTIONS_PACK])
    expect(registry.packs).toHaveLength(1)
    expect(ENEMY_FACTIONS_PACK.enemies).toHaveLength(10)
    expect(new Set(ENEMY_FACTIONS_PACK.enemies!.map(e => e.id)).size).toBe(10)
    expect(ENEMY_FACTIONS_PACK.enemies!.every(e => e.id.startsWith('factions:'))).toBe(true)
  })
  it('supplies art, audio and telegraph cues for every faction enemy', () => {
    for (const def of Object.values(ENEMY_DEFINITIONS)) {
      expect(def.spriteKey.length).toBeGreaterThan(0)
      expect(def.attackCue.length).toBeGreaterThan(0)
      expect(def.deathCue.length).toBeGreaterThan(0)
      expect(def.telegraphColor).toMatch(/^#/)
    }
  })
})

describe('deterministic actor state machines', () => {
  it('shadow assassin flanks before a telegraphed ambush', () => {
    const r = createFactionRuntime()
    const e = spawnFactionEnemy(r, 'shadow-assassin', 160, 0)!
    const a = arena(r)
    advance(a, 4)
    expect(Math.abs(e.y)).toBeGreaterThan(0)
    expect(['windup', 'attack', 'recover']).toContain(e.state)
  })
  it('necromancer respects living, lifetime and global summon caps', () => {
    const r = createFactionRuntime()
    const e = spawnFactionEnemy(r, 'necromancer', 130, 0)!
    advance(arena(r), 1000)
    expect(e.summonsMade).toBeLessThanOrEqual(8)
    expect(r.enemies.filter(m => m.summonedBy === e.id && m.hp > 0).length).toBeLessThanOrEqual(4)
    expect(r.enemies.length).toBeLessThanOrEqual(130)
  })
  it('dark archer needs line of sight to fire, then launches a ranged projectile', () => {
    const r = createFactionRuntime()
    const e = spawnFactionEnemy(r, 'dark-archer', 230, 0)!
    e.speed = 0
    const a = { ...arena(r), lineOfSight: () => false }
    advance(a, 90)
    expect(r.projectiles).toHaveLength(0)
    a.lineOfSight = () => true
    advance(a, 25)
    expect(r.projectiles.length).toBeGreaterThan(0)
  })
  it('plague carrier creates finite poison zones with bounded damage ticks', () => {
    const r = createFactionRuntime()
    spawnFactionEnemy(r, 'plague-carrier', 90, 0)
    const statuses: string[] = []
    const a = { ...arena(r), onHeroDamage: (_: number, effect: { status?: string }) => {
      statuses.push(effect.status ?? ''); return true
    } }
    advance(a, 40)
    expect(statuses).toContain('poison')
    expect(r.zones.length).toBeLessThanOrEqual(64)
    advance(a, 80)
    expect(r.zones.length).toBeLessThanOrEqual(64)
  })
  it('shield guardian reduces only frontal damage, never all damage', () => {
    const r = createFactionRuntime()
    const e = spawnFactionEnemy(r, 'shield-guardian', 90, 0)!
    tickFactionEnemies(arena(r), 0.05)
    const front = damageFactionEnemy(r, e, 100, 0, 0)
    const back = damageFactionEnemy(r, e, 100, 180, 0)
    expect(front).toBeGreaterThan(0)
    expect(front).toBeLessThan(back)
  })
  it('phantom phasing is temporary and cannot make the enemy permanently invulnerable', () => {
    const r = createFactionRuntime()
    const e = spawnFactionEnemy(r, 'phantom', 115, 0)!
    tickFactionEnemies(arena(r), 0.05)
    expect(e.state).toBe('phase')
    expect(damageFactionEnemy(r, e, 40, 0, 0)).toBe(0)
    advance(arena(r), 20)
    expect(e.state).not.toBe('phase')
    expect(damageFactionEnemy(r, e, 40, 0, 0)).toBeGreaterThan(0)
  })
  it('fire imp explosion arms visibly before inflicting damage', () => {
    const r = createFactionRuntime()
    spawnFactionEnemy(r, 'fire-imp', 120, 0)
    let damage = 0
    const a = { ...arena(r), onHeroDamage: () => { damage++; return true } }
    advance(a, 12)
    expect(damage).toBe(0)
    advance(a, 50)
    expect(damage).toBeGreaterThan(0)
  })
  it('frost wraith projectiles report freeze rather than poison', () => {
    const r = createFactionRuntime()
    spawnFactionEnemy(r, 'frost-wraith', 180, 0)
    const statuses: string[] = []
    const a = { ...arena(r), onHeroDamage: (_: number, effect: { status?: string }) => {
      statuses.push(effect.status ?? ''); return true
    } }
    advance(a, 70)
    expect(statuses).toContain('freeze')
  })
  it('injured berserkers gain movement speed', () => {
    const r1 = createFactionRuntime(), r2 = createFactionRuntime()
    const calm = spawnFactionEnemy(r1, 'berserker', 310, 0)!
    const rage = spawnFactionEnemy(r2, 'berserker', 310, 0)!
    calm.hp = calm.max
    rage.hp = rage.max * 0.3
    tickFactionEnemies(arena(r1), 0.05)
    tickFactionEnemies(arena(r2), 0.05)
    expect(rage.x).toBeLessThan(calm.x)
  })
  it('crystal sentinel commits to a telegraphed line instead of tracking hero after aim lock', () => {
    const r = createFactionRuntime()
    spawnFactionEnemy(r, 'crystal-sentinel', 250, 0)
    let damage = 0
    const hero = { x: 0, y: 0 }
    const a = { ...arena(r, hero), onHeroDamage: () => { damage++; return true } }
    advance(a, 2)
    hero.y = 220
    advance(a, 40)
    expect(damage).toBe(0)
  })
  it('narrow viewports suppress attacks from enemies beyond the horizontal edge', () => {
    const r = createFactionRuntime()
    const e = spawnFactionEnemy(r, 'dark-archer', 275, 0)!
    e.speed = 0
    advance({ ...arena(r), width: 360, height: 640 }, 60)
    expect(r.projectiles).toHaveLength(0)
    expect(e.state).toBe('approach')
  })
  it('skips costly line-of-sight checks when an enemy is beyond its attack range', () => {
    const r = createFactionRuntime()
    const e = spawnFactionEnemy(r, 'dark-archer', 400, 0)!
    e.speed = 0
    let raycasts = 0
    tickFactionEnemies({
      ...arena(r), lineOfSight: () => { raycasts++; return true },
    }, 0.05)
    expect(raycasts).toBe(0)
  })
  it('projectiles cannot damage the hero through obstacles after leaving the archer', () => {
    const r = createFactionRuntime()
    r.projectiles.push({
      x: 65, y: 0, vx: -200, vy: 0, radius: 7,
      damage: 12, life: 1.2, sourceId: 31, kind: 'dark-archer', status: undefined,
    })
    let taken = 0
    tickFactionEnemies({
      ...arena(r), lineOfSight: () => false,
      onHeroDamage: () => { taken++; return true },
    }, 0.5)
    expect(taken).toBe(0)
  })

  it.each([
    { kind: 'plague-carrier' as const, delay: .25, life: 2.7, status: 'poison' },
    { kind: 'fire-imp' as const, delay: .3, life: .95, status: 'burn' },
  ])('preserves the full $kind zone warning when released in a long tick', ({ kind, delay, life, status }) => {
    const r = createFactionRuntime()
    const enemy = spawnFactionEnemy(r, kind, 90, 0)!
    enemy.state = 'windup'; enemy.timer = .01; enemy.aimX = 0; enemy.aimY = 0
    r.zones.push({ x: 0, y: 0, radius: 75, damage: 10, life: .1, delay: 0,
      interval: .65, tick: 0, status: 'burn', sourceId: 999, kind: 'fire-imp' })
    const hits: string[] = []
    const a = { ...arena(r), onHeroDamage: (_: number, hit: { status?: string }) => {
      hits.push(hit.status ?? ''); return true
    } }
    tickFactionEnemies(a, .4)
    expect(hits).toEqual([])
    expect(r.zones).toHaveLength(1)
    expect(r.zones[0]).toMatchObject({ delay, life, sourceId: enemy.id })
    tickFactionEnemies(a, .2)
    expect(hits).toEqual([])
    tickFactionEnemies(a, .2)
    expect(hits).toEqual([status])
  })

  it('delayed hazards do not damage through a wall', () => {
    const r = createFactionRuntime()
    r.zones.push({
      x: 0, y: 0, radius: 80, damage: 9, life: 1,
      delay: 0.1, interval: 0.6, tick: 0,
      status: 'poison', sourceId: 11, kind: 'plague-carrier',
    })
    let taken = 0
    tickFactionEnemies({
      ...arena(r), lineOfSight: () => false,
      onHeroDamage: () => { taken++; return true },
    }, 0.25)
    expect(taken).toBe(0)
  })
  it('ranged units cannot attack when outside a visible encounter or through blocked sight', () => {
    const r = createFactionRuntime()
    const e = spawnFactionEnemy(r, 'crystal-sentinel', 700, 0)!
    e.speed = 0
    const a = { ...arena(r), width: 360, height: 640 }
    advance(a, 100)
    expect(r.projectiles).toHaveLength(0)
    expect(e.state).toBe('approach')
  })
})

describe('elite affixes, rewards and high-density safety', () => {
  it('armored absorbs a portion; swift moves faster; all six affixes can spawn', () => {
    const r = createFactionRuntime()
    const base = spawnFactionEnemy(r, 'berserker', 400, 0)!
    const armored = spawnFactionEnemy(r, 'berserker', 400, 0, { affix: 'armored' })!
    const swift = spawnFactionEnemy(r, 'berserker', 400, 0, { affix: 'swift' })!
    expect(damageFactionEnemy(r, armored, 40, 0, 0)).toBeLessThan(damageFactionEnemy(r, base, 40, 0, 0))
    tickFactionEnemies(arena(r), 0.05)
    expect(swift.x).toBeLessThan(base.x)
    for (const affix of ['explosive', 'vampiric', 'frozen', 'arcane'] as const)
      expect(spawnFactionEnemy(r, 'dark-archer', 200, 0, { affix })?.affix).toBe(affix)
  })
  it('vampiric heals only on a confirmed damaging attack and never over max HP', () => {
    const r = createFactionRuntime()
    const e = spawnFactionEnemy(r, 'berserker', 45, 0, { affix: 'vampiric' })!
    e.hp = e.max - 10
    const a = { ...arena(r), onHeroDamage: () => false }
    advance(a, 30)
    expect(e.hp).toBe(e.max - 10)
    a.onHeroDamage = () => true
    advance(a, 70)
    expect(e.hp).toBeGreaterThan(e.max - 10)
    expect(e.hp).toBeLessThanOrEqual(e.max)
  })
  it('explosive death leaves an armed hazard, frozen death applies chill, arcane emits extra projectiles', () => {
    const r = createFactionRuntime()
    const ex = spawnFactionEnemy(r, 'fire-imp', 50, 0, { affix: 'explosive' })!
    damageFactionEnemy(r, ex, ex.max + 1, 0, 0)
    expect(r.zones.some(z => z.status === 'burn' && z.delay > 0)).toBe(true)
    const ice = spawnFactionEnemy(r, 'frost-wraith', 60, 0, { affix: 'frozen' })!
    damageFactionEnemy(r, ice, ice.max + 1, 0, 0)
    expect(r.zones.some(z => z.status === 'freeze')).toBe(true)
    const arc = spawnFactionEnemy(r, 'dark-archer', 160, 0, { affix: 'arcane' })!
    arc.speed = 0
    advance(arena(r), 20)
    expect(r.projectiles.filter(p => p.sourceId === arc.id).length).toBeGreaterThanOrEqual(2)
  })
  it('a dying enemy delivers reward exactly once and cleanup removes dead actors', () => {
    const r = createFactionRuntime()
    const e = spawnFactionEnemy(r, 'shadow-assassin', 40, 0)!
    const rewards: number[] = []
    const onReward = (reward: { xp: number }) => rewards.push(reward.xp)
    expect(damageFactionEnemy(r, e, e.max + 5, 0, 0, onReward)).toBeGreaterThan(0)
    expect(damageFactionEnemy(r, e, 15, 0, 0, onReward)).toBe(0)
    expect(rewards).toHaveLength(1)
    expect(rewards[0]).toBeGreaterThan(0)
    cleanupFactionEnemies(r)
    expect(r.enemies).toHaveLength(0)
  })
  it('respects the shared legacy plus faction crowd budget at the boundary', () => {
    const r = createFactionRuntime()
    r.legacyMobCount = 125
    for (let i = 0; i < 20; i++) spawnFactionEnemy(r, 'phantom', 100, i * 2)
    expect(r.enemies).toHaveLength(5)
    expect(spawnFactionEnemy(r, 'phantom', 100, 100)).toBeNull()
  })
  it('rejects invalid time deltas without moving enemies or producing attacks', () => {
    const r = createFactionRuntime()
    spawnFactionEnemy(r, 'crystal-sentinel', 180, 0)
    const before = JSON.stringify(r)
    tickFactionEnemies(arena(r), Number.NaN)
    tickFactionEnemies(arena(r), -1)
    expect(JSON.stringify(r)).toBe(before)
  })
  it('caps dense scenes, projectiles and zones without per-frame global pathfinding', () => {
    const r = createFactionRuntime()
    for (let i = 0; i < 180; i++) spawnFactionEnemy(r, 'fire-imp', 90 + i % 7, i % 9)
    expect(r.enemies).toHaveLength(130)
    advance(arena(r), 220)
    expect(r.enemies.length).toBeLessThanOrEqual(130)
    expect(r.projectiles.length).toBeLessThanOrEqual(100)
    expect(r.zones.length).toBeLessThanOrEqual(64)
  })
  it('seedless identical input sequences produce identical state and damage events', () => {
    const scenario = () => {
      const r = createFactionRuntime()
      for (const kind of Object.keys(ENEMY_DEFINITIONS) as (keyof typeof ENEMY_DEFINITIONS)[])
        spawnFactionEnemy(r, kind, 180, 0)
      const events: string[] = []
      const a = { ...arena(r), onHeroDamage: (damage: number, fx: { status?: string }) => {
        events.push(damage + ':' + (fx.status ?? '')); return true
      } }
      advance(a, 140)
      return { runtime: r, events }
    }
    expect(scenario()).toEqual(scenario())
  })
})

it('preserves faction corpse identity and uses a longer elite dissolve without counting it as a live actor', () => {
  const r = createFactionRuntime()
  const normal = spawnFactionEnemy(r, 'fire-imp', 100, 0)!
  const elite = spawnFactionEnemy(r, 'fire-imp', 130, 0, {affix:'armored'})!
  damageFactionEnemy(r, normal, 1e6, 0, 0)
  damageFactionEnemy(r, elite, 1e6, 0, 0)
  expect(elite.deathVisual!).toBeGreaterThan(normal.deathVisual!)
  cleanupFactionEnemies(r)
  expect(r.enemies).toHaveLength(0)
  expect(r.fallen).toEqual([normal,elite])
  tickFactionEnemies(arena(r), .31)
  expect(r.fallen).toEqual([elite])
})


describe('EL05 periodic Swift isolated candidate',()=>{
  it('boosts approach speed for only the active interval and preserves the full authored tell',()=>{
    const r=createFactionRuntime(),e=spawnFactionEnemy(r,'plague-carrier',1000,0,{affix:'swift',periodicSwift:true})!
    const a=arena(r),rule=BALANCE.enemies.swiftCandidate
    e.speed=100
    tickFactionEnemies(a,.05)
    expect(e.x).toBeCloseTo(995)
    e.speed=0
    advance(a,Math.round((rule.periodSeconds-rule.activeSeconds)/.05)-1)
    e.speed=100
    const before=e.x
    tickFactionEnemies(a,.05)
    expect(before-e.x).toBeCloseTo(5*rule.speedMultiplier)
    e.speed=0
    advance(a,Math.round(rule.activeSeconds/.05)-1)
    expect(e.swiftPhase).toBe(0)
    e.speed=100
    const after=e.x
    tickFactionEnemies(a,.05)
    expect(after-e.x).toBeCloseTo(5)
    e.x=100;e.speed=0
    tickFactionEnemies(a,.05)
    expect(e.state).toBe('windup')
    expect(e.timer).toBe(ENEMY_DEFINITIONS[e.kind].windup)
    expect(factionWindupSeconds(e)).toBe(e.timer)
  })
  it('preserves legacy Swift movement and tell, and ignores candidate flag for non-swift actors',()=>{
    const r=createFactionRuntime(),legacy=spawnFactionEnemy(r,'plague-carrier',1000,0,{affix:'swift'})!
    legacy.speed=100
    tickFactionEnemies(arena(r),.05)
    expect(legacy.x).toBeCloseTo(992.75)
    expect(factionWindupSeconds(legacy)).toBeCloseTo(ENEMY_DEFINITIONS[legacy.kind].windup*.8)
    expect(legacy.swiftPhase).toBeUndefined()
    expect(spawnFactionEnemy(r,'plague-carrier',1000,0,{affix:'armored',periodicSwift:true})!.swiftPhase).toBeUndefined()
  })
})

describe('EL08 isolated Revenge death burst', () => {
  it('creates one warning and lands exactly one elite hit at the fixed-step boundary', () => {
    const r=createFactionRuntime(), e=spawnFactionEnemy(r,'berserker',0,0,{affix:'revenge'})!
    const hits: unknown[]=[], rewards: unknown[]=[]
    const a={...arena(r),onHeroDamage:(damage:number,hit:unknown)=>{hits.push({damage,hit});return true}}
    damageFactionEnemy(r,e,e.max,0,0,reward=>rewards.push(reward))
    damageFactionEnemy(r,e,e.max,0,0,reward=>rewards.push(reward))
    expect(rewards).toHaveLength(1)
    expect(r.zones).toHaveLength(1)
    expect(r.zones[0]).toMatchObject({delay:1,life:1,radius:75,singleBurst:true})
    for(let i=0;i<59;i++) tickFactionEnemies(a,1/60)
    expect(hits).toHaveLength(0)
    tickFactionEnemies(a,1/60)
    expect(hits).toEqual([{damage:e.damage,hit:{kind:e.kind,sourceId:e.id,attackRank:'elite'}}])
    expect(r.zones).toHaveLength(0)
    tickFactionEnemies(a,2)
    expect(hits).toHaveLength(1)
  })
  it('consumes a large-frame burst on range or wall miss and never hits nearby enemy actors', () => {
    for(const [hero,clear,want] of [[{x:0,y:0},true,1],[{x:91,y:0},true,0],[{x:0,y:0},false,0]] as const) {
      const r=createFactionRuntime(),e=spawnFactionEnemy(r,'berserker',0,0,{affix:'revenge'})!
      const other=spawnFactionEnemy(r,'crystal-sentinel',10,0,{affix:'revenge'})!
      other.state='recover';other.timer=10
      const hp=other.hp
      let hits=0
      const a={...arena(r,hero),lineOfSight:()=>clear,onHeroDamage:()=>{hits++;return true}}
      damageFactionEnemy(r,e,e.max,0,0)
      tickFactionEnemies(a,2)
      expect(hits).toBe(want)
      expect(other.hp).toBe(hp)
      expect(r.zones).toHaveLength(0)
    }
  })
  it('preserves legacy explosive behavior and the shared zone cap', () => {
    const r=createFactionRuntime(), ex=spawnFactionEnemy(r,'fire-imp',0,0,{affix:'explosive'})!
    damageFactionEnemy(r,ex,ex.max,0,0)
    expect(r.zones[0]).toMatchObject({delay:.45,status:'burn'})
    expect(r.zones[0]!.singleBurst).toBeUndefined()
    const full=createFactionRuntime()
    let rewards=0
    for(let i=0;i<65;i++) {
      const e=spawnFactionEnemy(full,'berserker',0,0,{affix:'revenge'})!
      damageFactionEnemy(full,e,e.max,0,0,()=>{rewards++})
    }
    expect(full.zones).toHaveLength(64)
    expect(rewards).toBe(65)
    const ordinary=createFactionRuntime(),e=spawnFactionEnemy(ordinary,'berserker',0,0)!
    damageFactionEnemy(ordinary,e,e.max,0,0)
    expect(ordinary.zones).toHaveLength(0)
    expect(spawnFactionEnemy(ordinary,'fire-imp',0,0,{affix:'revenge'})).toBeNull()
  })
})

describe('EL06 isolated Erosion projectile',()=>{
  it('keeps the archer tell and ordinary arrow geometry, applying the status only to the candidate',()=>{
    for(const affix of [undefined,'erosion'] as const) {
      const r=createFactionRuntime(),e=spawnFactionEnemy(r,'dark-archer',300,0,{affix})!
      const hits: unknown[]=[]
      const a={...arena(r),onHeroDamage:(damage:number,info:unknown)=>{hits.push({damage,info});return true}}
      e.speed=0
      tickFactionEnemies(a,.01)
      expect(e.state).toBe('windup')
      expect(e.timer).toBe(ENEMY_DEFINITIONS['dark-archer'].windup)
      tickFactionEnemies(a,e.timer)
      expect(r.projectiles).toHaveLength(1)
      expect(r.projectiles[0]).toMatchObject({radius:7,damage:e.damage,status:affix})
      expect(Math.hypot(r.projectiles[0]!.vx,r.projectiles[0]!.vy)).toBeCloseTo(215)
      expect(hits).toHaveLength(0)
      tickFactionEnemies(a,.9)
      expect(hits).toHaveLength(1)
      expect(hits[0]).toMatchObject({damage:e.damage,info:affix?{status:'erosion',duration:2}: {kind:'dark-archer'}})
    }
    expect(spawnFactionEnemy(createFactionRuntime(),'frost-wraith',0,0,{affix:'erosion'})).toBeNull()
  })
})

describe('EL07 isolated Quake candidate',()=>{
  it('warns for a full second before one radial hit and keeps the ordinary radius',()=>{
    for(const [affix,distance,expected] of [['quake',80,1],['quake',91,0],[undefined,80,0]] as const){
      const r=createFactionRuntime(),e=spawnFactionEnemy(r,'berserker',0,0,{affix})!
      e.speed=0
      const hero={x:50,y:0};let hits=0
      const a={...arena(r,hero),onHeroDamage:(damage:number,hit:{attackRank?:string})=>{
        expect(damage).toBe(e.damage);expect(hit.attackRank).toBe(affix?'elite':'ordinary');hits++;return true
      }}
      tickFactionEnemies(a,.01)
      expect(e.state).toBe('windup')
      expect(e.timer).toBe(affix==='quake'?1:.55)
      hero.x=distance
      if(affix==='quake'){
        for(let i=0;i<59;i++)tickFactionEnemies(a,1/60)
        expect(hits).toBe(0)
        tickFactionEnemies(a,1/60)
      }else tickFactionEnemies(a,.55)
      expect(hits).toBe(expected)
      expect(e.state).toBe('recover')
      tickFactionEnemies(a,.2)
      expect(hits).toBe(expected)
    }
  })
  it('cancels a wall-hidden quake and rejects incompatible actor kinds',()=>{
    const r=createFactionRuntime(),e=spawnFactionEnemy(r,'berserker',0,0,{affix:'quake'})!
    e.state='windup';e.timer=1
    let hits=0
    tickFactionEnemies({...arena(r),lineOfSight:()=>false,onHeroDamage:()=>{hits++;return true}},1)
    expect(hits).toBe(0)
    expect(e.state).toBe('recover')
    expect(spawnFactionEnemy(r,'phantom',0,0,{affix:'quake'})).toBeNull()
  })
})

describe('Faction projectile final lifetime collision', () => {
  it.each([.1,.2])('resolves the final swept segment exactly once at dt %s', dt => {
    const r=createFactionRuntime(),hits: unknown[]=[]
    const a={...arena(r,{x:50,y:0}),onHeroDamage:(damage:number,hit:unknown)=>{hits.push({damage,hit});return true}}
    r.projectiles.push({x:0,y:0,vx:500,vy:0,life:.1,radius:7,damage:12,kind:'dark-archer',sourceId:99,attackRank:'elite',status:'erosion'})
    tickFactionEnemies(a,dt)
    expect(hits).toEqual([{damage:12,hit:{kind:'dark-archer',sourceId:99,attackRank:'elite',angle:0,status:'erosion',duration:2}}])
    expect(r.projectiles).toHaveLength(0)
    tickFactionEnemies(a,dt)
    expect(hits).toHaveLength(1)
  })
  it('rejects expired projectiles, targets beyond the last segment and wall-blocked hits',()=>{
    for(const [life,x,visible] of [[0,0,true],[.1,100,true],[.1,50,false]] as const){
      const r=createFactionRuntime();let hits=0
      const a={...arena(r,{x,y:0}),lineOfSight:()=>visible,onHeroDamage:()=>{hits++;return true}}
      r.projectiles.push({x:0,y:0,vx:500,vy:0,life,radius:7,damage:12,kind:'dark-archer',sourceId:99,status:undefined})
      tickFactionEnemies(a,.2)
      expect(hits).toBe(0);expect(r.projectiles).toHaveLength(0)
    }
  })
})


describe('E07 isolated Molten Bomber', () => {
  it('has distinct candidate stats and rejects incompatible base or affix combinations', () => {
    const r = createFactionRuntime()
    const variant = spawnFactionEnemy(r, 'fire-imp', 100, 0, { variant: 'molten-bomber' })!
    expect(variant).toMatchObject({ variant: 'molten-bomber', hp: 52, max: 52, damage: 16, speed: ENEMY_DEFINITIONS['fire-imp'].speed })
    expect(spawnFactionEnemy(r, 'phantom', 100, 0, { variant: 'molten-bomber' })).toBeNull()
    expect(spawnFactionEnemy(r, 'fire-imp', 100, 0, { variant: 'molten-bomber', affix: 'explosive' })).toBeNull()
    expect(spawnFactionEnemy(r, 'fire-imp', 100, 0, { variant: 'molten-bomber', summonedBy: 99 })).toBeNull()
    expect(spawnFactionEnemy(r, 'fire-imp', 100, 0)).toMatchObject({ hp: 44, damage: 14 })
  })
  it.each([[0, true, 1], [98, true, 0], [0, false, 0]] as const)('locks a full one-second warning and consumes one burst at distance %s, clear %s', (distance, clear, count) => {
    const r = createFactionRuntime()
    const actor = spawnFactionEnemy(r, 'fire-imp', 100, 0, { variant: 'molten-bomber' })!
    const hero = { x: 0, y: 0 }
    const hits: unknown[] = []
    const a = { ...arena(r, hero), lineOfSight: () => true, onHeroDamage: (damage: number, hit: unknown) => { hits.push({ damage, hit }); return true } }
    actor.state = 'windup'; actor.timer = .01; actor.aimX = 0; actor.aimY = 0
    tickFactionEnemies(a, .4)
    expect(r.zones).toHaveLength(1)
    expect(r.zones[0]).toMatchObject({ x: 0, y: 0, delay: 1, life: 1, radius: 82, singleBurst: true, attackRank: 'ordinary' })
    expect(hits).toHaveLength(0)
    hero.x = distance
    a.lineOfSight = () => clear
    for (let i = 0; i < 59; i++) tickFactionEnemies(a, 1 / 60)
    expect(hits).toHaveLength(0)
    tickFactionEnemies(a, 1 / 60)
    expect(hits).toHaveLength(count)
    if (count) expect(hits[0]).toEqual({ damage: 16, hit: { kind: 'fire-imp', sourceId: actor.id, attackRank: 'ordinary' } })
    expect(r.zones).toHaveLength(0)
    tickFactionEnemies(a, .1)
    expect(hits).toHaveLength(count)
  })
})


it.each([[0, true, 1], [200, true, 0], [0, false, 0]] as const)('emits one Molten Bomber release even on evasion or obstruction: %s/%s', (x, clear, count) => {
  const r = createFactionRuntime()
  const releases: number[] = []
  let hits = 0
  const a = { ...arena(r, { x, y: 0 }), lineOfSight: () => clear, onHeroDamage: () => { hits++; return true }, onZoneBurst: (zone: { radius: number }) => { releases.push(zone.radius) } }
  r.zones.push({ x: 0, y: 0, radius: 82, damage: 16, life: 1, delay: 1, interval: .65, tick: 0, kind: 'fire-imp', sourceId: 1, singleBurst: true, attackRank: 'ordinary', status: undefined })
  tickFactionEnemies(a, .99)
  expect(releases).toEqual([])
  tickFactionEnemies(a, .01)
  expect(releases).toEqual([82])
  expect(hits).toBe(count)
  tickFactionEnemies(a, 1)
  expect(releases).toEqual([82])
  expect(r.zones).toHaveLength(0)
})


describe('E09 Ragebreaker / E10 Astral Artillery', () => {
  it('requires a complete low-health warning before the movement boost', () => {
    const r=createFactionRuntime(), e=spawnFactionEnemy(r,'berserker',400,0,{variant:'ragebreaker'})!
    expect(e).toMatchObject({hp:150,damage:22,variant:'ragebreaker'})
    const hero={x:0,y:0}, a=arena(r,hero)
    e.hp=60
    tickFactionEnemies(a,1)
    expect(e.x).toBe(295)
    e.x=60; e.speed=0
    tickFactionEnemies(a,.01)
    expect(e).toMatchObject({state:'windup',timer:1,ragePending:true})
    tickFactionEnemies(a,.99)
    expect(e.rageArmed).toBeFalsy()
    tickFactionEnemies(a,.02)
    expect(e.rageArmed).toBe(true)
    e.state='approach'; e.x=400; e.speed=105
    tickFactionEnemies(a,1)
    expect(e.x).toBeCloseTo(216.25)
  })
  it('does not arm rage from a normal windup or a cancelled warning', () => {
    const r=createFactionRuntime(), e=spawnFactionEnemy(r,'berserker',60,0,{variant:'ragebreaker'})!
    e.speed=0
    const a={...arena(r),lineOfSight:()=>true}
    tickFactionEnemies(a,.01)
    expect(e.timer).toBe(.55)
    e.hp=60
    tickFactionEnemies(a,.56)
    expect(e.rageArmed).toBeFalsy()
    e.state='approach'
    tickFactionEnemies(a,.01)
    a.lineOfSight=()=>false
    tickFactionEnemies(a,1)
    expect(e.rageArmed).toBeFalsy()
  })
  it.each([[0,1],[35,0]] as const)('keeps artillery beam locked with 34px collision half-width at y=%s', (y,count) => {
    const r=createFactionRuntime(), e=spawnFactionEnemy(r,'crystal-sentinel',0,0,{variant:'astral-artillery'})!
    expect(e).toMatchObject({hp:190,damage:26,variant:'astral-artillery'})
    const hero={x:200,y:0}, hits:number[]=[]
    const a={...arena(r,hero),onHeroDamage:(damage:number)=>{hits.push(damage);return true}}
    e.speed=0
    tickFactionEnemies(a,.01)
    expect(e.timer).toBe(1.2)
    hero.y=y
    tickFactionEnemies(a,1.21)
    expect(hits).toEqual(count?[26]:[])
    expect(e).toMatchObject({state:'recover',timer:2})
    expect(spawnFactionEnemy(r,'phantom',0,0,{variant:'astral-artillery'})).toBeNull()
  })
})


describe('E06 Void Walker and E08 Frost Weaver', () => {
  it('uses a visible locked phase step without becoming immune', () => {
    const r=createFactionRuntime(),e=spawnFactionEnemy(r,'phantom',0,0,{variant:'void-walker'})!
    expect(e).toMatchObject({hp:58,damage:15,variant:'void-walker'})
    e.speed=0
    const hero={x:100,y:0},hits:number[]=[]
    const a={...arena(r,hero),onHeroDamage:(n:number)=>{hits.push(n);return true}}
    tickFactionEnemies(a,.01)
    expect(e).toMatchObject({state:'windup',timer:.65,aimX:52,aimY:0})
    expect(damageFactionEnemy(r,e,1,0,0)).toBe(1)
    hero.y=100
    tickFactionEnemies(a,.66)
    expect(e).toMatchObject({x:52,y:0,state:'recover'})
    expect(hits).toEqual([])
  })
  it('does not move through a blocked phase step',()=>{
    const r=createFactionRuntime(),e=spawnFactionEnemy(r,'phantom',0,0,{variant:'void-walker'})!
    e.speed=0
    const a={...arena(r,{x:100,y:0}),lineOfSight:(_x:number,_y:number,tx:number)=>tx!==52}
    tickFactionEnemies(a,.01);tickFactionEnemies(a,.66)
    expect(e.x).toBe(0)
    expect(e.state).toBe('recover')
  })
  it.each([[0,1],[40,0]] as const)('locks one frost path and applies a single bounded slow at y=%s', (y,count) => {
    const r=createFactionRuntime(),e=spawnFactionEnemy(r,'frost-wraith',0,0,{variant:'frost-weaver'})!
    expect(e).toMatchObject({hp:78,damage:12,variant:'frost-weaver'})
    e.speed=0
    const hero={x:200,y:0}, hits:unknown[]=[]
    const a={...arena(r,hero),onHeroDamage:(n:number,hit:unknown)=>{hits.push({n,hit});return true}}
    tickFactionEnemies(a,.01)
    hero.x=130;hero.y=y
    tickFactionEnemies(a,.76)
    expect(r.zones[0]).toMatchObject({x:0,y:0,endX:260,endY:0,delay:1,life:1,radius:24,status:'frost-slow'})
    tickFactionEnemies(a,.99)
    expect(hits).toEqual([])
    tickFactionEnemies(a,.01)
    expect(hits).toHaveLength(count)
    if(count) expect(hits[0]).toMatchObject({n:12,hit:{status:'frost-slow',duration:2,attackRank:'ordinary'}})
    expect(r.zones).toHaveLength(0)
  })
})
