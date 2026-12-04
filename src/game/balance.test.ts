import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { BALANCE } from './config'
import { JOB, MAX_LEVEL, MAX_MOBS, BOSS_TIME, DURATION } from './constants'
import { HERO_DEFINITIONS } from './content/heroes'
import { WEAPON_SPECS } from './content/weapons/abilities'
import { BOSS_ATTACKS, BOSS_DEFINITIONS } from './content/bosses/definitions'
import { ENEMY_DEFINITIONS } from './content/enemies/definitions'
import { RELICS } from './content/relics/catalog'
import { OBJECTIVE_MODES } from './content/modes/definitions'
import { MODES } from '../meta/modes'
import { rollEventKind } from './events'
import { createHero, createState } from './state'
import { addXp } from './progression'
import { spawnInterval, spawnMob } from './spawn'

const hooks = { sfx: vi.fn(), message: vi.fn(), offerUpgrades: vi.fn(), end: vi.fn() }

describe('single-source numerical game balance', () => {
  it('loads all fifteen independent domain JSON files including Hall and candidate difficulty without losing legacy domains', () => {
    const domains = [
      'world', 'heroes', 'progression', 'skills', 'weapons', 'events', 'enemies',
      'combat', 'evolutions', 'modes', 'bosses', 'relics', 'meta', 'hall', 'difficulties',
    ] as const
    expect(Object.keys(BALANCE).sort()).toEqual([...domains].sort())
    for (const domain of domains) {
      const file = resolve(process.cwd(), 'src/game/balance', domain === 'hall' ? 'hall-effect-tuning.json' : `${domain}.json`)
      expect(existsSync(file), `${domain}.json must be independently editable`).toBe(true)
      expect(BALANCE[domain]).toEqual(JSON.parse(readFileSync(file, 'utf8')))
    }
    expect(existsSync(resolve(process.cwd(), 'src/game/balance/balance.json'))).toBe(false)
  })

  it('keeps Apex virtual budgets sorted, unique and positive without exposing a new normal mode', () => {
    const budgets=BALANCE.modes.apex.budgets
    expect(budgets).toEqual([...new Set(budgets)].sort((a,b)=>a-b))
    expect(budgets.every(n=>Number.isSafeInteger(n)&&n>0)).toBe(true)
    const preset=BALANCE.modes.apex.heroPreset
    expect(budgets).toContain(preset.budget)
    expect(Object.keys(preset.roots).sort()).toEqual(['crimson-paladin','knight','ranger','shadowblade','spirit-summoner','wizard'])
    expect(new Set(Object.values(preset.roots)).size).toBe(6)
    expect(Object.values(preset.ranks).reduce((sum,rank)=>sum+rank,0)+preset.rootRank).toBe(preset.budget)
    expect(Object.hasOwn(MODES,'apex')).toBe(false)
  })

  it('contains only Stage 02 difficulty candidates with finite positive coefficients within caps', () => {
    const { tiers, caps } = BALANCE.difficulties
    expect(Object.keys(tiers)).toEqual(['d0', 'd1', 'd2'])
    for (const tier of Object.values(tiers)) {
      for (const key of Object.keys(caps) as Array<keyof typeof caps>) {
        expect(Number.isFinite(tier[key])).toBe(true)
        expect(tier[key]).toBeGreaterThan(0)
        expect(tier[key]).toBeLessThanOrEqual(caps[key])
      }
      expect(tier.eligibleRewardBonus).toBeGreaterThanOrEqual(0)
      expect(tier.eligibleRewardBonus).toBeLessThanOrEqual(1)
    }
  })
  it('bounds isolated mastery candidates and stat oath budget', () => {
    const config=BALANCE.difficulties
    expect(Object.keys(config.masteryCandidates)).toEqual(['d3','d4','d5'])
    expect(Object.values(config.statOathCandidates).every(o=>o.points>0 && o.delta>0 && Object.hasOwn(config.caps,o.stat))).toBe(true)
    expect(config.masteryRewardCap).toBeLessThanOrEqual(1)
    expect(config.healingOathCandidate.multiplier).toBeGreaterThan(0)
    expect(config.healingOathCandidate.multiplier).toBeLessThan(1)
    expect(Number.isInteger(config.healingOathCandidate.points)).toBe(true)
    expect(config.healingOathCandidate.points).toBeGreaterThan(0)
    expect(config.healingOathCandidate.points).toBeLessThanOrEqual(config.oathPointCap)
    expect(Number.isSafeInteger(config.rerollOathCandidate.reduction)).toBe(true)
    expect(config.rerollOathCandidate.reduction).toBeGreaterThan(0)
    expect(Number.isSafeInteger(config.rerollOathCandidate.points)).toBe(true)
    expect(config.rerollOathCandidate.points).toBeGreaterThan(0)
    expect(config.rerollOathCandidate.points).toBeLessThanOrEqual(config.oathPointCap)
    expect(Number.isSafeInteger(config.bloodMoonOathCandidate.points)).toBe(true)
    expect(config.bloodMoonOathCandidate.points).toBeGreaterThan(0)
    expect(config.bloodMoonOathCandidate.points).toBeLessThanOrEqual(config.oathPointCap)
    expect(Number.isSafeInteger(config.chaosGateOathCandidate.points)).toBe(true)
    expect(config.chaosGateOathCandidate.points).toBeGreaterThan(0)
    expect(config.chaosGateOathCandidate.points).toBeLessThanOrEqual(config.oathPointCap)
  })

  it('validates the eight D2 faction compositions against the existing catalog', () => {
    const rosters=BALANCE.enemies.advancedEncounterRosters
    expect(rosters).toHaveLength(8)
    expect(new Set(rosters.map(r=>r.join(':'))).size).toBe(8)
    expect(rosters.every(r=>r.length>=2 && r.length<=4 && r.every(id=>Object.hasOwn(ENEMY_DEFINITIONS,id)))).toBe(true)
  })

  it('owns six preview trial role targets and the shared candidate deadline in modes.json', () => {
    const rules = BALANCE.modes.heroTrials
    expect(Object.keys(rules.roleTargets).sort()).toEqual([...Object.keys(JOB), ...Object.keys(HERO_DEFINITIONS)].sort())
    expect(Object.values(rules.roleTargets).every(n => Number.isSafeInteger(n) && n > 0)).toBe(true)
    expect(Number.isFinite(rules.timeTargetSeconds) && rules.timeTargetSeconds >= MODES.quick.duration!).toBe(true)
  })
  it('keeps all six hero starting stats in one typed configuration', () => {
    for (const id of ['knight', 'ranger', 'wizard'] as const) {
      const expected = BALANCE.heroes.classic[id]
      expect(createHero(id)).toMatchObject({
        hp: expected.hp, max: expected.hp, damage: expected.damage,
        speed: expected.speed, delay: expected.delay, range: expected.range,
      })
      expect(JOB[id]).toMatchObject(expected)
    }
    for (const id of ['shadowblade', 'spirit-summoner', 'crimson-paladin'] as const)
      expect(HERO_DEFINITIONS[id].stats).toEqual(BALANCE.heroes.special[id])
  })

  it('preserves distinct Ranger and Shadowblade roles while improving starting survival', () => {
    expect(createHero('ranger')).toMatchObject({ hp: 145, max: 145, damage: 24 })
    expect(HERO_DEFINITIONS.shadowblade.stats.hp).toBe(135)
    expect(JOB.ranger.range).toBeGreaterThan(JOB.wizard.range)
    expect(HERO_DEFINITIONS.shadowblade.stats.speed).toBeGreaterThan(JOB.ranger.speed)
    expect(JOB.ranger.hp).toBeLessThan(JOB.knight.hp)
    expect(HERO_DEFINITIONS.shadowblade.stats.hp).toBeLessThan(HERO_DEFINITIONS['crimson-paladin'].stats.hp)
  })

  it('centralizes XP thresholds, rarity weights and the full upgrade level caps', () => {
    expect(createHero('knight').need).toBe(BALANCE.progression.initialXp)
    const state = createState()
    state.hero = createHero('knight')
    state.mode = 'play'
    addXp(state, state.hero.need, hooks)
    expect(state.hero.need).toBe(Math.round(BALANCE.progression.initialXp
      * BALANCE.progression.growthMultiplier + BALANCE.progression.growthFlat))
    expect(MAX_LEVEL).toEqual(BALANCE.skills.maxLevels)
    expect(Object.values(BALANCE.progression.rarityWeights).every(weight => weight > 0)).toBe(true)
  })

  it('keeps chest and shrine rolls normalized and based on their configured weights', () => {
    const weights = BALANCE.events.weights
    expect(Object.values(weights).reduce((sum, n) => sum + n, 0)).toBeCloseTo(1, 9)
    expect(rollEventKind(() => 0)).toBe('chest')
    expect(rollEventKind(() => weights.chest + 0.001)).toBe('shrine')
    expect(rollEventKind(() => 0.99999)).toBe('challenge')
  })

  it('keeps map events frequent, reachable and bounded throughout a run', () => {
    const events = BALANCE.events
    expect(events.spawnChance).toBeGreaterThanOrEqual(0.9)
    expect(events.spawnChance).toBeLessThanOrEqual(1)
    expect(events.firstSpawnAt).toBeLessThanOrEqual(4)
    expect(events.sceneSpawnDelay).toBeLessThanOrEqual(4)
    for (const settings of [events, events.interactive]) {
      expect(settings.spawnIntervalBase).toBeGreaterThan(0)
      expect(settings.spawnIntervalBase + settings.spawnIntervalVariation).toBeLessThanOrEqual(8)
      expect(settings.lifetime).toBeGreaterThanOrEqual(28)
      expect(settings.maxActive).toBeGreaterThanOrEqual(3)
      expect(settings.maxActive).toBeLessThanOrEqual(4)
    }
    expect(events.interactive.maxRadius).toBeGreaterThan(events.interactive.minRadius)
    const placement = events.legacyPlacement
    expect(placement.minRadius).toBeGreaterThan(0)
    expect(placement.minExtraRadius).toBeGreaterThan(0)
    expect(placement.maxExtraRadius).toBeGreaterThanOrEqual(placement.minExtraRadius)
    expect(placement.viewportWidthFactor).toBeGreaterThan(0)
    expect(Number.isInteger(events.placementRetries)).toBe(true)
    expect(events.placementRetries).toBeGreaterThan(0)
    for (const settings of [placement, events.interactive]) {
      expect(settings.terrainClearance).toBeGreaterThan(0)
      expect(settings.minSeparation).toBeGreaterThan(0)
      expect(settings.mobClearance).toBeGreaterThan(0)
    }
    expect(events.interactive.approachClearance).toBeGreaterThan(0)
    expect(events.interactive.legacyMarkerClearance).toBeGreaterThan(0)
  })

  it('keeps boss telegraphs, expanded factions and relic effects synchronized with JSON', () => {
    expect(BOSS_ATTACKS).toEqual(BALANCE.bosses.attacks)
    for (const id of Object.keys(BOSS_DEFINITIONS) as Array<keyof typeof BOSS_DEFINITIONS>)
      expect(BOSS_DEFINITIONS[id].health).toBe(BALANCE.bosses.health[id])
    for (const id of Object.keys(ENEMY_DEFINITIONS) as Array<keyof typeof ENEMY_DEFINITIONS>)
      expect(ENEMY_DEFINITIONS[id]).toMatchObject(BALANCE.enemies.factions[id])
    expect(RELICS).toHaveLength(Object.keys(BALANCE.relics.items).length)
    for (const relic of RELICS) {
      const slug = relic.id.replace(/^relics:/, '') as keyof typeof BALANCE.relics.items
      expect(relic.maxStacks).toBe(BALANCE.relics.items[slug].maxStacks)
      expect(relic.bonuses).toEqual(BALANCE.relics.items[slug].bonuses)
      expect(relic.weight).toBeCloseTo(
        BALANCE.relics.rarityWeights[relic.rarity] * (relic.cursed ? BALANCE.relics.curseWeightMultiplier : 1))
    }
  })

  it('keeps all mode difficulty multipliers, encounter timing and rewards in JSON', () => {
    for (const id of ['quick', 'standard', 'endless', 'challenge'] as const) {
      expect(MODES[id].duration).toBe(BALANCE.modes.classic[id].duration)
      expect(MODES[id].bossAt).toBe(BALANCE.modes.classic[id].bossAt)
    }
    expect(MODES.quick.modifiers).toEqual(BALANCE.modes.normalModifiers)
    expect(MODES.challenge.modifiers).toEqual({
      enemyHp: BALANCE.modes.classic.challenge.enemyHp,
      enemyDamage: BALANCE.modes.classic.challenge.enemyDamage,
      spawnFrequency: BALANCE.modes.classic.challenge.spawnFrequency,
    })
    expect(MODES.endless.modifiers.spawnFrequency).toBe(BALANCE.modes.classic.endless.spawnFrequency)
    for (const id of Object.keys(OBJECTIVE_MODES) as Array<keyof typeof OBJECTIVE_MODES>)
      expect(OBJECTIVE_MODES[id]).toMatchObject(BALANCE.modes.objectives[id])
  })

  it('rejects impossible or malformed numeric balance inputs', () => {
    const nonnegative = (value: unknown): void => {
      if (typeof value === 'number') {
        expect(Number.isFinite(value)).toBe(true)
      } else if (value && typeof value === 'object') {
        for (const entry of Object.values(value)) nonnegative(entry)
      }
    }
    nonnegative(BALANCE)
    expect(Object.values(BALANCE.events.weights).reduce((sum, n) => sum + n, 0)).toBeCloseTo(1)
    for (const weight of Object.values(BALANCE.events.weights))
      expect(weight).toBeGreaterThanOrEqual(0)
    expect(BALANCE.progression.growthMultiplier).toBeGreaterThan(1)
    for (const hero of [...Object.values(BALANCE.heroes.classic), ...Object.values(BALANCE.heroes.special)]) {
      expect(hero.hp).toBeGreaterThan(0)
      expect(hero.damage).toBeGreaterThan(0)
      expect(hero.delay).toBeGreaterThan(0)
    }
  })

  it('shares world, enemy and weapon balancing without changing collision contracts', () => {
    expect(MAX_MOBS).toBe(BALANCE.world.maxMobs)
    expect(BOSS_TIME).toBe(BALANCE.world.bossTime)
    expect(DURATION).toBe(BALANCE.world.duration)
    expect(spawnInterval(0, 0)).toBe(BALANCE.enemies.intervalBase)
    expect(WEAPON_SPECS).toHaveLength(Object.keys(BALANCE.weapons.intervals).length)
    for (const spec of WEAPON_SPECS)
      expect(spec.interval).toBe(BALANCE.weapons.intervals[spec.key])
    const state = createState()
    state.hero = createHero('knight')
    state.W = 800
    state.H = 600
    spawnMob(state, 'boss')
    expect(state.mobs[0]!.max).toBe(BALANCE.enemies.baseHp.boss)
  })
})


