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

describe('durable run results', () => {
  it('uses the originating guest owner and compares records after the waiting tab commits', async () => {
    let tail: Promise<unknown> = Promise.resolve()
    const locks: V4SaveLocks = {
      request<T>(name: string, operation: () => T | PromiseLike<T>) {
        expect(name).toBe(V4_LOCAL_SAVE_LOCK)
        const next = tail.then(operation)
        tail = next.catch(() => {})
        return next
      },
    }
    function newStorage() {
      const rows = new Map<string, string>()
      return { getItem: (key: string) => rows.get(key) ?? null, setItem: (key: string, value: string) => { rows.set(key, value) } }
    }
    const guestStorage = newStorage()
    const origin = createPersistentV4Progression(guestStorage, locks, policy)
    const peer = createPersistentV4Progression(guestStorage, locks, policy)
    const alternate = createPersistentV4Progression(newStorage(), locks, policy)
    await origin.finishRun({ stats: run('initial') })
    const admission = await origin.run(store => store.campaign!.begin({
      runId: 'queued-clear', chapterId: policy.predecessorId, mode: 'standard', difficulty: 'd1', kind: 'campaign',
    }))
    if (!admission.ok || !admission.value) throw Error('test admission failed')
    const completion = { ticket: admission.value, defeatedBoss: policy.predecessorBoss }

    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    const holding = peer.run(async store => {
      await gate
      return store.settle({ stats: { ...run('peer-best'), kills: 10 } })
    })
    const stats = { ...run('queued-clear'), kills: 5 }
    let current = origin
    let published = false
    const pending = current.finishRun({ stats }, completion).then(result => { published = true; return result })
    current = alternate
    stats.kills = 99
    await Promise.resolve()
    expect(published).toBe(false)
    release()
    expect(await holding).toMatchObject({ ok: true, value: { ok: true } })
    const results = await pending
    expect(results).toMatchObject({ ok: true, value: { saved: true } })
    if (!results.ok) throw Error('results not saved')
    expect(results.value.rewards.recordStats).toBeUndefined()
    expect(await origin.run(store => store.get())).toMatchObject({ ok: true, value: {
      state: { runIds: ['initial','peer-best','queued-clear'], modeRecords: { standard: { bestKills: 10 } },
        campaignUnlocked: [...policy.legacyUnlocks,'shattered-heaven'] },
    } })
    const empty = { saved: false, rewards: { embers: 0, newAchievements: [], newCosmetics: [] } }
    expect(await current.finishRun({ stats }, completion)).toEqual({ ok: true, value: empty })
    expect(await current.run(store => store.get())).toMatchObject({ ok: true, value: { revision: 0 } })
    expect(await origin.finishRun({ stats }, completion)).toEqual({ ok: true, value: empty })
  })

  it('shows no earned rewards after an uncommitted finish and only grants on a verified retry', async () => {
    const rows = new Map<string, string>()
    let blocked = true
    const owner = createPersistentV4Progression({
      getItem: key => rows.get(key) ?? null,
      setItem(key, value) {
        if (blocked && key === META_V4_HEAD_KEY) throw Error('uncommitted')
        rows.set(key, value)
      },
    }, { request: async (_, operation) => operation() }, policy)
    const receipt = { stats: run('retry-once') }
    const empty = { ok: true, value: { saved: false, rewards: { embers: 0, newAchievements: [], newCosmetics: [] } } }
    expect(await owner.finishRun(receipt)).toEqual(empty)
    expect(rows.has(META_V4_HEAD_KEY)).toBe(false)
    blocked = false
    const committed = await owner.finishRun(receipt)
    if (!committed.ok) throw Error('results not saved')
    expect(committed.value.saved).toBe(true)
    expect(committed.value.rewards.embers).toBeGreaterThan(0)
    expect(await owner.finishRun(receipt)).toEqual(empty)
  })
})
