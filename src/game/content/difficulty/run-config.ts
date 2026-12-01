import { BALANCE } from '../../config'
import { getMode, MODES } from '../../../meta/modes'
import type { RunModeId } from '../../../meta/types'
import type { GameState } from '../../types'
import type { BossId } from '../bosses/definitions'

export type DifficultyId = 'd0' | 'd1' | 'd2'
export const difficultyIds = ['d0', 'd1', 'd2'] as const
const adventurerModes: readonly RunModeId[] = ['quick', 'standard', 'endless', 'relic-hunt']

/** Stage 02 candidate only. Consumed by isolated screening, not production selection or wallet. */
export function resolveRunConfig(mode: RunModeId, requested: DifficultyId, enabled: boolean, unlocked: readonly DifficultyId[]) {
  if (!Object.hasOwn(MODES, mode)) throw new RangeError('Unknown expedition mode')
  const difficulty = enabled ? requested : 'd1'
  if (!difficultyIds.includes(difficulty)) throw new RangeError('Unknown difficulty')
  if (enabled && !unlocked.includes(difficulty)) throw new RangeError('Difficulty locked')
  if (difficulty === 'd0' && !adventurerModes.includes(mode)) throw new RangeError('Difficulty incompatible with mode')
  const base = getMode(mode).modifiers
  const tier = BALANCE.difficulties.tiers[difficulty]
  const modifiers = difficulty === 'd1' ? { ...base, enemySpeed: 1 } : combineTier(base, tier)
  // Historically unscaled faction actors retain their D1 baseline; apply tier increments only.
  const unscaledModifiers = Object.freeze({ enemyHp: tier.enemyHp, enemyDamage: tier.enemyDamage, enemySpeed: tier.enemySpeed, spawnFrequency: tier.spawnFrequency })
  return Object.freeze({ mode, difficulty, modifiers: Object.freeze(modifiers), unscaledModifiers, eligibleRewardBonus: tier.eligibleRewardBonus })
}

export type RunDifficultyConfig = ReturnType<typeof resolveRunConfig> | ReturnType<typeof resolveMasteryRunConfig>
export type RunModifiers = Readonly<{ enemyHp: number; enemyDamage: number; spawnFrequency: number; enemySpeed?: number }>

/** No allocations in consumers; use the original static mode config when absent. */
export function runModifiers(state: Pick<GameState, 'runMode' | 'difficulty'>): RunModifiers {
  return state.difficulty?.modifiers ?? getMode(state.runMode).modifiers
}

function combineTier(base: RunModifiers, tier: { enemyHp: number; enemyDamage: number; spawnFrequency: number; enemySpeed: number }) {
  const caps = BALANCE.difficulties.caps
  return {
    enemyHp: Math.min(caps.enemyHp, base.enemyHp + tier.enemyHp - 1),
    enemyDamage: Math.min(caps.enemyDamage, base.enemyDamage + tier.enemyDamage - 1),
    spawnFrequency: Math.min(caps.spawnFrequency, base.spawnFrequency + tier.spawnFrequency - 1),
    enemySpeed: Math.min(caps.enemySpeed, tier.enemySpeed),
  }
}

export type MasteryDifficultyId = keyof typeof BALANCE.difficulties.masteryCandidates

/** Isolated D3 candidate only; no public launch, oath activation or wallet settlement. */
export function resolveMasteryRunConfig(mode: RunModeId, difficulty: MasteryDifficultyId, unlocked: readonly MasteryDifficultyId[], requested: readonly string[] = []) {
  const config = BALANCE.difficulties
  if (!Object.hasOwn(MODES, mode) || mode === 'quick' || !Object.hasOwn(config.masteryCandidates, difficulty) || !unlocked.includes(difficulty)) throw new RangeError('Mastery difficulty unavailable')
  if (requested.length) throw new RangeError('Unimplemented oath')
  const tier = config.masteryCandidates[difficulty]
  const modifiers = combineTier(getMode(mode).modifiers, tier)
  const unscaledModifiers = Object.freeze({ enemyHp: tier.enemyHp, enemyDamage: tier.enemyDamage, enemySpeed: tier.enemySpeed, spawnFrequency: tier.spawnFrequency })
  return Object.freeze({ mode, difficulty, modifiers: Object.freeze(modifiers), unscaledModifiers, eligibleRewardBonus: tier.eligibleRewardBonus })
}


/** Isolated Standard encounter host: no unsupported boss/tier fallback. */
export function resolveMasteryScreening(difficulty: MasteryDifficultyId, bossId: BossId, oaths: readonly string[] = []) {
  if (!Object.hasOwn(BALANCE.bosses.masteryHealthCandidate, bossId) || (difficulty === 'd3' && bossId !== 'abyss-monarch' && bossId !== 'frost-sovereign')) return null
  try {
    return Object.freeze({ bossId, run: resolveMasteryRunConfig('standard', difficulty, [difficulty], oaths) })
  } catch (error) { if (error instanceof RangeError) return null; throw error }
}
