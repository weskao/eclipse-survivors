import { tuning } from './balance'
import type { HeroId, JobDef, JobId, MobType, SkillRarity, UpgradeId, WorldEventKind } from './types'
import type { SpecializationId } from './content/heroes'
import type { WeaponKey } from './content/weapons/runtime'
import type { BossId } from './content/bosses/definitions'
import type { ChapterBossId } from './content/chapters/encounter'
import type { ObjectiveModeId } from './content/modes/definitions'

type CombatStats = Pick<JobDef, 'hp' | 'speed' | 'damage' | 'delay' | 'range'>

/**
 * Single source of truth for player-facing and gameplay balance.
 * Edit the appropriate balance/<domain>.json and register new domains in balance/index.ts.
 * Existing callers continue to access one typed BALANCE object.
 * Type-checking catches missing hero, skill, rarity, enemy and weapon keys.
 * Treat imported balance values as immutable during a run.
 */
export const BALANCE = Object.freeze(tuning satisfies {
  world: { totalEclipseCandidate: { firstWarningAt:number; periodSeconds:number; warningSeconds:number; releaseVisualSeconds:number; radius:number; innerRadius:number; corruptionDamage:number; invasionCount:number; invasionRadius:number; minSpawnDistance:number; markerRadius:number }; shatteredHeavenCandidate: { firstWarningAt:number; periodSeconds:number; warningSeconds:number; releaseVisualSeconds:number; radius:number; innerRadius:number; damage:Record<'light'|'dark'|'rift',number> } }
  difficulties: { tiers: Record<'d0' | 'd1' | 'd2', { enemyHp: number; enemyDamage: number; enemySpeed: number; spawnFrequency: number; eligibleRewardBonus: number }>; caps: { enemyHp: number; enemyDamage: number; enemySpeed: number; spawnFrequency: number }; healingOathCandidate: { multiplier: number; points: number }; rerollOathCandidate: { reduction: number; points: number }; bloodMoonOathCandidate: { points: number }; chaosGateOathCandidate: { points: number }; eternalHunterOathCandidate: { points: number; periodPulses: number; maxShare: number; pursuitKinds: readonly string[] }; environmentOathCandidates: Record<'soul-sanctum'|'eclipse-corruption', { points:number; firstWarningAt:number; periodSeconds:number; warningSeconds:number; releaseVisualSeconds:number; radius:number; innerRadius:number; damage:number }>; bossOathCandidate: { points: Record<'awakened-kings'|'final-trial',number> } }
  heroes: { classic: Record<JobId, CombatStats>; special: Record<SpecializationId, CombatStats>; specialCooldowns: Record<SpecializationId, number> }
  progression: { rarityWeights: Record<SkillRarity, number> }
  skills: { maxLevels: Record<UpgradeId, number> }
  weapons: { intervals: Record<WeaponKey, number> }
  events: { weights: Record<WorldEventKind, number>; shatteredHeavenCandidate: { altarHpCost:number; altarXpReward:number; altarXpCost:number; altarHeal:number; sealGuardianCount:number; sealSeconds:number; sealXpReward:number } }
  enemies: { phantomHunterCandidate: { hp: number; damage: number; contactDamage: number; dashSpeed: number; dashSeconds: number }; abyssPriestCandidate: { hp: number; damage: number; contactDamage: number; fraction: number; durationSeconds: number; periodSeconds: number; radius: number; maxRecipients: number }; nightSniperCandidate: { hp: number; damage: number; contactDamage: number }; corruptionApostleCandidate: { hp: number; damage: number; contactDamage: number; radius: number; warningSeconds: number; lifetimeSeconds: number }; spellguardCandidate: { hp: number; damage: number; contactDamage: number }; frostCandidate: { radius: number; warningSeconds: number }; soulLinkCandidate: { fraction: number; maxShield: number; durationSeconds: number }; furyCandidate: { hpThreshold: number; attackRateMultiplier: number; kinds: readonly string[] }; ironwallCandidate: { periodSeconds: number; activeSeconds: number; damageMultiplier: number }; voidWalkerCandidate: { hp: number; damage: number; contactDamage: number; windupSeconds: number; stepDistance: number; stopDistance: number }; frostWeaverCandidate: { hp: number; damage: number; contactDamage: number; length: number; radius: number; warningSeconds: number; slowSeconds: number; speedMultiplier: number }; ragebreakerCandidate: { hp: number; damage: number; contactDamage: number; windupSeconds: number }; astralArtilleryCandidate: { hp: number; damage: number; contactDamage: number }; moltenBomberCandidate: { hp: number; damage: number; contactDamage: number; delaySeconds: number; radius: number }; quakeCandidate: { windupSeconds: number; radius: number }; erosionCandidate: { durationSeconds: number; speedMultiplier: number; kinds: readonly string[] }; revengeCandidate: { delaySeconds: number; radius: number; kinds: readonly string[] }; swiftCandidate: { periodSeconds: number; activeSeconds: number; speedMultiplier: number }; baseHp: Record<MobType, number>; contactDamage: Record<MobType | keyof typeof tuning.enemies.factions | BossId | ChapterBossId, number> }
  bosses: { bossOathCandidates: Record<BossId,{ phases: readonly { attack: string; pattern: string; offset:number }[]; terminal: { attack:string; pattern:string; offset:number } }>; masteryHealthCandidate: Record<BossId, number>; health: Record<BossId, number>; contactDamage: number; summonDamage: number }
  modes: { heroTrials: { timeTargetSeconds: number; roleTargets: Record<HeroId, number> }; endlessAbyss: { epochSeconds:number; phases:readonly string[]; hazard:{ firstWarningAt:number; periodSeconds:number; warningSeconds:number; releaseVisualSeconds:number; radius:number; innerRadius:number; damage:number } }; mythicRush: { bossReadySeconds: number[]; timeLimitSeconds: number; healMissingFraction: number }; chaosRotation: { intervalSeconds: number }; objectives: Record<ObjectiveModeId, {
    timeLimitSeconds: number | null; surviveSeconds: number | null
    bossReadySeconds: number[]; relicReadySeconds: number[]
    waveReadySeconds: number[]; majorEventIntervalSeconds: number | null
    rewardEmbers: number; enemyHp: number; enemyDamage: number; spawnFrequency: number
  }> }
  relics: { items: Record<string, { maxStacks: number; bonuses: Record<string, number> }> }
  meta: {
    research: Record<'power' | 'vitality' | 'insight' | 'scavenging' | 'ember-study', {
      maxRank: number; firstCost: number; costStep: number; lateCostStartRank: number
      lateCostStep: number; benefitPerRank: number
    }>
    runRewards: {
      killDivisor: number; secondsDivisor: number; victoryEmbers: number; baseMultiplier: number
      masteryBaseXp: number; masteryKillsDivisor: number; masteryVictoryXp: number
      masteryXpMax: number; masteryMaxLevel: number; masteryLevelDivisor: number
    }
    achievementEmbers: Record<string, number>
    milestoneEmbers: Record<string, number>
    startingEquipment: Record<string, { cost: number; masteryLevel: number }>
    startingBonuses: Record<string, { cost: number; bonus: number }>
  }
})

export type ResearchId = keyof typeof BALANCE.meta.research

/** Pricing at the current owned rank. Existing first three prices are preserved for legacy saves. */
export function researchCost(id: ResearchId, ownedRank: number): number {
  const def = BALANCE.meta.research[id]
  const lateRanks = Math.max(0, ownedRank - def.lateCostStartRank)
  return def.firstCost + ownedRank * def.costStep + lateRanks * lateRanks * def.lateCostStep
}
