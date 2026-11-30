import { describe, expect, it } from 'vitest'
import type { RunStats } from '../../../meta/types'
import { createMetaProgressionStore } from '../meta/store'
import { resolveShatteredHeavenUnlock, resolveTotalEclipseUnlock, type ChapterClearContext } from './unlock'

const run = (id: string, override: Partial<RunStats> = {}): RunStats => ({
  id, mode: 'standard', hero: 'knight', victory: true, seconds: 480, kills: 100,
  level: 10, damageDealt: 1000, damageTaken: 20, remainingHp: 90,
  bossDefeated: true, enemies: { slime: 100 }, abilities: ['bolt'], ...override,
})
function fixture() {
  const data = new Map<string, string>()
  const store = createMetaProgressionStore({
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { data.set(key, value) },
  })
  const stats = run('chapter-clear')
  const receipt = { stats }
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
