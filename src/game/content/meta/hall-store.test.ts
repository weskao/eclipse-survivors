import { describe, expect, it } from 'vitest'
import { createMetaState, validateMetaState } from './state'
import type { RunStats } from '../../../meta/types'
import type { RunReceipt } from './progression'
import { getHeroTrialCriteria, getHeroTrialDefinition } from '../objectives/hero-trials'
import { createMetaProgressionStore, META_V3_HEAD_KEY, META_V3_SLOT_KEYS, META_V4_HEAD_KEY, META_V4_SLOT_KEYS } from './store'

function disk() {
  const map = new Map<string, string>()
  let fail = ''
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem(key: string, value: string) { if (key === fail) throw Error('quota'); map.set(key, value) },
  }
  const state = createMetaState()
  state.embers = 500
  state.research.power = 1
  state.runs = 1
  state.runIds = ['historic']
  state.mastery.knight = { xp: 900, level: 3 }
  storage.setItem(META_V3_HEAD_KEY, JSON.stringify({ version: 3, slot: 'a', revision: 1 }))
  storage.setItem(META_V3_SLOT_KEYS.a, JSON.stringify({ schema: 'eclipse-survivors.meta.v3', revision: 1, state, legacyProfile: null }))
  return { storage, map, failOn: (key: string) => { fail = key } }
}

