import { expect, it } from 'vitest'
import { healHero } from '../../combat-telemetry'
import { resolveMasteryRunConfig } from '../difficulty/run-config'
import { applyUpgrade } from '../../progression'
import { BALANCE } from '../../config'
import { createContentRegistry } from '../registry'
import { createHero, createState, resetRun } from '../../state'
import { seeded } from '../../math'
import { installHallRun } from '../meta/hall-runtime'
import { RELICS_PACK } from '../packs/relics'
import { RELICS, RELIC_BY_ID, RELIC_CUES, TREASURE_UI, type RelicId } from './catalog'
import {
  acquireRelic, banishTreasure, calculateRelicAttack, calculateRelicIncoming,
  claimTreasure, declineTreasure, hasRelic, inventorySnapshot, onRelicEvent, openTreasure,
  relicBonuses, relicPickupRadius, rerollTreasure, resetRelics, tickRelicRecovery,
  RELIC_CAPACITY,
} from './runtime'

function setup() {
  const state = createState()
  state.hero = createHero('knight')
  state.mode = 'play'
  return state
}

it('defines 24 normal / 8 cursed functional relics with four rarity tiers and exportable UI cues', () => {
  expect(RELICS).toHaveLength(32)
  expect(RELICS.filter(r => !r.cursed)).toHaveLength(24)
  expect(RELICS.filter(r => r.cursed)).toHaveLength(8)
  expect(new Set(RELICS.map(r => r.id)).size).toBe(32)
  expect(new Set(RELICS.map(r => r.rarity))).toEqual(new Set(['common', 'rare', 'epic', 'legendary']))
  for (const relic of RELICS) {
    expect(RELIC_BY_ID.get(relic.id)).toBe(relic)
    expect(relic.maxStacks).toBeGreaterThan(0)
    expect(relic.weight).toBeGreaterThan(0)
    expect(Object.values(relic.bonuses).some(v => v !== 0)).toBe(true)
    if (relic.cursed) expect(Object.entries(relic.bonuses).some(([key, value]) =>
      key === 'incoming' || key === 'healingPenalty' ? value > 0
        : ['maxHpRate','speed','regeneration','resistance'].includes(key) && value < 0)).toBe(true)
  }
  expect(TREASURE_UI.hotkeys).toEqual(['Digit1','Digit2','Digit3'])
  expect(TREASURE_UI.touchMinSizePx).toBeGreaterThanOrEqual(44)
  expect(new Set(Object.values(RELIC_CUES)).size).toBe(5)
})

it('acquires relic stats without changing legacy XP, skills, or ContentRuntime levels', () => {
  const s = setup(), h = s.hero!
  const damage = h.damage, speed = h.speed, xp = h.xp
  expect(acquireRelic(s,'relics:ashen-heart')).toBe(true)
  expect(h.damage).toBeCloseTo(damage * 1.3)
  expect(h.max).toBeLessThan(createHero('knight').max)
  expect(acquireRelic(s,'relics:pilgrim-compass')).toBe(true)
  expect(h.speed).toBeCloseTo(speed * 1.08)
  expect(h.xp).toBe(xp)
  expect(h.skills).toEqual({})
  expect(s.content.levels).toEqual({})
})

it('rejects invalid/unique duplicates and enforces bounded inventory plus stack limits', () => {
  const s = setup()
  expect(acquireRelic(s,'relics:celestial-lens')).toBe(true)
  expect(acquireRelic(s,'relics:celestial-lens')).toBe(false)
  expect(acquireRelic(s,'relics:unknown' as RelicId)).toBe(false)
  for (let i=0;i<3;i++) expect(acquireRelic(s,'relics:frost-rune')).toBe(true)
  expect(acquireRelic(s,'relics:frost-rune')).toBe(false)
  for (const relic of RELICS) {
    if (inventorySnapshot(s).items.length === RELIC_CAPACITY) break
    acquireRelic(s,relic.id)
  }
  const items = inventorySnapshot(s).items
  expect(items).toHaveLength(RELIC_CAPACITY)
  expect(items.every(item => item.stacks <= RELIC_BY_ID.get(item.id)!.maxStacks)).toBe(true)
  const missing = RELICS.find(r => !items.some(item => item.id === r.id))!
  expect(acquireRelic(s,missing.id)).toBe(false)
})

