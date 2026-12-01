import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../config'
import type { RunReceipt } from '../meta/progression'
import type { RunStats } from '../../../meta/types'
import { createMetaProgressionStore } from '../meta/store'
import { resolveShatteredHeavenUnlock, resolveTotalEclipseUnlock, type ChapterClearContext } from './unlock'

const run = (id: string, override: Partial<RunStats> = {}): RunStats => ({
  id, mode: 'standard', hero: 'knight', victory: true, seconds: 480, kills: 100,
  level: 10, damageDealt: 1000, damageTaken: 20, remainingHp: 90,
  bossDefeated: true, enemies: { slime: 100 }, abilities: ['bolt'], ...override,
})
function fixture(override: Partial<RunStats> = {}, modeId?: string) {
  const data = new Map<string, string>()
  const store = createMetaProgressionStore({
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value) },
  })
  const stats = run('chapter-clear', override)
  const receipt: RunReceipt = { stats, ...(modeId === undefined ? {} : { modeId }) }
  const previous = store.get().state!
  const result = store.settle(receipt)
  const clear: ChapterClearContext = { chapterId: 'existing-chapter', difficulty: 'd1', kind: 'normal', isolated: false }
  const unlocked = ['existing-chapter', 'older-chapter']
  return { store, receipt, previous, result, clear, unlocked }
}
describe('Shattered Heaven candidate unlock', () => {
  it('requires verified settlement and preserves existing IDs without mutating the input', () => {
    const f = fixture()
    expect(f.result.ok).toBe(true)
    expect(resolveShatteredHeavenUnlock(f.unlocked, 'existing-chapter', f.clear, f.receipt, f.previous, f.result))
      .toEqual([...f.unlocked, 'shattered-heaven'])
    expect(f.unlocked).toEqual(['existing-chapter', 'older-chapter'])
  })
  it('rejects duplicate, failed, wrong chapter, trial, dev and easy clears', () => {
    const f = fixture()
    const call = (clear = f.clear, receipt = f.receipt, result = f.result) =>
      resolveShatteredHeavenUnlock(f.unlocked, 'existing-chapter', clear, receipt, f.previous, result)
    expect(call(f.clear, f.receipt, f.store.settle(f.receipt))).toEqual(f.unlocked)
    expect(call(f.clear, f.receipt, { ok: false, rewards: [], state: null })).toEqual(f.unlocked)
    expect(call({ ...f.clear, chapterId: 'older-chapter' })).toEqual(f.unlocked)
    for (const change of [{ kind: 'trial' }, { isolated: true }, { difficulty: 'd0' }]) {
      expect(call({ ...f.clear, ...change })).toEqual(f.unlocked)
    }
    expect(call(f.clear, { stats: run('unsettled') })).toEqual(f.unlocked)
    expect(call(f.clear, { stats: run('chapter-clear', { victory: false }) })).toEqual(f.unlocked)
  })
  it('cannot unlock twice or unlock from an unavailable predecessor', () => {
    const f = fixture()
    const resolve = resolveShatteredHeavenUnlock
    expect(resolve([], 'existing-chapter', f.clear, f.receipt, f.previous, f.result)).toEqual([])
    const next = resolve(f.unlocked, 'existing-chapter', f.clear, f.receipt, f.previous, f.result)
    expect(resolve(next, 'existing-chapter', f.clear, f.receipt, f.previous, f.result)).toEqual(next)
    expect(resolve(f.unlocked, 'existing-chapter', f.clear, f.receipt, f.result.state!, f.result)).toEqual(f.unlocked)
  })
})

