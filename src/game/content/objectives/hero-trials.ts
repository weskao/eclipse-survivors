import type { HeroId } from '../../types'
import { BALANCE } from '../../config'
import type { RunStats } from '../../../meta/types'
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
export type HeroTrialId = keyof typeof FIRST_HERO_TRIALS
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
export function getHeroTrialEncounter(id: HeroTrialId): HeroTrialEncounter | null {
  return Object.hasOwn(FIRST_HERO_TRIALS, id) ? ENCOUNTERS[FIRST_HERO_TRIALS[id]] : null
}
export interface TrialCriteria { readonly roleTarget: number; readonly timeTargetSeconds: number }
export interface TrialStars { readonly clear: boolean; readonly role: boolean; readonly time: boolean }
export type HeroTrialRecords = Partial<Record<HeroTrialId, TrialStars>>
export interface HeroTrialEvidence { readonly id: HeroTrialId; readonly roleEvents: number; readonly elapsedSeconds: number }
/** Candidate rules used only by isolated preview and offline screening. */
export function getHeroTrialCriteria(id: HeroTrialId): TrialCriteria | null {
  if (!Object.hasOwn(FIRST_HERO_TRIALS, id)) return null
  return { roleTarget: BALANCE.modes.heroTrials.roleTargets[FIRST_HERO_TRIALS[id]], timeTargetSeconds: BALANCE.modes.heroTrials.timeTargetSeconds }
}
export function validTrialRecords(raw: unknown): raw is HeroTrialRecords {
  return !!raw && typeof raw === 'object' && !Array.isArray(raw) && Object.entries(raw).every(([id, value]) => {
    if (!Object.hasOwn(FIRST_HERO_TRIALS, id) || !value || typeof value !== 'object' || Array.isArray(value)) return false
    const stars = value as Record<string, unknown>
    return Object.keys(stars).length === 3 && ['clear','role','time'].every(key => Object.hasOwn(stars,key) && typeof stars[key] === 'boolean') && (!stars.time || stars.clear === true)
  })
}
export interface TrialEvaluation extends TrialStars { readonly trialId: HeroTrialId; readonly runId: string }
type TrialRun = Pick<RunStats, 'id' | 'hero' | 'specializationId' | 'victory' | 'bossDefeated' | 'seconds' | 'remainingHp' | 'monsterKills'>

/** Evaluate only a completed authoritative run. Criteria are supplied by the owning trial rule. */
export function evaluateHeroTrial(id: HeroTrialId, criteria: TrialCriteria, run: TrialRun | null, roleEvents: number, elapsedSeconds: number): TrialEvaluation | null {
  if (!Object.hasOwn(FIRST_HERO_TRIALS, id) || !run || (run.specializationId ?? run.hero) !== FIRST_HERO_TRIALS[id]
    || typeof run.id !== 'string' || !run.id || run.id.length >= 128
    || typeof run.victory !== 'boolean' || typeof run.bossDefeated !== 'boolean'
    || !Number.isSafeInteger(roleEvents) || roleEvents < 0 || !Number.isSafeInteger(criteria.roleTarget) || criteria.roleTarget <= 0
    || !Number.isFinite(criteria.timeTargetSeconds) || criteria.timeTargetSeconds <= 0
    || !Number.isFinite(elapsedSeconds) || elapsedSeconds < 0 || Math.floor(elapsedSeconds) !== run.seconds
    || !Number.isFinite(run.remainingHp) || run.remainingHp < 0 || (run.victory && (!run.bossDefeated || run.remainingHp <= 0))) return null
  const defeated = run.monsterKills?.[getHeroTrialEncounter(id)!.boss] ?? 0
  if (run.victory && (!Number.isSafeInteger(defeated) || defeated <= 0)) return null
  const clear = run.victory
  return Object.freeze({ trialId: id, runId: run.id, clear, role: roleEvents >= criteria.roleTarget,
    time: clear && elapsedSeconds <= criteria.timeTargetSeconds })
}

/** Monotone star merge for a single trial record; persistence/receipt ownership stays external. */
export function mergeTrialStars(previous: TrialStars, next: TrialStars): TrialStars {
  return { clear: previous.clear || next.clear, role: previous.role || next.role, time: previous.time || next.time }
}
