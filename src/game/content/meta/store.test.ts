import { describe, expect, it } from 'vitest'
import { emptyProfile, SAVE_KEY } from '../../../meta/profile'
import type { RunStats } from '../../../meta/types'
import { createMetaState, MAX_RUN_IDS } from './state'
import {
  createMetaProgressionStore, META_V3_HEAD_KEY, META_V3_SLOT_KEYS,
} from './store'

const run = (id: string): RunStats => ({
  id, mode: 'quick', hero: 'knight', victory: true, seconds: 180, kills: 100,
  level: 10, damageDealt: 1000, damageTaken: 20, remainingHp: 90,
  bossDefeated: true, enemies: { slime: 100 }, abilities: ['bolt'],
})

function memoryStorage() {
  const entries = new Map<string, string>()
  let failedKey: string | undefined
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem(key: string, value: string) {
      if (key === failedKey) throw Error('storage denied')
      entries.set(key, value)
    },
    failOn(key?: string) { failedKey = key },
    corrupt(key: string, value: string) { entries.set(key, value) },
    contents: entries,
  }
}

describe('v3 progression durable transactions', () => {
  it('stages valid v2 migration without changing the legacy key or retroactive currency', () => {
    const storage = memoryStorage()
    const legacy = { ...emptyProfile(), embers: 287, runs: 14, wins: 4,
      upgrades: { power: 2, vitality: 1 }, recentRunIds: ['past-receipt'],
      discoveredAbilities: ['bolt', 'frozen-thunderstorm'] as ReturnType<typeof emptyProfile>['discoveredAbilities'] }
    const before = JSON.stringify(legacy)
    storage.setItem(SAVE_KEY, before)
    const store = createMetaProgressionStore(storage)
    expect(store.get().status).toBe('ready')
    expect(store.get().state?.embers).toBe(287)
    expect(store.get().state?.research.power).toBe(2)
    expect(store.settle({ stats: run('past-receipt') }).reason).toBe('duplicate')
    expect(storage.getItem(META_V3_HEAD_KEY)).toBeNull()
    expect(store.settle({ stats: run('fresh-receipt') }).ok).toBe(true)
    expect(storage.getItem(SAVE_KEY)).toBe(before)
    const restored = createMetaProgressionStore(storage).get()
    expect(restored.legacyProfile).toEqual(legacy)
    expect(restored.state?.runIds).toContain('fresh-receipt')
    expect(restored.state?.runIds).toContain('past-receipt')
    expect(restored.state?.embers).toBeGreaterThan(287)
  })

  it('pays each receipt exactly once across store instances and preserves achievements', () => {
    const storage = memoryStorage()
    const a = createMetaProgressionStore(storage)
    const first = a.settle({ stats: run('unique-1') })
    expect(first.ok).toBe(true)
    expect(first.rewards.length).toBeGreaterThan(1)
    const wallet = first.state!.embers
    const b = createMetaProgressionStore(storage)
    expect(b.settle({ stats: run('unique-1') })).toMatchObject({ ok: false, reason: 'duplicate', rewards: [] })
    expect(b.get().state?.embers).toBe(wallet)
    expect(b.get().state?.achievements.filter(x => x === 'first-victory')).toHaveLength(1)
    expect(b.settle({ stats: run('unique-2') }).ok).toBe(true)
    expect(a.get().state?.runs).toBe(2)
  })

  it('commits to alternating slots and never advances the head on a failed slot write', () => {
    const storage = memoryStorage()
    const store = createMetaProgressionStore(storage)
    expect(store.settle({ stats: run('first') }).ok).toBe(true)
    const before = store.get()
    const head = JSON.parse(storage.getItem(META_V3_HEAD_KEY)!) as { slot: 'a' | 'b' }
    const nextSlot = head.slot === 'a' ? META_V3_SLOT_KEYS.b : META_V3_SLOT_KEYS.a
    storage.failOn(nextSlot)
    expect(store.settle({ stats: run('second') })).toMatchObject({ ok: false, reason: 'storage-failure' })
    expect(createMetaProgressionStore(storage).get()).toEqual(before)
    storage.failOn()
    expect(store.settle({ stats: run('second') }).ok).toBe(true)
    expect(store.get().state?.runIds).toEqual(['first', 'second'])
  })

  it('rolls back a staged snapshot if the commit pointer write is interrupted', () => {
    const storage = memoryStorage()
    const store = createMetaProgressionStore(storage)
    expect(store.settle({ stats: run('first') }).ok).toBe(true)
    const stable = store.get()
    storage.failOn(META_V3_HEAD_KEY)
    expect(store.purchaseResearch('power')).toMatchObject({ ok: false, reason: 'storage-failure' })
    expect(createMetaProgressionStore(storage).get()).toEqual(stable)
    storage.failOn()
    expect(store.purchaseResearch('power').ok).toBe(true)
    expect(createMetaProgressionStore(storage).get().state?.research.power).toBe(1)
  })

  it('refuses invalid, future or corrupt committed data rather than overwriting legacy', () => {
    const storage = memoryStorage()
    storage.setItem(SAVE_KEY, JSON.stringify(emptyProfile()))
    const store = createMetaProgressionStore(storage)
    expect(store.settle({ stats: run('first') }).ok).toBe(true)
    const head = JSON.parse(storage.getItem(META_V3_HEAD_KEY)!) as { slot: 'a' | 'b' }
    storage.corrupt(META_V3_SLOT_KEYS[head.slot], '{')
    expect(createMetaProgressionStore(storage).get().status).toBe('blocked')
    expect(createMetaProgressionStore(storage).settle({ stats: run('first') }).ok).toBe(false)
    expect(storage.getItem(SAVE_KEY)).toBe(JSON.stringify(emptyProfile()))
    storage.corrupt(META_V3_HEAD_KEY, JSON.stringify({ version: 999, slot: 'a', revision: 1 }))
    expect(createMetaProgressionStore(storage).get().status).toBe('blocked')
  })

  it('rejects invalid legacy v2 without silently resetting a corrupted wallet', () => {
    const storage = memoryStorage()
    storage.setItem(SAVE_KEY, JSON.stringify({ ...emptyProfile(), embers: -1 }))
    const store = createMetaProgressionStore(storage)
    expect(store.get().status).toBe('blocked')
    expect(store.purchaseResearch('power').reason).toBe('blocked')
    expect(storage.getItem(META_V3_HEAD_KEY)).toBeNull()
    expect(createMetaProgressionStore(null).get().status).toBe('blocked')
  })

  it('only grants research, equipment and bonuses after durable commit', () => {
    const storage = memoryStorage()
    const store = createMetaProgressionStore(storage)
    expect(store.purchaseResearch('power').ok).toBe(false)
    for (let i = 0; i < 12; i++) expect(store.settle({ stats: run('fund-' + i) }).ok).toBe(true)
    const start = store.get().state!.embers
    const p = store.purchaseResearch('power')
    expect(p.ok).toBe(true)
    expect(p.state!.embers).toBeLessThan(start)
    expect(store.purchaseResearch('insight').ok).toBe(true)
    expect(store.purchaseBonus('ember-spark').ok).toBe(true)
    expect(store.purchaseBonus('ember-spark').ok).toBe(false)
    const afterReload = createMetaProgressionStore(storage)
    expect(afterReload.get().state?.bonuses).toContain('ember-spark')
    expect(afterReload.purchaseEquipment('knight-aegis').ok).toBe(false)
  })

  it('does not acknowledge a purchase if persistence fails and reload retains the wallet', () => {
    const storage = memoryStorage()
    const store = createMetaProgressionStore(storage)
    expect(store.settle({ stats: run('funding') }).ok).toBe(true)
    const wallet = store.get().state!.embers
    storage.failOn(META_V3_HEAD_KEY)
    const failed = store.purchaseResearch('power')
    expect(failed).toMatchObject({ ok: false, reason: 'storage-failure', rewards: [] })
    expect(createMetaProgressionStore(storage).get().state?.embers).toBe(wallet)
  })

  it('stops at 20k receipts instead of evicting accepted payment proofs', () => {
    const full = { ...createMetaState(), runIds: Array.from({ length: MAX_RUN_IDS }, (_, i) => 'r-' + i) }
    const storage = memoryStorage()
    const head = { version: 3, slot: 'a', revision: 1 }
    storage.setItem(META_V3_SLOT_KEYS.a, JSON.stringify({
      schema: 'eclipse-survivors.meta.v3', revision: 1, state: full, legacyProfile: null,
    }))
    storage.setItem(META_V3_HEAD_KEY, JSON.stringify(head))
    const store = createMetaProgressionStore(storage)
    expect(store.get().status).toBe('ready')
    expect(store.settle({ stats: run('next') })).toMatchObject({ ok: false, reason: 'ledger-full' })
    expect(store.get().state?.runIds).toHaveLength(MAX_RUN_IDS)
  })
})

