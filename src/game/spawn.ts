// Mob spawning (original spawnMob + the spawn/boss section of update()).
import { BALANCE } from './config'
import { startBossTiming } from './combat-telemetry'
import { describeWave, type OrdinaryEncounter } from './content/director'
import { MAX_MOBS, TAU } from './constants'
import { getMode } from '../meta/modes'
import { runModifiers } from './content/difficulty/run-config'
import { rand, random } from './math'
import type { GameHooks, GameState, Mob, MobType, Point } from './types'
import { pointIsClear } from './world'
import type { FactionBridge } from './content/enemies/integration'
import { ENEMY_DEFINITIONS, type FactionKind } from './content/enemies/definitions'

const FACTION_IDS = Object.keys(ENEMY_DEFINITIONS) as FactionKind[]
const FACTION_COMPOSITIONS: Partial<Record<OrdinaryEncounter, readonly FactionKind[]>> = {
  'swarm-rush': ['fire-imp', 'phantom'], encirclement: ['shadow-assassin', 'phantom'],
  'elite-invasion': ['shield-guardian', 'berserker'], 'ranged-assault': ['dark-archer', 'frost-wraith'],
  'titan-march': ['crystal-sentinel', 'shield-guardian'], 'treasure-rush': ['necromancer', 'plague-carrier'],
  'eclipse-surge': ['crystal-sentinel', 'shadow-assassin'],
}
const BASE_HP: Record<MobType, number> = BALANCE.enemies.baseHp

interface OrdinarySpawn { type: MobType; elite: boolean; angle?: number; rewardXpMultiplier?: number; point?: Point; objectiveWave?: boolean; telegraphSeconds?: number }

/** Bounded placement search shared by ordinary and faction waves, including the opening. */
export function clearSpawnPoint(s: GameState, angle: number, radiusX: number, radiusY = radiusX, clearance = 32) {
  const hero = s.hero!
  for (let attempt = 0; attempt < 8; attempt++) {
    const theta = angle + attempt * .71
    const x = hero.x + Math.cos(theta) * radiusX, y = hero.y + Math.sin(theta) * radiusY
    if (pointIsClear(s.currentScene, { x, y }, clearance)) return { x, y }
  }
  return null
}

