import type { HeroId } from '../../types'
import { BALANCE } from '../../config'
import type { RunStats } from '../../../meta/types'
import { MODES } from '../../../meta/modes'
import type { OrdinaryEncounter } from '../director'
import type { BossId } from '../bosses/definitions'

export const FIRST_HERO_TRIALS = Object.freeze({
  'hero-trial:knight:1': 'knight',
  'hero-trial:ranger:1': 'ranger',
  'hero-trial:wizard:1': 'wizard',
  'hero-trial:shadowblade:1': 'shadowblade',
  'hero-trial:spirit-summoner:1': 'spirit-summoner',
  'hero-trial:crimson-paladin:1': 'crimson-paladin',
} as const satisfies Record<`hero-trial:${HeroId}:1`, HeroId>)
export const HERO_TRIAL_TIERS = [1, 2, 3] as const
export type HeroTrialTier = typeof HERO_TRIAL_TIERS[number]
export type HeroTrialId = `hero-trial:${HeroId}:${HeroTrialTier}`
export interface HeroTrialEncounter { readonly assault: Exclude<OrdinaryEncounter, 'mixed' | 'recovery'>; readonly boss: BossId }
/** Candidate authored compositions reuse existing live actors, timings and attack sets. */
const ENCOUNTERS: Readonly<Record<HeroId, HeroTrialEncounter>> = {
  knight: { assault: 'titan-march', boss: 'infernal-titan' },
  ranger: { assault: 'elite-invasion', boss: 'frost-sovereign' },
  wizard: { assault: 'swarm-rush', boss: 'frost-sovereign' },
  shadowblade: { assault: 'encirclement', boss: 'eclipse-seraph' },
  'spirit-summoner': { assault: 'swarm-rush', boss: 'abyss-monarch' },
  'crimson-paladin': { assault: 'ranged-assault', boss: 'infernal-titan' },
}
// Measured Tier I is unchanged. II is the existing challenge-mode pressure
// contract, III the existing standard-mode endurance contract. These are
// independently playable DEV candidates, not a published difficulty ladder.
const PRESSURE: Readonly<Record<HeroId, HeroTrialEncounter>> = {
  knight: { assault: 'elite-invasion', boss: 'frost-sovereign' },
  ranger: { assault: 'titan-march', boss: 'infernal-titan' },
  wizard: { assault: 'encirclement', boss: 'abyss-monarch' },
  shadowblade: { assault: 'ranged-assault', boss: 'frost-sovereign' },
  'spirit-summoner': { assault: 'encirclement', boss: 'eclipse-seraph' },
  'crimson-paladin': { assault: 'titan-march', boss: 'abyss-monarch' },
}
const ENDURANCE: Readonly<Record<HeroId, HeroTrialEncounter>> = {
  knight: { assault: 'ranged-assault', boss: 'abyss-monarch' },
  ranger: { assault: 'eclipse-surge', boss: 'eclipse-seraph' },
  wizard: { assault: 'eclipse-surge', boss: 'infernal-titan' },
  shadowblade: { assault: 'eclipse-surge', boss: 'infernal-titan' },
  'spirit-summoner': { assault: 'swarm-rush', boss: 'frost-sovereign' },
  'crimson-paladin': { assault: 'elite-invasion', boss: 'eclipse-seraph' },
}
export interface HeroTrialDefinition extends HeroTrialEncounter {
  readonly id: HeroTrialId
  readonly hero: HeroId
  readonly tier: HeroTrialTier
  readonly mode: 'quick' | 'challenge' | 'standard'
}
const definitions = new Map<HeroTrialId, HeroTrialDefinition>()
for (const hero of Object.values(FIRST_HERO_TRIALS)) for (const tier of HERO_TRIAL_TIERS) {
  const id: HeroTrialId = `hero-trial:${hero}:${tier}`
  const mode = tier === 1 ? 'quick' : tier === 2 ? 'challenge' : 'standard'
  const encounter = (tier === 1 ? ENCOUNTERS : tier === 2 ? PRESSURE : ENDURANCE)[hero]
  definitions.set(id, Object.freeze({ ...encounter, id, hero, tier, mode }))
}
export const HERO_TRIAL_IDS = Object.freeze([...definitions.keys()])
export function getHeroTrialDefinition(id: HeroTrialId): HeroTrialDefinition | null {
  return definitions.get(id) ?? null
}
export function getHeroTrialEncounter(id: HeroTrialId): HeroTrialEncounter | null {
  const d = getHeroTrialDefinition(id)
  return d ? { assault: d.assault, boss: d.boss } : null
}
export interface TrialCriteria { readonly roleTarget: number; readonly timeTargetSeconds: number }
export interface TrialProgress extends TrialCriteria {
  readonly trialId: HeroTrialId
  readonly roleEvents: number
  readonly roleAchieved: boolean
  readonly remainingSeconds: number
  readonly timeAvailable: boolean
  readonly elapsedSeconds: number
}
/** Read-only UI projection of the actual gameplay clock; no timers or awards. */
export function projectHeroTrialProgress(trialId: HeroTrialId, criteria: TrialCriteria, roleEvents: number, elapsedSeconds: number): TrialProgress {
  return { ...criteria, trialId, roleEvents, roleAchieved: roleEvents >= criteria.roleTarget,
    remainingSeconds: Math.max(0, Math.ceil(criteria.timeTargetSeconds - elapsedSeconds)),
    timeAvailable: elapsedSeconds <= criteria.timeTargetSeconds, elapsedSeconds }
}
export interface TrialStars { readonly clear: boolean; readonly role: boolean; readonly time: boolean }
export type HeroTrialRecords = Partial<Record<HeroTrialId, TrialStars>>
export interface HeroTrialEvidence { readonly id: HeroTrialId; readonly roleEvents: number; readonly elapsedSeconds: number }
/** Candidate rules used only by isolated preview and offline screening. */
export function getHeroTrialCriteria(id: HeroTrialId): TrialCriteria | null {
  const d = getHeroTrialDefinition(id)
  if (!d) return null
  // Preserve the measured first-tier grace window, use the real mode duration
  // for later candidates and keep the per-role goal until paired evidence.
  const grace = BALANCE.modes.heroTrials.timeTargetSeconds - MODES.quick.duration!
  return { roleTarget: BALANCE.modes.heroTrials.roleTargets[d.hero], timeTargetSeconds: MODES[d.mode].duration! + grace }
}
export function validTrialRecords(raw: unknown): raw is HeroTrialRecords {
  return !!raw && typeof raw === 'object' && !Array.isArray(raw) && Object.entries(raw).every(([id, value]) => {
    if (!definitions.has(id as HeroTrialId) || !value || typeof value !== 'object' || Array.isArray(value)) return false
    const stars = value as Record<string, unknown>
    return Object.keys(stars).length === 3 && ['clear','role','time'].every(key => Object.hasOwn(stars,key) && typeof stars[key] === 'boolean') && (!stars.time || stars.clear === true)
  })
}
export interface TrialEvaluation extends TrialStars { readonly trialId: HeroTrialId; readonly runId: string }
type TrialRun = Pick<RunStats, 'id' | 'mode' | 'hero' | 'specializationId' | 'victory' | 'bossDefeated' | 'seconds' | 'remainingHp' | 'monsterKills'>

