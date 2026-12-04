import { describe, expect, it } from 'vitest'
import { createMetaProgressionStore } from '../meta/store'
import type { RunReceipt } from '../meta/progression'
import { resolveMasteryRunConfig, resolveRunConfig } from './run-config'
import { previewDifficultyBonus, resolveDifficultyUnlocks } from './unlocks'

function setup() {
  const bytes = new Map<string, string>()
  const store = createMetaProgressionStore({
    getItem: key => bytes.get(key) ?? null,
    setItem: (key, value) => { bytes.set(key, value) },
  })
  const receipt: RunReceipt = { stats: {
    id: 'standard-clear', mode: 'standard', hero: 'knight', victory: true, seconds: 480,
    kills: 100, level: 10, damageDealt: 900, damageTaken: 20, remainingHp: 50,
    bossDefeated: true, enemies: { slime: 99, boss: 1 }, abilities: ['bolt'],
  } }
  return { store, receipt }
}
const initial = ['d0', 'd1'] as const
const d1 = resolveRunConfig('standard', 'd1', true, initial)
const d2 = resolveRunConfig('standard', 'd2', true, ['d0', 'd1', 'd2'])

describe('candidate difficulty settlement boundaries', () => {
  it('unlocks D2 only from the actual committed D1 Standard clear', () => {
    const { store, receipt } = setup()
    const result = store.settle(receipt)
    expect(result.ok).toBe(true)
    expect(resolveDifficultyUnlocks(initial, d1, receipt, result, 'expedition')).toEqual(['d0', 'd1', 'd2'])
    expect(resolveDifficultyUnlocks(initial, d1, receipt, store.settle(receipt), 'expedition')).toEqual(initial)
    expect(resolveDifficultyUnlocks(initial, d1, receipt, result, 'screening')).toEqual(initial)
    expect(resolveDifficultyUnlocks(initial, d1, receipt, result, 'trial')).toEqual(initial)
    expect(resolveDifficultyUnlocks(initial, d2, receipt, result, 'expedition')).toEqual(initial)
  })
  it.each([{ victory: false }, { bossDefeated: false }, { seconds: 479 }, { mode: 'quick' as const }])('does not unlock on ineligible receipt %o', patch => {
    const { store, receipt } = setup()
    Object.assign(receipt.stats, patch)
    expect(resolveDifficultyUnlocks(initial, d1, receipt, store.settle(receipt), 'expedition')).toEqual(initial)
  })
  it('preserves prior validated unlocks, and never mutates the previous list', () => {
    const { store, receipt } = setup()
    const previous = ['d0', 'd1', 'd2'] as const
    expect(resolveDifficultyUnlocks(previous, d1, receipt, store.settle(receipt), 'trial')).toEqual(previous)
    expect(Object.isFrozen(resolveDifficultyUnlocks(previous, d1, receipt, store.settle(receipt), 'trial'))).toBe(true)
  })
  it('previews only 8% of the original run base, not achievement or milestone rewards', () => {
    const { store, receipt } = setup()
    const result = store.settle(receipt)
    const before = store.get()
    expect(result.rewards.some(r => r.type === 'achievement')).toBe(true)
    expect(previewDifficultyBonus(d1, receipt, result)).toBe(0)
    expect(previewDifficultyBonus(d2, receipt, result)).toBe(5)
    expect(previewDifficultyBonus(d2, receipt, store.settle(receipt))).toBe(0)
    expect(store.get()).toEqual(before)
  })
})


describe('difficulty bonus preview settlement mode boundary',()=>{
  it('rejects a real committed transaction settled under another classic mode',()=>{
    const {store,receipt}=setup()
    receipt.modeId='challenge'
    const result=store.settle(receipt)
    expect(result.ok).toBe(true)
    expect(previewDifficultyBonus(d2,receipt,result)).toBe(0)
  })
  it('uses the canonical namespaced objective mode and rejects other objective receipts',()=>{
    for(const [modeId,expected] of [['modes:boss-rush',5],['modes:relic-hunt',0]] as const){
      const {store,receipt}=setup()
      receipt.stats.mode='boss-rush';receipt.modeId=modeId
      const config=resolveRunConfig('boss-rush','d2',true,['d0','d1','d2'])
      const result=store.settle(receipt)
      expect(result.ok).toBe(true)
      expect(previewDifficultyBonus(config,receipt,result)).toBe(expected)
    }
  })
  it('never grants legacy tier rewards for a mastery snapshot',()=>{
    const {store,receipt}=setup()
    const mastery=resolveMasteryRunConfig('standard','d3',['d3'],[])
    expect(previewDifficultyBonus(mastery,receipt,store.settle(receipt))).toBe(0)
  })
  it('retains explicit classic mode and legacy receipt fallback',()=>{
    for(const modeId of ['standard',undefined]){
      const {store,receipt}=setup()
      if(modeId)receipt.modeId=modeId
      const result=store.settle(receipt)
      expect(result.ok).toBe(true)
      expect(previewDifficultyBonus(d2,receipt,result)).toBe(5)
    }
  })
})

describe('isolated D3 committed Standard-clear unlock candidate', () => {
  const veteran = ['d0','d1','d2'] as const
  const nightmare = ['d0','d1','d2','d3'] as const
  it('advances only from a committed D2 Standard clear with the prerequisite unlock', () => {
    const { store, receipt } = setup()
    const result = store.settle(receipt)
    expect(result.ok).toBe(true)
    expect(resolveDifficultyUnlocks(veteran,d2,receipt,result,'expedition')).toEqual(nightmare)
    expect(resolveDifficultyUnlocks(initial,d2,receipt,result,'expedition')).toEqual(initial)
    expect(resolveDifficultyUnlocks(veteran,d1,receipt,result,'expedition')).toEqual(veteran)
    expect(resolveDifficultyUnlocks(veteran,d2,receipt,result,'screening')).toEqual(veteran)
    expect(resolveDifficultyUnlocks(veteran,d2,receipt,result,'trial')).toEqual(veteran)
    expect(resolveDifficultyUnlocks(veteran,d2,receipt,store.settle(receipt),'expedition')).toEqual(veteran)
  })
  it('does not grant D3 for incomplete or mismatched receipts, and preserves existing D3', () => {
    for (const patch of [{seconds:479},{seconds:NaN},{seconds:Infinity},{victory:false},{bossDefeated:false},{mode:'quick' as const}]) {
      const {store,receipt}=setup()
      const result=store.settle(receipt)
      Object.assign(receipt.stats,patch)
      expect(resolveDifficultyUnlocks(veteran,d2,receipt,result,'expedition')).toEqual(veteran)
    }
    const {store,receipt}=setup()
    const result=store.settle(receipt)
    expect(resolveDifficultyUnlocks(veteran,d2,{...receipt,modeId:'quick'},result,'expedition')).toEqual(veteran)
    const retained=resolveDifficultyUnlocks(nightmare,d2,receipt,result,'trial')
    expect(retained).toEqual(nightmare)
    expect(Object.isFrozen(retained)).toBe(true)
    expect(previewDifficultyBonus(resolveMasteryRunConfig('standard','d3',['d3']),receipt,result)).toBe(0)
  })
})
