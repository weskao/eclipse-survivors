import { describe, expect, it, vi } from 'vitest'
import { createHero, createState, resetRun } from '../../state'
import { damageHero, hit } from '../../combat'
import { recordHeroRoleContact } from '../../combat-telemetry'
import { createClassicHeroActive } from '../heroes/classic-active'
import { createHeroSpecializationAdapter, HERO_DEFINITIONS } from '../heroes'
import { createFactionBridge } from '../enemies/integration'
import type { GameHooks, HeroId, Mob } from '../../types'

const hooks: GameHooks = { sfx: vi.fn(), end: vi.fn(), message: vi.fn(), offerUpgrades: vi.fn() }
function setup(id: HeroId) {
  const s = createState()
  s.mode = 'play'
  s.heroId = id
  s.hero = createHero('knight')
  return s
}
const mob = (s: ReturnType<typeof setup>, offset = 30, extra: Partial<Mob> = {}): Mob => ({
  x: s.hero!.x + offset, y: s.hero!.y, type: 'slime', hp: 999, max: 999, r: 15,
  speed: 0, dmg: 10, phase: 0, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0, ...extra,
})

describe('genuine Hero Trial role evidence', () => {
  it('deduplicates a contact, rejects invalid/foreign/paused/lab evidence and resets with the run', () => {
    const s = setup('ranger'), target = {}, second = {}
    expect(recordHeroRoleContact(s, 'ranger', target, 4)).toBe(true)
    expect(recordHeroRoleContact(s, 'ranger', target, 8)).toBe(false)
    expect(recordHeroRoleContact(s, 'ranger', second, 2)).toBe(true)
    expect(recordHeroRoleContact(s, 'ranger', {}, 0)).toBe(false)
    expect(recordHeroRoleContact(s, 'ranger', {}, NaN)).toBe(false)
    expect(recordHeroRoleContact(s, 'wizard', {}, 5)).toBe(false)
    s.mode = 'paused'
    expect(recordHeroRoleContact(s, 'ranger', {}, 5)).toBe(false)
    s.mode = 'play'; s.buildLab = true
    expect(recordHeroRoleContact(s, 'ranger', {}, 5)).toBe(false)
    expect(s.combatTelemetry.roleEvents).toBe(2)
    resetRun(s)
    s.mode = 'play'; s.heroId = 'ranger'; s.hero = createHero('ranger'); delete s.buildLab
    expect(recordHeroRoleContact(s, 'ranger', target, 3)).toBe(true)
    expect(s.combatTelemetry.roleEvents).toBe(1)
  })
  it('ranger credits distinct elite and boss targets across both real damage owners', () => {
    const s = setup('ranger')
    const ordinary = mob(s), elite = mob(s, 45, { elite: true }), boss = mob(s, 50, { type: 'boss' })
    s.mobs.push(ordinary, elite, boss)
    hit(s, ordinary, 10, hooks); hit(s, elite, 0, hooks)
    expect(s.combatTelemetry.roleEvents).toBe(0)
    hit(s, elite, 10, hooks); hit(s, elite, 10, hooks); hit(s, boss, 10, hooks)
    expect(s.combatTelemetry.roleEvents).toBe(2)
    const bridge = createFactionBridge({ random: () => .5 })
    const target = bridge.spawn(s, 'shield-guardian', 150, 0, { affix: 'armored' })!
    bridge.hitFaction(s, target, 20, 0, 0, hooks)
    bridge.hitFaction(s, target, 20, 0, 0, hooks)
    expect(s.combatTelemetry.roleEvents).toBe(3)
  })
  it('wizard credits only real multi-target active damage, not empty or single-target casts', () => {
    const s = setup('wizard'), a = createClassicHeroActive(s, 'wizard', hooks)
    s.mobs.push(mob(s))
    expect(a.activate()).toBe(true)
    expect(s.combatTelemetry.roleEvents).toBe(0)
    a.tick(a.snapshot().cooldown)
    s.mobs.push(mob(s, 45))
    expect(a.activate()).toBe(true)
    expect(s.combatTelemetry.roleEvents).toBe(2)
    a.tick(a.snapshot().cooldown)
    expect(a.activate()).toBe(true)
    expect(s.combatTelemetry.roleEvents).toBe(2)
  })
  it('knight credits a hostile attack actually blocked by the active guard, only once per guard', () => {
    const s = setup('knight'), a = createClassicHeroActive(s, 'knight', hooks)
    const enemy = mob(s); s.mobs.push(enemy)
    expect(a.activate()).toBe(true)
    expect(s.combatTelemetry.roleEvents).toBe(0)
    damageHero(s, 10, hooks) // No hostile source.
    expect(s.combatTelemetry.roleEvents).toBe(0)
    const hp = s.hero!.hp
    damageHero(s, 10, hooks, enemy); damageHero(s, 10, hooks, enemy)
    expect(s.hero!.hp).toBe(hp)
    expect(s.combatTelemetry.roleEvents).toBe(1)
    a.tick(a.snapshot().cooldown); s.hero!.inv = 0
    expect(a.activate()).toBe(true)
    s.hero!.dash = 1
    damageHero(s, 10, hooks, enemy)
    expect(s.combatTelemetry.roleEvents).toBe(1)
  })
  it('shadowblade credits actual ambush targets rather than cooldown or repeat casts', () => {
    const s = setup('shadowblade'), a = createHeroSpecializationAdapter(s, 'shadowblade', hooks, () => .99)
    a.reset(); s.mobs.push(mob(s), mob(s, 40))
    expect(a.activate()).toBe(true)
    expect(s.combatTelemetry.roleEvents).toBe(2)
    a.tick(HERO_DEFINITIONS.shadowblade.specialCooldown)
    expect(a.activate()).toBe(true)
    expect(s.combatTelemetry.roleEvents).toBe(2)
  })
  it('spirit summoner credits actual companion damage once per target, not idle ticks', () => {
    const s = setup('spirit-summoner'), a = createHeroSpecializationAdapter(s, 'spirit-summoner', hooks, () => .99)
    a.reset(); a.tick(2)
    expect(s.combatTelemetry.roleEvents).toBe(0)
    const target = mob(s); s.mobs.push(target)
    a.tick(2); a.tick(2)
    expect(target.hp).toBeLessThan(target.max)
    expect(s.combatTelemetry.roleEvents).toBe(1)
    target.hp = 0; s.mobs.push(mob(s, 40))
    a.tick(2)
    expect(s.combatTelemetry.roleEvents).toBe(2)
  })
  it('paladin credits actual barrier absorption once per ward, not casting or ignored damage', () => {
    const s = setup('crimson-paladin'), a = createHeroSpecializationAdapter(s, 'crimson-paladin', hooks, () => .99)
    a.reset(); expect(a.activate()).toBe(true)
    expect(s.combatTelemetry.roleEvents).toBe(0)
    s.hero!.inv = 1; a.receiveDamage(10)
    expect(s.combatTelemetry.roleEvents).toBe(0)
    s.hero!.inv = 0; a.receiveDamage(10); a.receiveDamage(10)
    expect(s.combatTelemetry.shieldAbsorbed).toBeGreaterThan(0)
    expect(s.combatTelemetry.roleEvents).toBe(1)
    a.tick(HERO_DEFINITIONS['crimson-paladin'].specialCooldown)
    expect(a.activate()).toBe(true); a.receiveDamage(10)
    expect(s.combatTelemetry.roleEvents).toBe(2)
  })
})
