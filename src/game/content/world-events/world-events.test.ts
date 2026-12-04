import { describe, expect, it, vi } from 'vitest'
import { createWorldEventDirector } from './director'
import { installHallRun } from '../meta/hall-runtime'
import { BALANCE } from '../../config'
import { WORLD_EVENT_DEFINITIONS, CHAPTER_III_EVENT_DEFINITIONS } from './definitions'
import { WORLD_EVENTS_PACK } from '../packs/events'
import { createContentRegistry } from '../registry'
import { createHero, createState, resetRun } from '../../state'
import { seeded } from '../../math'
import { createLegacyEventWorld, createLegacyEventCommit } from './adapters'
import type { EventWorld, WorldEventTransaction } from './types'

const point = { x: 240, y: 0 }
const world = (): EventWorld => ({
  time: 0, biome: 0, playing: true,
  hero: { x: 0, y: 0, hp: 175, maxHp: 175, xp: 40 },
  canPlace: () => true, canApproach: () => true, isOccupied: () => false,
})
const setup = () => {
  const applied: WorldEventTransaction[] = []
  const commit = vi.fn((tx: WorldEventTransaction) => { applied.push(tx); return true })
  return { director: createWorldEventDirector({ random: seeded(42), commit }), applied, commit }
}
const near = (w: EventWorld) => { w.hero.x = point.x; w.hero.y = point.y }

