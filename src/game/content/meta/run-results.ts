import type { CosmeticId, RunRewards } from '../../../meta/types'
import type { CampaignSettlement, CampaignTicket } from '../chapters/campaign-settlement'
import type { RunReceipt } from './progression'
import type { MetaProgressionStore } from './store'

export interface CampaignCompletion {
  ticket: CampaignTicket
  defeatedBoss: Parameters<CampaignSettlement['settle']>[2]
}

export interface SettledRunResults {
  saved: boolean
  rewards: RunRewards
}

/** Run the read, settlement and result comparison together. A durable V4 host
 * must call this on its captured run owner's scoped store under the lock. */
export function settleRunResults(
  store: MetaProgressionStore,
  receipt: RunReceipt | null,
  campaign?: CampaignCompletion,
): SettledRunResults {
  const rewards: RunRewards = { embers: 0, newAchievements: [], newCosmetics: [] }
  if (!receipt) return { saved: false, rewards }
  const before = store.get()
  if (before.status !== 'ready') return { saved: false, rewards }
  const { stats } = receipt
  const previous = before.state?.modeRecords[receipt.modeId ?? stats.mode]
  const settled = campaign
    ? store.campaign?.settle(campaign.ticket, receipt, campaign.defeatedBoss)
    : store.settle(receipt)
  if (!settled?.ok) return { saved: false, rewards }

  const previousCosmetics = new Set(before.state?.cosmetics ?? [])
  rewards.embers = settled.rewards.reduce((sum, reward) => sum + reward.embers, 0)
  rewards.newAchievements = settled.rewards.filter(reward => reward.type === 'achievement').map(reward => reward.id)
  rewards.newCosmetics = (settled.state?.cosmetics ?? []).filter((id): id is CosmeticId =>
    !previousCosmetics.has(id) && (id === 'knight-gilded' || id === 'ranger-moonlit' || id === 'wizard-astral'))
  if (previous && previous.runs > 0) {
    const records: NonNullable<RunRewards['recordStats']> = []
    if (previous.bestKills > 0 && stats.kills > previous.bestKills) records.push('kills')
    if (previous.bestSeconds > 0 && stats.seconds > previous.bestSeconds) records.push('time')
    if (records.length) rewards.recordStats = records
  }
  return { saved: true, rewards }
}
