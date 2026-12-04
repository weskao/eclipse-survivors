import { BALANCE } from '../../config'
import { isChapterStandardTier } from './availability'
import type { RunReceipt } from '../meta/progression'
import type { MetaState } from '../meta/state'
import type { MetaTransactionResult } from '../meta/store'

/** Isolated candidate; only a trusted run host may supply clear context and committed store results. */
export interface ChapterClearContext {
  readonly chapterId: string
  readonly difficulty: string
  readonly kind: string
  readonly isolated: boolean
}

export function resolveChapterUnlock(
  unlocked: readonly string[], predecessor: string, target: string, clear: ChapterClearContext,
  receipt: RunReceipt, previous: MetaState, result: MetaTransactionResult,
): readonly string[] {
  if (!unlocked.includes(predecessor) || unlocked.includes(target) || clear.chapterId !== predecessor ||
      clear.kind !== 'normal' || clear.isolated || !isChapterStandardTier(clear.difficulty) ||
      receipt.stats.mode !== 'standard' || (receipt.modeId ?? receipt.stats.mode) !== 'standard' ||
      !Number.isFinite(receipt.stats.seconds) || receipt.stats.seconds < BALANCE.modes.classic.standard.duration ||
      !receipt.stats.victory || !receipt.stats.bossDefeated ||
      !result.ok || !result.state || !result.rewards.some(reward => reward.type === 'run' && reward.id === receipt.stats.id) ||
      previous.runIds.includes(receipt.stats.id) ||
      !result.state.runIds.includes(receipt.stats.id) || result.state.runs !== previous.runs + 1 ||
      result.state.wins !== previous.wins + 1 || result.state.bossWins !== previous.bossWins + 1) return unlocked
  return [...unlocked, target]
}

/** The existing Chapter II ID must be supplied by its authoritative registry; never infer from biome indices. */
export function resolveShatteredHeavenUnlock(
  unlocked: readonly string[], predecessor: string, clear: ChapterClearContext,
  receipt: RunReceipt, previous: MetaState, result: MetaTransactionResult,
): readonly string[] {
  return resolveChapterUnlock(unlocked, predecessor, 'shattered-heaven', clear, receipt, previous, result)
}

/** Chapter IV may only follow a genuine Shattered Heaven clear. No public integration yet. */
export function resolveTotalEclipseUnlock(
  unlocked: readonly string[], clear: ChapterClearContext,
  receipt: RunReceipt, previous: MetaState, result: MetaTransactionResult,
): readonly string[] {
  return resolveChapterUnlock(unlocked, 'shattered-heaven', 'total-eclipse', clear, receipt, previous, result)
}