describe('explicit crash-safe full reset', () => {
  it('resets v3 only after a durable head commit, leaving the old profile available for explicit cleanup', () => {
    const storage = memoryStorage()
    storage.setItem(SAVE_KEY, JSON.stringify(emptyProfile()))
    const meta = createMetaProgressionStore(storage)
    expect(meta.settle({ stats: run('first') }).ok).toBe(true)
    const prior = meta.get()
    storage.failOn(META_V3_HEAD_KEY)
    expect(meta.reset().ok).toBe(false)
    expect(meta.get()).toEqual(prior)
    storage.failOn()
    expect(meta.reset().ok).toBe(true)
    expect(meta.get().state).toMatchObject({ runs: 0, wins: 0, embers: 0, runIds: [] })
    expect(meta.get().legacyProfile).toBeNull()
    expect(storage.getItem(SAVE_KEY)).not.toBeNull()
  })
})

describe('uncertain post-write storage acknowledgement', () => {
  it('does not pay the same receipt again when setItem throws after the head was stored', () => {
    const disk = memoryStorage()
    const flaky = {
      getItem: disk.getItem,
      setItem(key: string, value: string) {
        disk.setItem(key, value)
        if (key === META_V3_HEAD_KEY) throw Error('acknowledgement lost')
      },
    }
    const first = createMetaProgressionStore(flaky).settle({ stats: run('uncertain-receipt') })
    expect(first.ok).toBe(false)
    expect(first.rewards).toEqual([])
    const recovered = createMetaProgressionStore(disk)
    expect(recovered.get().state?.runs).toBe(1)
    expect(recovered.settle({ stats: run('uncertain-receipt') }).reason).toBe('duplicate')
    expect(recovered.get().state?.runs).toBe(1)
  })
})

