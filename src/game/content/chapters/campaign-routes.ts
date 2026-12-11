import { accountStorage } from '../../../cloud/account-storage'
import { es5EditionProgression, es5EditionTabLocks, isEs5Edition } from '../es5-edition'
import { createPersistentV4Progression } from '../meta/persistent-v4'
import type { CampaignSettlementPolicy } from './campaign-settlement'

export const CAMPAIGN_ROUTES = [
  { id: 'seraph-standard', number: 2, boss: 'eclipse-seraph', label: '天界前哨', english: 'Celestial Outpost' },
  { id: 'shattered-heaven', number: 3, boss: 'celestial-archon', label: '破碎天界', english: 'Shattered Heaven' },
  { id: 'total-eclipse', number: 4, boss: 'eclipse-devourer', label: '終焉日蝕', english: 'Total Eclipse' },
] as const
export type CampaignRouteId = typeof CAMPAIGN_ROUTES[number]['id']
export const campaignRoute = (id: string) => CAMPAIGN_ROUTES.find(route => route.id === id)

const POLICY: CampaignSettlementPolicy = Object.freeze({
  predecessorId: CAMPAIGN_ROUTES[0].id,
  predecessorBoss: CAMPAIGN_ROUTES[0].boss,
  legacyUnlocks: Object.freeze([CAMPAIGN_ROUTES[0].id]),
})

/** This campaign has its own durable local save, never the regular guest or wallet. */
export function openLocalCampaign() {
  if (isEs5Edition()) {
    const { storage, durable } = es5EditionProgression('campaign')
    return createPersistentV4Progression(storage, durable ? undefined : es5EditionTabLocks, POLICY)
  }
  const storage = (() => {
    try { return accountStorage(localStorage, 'guest', 'es5.campaign') } catch { return null }
  })()
  return createPersistentV4Progression(storage, undefined, POLICY)
}
