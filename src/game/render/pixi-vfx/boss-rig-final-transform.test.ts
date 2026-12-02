import { describe, expect, it } from 'vitest'
import type { BossSnapshot } from '../../content/bosses/controller'
import { bossRigCandidateIdFor, selectBossRigForFrame } from './boss-rig'
import { sampleFinalTransform } from './boss-rig-final-transform'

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
