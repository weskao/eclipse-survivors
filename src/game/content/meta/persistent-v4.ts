import type { CampaignSettlementPolicy } from '../chapters/campaign-settlement'
import type { RunReceipt } from './progression'
import { settleRunResults, type CampaignCompletion, type SettledRunResults } from './run-results'
import { createMetaProgressionStore, type MetaProgressionStore } from './store'

// Every durable V4 writer must share this same-origin lock, including ordinary
// saves with the campaign feature off. LocalStorage alone is not transactional.
export const V4_LOCAL_SAVE_LOCK = 'eclipse-survivors.local-progression.v4'

type StoragePort = Pick<Storage, 'getItem' | 'setItem'>
export interface V4SaveLocks {
  request<T>(name: string, operation: () => T | PromiseLike<T>): Promise<T>
}
type LockedResult<T> = { ok: true; value: T } | { ok: false; reason: 'coordination-unavailable' | 'transaction-failed' }

function browserLocks(): V4SaveLocks | null {
  try {
    if (typeof navigator === 'undefined' || !navigator.locks) return null
    const manager = navigator.locks
    return {
      request: (name, operation) => manager.request(name, { mode: 'exclusive' }, lock => {
        if (!lock) throw Error('V4 storage lock was not granted')
        return operation()
      }),
    }
  } catch { return null }
}

/**
 * Boundary for a durable same-origin V4 host. Construct once per storage port;
 * route every V4 operation through run (including ordinary progression).
 * Use a separate awaited run for each short operation, never for a gameplay
 * session or a dialog. A ticket may cross operations, but the store may not.
 * The isolated in-memory preview does not require the browser lock.
 */
export function createPersistentV4Progression(
  storage: StoragePort | null,
  locks: V4SaveLocks | null = browserLocks(),
  policy?: CampaignSettlementPolicy,
) {
  let owner: symbol | null = null
  const guarded = storage && {
    getItem(key: string) { return storage.getItem(key) },
    setItem(key: string, data: string) {
      if (!owner) throw Error('V4 write outside the coordinated storage transaction')
      storage.setItem(key, data)
    },
  }
  // Retain campaign's private ticket ownership across short lock acquisitions.
  const raw = createMetaProgressionStore(guarded, 4, policy)
  function scoped<T extends object>(target: T, token: symbol): T {
    return new Proxy(target, {
      get(object, property, receiver) {
        const member: unknown = Reflect.get(object, property, receiver)
        if (property === 'campaign' && member && typeof member === 'object') return scoped(member, token)
        if (typeof member !== 'function') return member
        return (...args: unknown[]) => {
          if (owner !== token) throw Error('Expired V4 storage transaction')
          return Reflect.apply(member, object, args)
        }
      },
    })
  }
  async function run<T>(operation: (store: MetaProgressionStore) => T | PromiseLike<T>): Promise<LockedResult<T>> {
    if (!storage || !locks) return { ok: false, reason: 'coordination-unavailable' }
    try {
      const value = await locks.request(V4_LOCAL_SAVE_LOCK, async () => {
        if (owner) throw Error('Concurrent V4 storage lock holder')
        const token = Symbol()
        owner = token
        try { return await operation(scoped(raw, token)) }
        finally { owner = null }
      })
      return { ok: true, value }
    } catch { return { ok: false, reason: 'transaction-failed' } }
  }
  return {
    run,
    /** Called on the retained originating owner, not the currently selected
     * profile. The host must wait to open Results until this finishes. */
    async finishRun(receipt: RunReceipt, campaign?: CampaignCompletion): Promise<LockedResult<SettledRunResults>> {
      try {
        // Freeze the submission in time, not the view's live reactive state.
        const snapshot = structuredClone(receipt)
        // Ticket identity must cross the queue unchanged.
        const completion = campaign && { ticket: campaign.ticket, defeatedBoss: campaign.defeatedBoss }
        return run(store => settleRunResults(store, snapshot, completion))
      } catch { return { ok: false, reason: 'transaction-failed' } }
    },
  }
}