export function spawnMob(s: GameState, type?: 'boss', otherLiving = 0, planned?: OrdinarySpawn, safePlacement: boolean | 'opening' = false, threat?: GameState['encounterThreat']): Mob | undefined {
  const hero = s.hero
  // Boss spawns even when the normal crowd budget is exhausted.
  if (!hero || s.mobs.length + otherLiving >= MAX_MOBS + (type === 'boss' ? 1 : 0)) return
  const boss = type === 'boss'
  const r = Math.max(BALANCE.enemies.initialSpawnRadius, Math.min(s.W, s.H) * BALANCE.enemies.spawnRadiusScale) + rand(BALANCE.enemies.spawnRadiusMinOffset, BALANCE.enemies.spawnRadiusMaxOffset)
  const a = planned?.angle ?? rand(0, TAU)
  const t: MobType = boss ? 'boss' : planned?.type ?? (s.time >= BALANCE.enemies.warlockStartTime && random() < BALANCE.enemies.warlockChance ? 'warlock' : random() < 0.43 ? 'slime' : random() < 0.54 ? 'bat' : random() < 0.84 ? 'goblin' : 'golem')
  const lvl = Math.floor(s.time / BALANCE.enemies.levelPeriodSeconds)
  const elite = !boss && (planned?.elite ?? (s.time >= BALANCE.enemies.eliteStartTime && random() < BALANCE.enemies.eliteChance))
  const cost = threat && !boss ? elite ? BALANCE.enemies.encounterEliteThreat : BALANCE.enemies.encounterThreatWeights[t] : 0
  if (threat && cost > threat.remaining) return
  const modifiers = runModifiers(s)
  const hp = Math.round((BASE_HP[t] + lvl * (t === 'boss' ? BALANCE.enemies.bossHpPerLevel : BALANCE.enemies.hpPerLevel)) * (elite ? BALANCE.enemies.eliteHpMultiplier : 1) * modifiers.enemyHp)
  let x = hero.x + Math.cos(a) * r, y = hero.y + Math.sin(a) * r
  if (planned?.point) {
    if (!pointIsClear(s.currentScene, planned.point, 32)) return
    x = planned.point.x; y = planned.point.y
  } else if (planned || safePlacement) {
    // Keep the existing nearby opening ring; later pulses remain offscreen.
    const distance = safePlacement === 'opening' ? r : Math.max(r, Math.min(1600, Math.hypot(s.W / 2 + 32, s.H / 2 + 32)))
    const point = clearSpawnPoint(s, a, distance)
    if (!point) return
    x = point.x; y = point.y
  }
  const mob: Mob = {
    x,
    y,
    type: t,
    hp,
    max: hp,
    r: t === 'boss' ? 48 : t === 'golem' ? 30 : t === 'warlock' ? 22 : t === 'goblin' ? 20 : 18,
    speed: (BALANCE.enemies.baseSpeed[t] + lvl * BALANCE.enemies.speedPerLevel[t]) * (modifiers.enemySpeed ?? 1),
    dmg: Math.round((t === 'boss' ? BALANCE.enemies.bossDamage : (BALANCE.enemies.baseDamage + lvl * BALANCE.enemies.damagePerLevel) * (elite ? BALANCE.enemies.eliteDamageMultiplier : 1)) * modifiers.enemyDamage),
    elite,
    ...(planned?.objectiveWave ? { objectiveWave: true } : {}),
    ...(planned?.telegraphSeconds ? { ai: { state: 'recover' as const, timer: planned.telegraphSeconds, attack: 'pounce' as const, aimX: x, aimY: y, dirX: 0, dirY: 0, cycle: 0 } } : {}),
    ...(planned?.rewardXpMultiplier ? { rewardXpMultiplier: planned.rewardXpMultiplier } : {}),
    phase: rand(0, 8),
    hit: 0,
    slow: 0,
    stagger: 0,
    kx: 0,
    ky: 0,
  }
  s.mobs.push(mob)
  if (threat) threat.remaining -= cost
  if (boss) startBossTiming(s, 'legacy')
  return mob
}

export const sceneBonus = (currentScene: number): number => BALANCE.enemies.sceneSpawnBonuses[currentScene] ?? 0

export const spawnInterval = (time: number, currentScene: number, frequency = 1): number =>
  Math.max(BALANCE.enemies.intervalFloor, BALANCE.enemies.intervalBase - time * BALANCE.enemies.intervalTimeFactor - sceneBonus(currentScene)) / frequency

export function ordinarySpawnsAllowed(s: GameState): boolean {
  return describeWave(s.runMode, s.directorSeed, s.time).stage !== 'recovery'
}

/** Only called on a spawn pulse, never in the render loop. */
function encounterSpawn(encounter: OrdinaryEncounter, index: number, angle: number): OrdinarySpawn | undefined {
  switch (encounter) {
    case 'swarm-rush': return { type: index % 2 ? 'bat' : 'slime', elite: false, angle }
    case 'encirclement': return { type: 'goblin', elite: false, angle: angle + index * Math.PI * 0.75 }
    case 'elite-invasion': return { type: index % 2 ? 'goblin' : 'golem', elite: true, angle }
    case 'ranged-assault': return { type: index % 2 ? 'slime' : 'warlock', elite: false, angle }
    case 'titan-march': return { type: 'golem', elite: index % 2 === 0, angle }
    case 'treasure-rush': return { type: 'goblin', elite: false, angle, rewardXpMultiplier: BALANCE.combat.treasureRushXpMultiplier }
    case 'eclipse-surge': return { type: index % 2 ? 'warlock' : 'goblin', elite: index % 2 === 0, angle }
    default: return undefined
  }
}