it('bounds the separate Mythic Rush candidate readiness and intermission values', () => {
  const rule = BALANCE.modes.mythicRush
  expect(rule.bossReadySeconds).toHaveLength(4)
  expect(rule.bossReadySeconds.every((at,index)=>Number.isFinite(at)&&at>0&&at<rule.timeLimitSeconds&&(index===0||at>rule.bossReadySeconds[index-1]!))).toBe(true)
  expect(Number.isFinite(rule.timeLimitSeconds)).toBe(true)
  expect(rule.healMissingFraction).toBeGreaterThan(0)
  expect(rule.healMissingFraction).toBeLessThan(1)
})

it('bounds the isolated D3 candidate with the existing shared difficulty caps', () => {
  const tier = BALANCE.difficulties.masteryCandidates.d3
  const caps = BALANCE.difficulties.caps
  for (const key of ['enemyHp','enemyDamage','enemySpeed','spawnFrequency'] as const) {
    expect(Number.isFinite(tier[key])).toBe(true)
    expect(tier[key]).toBeGreaterThan(0)
    expect(tier[key]).toBeLessThanOrEqual(caps[key])
  }
  expect(tier.eligibleRewardBonus).toBeGreaterThan(0)
  expect(tier.eligibleRewardBonus).toBeLessThan(1)
})