it('draws seeded weighted rewards without duplicates or repeated chest claims', () => {
  const a = setup(), b = setup()
  const offer = openTreasure(a,7,seeded(42))!
  expect(offer).toEqual(openTreasure(b,7,seeded(42)))
  expect(offer.options).toHaveLength(3)
  expect(new Set(offer.options).size).toBe(3)
  expect(openTreasure(a,7,seeded(1))).toBeNull()
  expect(claimTreasure(a,8,offer.options[0]!)).toBe(false)
  expect(claimTreasure(a,7,'relics:bogus')).toBe(false)
  expect(claimTreasure(a,7,offer.options[0]!)).toBe(true)
  expect(claimTreasure(a,7,offer.options[0]!)).toBe(false)
  expect(openTreasure(a,7,seeded(1))).toBeNull()
  expect(openTreasure(a,6,seeded(1))).toBeNull()
  expect(openTreasure(a,8,seeded(1))).not.toBeNull()
  expect(inventorySnapshot(a).items).toHaveLength(1)
})

it('reroll/banish budgets and exclusions prevent exploit and invalid rewards', () => {
  const s = setup()
  const before = openTreasure(s,1,seeded(1))!
  const banned = before.options[0]!
  expect(banishTreasure(s,1,banned)).toBe(true)
  expect(banishTreasure(s,1,banned)).toBe(false)
  const after = rerollTreasure(s,1,seeded(2))!
  expect(after.options).not.toContain(banned)
  expect(after.options.some(id => before.options.includes(id))).toBe(false)
  expect(inventorySnapshot(s).rerolls).toBe(1)
  expect(rerollTreasure(s,1,seeded(3))).not.toBeNull()
  expect(rerollTreasure(s,1,seeded(4))).toBeNull()
  expect(claimTreasure(s,1,banned)).toBe(false)
  expect(acquireRelic(s,banned)).toBe(false)
})

it('applies elemental, summon synergy, moving, crit, execution and projectiles in attack adapter', () => {
  const s = setup()
  for (const id of ['storm-crown','wolf-totem','shadow-chain','ritual-dagger',
    'celestial-lens','echo-gem','grave-bell','battle-standard'] as const)
    acquireRelic(s,`relics:${id}`)
  const hit = calculateRelicAttack(s,100,{element:'lightning',source:'summon',moving:true,
    targetHpFraction:0.05},()=>0)
  expect(hit.damage).toBeGreaterThan(200)
  expect(hit.critical).toBe(true)
  expect(hit.execute).toBe(true)
  expect(hit.pierce).toBe(2)
  expect(hit.extraProjectile).toBe(true)
  expect(calculateRelicAttack(s,-3,{},()=>0).damage).toBe(0)
  expect(calculateRelicAttack(s,100,{boss:true,targetHpFraction:0.01},()=>1).execute).toBe(false)
})

it('reduces/dodges/reflects damage with conditional protection and curse penalty', () => {
  const s = setup()
  for (const id of ['guardian-sigil','bulwark-ring','mirror-charm','phantom-boots'] as const)
    acquireRelic(s,`relics:${id}`)
  expect(calculateRelicIncoming(s,100,()=>0)).toEqual({damage:0,dodged:true,reflected:0})
  const high = calculateRelicIncoming(s,100,()=>1)
  s.hero!.hp = s.hero!.max * 0.2
  const low = calculateRelicIncoming(s,100,()=>1)
  expect(low.damage).toBeLessThan(high.damage)
  expect(low.reflected).toBeCloseTo(low.damage * 0.2)
  acquireRelic(s,'relics:doom-mask')
  expect(calculateRelicIncoming(s,100,()=>1).damage).toBeGreaterThan(low.damage)
})