describe('V4 Hall storage', () => {
  it('settles preview trial stars atomically without standard rewards or replay', () => {
    const { storage, map, failOn } = disk()
    const store = createMetaProgressionStore(storage, 4)
    const before = store.get().state!
    const id = 'hero-trial:knight:1'
    const rule = getHeroTrialCriteria(id)!
    const stats: RunStats = { id: 'trial-1', hero: 'knight', mode: 'quick', victory: true, bossDefeated: true,
      seconds: Math.floor(rule.timeTargetSeconds), kills: 100, level: 6, damageDealt: 500,
      damageTaken: 40, remainingHp: 10, enemies: { boss: 1 }, monsterKills: { 'infernal-titan': 1 }, abilities: ['bolt'] }
    const receipt: RunReceipt = { stats, heroTrial: { id, roleEvents: 0, elapsedSeconds: stats.seconds } }
    const legacy = new Map(map)
    failOn(META_V4_HEAD_KEY)
    expect(store.settle(receipt).ok).toBe(false)
    expect(store.get().state).toEqual(before)
    failOn('')
    const first = store.settle(receipt)
    expect(first.ok).toBe(true)
    expect(first.rewards).toEqual([])
    expect(first.state?.heroTrialRecords?.[id]).toEqual({ clear: true, role: false, time: true })
    const reopened = createMetaProgressionStore(storage, 4)
    expect(reopened.settle(receipt)).toMatchObject({ ok: false, reason: 'duplicate', rewards: [] })
    const second = reopened.settle({ stats: { ...stats, id: 'trial-2', victory: false },
      heroTrial: { id, roleEvents: rule.roleTarget, elapsedSeconds: stats.seconds } })
    expect(second.state?.heroTrialRecords?.[id]).toEqual({ clear: true, role: true, time: true })
    expect(second.rewards).toEqual([])
    expect(second.state?.embers).toBe(before.embers)
    expect(second.state?.runs).toBe(before.runs)
    expect(second.state?.mastery).toEqual(before.mastery)
    expect(second.state?.discoveries).toEqual(before.discoveries)
    expect(second.state?.modeRecords).toEqual(before.modeRecords)
    expect(second.state?.runIds).toEqual(['historic','trial-1','trial-2'])
    for (const [key,value] of legacy) expect(storage.getItem(key)).toBe(value)
    expect(reopened.settle({ ...receipt, stats: { ...stats, id: 'forged', hero: 'wizard' } }).ok).toBe(false)
    expect(reopened.settle({ ...receipt, stats: { ...stats, id: 'invalid-mode', mode: 'standard' } }).ok).toBe(false)
    expect(reopened.settle({ ...receipt, stats: { ...stats, id: 'wrong-boss', monsterKills: { 'abyss-monarch': 1 } } }).ok).toBe(false)
    expect(reopened.get().state?.runIds).not.toContain('wrong-boss')
    const late = reopened.settle({ ...receipt, stats: { ...stats, id: 'late', hero: 'wizard', seconds: stats.seconds + 1, monsterKills: { 'frost-sovereign': 1 } },
      heroTrial: { id: 'hero-trial:wizard:1', roleEvents: 0, elapsedSeconds: stats.seconds + 1 } })
    expect(late.ok).toBe(true)
    expect(late.state?.heroTrialRecords?.['hero-trial:wizard:1']).toEqual({ clear: true, role: false, time: false })
    expect(validateMetaState({ ...second.state, heroTrialRecords: { [id]: { clear: false, role: true, time: true } } })).toBe(false)
    expect(validateMetaState({ ...second.state, heroTrialRecords: { bogus: { clear: true, role: true, time: true } } })).toBe(false)
    expect(validateMetaState({ ...createMetaState(), heroTrialRecords: second.state?.heroTrialRecords })).toBe(false)
    const snapshot = reopened.get().state!
    snapshot.heroTrialRecords![id] = { clear: false, role: false, time: false }
    expect(reopened.get().state?.heroTrialRecords?.[id]).toEqual({ clear: true, role: true, time: true })
    expect(reopened.settle({ stats: { ...stats, id: 'ordinary' } }).ok).toBe(true)
    expect(reopened.get().state?.runs).toBe(before.runs + 1)
  })

  it('records distinct tier receipts only for their own actual mode and boss', () => {
    const { storage } = disk()
    const store = createMetaProgressionStore(storage, 4)
    const id = 'hero-trial:knight:2'
    const d = getHeroTrialDefinition(id)!
    const rule = getHeroTrialCriteria(id)!
    const stats: RunStats = { id: 'tier2', hero: 'knight', mode: d.mode, victory: true, bossDefeated: true,
      seconds: rule.timeTargetSeconds, kills: 100, level: 6, damageDealt: 500, damageTaken: 40, remainingHp: 10,
      enemies: { boss: 1 }, monsterKills: { [d.boss]: 1 }, abilities: ['bolt'] }
    const receipt: RunReceipt = { stats, heroTrial: { id, roleEvents: rule.roleTarget, elapsedSeconds: stats.seconds } }
    expect(store.settle({ ...receipt, stats: { ...stats, mode: 'quick' } }).ok).toBe(false)
    expect(store.settle(receipt).ok).toBe(true)
    const reopened = createMetaProgressionStore(storage, 4)
    expect(reopened.get().state?.heroTrialRecords?.[id]).toEqual({clear:true,role:true,time:true})
    expect(reopened.get().state?.heroTrialRecords?.['hero-trial:knight:1']).toBeUndefined()
    expect(reopened.settle(receipt)).toMatchObject({ok:false,reason:'duplicate',rewards:[]})
  })
  it('migrates without touching V3, spends once and survives reload', () => {
    const { storage, map } = disk()
    const before = new Map(map)
    const store = createMetaProgressionStore(storage, 4)
    expect(store.get().state).toMatchObject({ version: 4, embers: 500, runIds: ['historic'], research: { power: 1 }, hall: { ownership: {} } })
    expect(map).toEqual(before)
    expect(store.purchaseTalent('offense-edge', 'knight', 0).ok).toBe(true)
    expect(store.purchaseTalent('offense-edge', 'knight', 0).ok).toBe(false)
    expect(createMetaProgressionStore(storage, 4).get().state).toMatchObject({ embers: 460, hall: { ownership: { 'offense-edge': 1 } } })
    for (const [key,value] of before) expect(storage.getItem(key)).toBe(value)
    expect(createMetaProgressionStore(storage).get().status).toBe('blocked')
  })
  it('retains V3 and committed V4 on a failed slot or head write', () => {
    const { storage, failOn } = disk()
    const store = createMetaProgressionStore(storage, 4)
    failOn(META_V4_SLOT_KEYS.a)
    expect(store.purchaseTalent('offense-edge','knight',0).ok).toBe(false)
    expect(store.get().state?.embers).toBe(500)
    failOn(META_V4_HEAD_KEY)
    expect(store.purchaseTalent('offense-edge','knight',0).ok).toBe(false)
    expect(storage.getItem(META_V4_HEAD_KEY)).toBeNull()
    failOn('')
    expect(store.purchaseTalent('offense-edge','knight',0).ok).toBe(true)
    failOn(META_V4_HEAD_KEY)
    expect(store.purchaseTalent('offense-edge','knight',1).ok).toBe(false)
    expect(store.get().state?.embers).toBe(460)
  })
  it('blocks corrupt head, unknown ownership and stale legacy client writes', () => {
    const { storage } = disk()
    const store = createMetaProgressionStore(storage,4)
    expect(store.purchaseTalent('offense-edge','knight',0).ok).toBe(true)
    const original = storage.getItem(META_V4_SLOT_KEYS.a)!
    const envelope = JSON.parse(original)
    envelope.state.hall.ownership.unknown = 1
    storage.setItem(META_V4_SLOT_KEYS.a,JSON.stringify(envelope))
    expect(store.get().status).toBe('blocked')
    storage.setItem(META_V4_SLOT_KEYS.a,original)
    storage.setItem(META_V3_HEAD_KEY,JSON.stringify({version:3,slot:'b',revision:2}))
    expect(store.get().status).toBe('blocked')
    expect(store.purchaseTalent('offense-edge','knight',1).ok).toBe(false)
  })
  it('normalizes invalid selections without discarding valid ownership; blocks cloud', () => {
    const { storage } = disk()
    const store = createMetaProgressionStore(storage,4)
    expect(store.purchaseTalent('offense-edge','knight',0).ok).toBe(true)
    const envelope = JSON.parse(storage.getItem(META_V4_SLOT_KEYS.a)!)
    envelope.state.hall.attunement = { universal: ['invalid'], hero: {}, resonance: null }
    storage.setItem(META_V4_SLOT_KEYS.a, JSON.stringify(envelope))
    expect(store.get().state?.hall).toEqual({ ownership: {'offense-edge':1}, attunement:{universal:[],hero:{},resonance:null} })
    expect(store.applyCloudWallet({revision:1,embers:600},460,false).ok).toBe(false)
  })
})