it('bounds Eternal Hunter candidate pursuit selection with known catalog actors',()=>{
  const rule=BALANCE.difficulties.eternalHunterOathCandidate
  expect(Number.isSafeInteger(rule.periodPulses)).toBe(true)
  expect(rule.periodPulses).toBeGreaterThan(0)
  expect(rule.maxShare).toBeGreaterThanOrEqual(1/rule.periodPulses)
  expect(rule.maxShare).toBeLessThanOrEqual(.5)
  expect(rule.pursuitKinds.length).toBeGreaterThan(0)
  expect(new Set(rule.pursuitKinds).size).toBe(rule.pursuitKinds.length)
  for(const kind of rule.pursuitKinds)expect(Object.hasOwn(ENEMY_DEFINITIONS,kind)).toBe(true)
})

it('covers the full existing enemy catalog with finite candidate encounter threat weights',()=>{
  const {encounterThreatWeights,encounterThreatBudget,encounterEliteThreat}=BALANCE.enemies
  expect(Object.keys(encounterThreatWeights).sort()).toEqual([...Object.keys(BALANCE.enemies.baseHp),...Object.keys(BALANCE.enemies.factions)].sort())
  expect(Object.values(encounterThreatWeights).every(v=>Number.isInteger(v)&&v>0&&v<=encounterEliteThreat)).toBe(true)
  expect(encounterThreatBudget).toBeGreaterThan(encounterEliteThreat)
})