describe('Total Eclipse candidate unlock', () => {
  it('requires a completed Chapter III and does not accept a prior chapter replay', () => {
    const f = fixture()
    const clear = { ...f.clear, chapterId: 'shattered-heaven' }
    expect(resolveTotalEclipseUnlock(f.unlocked, clear, f.receipt, f.previous, f.result)).toEqual(f.unlocked)
    const unlocked = [...f.unlocked, 'shattered-heaven']
    expect(resolveTotalEclipseUnlock(unlocked, f.clear, f.receipt, f.previous, f.result)).toEqual(unlocked)
    const next = resolveTotalEclipseUnlock(unlocked, clear, f.receipt, f.previous, f.result)
    expect(next).toEqual([...unlocked, 'total-eclipse'])
    expect(resolveTotalEclipseUnlock(next, clear, f.receipt, f.previous, f.result)).toEqual(next)
  })
})

describe('authoritative chapter clear duration and settled mode', () => {
  it('does not unlock for premature Standard victory receipts accepted by the store', () => {
    for (const seconds of [0, BALANCE.modes.classic.standard.duration - 1]) {
      const f = fixture({ seconds })
      expect(f.result.ok).toBe(true)
      expect(resolveShatteredHeavenUnlock(f.unlocked, 'existing-chapter', f.clear, f.receipt, f.previous, f.result)).toBe(f.unlocked)
    }
  })
  it('rejects different settled mode IDs and non-finite times', () => {
    const f = fixture({}, 'challenge')
    expect(f.result.ok).toBe(true)
    expect(resolveShatteredHeavenUnlock(f.unlocked, 'existing-chapter', f.clear, f.receipt, f.previous, f.result)).toBe(f.unlocked)
    const valid = fixture()
    const receipt = { ...valid.receipt, stats: { ...valid.receipt.stats, seconds: Infinity } }
    expect(resolveShatteredHeavenUnlock(valid.unlocked, 'existing-chapter', valid.clear, receipt, valid.previous, valid.result)).toBe(valid.unlocked)
  })
  it('allows exact or later configured Standard completion and legacy mode fallback', () => {
    for (const [seconds, modeId] of [[BALANCE.modes.classic.standard.duration, 'standard'], [BALANCE.modes.classic.standard.duration + 1, undefined]] as const) {
      const f = fixture({ seconds }, modeId)
      expect(f.result.ok).toBe(true)
      expect(resolveShatteredHeavenUnlock(f.unlocked, 'existing-chapter', f.clear, f.receipt, f.previous, f.result)).toEqual([...f.unlocked, 'shattered-heaven'])
    }
  })
})


it('Chapter IV also rejects premature and differently settled Chapter III clears', () => {
  for (const f of [fixture({ seconds: BALANCE.modes.classic.standard.duration - 1 }), fixture({}, 'challenge')]) {
    expect(f.result.ok).toBe(true)
    const unlocked = [...f.unlocked, 'shattered-heaven']
    const clear = { ...f.clear, chapterId: 'shattered-heaven' }
    expect(resolveTotalEclipseUnlock(unlocked, clear, f.receipt, f.previous, f.result)).toBe(unlocked)
  }
})


it('requires the matching committed run reward, not just a matching state snapshot', () => {
  const f = fixture()
  const valid = f.result.rewards.find(reward => reward.type === 'run' && reward.id === f.receipt.stats.id)!
  expect(valid).toBeDefined()
  for (const rewards of [[], [{ ...valid, id: 'unrelated-run' }], [{ ...valid, type: 'achievement' as const }]]) {
    const result = { ...f.result, rewards }
    expect(resolveShatteredHeavenUnlock(f.unlocked, 'existing-chapter', f.clear, f.receipt, f.previous, result)).toBe(f.unlocked)
    const unlocked = [...f.unlocked, 'shattered-heaven']
    expect(resolveTotalEclipseUnlock(unlocked, { ...f.clear, chapterId: 'shattered-heaven' }, f.receipt, f.previous, result)).toBe(unlocked)
  }
  expect(resolveShatteredHeavenUnlock(f.unlocked, 'existing-chapter', f.clear, f.receipt, f.previous, { ...f.result, rewards: [{ ...valid, embers: 0 }] })).toEqual([...f.unlocked, 'shattered-heaven'])
})
