import { BALANCE } from '../../config'
import { getMode, isObjectiveModeId, MODES } from '../../../meta/modes'
import type { RunModeId, RunStats } from '../../../meta/types'
import type { GameState } from '../../types'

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
  const caps = BALANCE.difficulties.caps
  const modifiers = difficulty === 'd1' ? { ...base, enemySpeed: 1 } : {
    enemyHp: Math.min(caps.enemyHp, base.enemyHp + tier.enemyHp - 1),
    enemyDamage: Math.min(caps.enemyDamage, base.enemyDamage + tier.enemyDamage - 1),
    spawnFrequency: Math.min(caps.spawnFrequency, base.spawnFrequency + tier.spawnFrequency - 1),
    enemySpeed: Math.min(caps.enemySpeed, tier.enemySpeed),
  }
  // Historically unscaled faction actors retain their D1 baseline; apply tier increments only.
  const unscaledModifiers = Object.freeze({ enemyHp: tier.enemyHp, enemyDamage: tier.enemyDamage, enemySpeed: tier.enemySpeed, spawnFrequency: tier.spawnFrequency })
  return Object.freeze({ mode, difficulty, modifiers: Object.freeze(modifiers), unscaledModifiers, eligibleRewardBonus: tier.eligibleRewardBonus })
}

export type RunDifficultyConfig = ReturnType<typeof resolveRunConfig>
export type RunModifiers = Readonly<{ enemyHp: number; enemyDamage: number; spawnFrequency: number; enemySpeed?: number }>

/** No allocations in consumers; use the original static mode config when absent. */
export function runModifiers(state: Pick<GameState, 'runMode' | 'difficulty'>): RunModifiers {
  return state.difficulty?.modifiers ?? getMode(state.runMode).modifiers
}

/** Candidate playtest only: all authored tiers may be inspected, never a production entitlement. */
export function resolveDifficultyPreview(mode: RunModeId, difficulty: DifficultyId): RunDifficultyConfig | null {
  try { return resolveRunConfig(mode, difficulty, true, difficultyIds) }
  catch (error) { if (error instanceof RangeError) return null; throw error }
}


/** Resolve the local normal-run difficulty grant inside the original atomic receipt. */
export function resolveDifficultySettlement(state: { difficultyVeteranUnlocked?: true; cloudWallet?: unknown },
  stats: RunStats, modeId: string, difficulty: DifficultyId, base: number) {
  if (state.cloudWallet || modeId !== (isObjectiveModeId(stats.mode) ? 'modes:' + stats.mode : stats.mode)) return null
  if (!Number.isSafeInteger(base) || base < 0) return null
  try {
    const config = resolveRunConfig(stats.mode, difficulty, true, state.difficultyVeteranUnlocked ? difficultyIds : ['d0', 'd1'])
    return {
      unlockVeteran: !state.difficultyVeteranUnlocked && config.difficulty === 'd1' && stats.mode === 'standard'
        && stats.victory && stats.bossDefeated && Number.isFinite(stats.seconds) && stats.seconds >= (getMode('standard').duration ?? Infinity),
      bonus: Math.floor(base * config.eligibleRewardBonus),
    }
  } catch (error) { if (error instanceof RangeError) return null; throw error }
}