it('bounds the EL01 Ironwall candidate by a nonzero vulnerable interval and damage multiplier', () => {
  const rule = BALANCE.enemies.ironwallCandidate
  expect(Number.isFinite(rule.periodSeconds)).toBe(true)
  expect(rule.activeSeconds).toBeGreaterThan(0)
  expect(rule.activeSeconds).toBeLessThan(rule.periodSeconds)
  expect(rule.damageMultiplier).toBeGreaterThan(0)
  expect(rule.damageMultiplier).toBeLessThan(1)
})

it('bounds the EL02 Fury candidate and preserves positive recovery for each compatible actor',()=>{
  const rule=BALANCE.enemies.furyCandidate
  expect(rule.hpThreshold).toBeGreaterThan(0)
  expect(rule.hpThreshold).toBeLessThan(1)
  expect(rule.attackRateMultiplier).toBeGreaterThan(1)
  expect(new Set(rule.kinds).size).toBe(rule.kinds.length)
  expect(rule.kinds.length).toBeGreaterThan(0)
  for(const kind of rule.kinds) {
    expect(Object.hasOwn(ENEMY_DEFINITIONS,kind)).toBe(true)
    const def=ENEMY_DEFINITIONS[kind as keyof typeof ENEMY_DEFINITIONS]
    expect((def.windup+def.recover)/rule.attackRateMultiplier-def.windup).toBeGreaterThan(0)
  }
})