describe('commit slot verification', () => {
  it('does not acknowledge a revision if the pointed-to slot changes during final verification', () => {
    const disk = memoryStorage()
    let headWritten = false
    let headReads = 0
    const racing = {
      getItem(key: string) {
        if (key === META_V3_HEAD_KEY && headWritten && ++headReads === 2) {
          const head = JSON.parse(disk.getItem(META_V3_HEAD_KEY)!) as { slot: 'a' | 'b' }
          const slot = META_V3_SLOT_KEYS[head.slot]
          const forged = JSON.parse(disk.getItem(slot)!) as { state: ReturnType<typeof createMetaState> }
          forged.state.embers += 1
          disk.corrupt(slot, JSON.stringify(forged))
        }
        return disk.getItem(key)
      },
      setItem(key: string, value: string) {
        disk.setItem(key, value)
        if (key === META_V3_HEAD_KEY) headWritten = true
      },
    }
    const result = createMetaProgressionStore(racing).settle({ stats: run('racing') })
    expect(result).toMatchObject({ ok: false, reason: 'storage-failure', rewards: [] })
  })
})


describe('cloud wallet uses the existing durable v3 writer', () => {
  it('restores only the wallet and keeps local research and receipt history', () => {
    const storage = memoryStorage()
    const store = createMetaProgressionStore(storage)
    expect(store.settle({ stats: run('cloud-local-run') }).ok).toBe(true)
    const before = store.get().state!
    expect(store.applyCloudWallet({ embers: 250, revision: 2 }, before.embers, false).ok).toBe(true)
    const after = createMetaProgressionStore(storage).get().state!
    expect(after).toEqual({ ...before, embers: 250, cloudWallet: { embers: 250, revision: 2 } })
  })
  it('acknowledges the uploaded balance without losing a subsequent local transaction', () => {
    const storage = memoryStorage()
    const store = createMetaProgressionStore(storage)
    expect(store.applyCloudWallet({ embers: 100, revision: 1 }, 0, false).ok).toBe(true)
    expect(store.settle({ stats: run('while-syncing') }).ok).toBe(true)
    const local = store.get().state!.embers
    expect(local).toBeGreaterThan(100)
    expect(store.applyCloudWallet({ embers: 100, revision: 2 }, 100, false).ok).toBe(false)
    expect(store.applyCloudWallet({ embers: 100, revision: 2 }, 100, true).ok).toBe(true)
    expect(store.get().state).toMatchObject({ embers: local, cloudWallet: { embers: 100, revision: 2 } })
  })
  it('retains the last cloud revision after resetting the local balance', () => {
    const store = createMetaProgressionStore(memoryStorage())
    expect(store.applyCloudWallet({ embers: 100, revision: 3 }, 0, false).ok).toBe(true)
    expect(store.reset().ok).toBe(true)
    expect(store.get().state).toMatchObject({ embers: 0, cloudWallet: { embers: 100, revision: 3 } })
  })
  it('does not acknowledge a failed local cloud restore', () => {
    const storage = memoryStorage()
    const store = createMetaProgressionStore(storage)
    storage.failOn(META_V3_HEAD_KEY)
    expect(store.applyCloudWallet({ embers: 100, revision: 1 }, 0, false).ok).toBe(false)
    expect(store.get().state?.embers).toBe(0)
    expect(store.get().state?.cloudWallet).toBeUndefined()
  })
  it('adopts a full guest snapshot into a fresh account with the first cloud wallet', () => {
    const guest = createMetaProgressionStore(memoryStorage())
    expect(guest.settle({ stats: run('guest-run') }).ok).toBe(true)
    const source = guest.get()
    const wallet = { embers: source.state!.embers, revision: 1 }
    const storage = memoryStorage()
    const account = createMetaProgressionStore(storage)
    expect(account.adoptGuest(source, wallet).ok).toBe(true)
    expect(createMetaProgressionStore(storage).get().state).toEqual({ ...source.state, cloudWallet: wallet })
    expect(account.adoptGuest(source, wallet).ok).toBe(false)
  })
  it('rejects adoption into a used account or with a mismatched wallet', () => {
    const guest = createMetaProgressionStore(memoryStorage())
    expect(guest.settle({ stats: run('guest-run') }).ok).toBe(true)
    const source = guest.get()
    const embers = source.state!.embers
    expect(createMetaProgressionStore(memoryStorage()).adoptGuest(source, { embers: embers + 1, revision: 1 }).ok).toBe(false)
    const used = createMetaProgressionStore(memoryStorage())
    expect(used.settle({ stats: run('account-run') }).ok).toBe(true)
    expect(used.adoptGuest(source, { embers, revision: 1 }).ok).toBe(false)
  })
  it('releases moved guest embers only at the expected balance', () => {
    const guest = createMetaProgressionStore(memoryStorage())
    expect(guest.settle({ stats: run('guest-run') }).ok).toBe(true)
    const before = guest.get().state!
    expect(guest.releaseEmbers(before.embers + 1).ok).toBe(false)
    expect(guest.releaseEmbers(before.embers).ok).toBe(true)
    expect(guest.get().state).toEqual({ ...before, embers: 0 })
  })
})


