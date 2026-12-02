import { describe, expect, it } from 'vitest'
import type { BossSnapshot } from '../../content/bosses/controller'
import { bossRigCandidateIdFor, bossRigPrototypeIdFor, selectBossRigForFrame } from './boss-rig'
import { sampleEntryTransform, sampleFinalDefeat, sampleFinalTransform } from './boss-rig-final-transform'

const ids = ['abyss-monarch','frost-sovereign','infernal-titan','eclipse-seraph'] as const
describe('experimental incoming final-phase boss motion', () => {
  it.each(ids)('pins %s to its incoming body only when opted in', id => {
    const candidate = bossRigCandidateIdFor(id, 3)!
    const s = { id, phase: 3, bodyMotion: { phase: 3, pose: 'transform', progress: .5 } } as BossSnapshot
    expect(selectBossRigForFrame(true, false, s, candidate)).toBeNull()
    expect(selectBossRigForFrame(false, false, s, candidate, true)).toBe(candidate)
    expect(selectBossRigForFrame(false, true, s, candidate, true)).toBeNull()
    expect(selectBossRigForFrame(false, false, s, bossRigCandidateIdFor(id, 1)!, true)).toBeNull()
    expect(selectBossRigForFrame(false, false, { ...s, bodyMotion: { ...s.bodyMotion!, pose: 'death' } }, candidate, true)).toBeNull()
  })
  it.each(ids)('returns %s naturally to its next-phase stance', id => {
    const candidate = bossRigCandidateIdFor(id, 3)!
    const start = sampleFinalTransform(candidate, 0)
    expect(Object.values(start).every(v => Math.abs(v) < 1e-8)).toBe(true)
    expect(Object.values(sampleFinalTransform(candidate, 1)).every(v => Math.abs(v) < 1e-8)).toBe(true)
    expect(sampleFinalTransform(candidate, .5).shoulder).toBeGreaterThan(0)
    expect(sampleFinalTransform(candidate, .999).shoulder).toBeLessThan(.00001)
  })
})

describe('experimental final-phase defeat', () => {
  it.each(ids)('explicitly preserves the same %s P3 identity as it settles', id => {
    const candidate = bossRigCandidateIdFor(id, 3)!
    const s = { id, phase: 3, bodyMotion: { phase: 3, pose: 'death', progress: .5 } } as BossSnapshot
    expect(selectBossRigForFrame(true, false, s, candidate, true)).toBeNull()
    expect(selectBossRigForFrame(false, false, s, candidate, false, true)).toBe(candidate)
    expect(selectBossRigForFrame(false, true, s, candidate, false, true)).toBeNull()
    expect(selectBossRigForFrame(false, false, { ...s, phase: 2 }, candidate, false, true)).toBeNull()
    expect(selectBossRigForFrame(false, false, { ...s, bodyMotion: { ...s.bodyMotion!, progress: NaN } }, candidate, false, true)).toBeNull()
    expect(Object.values(sampleFinalDefeat(candidate, 0)).every(v => Math.abs(v) < 1e-8)).toBe(true)
    expect(sampleFinalDefeat(candidate, .5).rise).toBeGreaterThan(0)
    expect(sampleFinalDefeat(candidate, .5).rise).toBeLessThan(sampleFinalDefeat(candidate, 1).rise)
  })
})

describe('experimental incoming P2 boss motion', () => {
  it.each(ids)('keeps %s on the preselected incoming body', id => {
    const rig = bossRigPrototypeIdFor(id)!
    const s = { id, phase: 2, bodyMotion: { phase: 2, pose: 'transform', progress: .5 } } as BossSnapshot
    const select = (entry?: typeof rig | false, snapshot = s, reduced = false) =>
      selectBossRigForFrame(true, reduced, snapshot, undefined, false, false, entry)
    expect(select()).toBeNull()
    expect(select(rig)).toBe(rig)
    expect(select(rig, s, true)).toBeNull()
    expect(select(bossRigPrototypeIdFor(ids.find(other => other !== id)!)!)).toBeNull()
    const steady = { ...s, bodyMotion: { ...s.bodyMotion!, pose: 'idle' as const } }
    expect(select(rig, steady)).toBe(rig)
    expect(select(false, steady)).toBeNull()
    expect(select(rig, { ...s, bodyMotion: { ...s.bodyMotion!, progress: Infinity } })).toBeNull()
    expect(select(rig, { ...s, bodyMotion: { ...s.bodyMotion!, pose: 'death' } })).toBeNull()
    expect(Object.values(sampleEntryTransform(rig, 0)).every(value => Math.abs(value) < 1e-8)).toBe(true)
    expect(Object.values(sampleEntryTransform(rig, 1)).every(value => Math.abs(value) < 1e-8)).toBe(true)
    expect(sampleEntryTransform(rig, .5).shoulder).toBeGreaterThan(0)
  })
})
