import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../config'
import type { RunStats } from '../../../meta/types'
import { META_V4_HEAD_KEY, META_V4_SLOT_KEYS } from './store'
import { createPersistentV4Progression, V4_LOCAL_SAVE_LOCK, type V4SaveLocks } from './persistent-v4'

const policy = { predecessorId: 'fixture-chapter-two', predecessorBoss: 'abyss-monarch',
  legacyUnlocks: ['fixture-chapter-one', 'fixture-chapter-two'] } as const
const run = (id: string): RunStats => ({
  id, mode: 'standard', hero: 'knight', victory: true, seconds: BALANCE.modes.classic.standard.duration,
  kills: 2, level: 2, damageDealt: 1000, damageTaken: 20, remainingHp: 60,
  bossDefeated: true, enemies: { slime: 2 }, abilities: [],
})

it('queues ordinary writes behind a qualifying chapter clear without losing either receipt or grant', async () => {
  let tail: Promise<unknown> = Promise.resolve()
  const keys: string[] = []
  const lockPort: V4SaveLocks = {
    request<T>(name: string, operation: () => T | PromiseLike<T>): Promise<T> {
      keys.push(name)
      const next = tail.then(operation)
      tail = next.catch(() => {})
      return next
    },
  }
  const rows = new Map<string, string>()
  const storage = { getItem: (name: string) => rows.get(name) ?? null, setItem: (name: string, body: string) => { rows.set(name, body) } }
  let compete: Promise<unknown> | undefined
  const winner = createPersistentV4Progression({
    ...storage,
    setItem(name, body) {
      if (name === META_V4_SLOT_KEYS.b && !compete) compete = ordinary.run(store => store.settle({ stats: run('ordinary') }))
      storage.setItem(name, body)
    },
  }, lockPort, policy)
  const ordinary = createPersistentV4Progression(storage, lockPort)
  expect(await winner.run(store => store.settle({ stats: run('seed') }))).toMatchObject({ ok: true, value: { ok: true } })
  const winnerResult = await winner.run(store => {
    const ticket = store.campaign!.begin({ runId: 'clear', chapterId: policy.predecessorId, mode: 'standard', difficulty: 'd1', kind: 'campaign' })!
    return store.campaign!.settle(ticket, { stats: run('clear') }, policy.predecessorBoss)
  })
  expect(winnerResult).toMatchObject({ ok: true, value: { ok: true } })
  expect(compete).toBeDefined()
  expect(await compete).toMatchObject({ ok: true, value: { ok: true } })
  const snapshot = await winner.run(store => store.get())
  expect(snapshot).toMatchObject({ ok: true, value: { revision: 3, state: { runIds: ['seed','clear','ordinary'],
    campaignUnlocked: [...policy.legacyUnlocks,'shattered-heaven'] } } })
  expect(await ordinary.run(store => store.settle({ stats: run('ordinary') })))
    .toMatchObject({ ok: true, value: { ok: false, reason: 'duplicate', rewards: [] } })
  expect(await winner.run(store => store.get())).toEqual(snapshot)
  expect(keys.every(key => key === V4_LOCAL_SAVE_LOCK)).toBe(true)
  expect(JSON.parse(storage.getItem(META_V4_HEAD_KEY)!).revision).toBe(3)
})

describe('persistent V4 writer fails closed', () => {
  it('never executes uncoordinated mutations when browser locks are unavailable or a request aborts', async () => {
    const forbidden = () => { throw Error('Storage touched without a lock') }
    const storage = { getItem: forbidden, setItem: forbidden }
    for (const locker of [null, { request: async () => { throw Error('denied') } }] as const) {
      const gated = createPersistentV4Progression(storage, locker)
      let ran = false
      expect(await gated.run(() => { ran = true; return 'unexpected' }))
        .toMatchObject({ ok: false })
      expect(ran).toBe(false)
    }
  })
  it('keeps store-issued campaign tickets valid across short independent lock acquisitions', async () => {
    const rows = new Map<string, string>()
    const owner = createPersistentV4Progression({ getItem: key => rows.get(key) ?? null, setItem: (k,v) => { rows.set(k,v) } },
      { request: async (_, operation) => operation() }, policy)
    const admission = await owner.run(store => store.campaign!.begin({
      runId: 'separate', chapterId: policy.predecessorId, mode: 'standard', difficulty: 'd1', kind: 'campaign',
    }))
    if (!admission.ok || !admission.value) throw Error('test admission failed')
    const ticket = admission.value
    expect(await owner.run(store => store.campaign!.encounterFor(ticket))).toMatchObject({ ok:true, value:{ boss: policy.predecessorBoss } })
    expect(await owner.run(store => store.campaign!.settle(ticket, { stats: run('separate') }, policy.predecessorBoss)))
      .toMatchObject({ ok:true, value:{ ok:true } })
    expect(await owner.run(store => store.campaign!.encounterFor(ticket))).toEqual({ ok:true, value:null })
  })
  it('does not let an escaped synchronous store mutate after the transaction has released', async () => {
    const rows = new Map<string, string>()
    const owner = createPersistentV4Progression({ getItem: key => rows.get(key) ?? null, setItem: (k,v) => { rows.set(k,v) } },
      { request: async (name, operation) => { expect(name).toBe(V4_LOCAL_SAVE_LOCK); return operation() } })
    const escaped = await owner.run(store => store)
    expect(escaped.ok).toBe(true)
    if (!escaped.ok) throw Error('missing test store')
    const stale = escaped.value
    expect(() => stale.settle({ stats: run('outside') })).toThrow('Expired V4 storage transaction')
    expect(await owner.run(() => stale.settle({ stats: run('inside-another-scope') })))
      .toEqual({ ok: false, reason: 'transaction-failed' })
    expect(rows.size).toBe(0)
  })
})