it('heals on real hit and kill damage, capped and penalized by curses', () => {
  const s = setup()
  acquireRelic(s,'relics:vampire-fang')
  acquireRelic(s,'relics:merciful-seed')
  s.hero!.hp=20
  const mob = {type:'slime',hp:0} as never
  onRelicEvent(s,{type:'hit',mob,damage:100})
  expect(s.hero!.hp).toBeCloseTo(22)
  onRelicEvent(s,{type:'kill',mob,damage:100})
  expect(s.hero!.hp).toBeCloseTo(23.2)
  acquireRelic(s,'relics:blood-coin')
  onRelicEvent(s,{type:'hit',mob,damage:100})
  expect(s.hero!.hp).toBeCloseTo(24.2)
  s.hero!.hp=1
  onRelicEvent(s,{type:'hit',mob,damage:100000})
  expect(s.hero!.hp).toBeLessThanOrEqual(1+s.hero!.max*0.08)
})

it('bounds regen dt, respects pause and curse, and expands pickup range', () => {
  const s=setup()
  acquireRelic(s,'relics:dawn-feather')
  s.hero!.hp=25
  tickRelicRecovery(s,10)
  expect(s.hero!.hp).toBeCloseTo(25.2)
  s.mode='paused'
  tickRelicRecovery(s,0.1)
  expect(s.hero!.hp).toBeCloseTo(25.2)
  s.mode='play'
  acquireRelic(s,'relics:hollow-idol')
  for(let i=0;i<300;i++) tickRelicRecovery(s,0.1)
  expect(s.hero!.hp).toBeGreaterThanOrEqual(1)
  expect(relicPickupRadius(s,20)).toBe(20)
  acquireRelic(s,'relics:magnetic-amulet')
  expect(relicPickupRadius(s,20)).toBeCloseTo(26)
})

it('registers ContentPack without unsupported fields, cleans per-run inventory on reset', () => {
  const s=setup()
  const registry=createContentRegistry([RELICS_PACK],seeded(11))
  expect(registry.abilities).toEqual([])
  expect(registry.packs.map(p=>p.id)).toEqual(['relics'])
  expect(registry.eligible(s)).toEqual([])
  const hooks={sfx(){},message(){},offerUpgrades(){},end(){}}
  expect(registry.acquire(s,'relics:vampire-fang',hooks)).toBe(false)
  acquireRelic(s,'relics:vampire-fang')
  expect(relicBonuses(s).lifeSteal).toBeGreaterThan(0)
  resetRun(s)
  registry.emit(s,{type:'reset'},hooks)
  expect(inventorySnapshot(s).items).toEqual([])
  expect(s.content.levels).toEqual({})
  expect(s.hero!.xp).toBe(0)
  expect(openTreasure(s,1,seeded(11))).not.toBeNull()
  resetRelics(s)
  expect(inventorySnapshot(s).pending).toBeNull()
  expect(hasRelic(s,'relics:vampire-fang')).toBe(false)
})


it('emits chest/reward feedback once and never for replayed treasure', () => {
  const state = setup()
  const cues: string[] = []
  const emit = (cue: string) => { cues.push(cue) }
  const offer = openTreasure(state, 1, seeded(9), emit)!
  expect(cues).toEqual([RELIC_CUES.chestOpen])
  expect(claimTreasure(state, 1, offer.options[0]!, emit)).toBe(true)
  expect(cues).toHaveLength(2)
  expect(claimTreasure(state, 1, offer.options[0]!, emit)).toBe(false)
  expect(openTreasure(state, 1, seeded(9), emit)).toBeNull()
  expect(cues).toHaveLength(2)
})


it('can decline an opened chest without creating an unclaimable pending reward', () => {
  const s = setup()
  expect(openTreasure(s, 1, seeded(3))).not.toBeNull()
  expect(declineTreasure(s, 1)).toBe(true)
  expect(declineTreasure(s, 1)).toBe(false)
  expect(inventorySnapshot(s).pending).toBeNull()
  expect(inventorySnapshot(s).items).toEqual([])
  expect(openTreasure(s, 2, seeded(3))).not.toBeNull()
})