/** Evaluate only a completed authoritative run. Criteria are supplied by the owning trial rule. */
export function evaluateHeroTrial(id: HeroTrialId, criteria: TrialCriteria, run: TrialRun | null, roleEvents: number, elapsedSeconds: number): TrialEvaluation | null {
  const definition = getHeroTrialDefinition(id)
  if (!definition || !run || run.mode !== definition.mode || (run.specializationId ?? run.hero) !== definition.hero
    || typeof run.id !== 'string' || !run.id || run.id.length >= 128
    || typeof run.victory !== 'boolean' || typeof run.bossDefeated !== 'boolean'
    || !Number.isSafeInteger(roleEvents) || roleEvents < 0 || !Number.isSafeInteger(criteria.roleTarget) || criteria.roleTarget <= 0
    || !Number.isFinite(criteria.timeTargetSeconds) || criteria.timeTargetSeconds <= 0
    || !Number.isFinite(elapsedSeconds) || elapsedSeconds < 0 || Math.floor(elapsedSeconds) !== run.seconds
    || !Number.isFinite(run.remainingHp) || run.remainingHp < 0 || (run.victory && (!run.bossDefeated || run.remainingHp <= 0))) return null
  const defeated = run.monsterKills?.[definition.boss] ?? 0
  if (run.victory && (elapsedSeconds < MODES[definition.mode].duration! || !Number.isSafeInteger(defeated) || defeated <= 0)) return null
  const clear = run.victory
  return Object.freeze({ trialId: id, runId: run.id, clear, role: roleEvents >= criteria.roleTarget,
    time: clear && elapsedSeconds <= criteria.timeTargetSeconds })
}

/** Monotone star merge for a single trial record; persistence/receipt ownership stays external. */
export function mergeTrialStars(previous: TrialStars, next: TrialStars): TrialStars {
  return { clear: previous.clear || next.clear, role: previous.role || next.role, time: previous.time || next.time }
}
