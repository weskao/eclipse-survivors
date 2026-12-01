import { BALANCE } from '../../config'
import { getMode, isObjectiveModeId } from '../../../meta/modes'
import { runBaseEmbers, type RunReceipt } from '../meta/progression'
import type { MetaTransactionResult } from '../meta/store'
import type { DifficultyId, RunDifficultyConfig } from './run-config'

const initial: readonly DifficultyId[] = Object.freeze(['d0', 'd1'])
const veteran: readonly DifficultyId[] = Object.freeze(['d0', 'd1', 'd2'])

type RunOrigin = 'expedition' | 'screening' | 'trial'

/** Only called with the transaction returned by the trusted settlement owner. */
function committed(receipt: RunReceipt, result: MetaTransactionResult): boolean {
  const id = receipt.stats.id
  return result.ok && !!result.state && result.state.runIds.includes(id)
    && result.rewards.some(reward => reward.type === 'run' && reward.id === id)
}

/** Candidate policy; previous unlocks must be validated and scoped to the same account. */
export function resolveDifficultyUnlocks(previous: readonly DifficultyId[], config: RunDifficultyConfig,
  receipt: RunReceipt, result: MetaTransactionResult, origin: RunOrigin): readonly DifficultyId[] {
  if (previous.includes('d2')) return veteran
  const stats = receipt.stats
  if (origin !== 'expedition' || config.difficulty !== 'd1' || config.mode !== 'standard'
    || stats.mode !== 'standard' || (receipt.modeId ?? stats.mode) !== 'standard'
    || !stats.victory || !stats.bossDefeated || !Number.isFinite(stats.seconds)
    || stats.seconds < (getMode('standard').duration ?? Infinity)
    || !committed(receipt, result) || !(result.state?.modeRecords.standard?.wins)) return initial
  return veteran
}

/** Offline preview only. Never mutate a save or multiply the already-settled total. */
export function previewDifficultyBonus(config: RunDifficultyConfig, receipt: RunReceipt, result: MetaTransactionResult): number {
  const settledMode = isObjectiveModeId(config.mode) ? 'modes:' + config.mode : config.mode
  if ((receipt.modeId ?? receipt.stats.mode) !== settledMode || !committed(receipt, result) || result.state?.cloudWallet || config.mode !== receipt.stats.mode
    || !Object.hasOwn(BALANCE.difficulties.tiers, config.difficulty)) return 0
  const base = runBaseEmbers(receipt.stats)
  return Number.isSafeInteger(base) && base >= 0
    ? Math.floor(base * BALANCE.difficulties.tiers[config.difficulty].eligibleRewardBonus) : 0
}