it('honors exact 10% and 30% attack interval reductions in relic descriptions', () => {
  const basic = setup()
  const originalDelay = basic.hero!.delay
  expect(acquireRelic(basic, 'relics:quicksilver-hourglass')).toBe(true)
  expect(basic.hero!.delay).toBeCloseTo(originalDelay * 0.9)
  const cursed = setup()
  expect(acquireRelic(cursed, 'relics:hollow-idol')).toBe(true)
  expect(cursed.hero!.delay).toBeCloseTo(originalDelay * 0.7)
})

it.each(['rare','epic','legendary','cursed'] as const)('offers the advertised %s tier without forcing a cursed claim', tier => {
  const s=setup()
  const offer=openTreasure(s,1,seeded(71),undefined,tier)!
  expect(offer.options).toHaveLength(3)
  expect(offer.options.some(id=>tier==='cursed' ? RELIC_BY_ID.get(id)!.cursed : RELIC_BY_ID.get(id)!.rarity===tier && !RELIC_BY_ID.get(id)!.cursed)).toBe(true)
  expect(offer.options.some(id=>!RELIC_BY_ID.get(id)!.cursed)).toBe(true)
  const safe=offer.options.find(id=>!RELIC_BY_ID.get(id)!.cursed)!
  expect(claimTreasure(s,1,safe)).toBe(true)
  expect(claimTreasure(s,1,safe)).toBe(false)
})

it('grants Hall rerolls only to common chests and never duplicates loot', () => {
  const s = setup()
  installHallRun(s, {hero:s.heroId,ranks:{'hunt-salvage':1}})
  const first = openTreasure(s,1,seeded(1),undefined,'common')
  expect(first).not.toBeNull()
  expect(inventorySnapshot(s).rerolls).toBe(3)
  const after = rerollTreasure(s,1,seeded(2))!
  expect(inventorySnapshot(s).rerolls).toBe(2)
  expect(claimTreasure(s,1,after.options[0]!)).toBe(true)
  expect(claimTreasure(s,1,after.options[0]!)).toBe(false)
  expect(openTreasure(s,2,seeded(3),undefined,'rare')).not.toBeNull()
  expect(inventorySnapshot(s).rerolls).toBe(2)
})

it('records actual HP granted by Tempered Plate and does not revive defeated heroes', () => {
  const s=setup()
  const before=s.hero!.hp
  expect(acquireRelic(s,'relics:tempered-plate')).toBe(true)
  expect(s.hero!.hp-before).toBe(24)
  expect(s.combatTelemetry.healing).toBe(24)
  expect(acquireRelic(s,'relics:dawn-feather')).toBe(true)
  s.hero!.hp=0
  tickRelicRecovery(s,.25)
  expect(s.hero!.hp).toBe(0)
  expect(s.combatTelemetry.healing).toBe(24)
  expect(acquireRelic(s,'relics:tempered-plate')).toBe(false)
})

it('does not create free fractional HP when no regeneration is owned', () => {
  const s=setup()
  s.hero!.hp=.25
  tickRelicRecovery(s,.25)
  expect(s.hero!.hp).toBe(.25)
  expect(s.combatTelemetry.healing).toBe(0)
})
it('records only actual positive fractional recovery and never turns curse drain into healing', () => {
  const s=setup()
  acquireRelic(s,'relics:dawn-feather')
  s.hero!.hp=.25
  tickRelicRecovery(s,.25)
  expect(s.hero!.hp).toBeCloseTo(.45)
  expect(s.combatTelemetry.healing).toBeCloseTo(.2)
  const cursed=setup()
  acquireRelic(cursed,'relics:hollow-idol')
  cursed.hero!.hp=.25
  tickRelicRecovery(cursed,.25)
  expect(cursed.hero!.hp).toBe(.25)
  expect(cursed.combatTelemetry.healing).toBe(0)
  cursed.hero!.hp=1.1
  tickRelicRecovery(cursed,.25)
  expect(cursed.hero!.hp).toBe(1)
})

