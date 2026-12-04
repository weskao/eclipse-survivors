import { BALANCE } from '../../config'
import { BOSS_DEFINITIONS, type BossId } from '../bosses/definitions'
import type { RunReceipt } from '../meta/progression'
import type { MetaState } from '../meta/state'
import type { MetaTransactionResult } from '../meta/store'
import { canStartChapter, describeChapter, isStableChapterId, validCampaignUnlocked } from './availability'
import type { ChapterBossId } from './encounter'
import { resolveShatteredHeavenUnlock, resolveTotalEclipseUnlock } from './unlock'

/** An explicit registry mapping provided by the trusted campaign host.
 * No caller in the ordinary game supplies it until the designated predecessor
 * and release baseline have been accepted. Never derive it from a biome index. */
export interface CampaignSettlementPolicy {
  readonly predecessorId: string
  readonly predecessorBoss: BossId
  readonly legacyUnlocks: readonly string[]
}
export interface CampaignStart {
  readonly chapterId: string
  readonly mode: string
  readonly difficulty: string
  readonly runId: string
  readonly kind: 'campaign' | 'sandbox' | 'trial' | 'apex' | 'build-lab'
}
export interface CampaignTicket { readonly runId: string }
export interface CampaignEncounter {
  readonly chapterId: string
  readonly mode: 'standard'
  readonly difficulty: 'd0' | 'd1' | 'd2'
  readonly boss: BossId | ChapterBossId
}
export interface CampaignSettlement {
  unlocked(): readonly string[]
  begin(start: CampaignStart): CampaignTicket | null
  /** Only a trusted host's admitted run can select its exact scheduled encounter. */
  encounterFor(ticket: CampaignTicket): CampaignEncounter | null
  settle(ticket: CampaignTicket, receipt: RunReceipt, defeatedBoss: BossId | ChapterBossId | null): MetaTransactionResult
}
export function pinCampaignPolicy(candidate: CampaignSettlementPolicy | undefined): CampaignSettlementPolicy | undefined {
  if (!candidate || !isStableChapterId(candidate.predecessorId) || !Object.hasOwn(BOSS_DEFINITIONS,candidate.predecessorBoss) ||
    !validCampaignUnlocked(candidate.legacyUnlocks) || !candidate.legacyUnlocks.includes(candidate.predecessorId) ||
    candidate.legacyUnlocks.some(id => describeChapter(id)) || candidate.legacyUnlocks.length > 62) return undefined
  return Object.freeze({predecessorId:candidate.predecessorId,predecessorBoss:candidate.predecessorBoss,
    legacyUnlocks:Object.freeze([...candidate.legacyUnlocks])})
}
/** These methods do not make client receipts trustworthy at any remote
 * boundary. They bind a trusted local host start to the same store instance,
 * then commit actual progression and currency in one existing transaction. */
export function createCampaignSettlement(
  policy: CampaignSettlementPolicy,
  read: () => MetaState | null,
  commitRun: (receipt:RunReceipt, update:(previous:MetaState, next:MetaTransactionResult)=>void)=>MetaTransactionResult,
): CampaignSettlement {
  const issued = new WeakMap<CampaignTicket,{readonly start: CampaignStart; readonly encounter: CampaignEncounter}>()
  const accepted = (state:MetaState) => [...new Set([...policy.legacyUnlocks,...(state.campaignUnlocked??[])])]
  const reject = (reason:'blocked'|'invalid'|'ineligible', state:MetaState|null):MetaTransactionResult =>
    ({ok:false,reason,state,rewards:[]})
  function available(start:CampaignStart,state:MetaState):boolean {
    const unlocks=accepted(state)
    if(!validCampaignUnlocked(unlocks) || state.version!==4 || state.cloudWallet || start.kind!=='campaign' || start.mode!=='standard' ||
      (start.difficulty!=='d0' && start.difficulty!=='d1' && !(start.difficulty==='d2' && state.difficultyVeteranUnlocked)))return false
    return start.chapterId===policy.predecessorId ? unlocks.includes(start.chapterId)
      : canStartChapter(start.chapterId,start.mode,start.difficulty,unlocks).ok
  }
  return {
    unlocked() { const state=read();return state ? accepted(state):[] },
    begin(start) {
      const state=read()
      if(!state || !available(start,state) || typeof start.runId!=='string' || start.runId.length===0 ||
        start.runId.length>=128 || state.runIds.includes(start.runId))return null
      const boss=start.chapterId===policy.predecessorId ? policy.predecessorBoss:describeChapter(start.chapterId)?.boss
      const difficulty=start.difficulty
      if (!boss || (difficulty!=='d0' && difficulty!=='d1' && difficulty!=='d2')) return null
      const encounter:CampaignEncounter=Object.freeze({chapterId:start.chapterId,mode:'standard',difficulty,boss})
      const ticket=Object.freeze({runId:start.runId})
      issued.set(ticket,{start:Object.freeze({...start}),encounter})
      return ticket
    },
    encounterFor(ticket) {
      const admitted=issued.get(ticket), state=read()
      return admitted && state && !state.runIds.includes(ticket.runId) && available(admitted.start,state) ? admitted.encounter:null
    },
    settle(ticket,receipt,defeatedBoss) {
      const current=read()
      if(!current) return reject('blocked',null)
      const admitted=issued.get(ticket)
      if(!admitted || !available(admitted.start,current)) return reject('ineligible',current)
      const {start,encounter}=admitted
      const {boss:requiredBoss,difficulty}=encounter
      if (!receipt?.stats || receipt.stats.id!==start.runId || receipt.stats.mode!=='standard' ||
        (receipt.modeId!==undefined && receipt.modeId!=='standard') || receipt.heroTrial!==undefined ||
        (receipt.difficulty!==undefined && receipt.difficulty!==difficulty) ||
        (receipt.stats.bossDefeated ? defeatedBoss!==requiredBoss : defeatedBoss!==null) ||
        (receipt.stats.victory && (!receipt.stats.bossDefeated || !Number.isFinite(receipt.stats.seconds) ||
          receipt.stats.seconds<BALANCE.modes.classic.standard.duration))) return reject('invalid',current)
      // The attributed chapter boss comes from the run owner, never from the
      // old generic 'forest boss' fallback or a foreign discovery field.
      const bossIds=defeatedBoss ? ['bosses:'+defeatedBoss] : []
      const result=commitRun({...receipt,difficulty,bossIds},(previous,change)=>{
        if (!change.state || !available(start,previous)) return
        const before=accepted(previous)
        const clear={chapterId:start.chapterId,difficulty,kind:'normal',isolated:false}
        const after=start.chapterId===policy.predecessorId
          ?resolveShatteredHeavenUnlock(before,policy.predecessorId,clear,receipt,previous,change)
          :start.chapterId==='shattered-heaven' ?resolveTotalEclipseUnlock(before,clear,receipt,previous,change):before
        if(after!==before && validCampaignUnlocked(after)) change.state.campaignUnlocked=[...after]
      })
      if(result.ok)issued.delete(ticket)
      return result
    },
  }
}