/** The only ordinary spawn scheduler, including initial and faction reinforcements. */
export function spawnOpeningWave(s: GameState, factions?: FactionBridge): void {
  if (!s.hero) return
  for (let i = 0; i < 12; i++) spawnMob(s, undefined, factions?.runtime.enemies.length ?? 0, undefined, 'opening')
  if (!factions) return
  for (let i = 0; i < 4 && factions.availableSpawnSlots(s) > 0; i++) {
    const kind = FACTION_IDS[s.factionSpawnSequence++ % FACTION_IDS.length]!
    const point = clearSpawnPoint(s, i * Math.PI / 2, 320, 230)
    if (point) factions.spawn(s, kind, point.x, point.y)
  }
}

/** A08 candidate: replace one scheduled slot per eligible complete roster period. */
export function selectPursuitPulseKind(roster: readonly FactionKind[], sequence: number, enabled: boolean): FactionKind {
  const rule = BALANCE.difficulties.eternalHunterOathCandidate
  const base = roster[sequence % roster.length]!
  if (!enabled) return base
  const slot = sequence % rule.periodPulses
  if (rule.periodPulses % roster.length !== 0 || slot >= roster.length) return base
  const replacement = roster.findIndex(kind => !rule.pursuitKinds.includes(kind))
  if (slot !== replacement) return base
  const share = roster.filter(kind => rule.pursuitKinds.includes(kind)).length / roster.length
  if (share + 1 / rule.periodPulses > rule.maxShare) return base
  return rule.pursuitKinds[0] as FactionKind
}

function factionPulse(s: GameState, factions: FactionBridge, encounter: OrdinaryEncounter, allow: boolean, threat?: GameState['encounterThreat']): void {
  const window = Math.floor(s.time * (s.difficulty?.unscaledModifiers.spawnFrequency ?? 1) / BALANCE.enemies.factionSpawnInterval)
  if (window <= s.factionSpawnWindow) return
  s.factionSpawnWindow = window
  const hero = s.hero
  if (!allow || !hero || factions.availableSpawnSlots(s) === 0) return
  // D2 candidate uses existing authored identities and the same pulse budget.
  const wave = s.difficulty?.difficulty === 'd2' ? describeWave(s.runMode, s.directorSeed, s.time) : null
  const advanced = BALANCE.enemies.advancedEncounterRosters
  const roster: readonly FactionKind[] = wave?.stage === 'assault'
    ? advanced[((wave.cycle + s.directorSeed) % advanced.length + advanced.length) % advanced.length]! as FactionKind[]
    : FACTION_COMPOSITIONS[encounter] ?? FACTION_IDS
  const sequence = s.factionSpawnSequence++
  const radius = Math.min(1600, Math.max(320, Math.hypot(s.W / 2 + 36, s.H / 2 + 36)))
  const point = clearSpawnPoint(s, sequence * 2.399963229728653, radius)
  if (!point) return
  const affix = encounter === 'elite-invasion' || encounter === 'titan-march' ? factions.chooseAffix() : null
  const pursuit = s.difficulty && 'eternalHunter' in s.difficulty && s.difficulty.eternalHunter
  const kind = selectPursuitPulseKind(roster, sequence, pursuit === true)
  const cost = threat ? affix ? BALANCE.enemies.encounterEliteThreat : BALANCE.enemies.encounterThreatWeights[kind] : 0
  if (threat && cost > threat.remaining) return
  const spawned = factions.spawn(s, kind, point.x, point.y, { ...(affix ? {affix} : {}), ...(encounter === 'treasure-rush' ? {rewardXpMultiplier:BALANCE.combat.treasureRushXpMultiplier} : {}) })
  if (spawned && threat) threat.remaining -= cost
}