it('Blood Coin applies its healing penalty once to all shared recovery, including level choices and lifesteal', () => {
  const s=setup(), hero=s.hero!
  const penalty=1-(BALANCE.relics.items['blood-coin'].bonuses.healingPenalty)
  acquireRelic(s,'relics:blood-coin')
  acquireRelic(s,'relics:vampire-fang')
  acquireRelic(s,'relics:dawn-feather')
  hero.hp=20
  expect(healHero(s,10)).toBeCloseTo(10*penalty)
  const hooks={sfx(){},message(){},offerUpgrades(){},end(){}}
  expect(applyUpgrade(s,'maxhp',hooks)).toBe(true)
  const upgrade=20+(10+BALANCE.skills.statUpgrades.maxHpHealing)*penalty
  expect(hero.hp).toBeCloseTo(upgrade)
  tickRelicRecovery(s,.25)
  const regen=BALANCE.relics.items['dawn-feather'].bonuses.regeneration*.25*penalty
  expect(hero.hp).toBeCloseTo(upgrade+regen)
  const mob={type:'slime',hp:0} as never
  onRelicEvent(s,{type:'hit',mob,damage:100})
  expect(hero.hp).toBeCloseTo(upgrade+regen+2*penalty)
  expect(s.combatTelemetry.healing).toBeCloseTo(hero.hp-20)
  hero.hp=1
  onRelicEvent(s,{type:'hit',mob,damage:100000})
  expect(hero.hp).toBeCloseTo(1+hero.max*.08)
  resetRelics(s)
  expect(healHero(s,10)).toBeCloseTo(10)
})

it('Broken Pact withholds one ordinary reroll and preserves special chest eligibility', () => {
  const s=setup()
  s.difficulty=resolveMasteryRunConfig('standard','d3',['d3'],['broken-pact'])
  expect(s.difficulty.ordinaryRerollReduction).toBe(1)
  expect(s.difficulty.eligibleRewardBonus).toBeCloseTo(.21)
  expect(openTreasure(s,1,seeded(1),undefined,'common')).not.toBeNull()
  expect(inventorySnapshot(s).rerolls).toBe(1)
  expect(rerollTreasure(s,1,seeded(2))).not.toBeNull()
  expect(inventorySnapshot(s).rerolls).toBe(0)
  expect(rerollTreasure(s,1,seeded(3))).toBeNull()
  expect(declineTreasure(s,1)).toBe(true)
  expect(openTreasure(s,2,seeded(4),undefined,'rare')).not.toBeNull()
  expect(inventorySnapshot(s).rerolls).toBe(1)
  expect(rerollTreasure(s,2,seeded(5))).not.toBeNull()
  expect(inventorySnapshot(s).rerolls).toBe(0)
  expect(declineTreasure(s,2)).toBe(true)
  expect(openTreasure(s,3,seeded(6),undefined,'common')).not.toBeNull()
  expect(inventorySnapshot(s).rerolls).toBe(0)
})
it('Broken Pact uses the shared Hall and relic allowance without deleting ownership', () => {
  const s=setup()
  const config=resolveMasteryRunConfig('standard','d3',['d3'],['barren-land','broken-pact'])
  s.difficulty=config
  expect(config.healingMultiplier).toBe(.8)
  expect(config.eligibleRewardBonus).toBeCloseTo(.27)
  expect(()=>resolveMasteryRunConfig('standard','d3',['d3'],['broken-pact','broken-pact'])).toThrow()
  installHallRun(s, {hero:s.heroId,ranks:{'hunt-salvage':1}})
  expect(openTreasure(s,1,seeded(1),undefined,'common')).not.toBeNull()
  expect(inventorySnapshot(s).rerolls).toBe(2)
  expect(rerollTreasure(s,1,seeded(2))).not.toBeNull()
  expect(inventorySnapshot(s).rerolls).toBe(1)
  expect(rerollTreasure(s,1,seeded(3))).not.toBeNull()
  expect(inventorySnapshot(s).rerolls).toBe(0)
  expect(rerollTreasure(s,1,seeded(4))).toBeNull()
})