it('requires a finite positive EL04 Frost radius and at least one second warning', () => {
  const rule = BALANCE.enemies.frostCandidate
  expect(Number.isFinite(rule.radius)).toBe(true)
  expect(rule.radius).toBeGreaterThan(0)
  expect(Number.isFinite(rule.warningSeconds)).toBe(true)
  expect(rule.warningSeconds).toBeGreaterThanOrEqual(1)
})


it('keeps the E05 candidate stats in its owning balance domain', () => {
  const rule = BALANCE.enemies.spellguardCandidate
  expect(rule).toMatchObject({ hp: 200, damage: 22 })
  expect(rule.contactDamage).toBeGreaterThan(0)
})

it('bounds the EL05 Swift candidate to a finite burst window',()=>{
  const rule=BALANCE.enemies.swiftCandidate
  expect(Number.isFinite(rule.periodSeconds)).toBe(true)
  expect(rule.activeSeconds).toBeGreaterThan(0)
  expect(rule.activeSeconds).toBeLessThan(rule.periodSeconds)
  expect(Number.isFinite(rule.speedMultiplier)).toBe(true)
  expect(rule.speedMultiplier).toBeGreaterThan(1)
})

it('keeps the Revenge candidate warning bounded, visible and on compatible catalog actors',()=>{
  const rule=BALANCE.enemies.revengeCandidate
  expect(Number.isFinite(rule.delaySeconds)).toBe(true)
  expect(rule.delaySeconds).toBeGreaterThanOrEqual(1)
  expect(Number.isFinite(rule.radius)).toBe(true)
  expect(rule.radius).toBeGreaterThan(0)
  expect(rule.kinds.length).toBeGreaterThan(0)
  expect(new Set(rule.kinds).size).toBe(rule.kinds.length)
  for(const kind of rule.kinds) expect(Object.hasOwn(ENEMY_DEFINITIONS,kind)).toBe(true)
})

it('bounds the EL06 candidate slow and its compatible projectile owner',()=>{
  const rule=BALANCE.enemies.erosionCandidate
  expect(rule.durationSeconds).toBe(2)
  expect(rule.speedMultiplier).toBe(.9)
  expect(rule.kinds).toEqual(['dark-archer'])
  for(const kind of rule.kinds) expect(Object.hasOwn(ENEMY_DEFINITIONS,kind)).toBe(true)
})


it('keeps the E07 candidate stats and readable warning in its owning balance domain', () => {
  const rule = BALANCE.enemies.moltenBomberCandidate
  expect(rule).toMatchObject({ hp: 52, damage: 16, delaySeconds: 1 })
  expect(rule.contactDamage).toBeGreaterThan(0)
  expect(rule.radius).toBeGreaterThan(0)
  expect(Object.values(rule).every(Number.isFinite)).toBe(true)
})