/** Counts down `spawnT`, spawns the wave (plus a 32%+ extra after 38s) and the boss after 92s. */
export function tickSpawning(s: GameState, dt: number, hooks: GameHooks, spawnBoss?: (state: GameState, hooks: GameHooks) => void, otherLiving = 0, factions?: FactionBridge): void {
  // Chaos has an explicit objective-owned cohort scheduler.
  if (s.runMode === 'chaos-arena') return
  s.spawnT -= dt
  if (s.spawnT <= 0) {
    const wave = describeWave(s.runMode, s.directorSeed, s.time)
    const stage = wave.stage
    // M03 changes composition only, retaining the existing pulse, cadence and cap.
    const epoch = BALANCE.modes.endlessAbyss
    const phase = s.runMode === 'endless-eclipse' && s.endgameModifiers && stage === 'assault'
      ? epoch.phases[Math.floor(s.time / epoch.epochSeconds) % epoch.phases.length] : undefined
    const bloodMoon = stage === 'assault' && wave.encounter === 'swarm-rush' && s.difficulty && 'bloodMoonHorde' in s.difficulty && s.difficulty.bloodMoonHorde
    const encounter: OrdinaryEncounter = stage === 'assault' && s.heroTrialEncounter ? s.heroTrialEncounter.assault : bloodMoon ? 'elite-invasion' : phase === 'variants' ? 'ranged-assault'
      : phase === 'elites' ? 'elite-invasion' : wave.encounter
    let threat: GameState['encounterThreat']
    if (s.difficulty?.difficulty === 'd2' && stage === 'assault') {
      if (s.encounterThreat?.cycle !== wave.cycle) s.encounterThreat = { cycle: wave.cycle, remaining: BALANCE.enemies.encounterThreatBudget }
      threat = s.encounterThreat
    }
    const cadence = s.heroTrialEncounter && stage === 'assault' ? encounter : wave.encounter
    const frequency = runModifiers(s).spawnFrequency
    const multiplier = stage === 'assault' ? BALANCE.enemies.assaultIntervalMultiplier * BALANCE.enemies.encounterIntervalMultipliers[cadence]
      : stage === 'reward' ? BALANCE.enemies.rewardIntervalMultiplier : 1
    s.spawnT = Math.max(BALANCE.enemies.intervalFloor / frequency, spawnInterval(s.time, s.currentScene, frequency) * multiplier)
    if (stage !== 'recovery') {
      if (stage === 'assault') {
        const angle = rand(0, TAU)
        const index = Math.floor(s.time / Math.max(s.spawnT, 0.18))
        const plan = encounterSpawn(encounter, index, angle)
        // Keep one clear sector in a pincer; never create a full blocking ring.
        spawnMob(s, undefined, otherLiving, encounter === 'elite-invasion' ? encounterSpawn(encounter, 0, angle) : plan, false, threat)
        if (cadence === 'encirclement' || cadence === 'swarm-rush' || (s.time > BALANCE.enemies.extraSpawnAfterSeconds && random() < BALANCE.enemies.extraSpawnChance + sceneBonus(s.currentScene))) {
          spawnMob(s, undefined, otherLiving, encounterSpawn(encounter, index + 1, angle + Math.PI * 0.5), false, threat)
        }
      } else {
        spawnMob(s, undefined, otherLiving, undefined, true)
        if (s.time > BALANCE.enemies.extraSpawnAfterSeconds && random() < BALANCE.enemies.extraSpawnChance + sceneBonus(s.currentScene)) spawnMob(s, undefined, otherLiving, undefined, true)
      }
    }
    if (factions) factionPulse(s, factions, encounter, stage !== 'recovery', threat)
  }
  if (!s.bossSpawned && s.time > getMode(s.runMode).bossAt) {
    if (spawnBoss) spawnBoss(s, hooks)
    else {
      s.bossSpawned = true
      const spawned = spawnMob(s, 'boss', factions?.runtime.enemies.length ?? otherLiving)
      if (spawned) hooks.onLegacyBossSpawn?.()
      hooks.sfx('boss')
      hooks.message('⚠ 魔王降臨！')
    }
  }
}