describe('world event contract', () => {
  it('registers twelve unique named content entries without owning the integration manifest', () => {
    expect(WORLD_EVENT_DEFINITIONS).toHaveLength(12)
    expect(new Set(WORLD_EVENT_DEFINITIONS.map(e => e.id)).size).toBe(12)
    expect(new Set(WORLD_EVENT_DEFINITIONS.map(e => e.title)).size).toBe(12)
    const registry = createContentRegistry([WORLD_EVENTS_PACK])
    expect(registry.packs[0]?.worldEvents).toHaveLength(12)
    for (const def of WORLD_EVENT_DEFINITIONS) {
      expect(def.choices.length).toBeGreaterThanOrEqual(2)
      expect(def.choices.some(c => c.effects.length || c.objective)).toBe(true)
      expect(def.choices.every(c => !!c.title && !!c.risk && !!c.reward)).toBe(true)
      expect(def.visualCueId).toMatch(/^events:/)
    }
  })

  it.each(WORLD_EVENT_DEFINITIONS)('$title resolves a meaningful choice at most once', (definition) => {
    const { director, applied, commit } = setup()
    const w = world()
    const evt = director.spawn(definition.id, w, point)
    expect(evt).not.toBeNull()
    near(w)
    const choice = definition.choices.find(c => c.effects.length || c.objective)!
    expect(director.choose(evt!.id, choice.id, w)).toBe('applied')
    expect(director.choose(evt!.id, choice.id, w)).toBe('unavailable')
    expect(commit).toHaveBeenCalledTimes(1)
    expect(applied[0]?.id).toBe(evt!.id + ':' + choice.id)
  })

  it('uses exact inclusive distance, never silently auto-activates, and supports touch choice IDs', () => {
    const { director, applied } = setup()
    const w = world()
    const evt = director.spawn('events:divine-shrine', w, point)!
    expect(director.choose(evt.id, 'heal', w)).toBe('out-of-range')
    w.hero.x = point.x + 64
    expect(director.choose(evt.id, 'heal', w)).toBe('applied')
    expect(applied).toHaveLength(1)
    expect(applied[0]?.effects).toEqual([{ type: 'heal', amount: 36 }])
  })

  it('keeps a recoverable choice after an atomic sink rejects it, without duplicate rewards', () => {
    const applied: WorldEventTransaction[] = []
    let accept = false
    const director = createWorldEventDirector({ random: seeded(1), commit(tx) {
      if (!accept) return false
      applied.push(tx)
      return true
    } })
    const w = world()
    const evt = director.spawn('events:treasure-vault', w, point)!
    near(w)
    expect(director.choose(evt.id, 'unlock', w)).toBe('retry')
    expect(director.active).toHaveLength(1)
    accept = true
    expect(director.choose(evt.id, 'unlock', w)).toBe('applied')
    expect(director.choose(evt.id, 'unlock', w)).toBe('unavailable')
    expect(applied).toHaveLength(1)
    expect(new Set(applied[0]!.effects.filter(e => e.type === 'symbolic-loot').map(e => e.id)).size)
      .toBe(applied[0]!.effects.filter(e => e.type === 'symbolic-loot').length)
  })

  it('rejects unaffordable or invalid choices but always offers a safe exit', () => {
    const { director } = setup()
    const w = world()
    w.hero.hp = 5
    w.hero.x = point.x
    const evt = director.spawn('events:blood-pact', w, point)!
    expect(director.choose(evt.id, 'sacrifice', w)).toBe('unavailable')
    expect(director.choose(evt.id, 'leave', w)).toBe('applied')
    expect(director.choose(evt.id, '__missing__', w)).toBe('unavailable')
  })

  it('enforces placement reachability, hazards, occupied terrain, cap and separation', () => {
    const { director } = setup()
    const w = world()
    w.canPlace = () => false
    expect(director.spawn('events:wandering-merchant', w, point)).toBeNull()
    w.canPlace = () => true
    w.canApproach = () => false
    expect(director.spawn('events:wandering-merchant', w, point)).toBeNull()
    w.canApproach = () => true
    w.isOccupied = () => true
    expect(director.spawn('events:wandering-merchant', w, point)).toBeNull()
    w.isOccupied = () => false
    expect(director.spawn('events:wandering-merchant', w, point)).not.toBeNull()
    expect(director.spawn('events:cursed-altar', w, { x: 250, y: 0 })).toBeNull()
    expect(director.spawn('events:cursed-altar', w, { x: -240, y: 0 })).not.toBeNull()
    expect(director.spawn('events:divine-shrine', w, { x: 0, y: 250 })).not.toBeNull()
    expect(director.spawn('events:blood-pact', w, { x: 0, y: -250 })).not.toBeNull()
    expect(director.active).toHaveLength(BALANCE.events.interactive.maxActive)
    expect(director.spawn('events:ancient-forge', w, { x: 500, y: 0 })).toBeNull()
  })

  it('introduces events earlier and covers all twelve types before repeating', () => {
    const { director } = setup()
    const w = world()
    w.time = BALANCE.events.firstSpawnAt
    director.tick(w)
    expect(director.active).toHaveLength(1)
    const seen = new Map<string, string>()
    for (let time = w.time; time <= 150; time++) {
      w.time = time
      director.tick(w)
      expect(director.active.length).toBeLessThanOrEqual(BALANCE.events.interactive.maxActive)
      for (const event of director.active) {
        if (seen.has(event.id)) continue
        seen.set(event.id, event.kind)
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(WORLD_EVENT_DEFINITIONS.length)
    expect(new Set([...seen.values()].slice(0, WORLD_EVENT_DEFINITIONS.length)).size)
      .toBe(WORLD_EVENT_DEFINITIONS.length)
  })

  it('schedules deterministically with a bounded number of attempts and no pausing drift', () => {
    const produce = () => {
      const { director } = setup()
      const w = world()
      w.time = 7
      director.tick(w)
      const first = director.active.map(e => ({ kind: e.kind, x: e.x, y: e.y }))
      w.playing = false
      w.time = 30
      director.tick(w)
      expect(director.active).toHaveLength(first.length)
      return first
    }
    expect(produce()).toEqual(produce())
    const { director } = setup()
    const w = world()
    w.canPlace = () => false
    w.time = 7
    director.tick(w)
    expect(director.active).toHaveLength(0)
  })

  it('expires unclaimed events, clears across biome changes, and resets serial and objectives safely', () => {
    const { director } = setup()
    const w = world()
    const evt = director.spawn('events:survival-challenge', w, point)!
    w.time = evt.expiresAt
    director.tick(w)
    expect(director.active).toHaveLength(0)
    const next = director.spawn('events:survival-challenge', w, point)!
    near(w)
    expect(director.choose(next.id, 'endure', w)).toBe('applied')
    expect(director.objectives).toHaveLength(1)
    w.biome = 'abyss'
    director.tick(w)
    expect(director.objectives).toHaveLength(0)
    director.reset()
    expect(director.active).toHaveLength(0)
    expect(director.objectives).toHaveLength(0)
    expect(director.spawn('events:survival-challenge', w, { x: 480, y: 0 })?.id).not.toBe(next.id)
  })

  it('awards objective completion once after actual survival and fails when leaving the ring', () => {
    const { director, applied } = setup()
    const w = world()
    const evt = director.spawn('events:survival-challenge', w, point)!
    near(w)
    expect(director.choose(evt.id, 'endure', w)).toBe('applied')
    expect(applied).toHaveLength(1)
    w.time = 9
    director.tick(w)
    director.tick(w)
    expect(applied).toHaveLength(2)
    expect(applied[1]!.effects).toContainEqual({ type: 'xp', amount: 36 })
    const next = director.spawn('events:survival-challenge', w, { x: 480, y: 0 })!
    w.hero.x = 480
    expect(director.choose(next.id, 'endure', w)).toBe('applied')
    w.hero.x = -500
    director.tick(w)
    expect(director.objectives).toHaveLength(0)
  })

  it('requires reported kills to complete elite or ambush objectives, and bounds active contracts', () => {
    const { director, applied } = setup()
    const w = world()
    const evt = director.spawn('events:elite-hunt', w, point)!
    near(w)
    expect(director.choose(evt.id, 'hunt', w)).toBe('applied')
    const grunt = {}
    director.reportKill(false, evt.id, w.time, grunt)
    expect(applied).toHaveLength(1)
    const elite = {}
    director.reportKill(true, evt.id, w.time, elite)
    director.reportKill(true, evt.id, w.time, elite) // duplicate kill callback
    director.tick(w)
    expect(applied).toHaveLength(2)
    director.tick(w)
    expect(applied).toHaveLength(2)
  })

  it('counts a tagged ambusher on the exact fractional frame the objective starts', () => {
    const { director, applied } = setup()
    const w = world()
    w.time = 0.14890000000000056
    const evt = director.spawn('events:monster-ambush', w, point)!
    near(w)
    expect(director.choose(evt.id, 'fight', w)).toBe('applied')
    director.reportKill(false, evt.id, w.time - .000001, {})
    expect(director.objectives[0]?.count).toBe(0)
    const first = {}
    director.reportKill(false, evt.id, w.time, first)
    director.reportKill(false, evt.id, w.time, first)
    expect(director.objectives[0]?.count).toBe(1)
    director.reportKill(false, evt.id, w.time + 18.000001, {})
    expect(director.objectives[0]?.count).toBe(1)
    director.reportKill(false, evt.id, w.time, {})
    director.reportKill(false, evt.id, w.time, {})
    director.tick(w); director.tick(w)
    expect(applied).toHaveLength(2)
    expect(applied[1]?.effects).toEqual([{ type: 'xp', amount: 30 }])
  })

  it('does not credit late or duplicate kills toward deferred rewards', () => {
    const { director, applied } = setup()
    const w = world()
    const evt = director.spawn('events:monster-ambush', w, point)!
    near(w)
    expect(director.choose(evt.id, 'fight', w)).toBe('applied')
    const mob = {}
    director.reportKill(false, evt.id, 1, mob)
    director.reportKill(false, evt.id, 1, mob)
    w.time = 19
    director.reportKill(false, evt.id, w.time, {})
    director.tick(w)
    expect(applied).toHaveLength(1)
    expect(director.objectives).toHaveLength(0)
  })

  it('rejects non-finite clocks and coordinates rather than leaving permanent markers', () => {
    const { director } = setup()
    const w = world()
    w.time = Number.NaN
    expect(director.spawn('events:divine-shrine', w, point)).toBeNull()
    w.time = 0
    w.hero.x = Number.POSITIVE_INFINITY
    expect(director.spawn('events:divine-shrine', w, point)).toBeNull()
    w.hero.x = 0
    w.hero.hp = Number.NaN
    expect(director.spawn('events:divine-shrine', w, point)).toBeNull()
    w.hero.hp = 175
    w.hero.xp = Number.NaN
    expect(director.spawn('events:divine-shrine', w, point)).toBeNull()
  })

  it('adapts terrain/hazards from existing world and uses an idempotent commit bridge', () => {
    const s = createState()
    s.hero = createHero('knight')
    s.mode = 'play'
    s.W = 390; s.H = 844
    const w = createLegacyEventWorld(s)
    expect(w.hero.hp).toBe(s.hero.hp)
    expect(w.biome).toBe(0)
    expect(w.canPlace({ x: 0, y: 0 }, 32)).toBe(true)
    const h = { sfx: vi.fn(), message: vi.fn(), offerUpgrades: vi.fn(), end: vi.fn() }
    const commit = createLegacyEventCommit(s, h)
    const tx: WorldEventTransaction = { id: 'once', eventId: '1:1', kind: 'events:healing-fountain',
      choiceId: 'drink', visualCueId: 'events:fountain-light', audioCue: 'pickup',
      effects: [{ type: 'heal', amount: 10 }] }
    s.hero.hp = 20
    expect(commit(tx)).toBe(true)
    expect(commit(tx)).toBe(true)
    expect(s.hero.hp).toBe(30)
    resetRun(s)
    expect(s.hero.hp).toBe(s.hero.max)
  })
})

it('uses the same Hall pickup modifier in the legacy transaction adapter', () => {
  const s=createState()
  s.hero=createHero('knight');s.mode='play';s.hero.hp=20
  installHallRun(s,{hero:s.heroId,ranks:{'hunt-sustain':5}})
  const commit=createLegacyEventCommit(s,{sfx:vi.fn(),message:vi.fn(),offerUpgrades:vi.fn(),end:vi.fn()})
  const tx:WorldEventTransaction={id:'hall-heal',eventId:'1:1',kind:'events:healing-fountain',choiceId:'drink',visualCueId:'events:fountain-light',audioCue:'pickup',effects:[{type:'heal',amount:10}]}
  expect(commit(tx)).toBe(true)
  expect(commit(tx)).toBe(true)
  expect(s.hero.hp).toBeCloseTo(31)
})

describe('Chapter III candidate event pool', () => {
  const rules = BALANCE.events.shatteredHeavenCandidate
  const chapterSetup = () => {
    const applied: WorldEventTransaction[] = []
    const director = createWorldEventDirector({
      random: seeded(42), definitions: [...WORLD_EVENT_DEFINITIONS, ...CHAPTER_III_EVENT_DEFINITIONS],
      commit(tx) { applied.push(tx); return true },
    })
    return { director, applied, w: world() }
  }
  it('does not admit chapter events in the ordinary host', () => {
    const { director } = setup()
    const w = world()
    expect(director.spawn('events:soul-altar', w, point)).toBeNull()
    expect(director.spawn('events:heaven-seal', w, point)).toBeNull()
  })
  it('requires affordable soul offerings and commits costs and rewards once', () => {
    const { director, applied, w } = chapterSetup()
    const marker = director.spawn('events:soul-altar', w, point)!
    expect(marker).not.toBeNull()
    near(w)
    w.hero.hp = rules.altarHpCost
    expect(director.choose(marker.id, 'offer-soul', w)).toBe('unavailable')
    w.hero.hp = rules.altarHpCost + 1
    expect(director.choose(marker.id, 'offer-soul', w)).toBe('applied')
    expect(director.choose(marker.id, 'offer-soul', w)).toBe('unavailable')
    expect(applied).toHaveLength(1)
    expect(applied[0]!.effects).toEqual([
      { type: 'health-cost', amount: rules.altarHpCost }, { type: 'xp', amount: rules.altarXpReward },
    ])
  })
  it('accepts a tagged guard killed on the exact fractional simulation tick of admission', () => {
    const { director, applied, w } = chapterSetup()
    w.time = 0.14890000000000056
    const m = director.spawn('events:heaven-seal', w, point)!
    near(w)
    expect(director.choose(m.id, 'break-seal', w)).toBe('applied')
    director.reportKill(false, m.id, w.time - .000001, {})
    expect(director.objectives[0]?.count).toBe(0)
    const first = {}
    director.reportKill(false, m.id, w.time, first)
    director.reportKill(false, m.id, w.time, first)
    expect(director.objectives[0]?.count).toBe(1)
    director.reportKill(false, m.id, w.time + rules.sealSeconds + .000001, {})
    expect(director.objectives[0]?.count).toBe(1)
    for (let i = 1; i < rules.sealGuardianCount; i++) director.reportKill(false, m.id, w.time, {})
    director.tick(w); director.tick(w)
    expect(applied).toHaveLength(2)
    expect(applied[1]?.effects).toEqual([{ type: 'xp', amount: rules.sealXpReward }])
  })
  it('requires unique tagged guardian deaths before paying the seal objective once', () => {
    const { director, applied, w } = chapterSetup()
    const marker = director.spawn('events:heaven-seal', w, point)!
    expect(marker).not.toBeNull()
    near(w)
    expect(director.choose(marker.id, 'break-seal', w)).toBe('applied')
    expect(applied[0]!.effects).toEqual([{ type: 'encounter', id: 'events:vault-guards', count: rules.sealGuardianCount }])
    const mob = {}
    director.reportKill(false, marker.id, 1, mob)
    director.reportKill(false, marker.id, 1, mob)
    director.reportKill(false, 'foreign', 1, {})
    expect(director.objectives[0]!.count).toBe(1)
    w.time = 1
    director.tick(w)
    expect(applied).toHaveLength(1)
    for (let i = 1; i < rules.sealGuardianCount; i++) director.reportKill(false, marker.id, 1, {})
    director.tick(w)
    director.tick(w)
    expect(applied).toHaveLength(2)
    expect(applied[1]!.effects).toEqual([{ type: 'xp', amount: rules.sealXpReward }])
    expect(director.objectives).toHaveLength(0)
  })
  it('admits both chapter events with the bounded seeded scheduler', () => {
    const { director, w } = chapterSetup()
    const seen = new Set<string>()
    for (let time = 0; time <= 400; time++) {
      w.time = time
      director.tick(w)
      for (const event of director.active) seen.add(event.kind)
      expect(director.active.length).toBeLessThanOrEqual(BALANCE.events.interactive.maxActive)
    }
    expect(seen.has('events:soul-altar')).toBe(true)
    expect(seen.has('events:heaven-seal')).toBe(true)
  })
  it('validates candidate event tuning', () => {
    expect(Object.values(rules).every(value => Number.isFinite(value) && value > 0)).toBe(true)
    expect(Number.isSafeInteger(rules.sealGuardianCount)).toBe(true)
    expect(rules.sealGuardianCount).toBeLessThanOrEqual(6)
    expect(rules.sealSeconds).toBeLessThanOrEqual(60)
  })
})


describe('A11 Chaos Gate candidate on the shared event scheduler', () => {
  function candidate() {
    let index=0
    const random=()=>[0,0,0,.5,0,.5,.5][index++%7]!
    return createWorldEventDirector({random,commit:()=>true})
  }
  it('adds exactly one distinct challenge marker using the existing placement and cooldown',()=>{
    const d=candidate(),w=world()
    w.time=BALANCE.events.firstSpawnAt
    d.tick(w,true)
    expect(d.active).toHaveLength(2)
    expect(d.active[0]!.kind).not.toBe(d.active[1]!.kind)
    expect(WORLD_EVENT_DEFINITIONS.find(def=>def.id===d.active[1]!.kind)?.choices.some(choice=>!!choice.objective)).toBe(true)
    w.time+=BALANCE.events.interactive.spawnIntervalBase+BALANCE.events.interactive.spawnIntervalVariation
    w.hero.x=1000
    d.tick(w,true)
    expect(d.active).toHaveLength(3)
    d.reset()
    w.time=BALANCE.events.firstSpawnAt;w.hero.x=0
    // Fresh seeded instance below verifies deterministic first pulse; reset must clear the used flag.
    expect(d.active).toHaveLength(0)
    const replay=candidate();replay.tick(w,true);expect(replay.active).toHaveLength(2)
  })
  it('keeps ordinary runs unchanged and rejects extra creation on blocked placement',()=>{
    const d=candidate(),w=world();w.time=BALANCE.events.firstSpawnAt
    d.tick(w);expect(d.active).toHaveLength(1)
    const blocked=candidate(),v=world();v.time=w.time;v.canPlace=()=>false
    blocked.tick(v,true);expect(blocked.active).toHaveLength(0)
  })
  it('does not exceed the existing marker cap or add a second challenge while one is pending',()=>{
    const d=candidate(),w=world()
    for(const [kind,x,y] of [
      ['events:wandering-merchant',240,0],['events:cursed-altar',-240,0],['events:divine-shrine',0,250],
    ] as const) expect(d.spawn(kind,w,{x,y})).not.toBeNull()
    w.hero.x=1000;w.time=BALANCE.events.firstSpawnAt
    d.tick(w,true);expect(d.active).toHaveLength(BALANCE.events.interactive.maxActive)
    const pending=candidate(),v=world()
    const event=pending.spawn('events:elite-hunt',v,{x:240,y:0})!
    v.hero.x=240;expect(pending.choose(event.id,'hunt',v)).toBe('applied')
    v.time=BALANCE.events.firstSpawnAt;pending.tick(v,true)
    expect(pending.objectives).toHaveLength(1)
    expect(pending.active).toHaveLength(1)
  })
})