describe('Stage 02 local difficulty settlement', () => {
  it('atomically unlocks D2 on a D1 Standard victory and persists the base-only bonus across reload', () => {
    const storage = memoryStorage()
    const first = createMetaProgressionStore(storage, 4)
    const clear = { ...run('d1-clear'), mode: 'standard' as const, seconds: 480 }
    const locked = first.settle({ stats: { ...clear, id: 'locked' }, difficulty: 'd2' })
    expect(locked).toMatchObject({ ok: false, reason: 'invalid', rewards: [] })
    const unlocked = first.settle({ stats: clear, difficulty: 'd1' })
    expect(unlocked.ok).toBe(true)
    expect(unlocked.state?.difficultyVeteranUnlocked).toBe(true)
    const second = createMetaProgressionStore(storage, 4)
    expect(second.get().state?.difficultyVeteranUnlocked).toBe(true)
    const stats = { ...clear, id: 'd2-win' }
    const referenceStorage = memoryStorage()
    const reference = createMetaProgressionStore(referenceStorage, 4)
    reference.settle({ stats: clear, difficulty: 'd1' })
    const ordinary = reference.settle({ stats })
    const veteran = second.settle({ stats, difficulty: 'd2' })
    expect(veteran.ok).toBe(true)
    const runReward = ordinary.rewards.find(r => r.type === 'run')!.embers
    expect(veteran.rewards.find(r => r.type === 'run')!.embers).toBe(runReward + Math.floor(runReward * .08))
    expect(veteran.rewards.filter(r => r.type !== 'run')).toEqual(ordinary.rewards.filter(r => r.type !== 'run'))
    expect(second.settle({ stats, difficulty: 'd2' })).toMatchObject({ ok: false, reason: 'duplicate', rewards: [] })
    expect(createMetaProgressionStore(storage, 4).get().state?.embers).toBe(veteran.state?.embers)
  })
  it('does not unlock on early, failed or legacy clear and never acknowledges an interrupted commit', () => {
    const storage = memoryStorage()
    const store = createMetaProgressionStore(storage, 4)
    const stats = { ...run('early'), mode: 'standard' as const, seconds: 479 }
    expect(store.settle({ stats, difficulty: 'd1' }).ok).toBe(true)
    expect(store.settle({ stats: { ...stats, id: 'legacy', seconds: 480 } }).ok).toBe(true)
    expect(store.get().state?.difficultyVeteranUnlocked).toBeUndefined()
    const before = store.get()
    storage.failOn('eclipse-survivors.meta.v4.head')
    expect(store.settle({ stats: { ...stats, id: 'full', seconds: 480 }, difficulty: 'd1' }).ok).toBe(false)
    expect(createMetaProgressionStore(storage, 4).get()).toEqual(before)
    storage.failOn()
    expect(store.settle({ stats: { ...stats, id: 'full', seconds: 480 }, difficulty: 'd1' }).state?.difficultyVeteranUnlocked).toBe(true)
    expect(store.reset().state?.difficultyVeteranUnlocked).toBeUndefined()
    expect(createMetaProgressionStore(storage).settle({ stats, difficulty: 'd1' }).ok).toBe(false)
  })
})
