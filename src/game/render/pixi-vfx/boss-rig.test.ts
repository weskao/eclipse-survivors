import { describe, expect, it } from 'vitest'
import type { BossBodyMotion, BossSnapshot } from '../../content/bosses/controller'
import { BOSS_ATTACKS, type BossAttackId } from '../../content/bosses/definitions'
import { selectBossRig, sampleBossRig, hasSegmentedSeraphWings, SERAPH_SEGMENTED_WINGS, TITAN_SEGMENTED_LEGS, ABYSS_CLOTH_PARTS, SERAPH_HALO_PARTS, hasRigParts, createBossRigPoseSampler } from './boss-rig'

const body = (pose: BossBodyMotion['pose'], progress = 0, phase: 1 | 2 | 3 = 2): BossBodyMotion => ({ pose, progress, phase, x: 0, y: 0 })
const snapshot = (id: BossSnapshot['id'] = 'abyss-monarch', phase: 1 | 2 | 3 = 2): BossSnapshot =>
  ({ id, phase, bodyMotion: body('idle', 0, phase), telegraphs: [], projectiles: [] })

describe('boss rig routing', () => {
  it('blends interrupted visual poses without changing steady-state sampling or carrying across clock resets', () => {
    const sample = createBossRigPoseSampler()
    expect(sample(body('attack', 0), 1).cast).toBe(1)
    expect(sample(body('hurt', .5), 1.016).cast).toBe(1)
    const mid = sample(body('hurt', .5), 1.066)
    expect(mid.cast).toBeGreaterThan(0)
    expect(mid.cast).toBeLessThan(1)
    expect(sample(body('hurt', .5), 1.13).cast).toBe(0)
    expect(sample(body('idle'), 2).cast).toBe(0)
    expect(sample(body('attack', 0), .5).cast).toBe(1)
    const steady = createBossRigPoseSampler()
    expect(steady(body('windup', .5), 0).cast).toBeCloseTo(.5)
    expect(steady(body('windup', .75), .016).cast).toBeCloseTo(.84375)
  })
  it('starts another interruption from the last displayed pose and keeps paused samples stable', () => {
    const sample = createBossRigPoseSampler()
    sample(body('attack', 0), 1)
    sample(body('hurt', .5), 1.016)
    const mid = sample(body('hurt', .5), 1.066)
    const next = sample(body('move'), 1.066)
    expect(next.cast).toBeCloseTo(mid.cast)
    expect(sample(body('move'), 1.066)).toEqual(next)
  })

  it('does not snap when actual movement changes horizontal direction', () => {
    const sample = createBossRigPoseSampler()
    const moving = (facingX?: -1 | 1) => ({ ...body('move'), facingX })
    const east = sample(moving(1), 1)
    const interrupted = sample(moving(-1), 1.016)
    expect(interrupted.lean).toBeCloseTo(east.lean)
    expect(interrupted.stride).toBe(sampleBossRig(moving(-1), 1.016).stride)
    const mid = sample(moving(-1), 1.066)
    expect(mid.lean).toBeCloseTo(0)
    expect(sample(moving(-1), 1.13).lean).toBeLessThan(0)
    expect(sample(moving(), 1.146).lean).toBeLessThan(0)
    expect(sample(moving(), 1.26).lean).toBe(0)
    sample(moving(-1), 1.28)
    expect(sample(moving(1), 0).lean).toBeGreaterThan(0)
  })

  it('does not invent east-facing lean for a purely vertical stride', () => {
    expect(sampleBossRig(body('move'), .6).lean).toBe(0)
    expect(sampleBossRig(body('move'), .6).stride).not.toBe(0)
  })

  it('gives every actual attack a distinct, bounded gesture with continuous release and recovery', () => {
    const limbs = (p: ReturnType<typeof sampleBossRig>) => [
      p.leftShoulder, p.rightShoulder, p.leftElbow, p.rightElbow,
    ]
    const ids = Object.keys(BOSS_ATTACKS) as BossAttackId[]
    const gestures = new Set<string>()
    for (const attackId of ids) {
      const at = (pose: BossBodyMotion['pose'], progress: number) =>
        limbs(sampleBossRig({ ...body(pose, progress), attackId }, 0))
      const release = at('attack', 0)
      gestures.add(JSON.stringify(release))
      expect(at('windup', 1)).toEqual(release)
      expect(at('attack', 1)).toEqual(at('recover', 0))
      expect(at('recover', 1).every(angle => angle === 0)).toBe(true)
      expect(at('attack', .5).every(angle => Math.abs(angle) <= 1.18)).toBe(true)
    }
    expect(gestures.size).toBe(ids.length)
  })

  it('crossfades when a different attack replaces the same body pose', () => {
    const sample = createBossRigPoseSampler()
    const a = { ...body('windup', 1), attackId: 'void-fan' } as const
    const b = { ...body('windup', 1), attackId: 'twilight-ground' } as const
    const start = sample(a, 1).leftShoulder
    expect(sample(b, 1.01).leftShoulder).toBe(start)
    const target = sampleBossRig(b, 0).leftShoulder
    const mid = sample(b, 1.06).leftShoulder
    expect(mid).toBeCloseTo((start + target) / 2)
    expect(sample(b, 1.12).leftShoulder).toBe(target)
  })

  it('does not snap when actual movement changes horizontal direction', () => {
    const sample = createBossRigPoseSampler()
    const moving = (facingX?: -1 | 1) => ({ ...body('move'), facingX })
    const east = sample(moving(1), 1)
    const interrupted = sample(moving(-1), 1.016)
    expect(interrupted.lean).toBeCloseTo(east.lean)
    expect(interrupted.stride).toBe(sampleBossRig(moving(-1), 1.016).stride)
    const mid = sample(moving(-1), 1.066)
    expect(mid.lean).toBeCloseTo(0)
    expect(sample(moving(-1), 1.13).lean).toBeLessThan(0)
    expect(sample(moving(), 1.146).lean).toBeLessThan(0)
    expect(sample(moving(), 1.26).lean).toBe(0)
    sample(moving(-1), 1.28)
    expect(sample(moving(1), 0).lean).toBeGreaterThan(0)
  })

  it('does not invent east-facing lean for a purely vertical stride', () => {
    expect(sampleBossRig(body('move'), .6).lean).toBe(0)
    expect(sampleBossRig(body('move'), .6).stride).not.toBe(0)
  })

  it('replaces each optional attachment group only when every member is available', () => {
    for (const group of [TITAN_SEGMENTED_LEGS, ABYSS_CLOTH_PARTS, SERAPH_HALO_PARTS]) {
      expect(hasRigParts(group, () => true)).toBe(true)
      for (const missing of group) expect(hasRigParts(group, part => part !== missing)).toBe(false)
    }
  })
  it('samples independent alternating knee flex only in locomotion', () => {
    expect(sampleBossRig(body('idle'), 0).kneeLeft).toBe(0)
    expect(sampleBossRig(body('attack', .5), 0).kneeLeft).toBe(0)
    expect(sampleBossRig(body('move'), Math.PI / 12).kneeLeft).toBeCloseTo(.18)
    expect(sampleBossRig(body('move'), Math.PI / 12).kneeRight).toBeCloseTo(0)
    expect(sampleBossRig(body('move'), Math.PI / 4).kneeLeft).toBeCloseTo(0)
    expect(sampleBossRig(body('move'), Math.PI / 4).kneeRight).toBeCloseTo(.18)
  })

  it('requires all four wing segments before replacing either original wing', () => {
    expect(hasSegmentedSeraphWings(() => true)).toBe(true)
    expect(hasSegmentedSeraphWings(() => false)).toBe(false)
    for (const missing of SERAPH_SEGMENTED_WINGS) {
      expect(hasSegmentedSeraphWings(part => part !== missing)).toBe(false)
    }
  })
  it('keeps outer wing flex bounded and continuous across cast boundaries', () => {
    expect(sampleBossRig(body('windup', 1), 0).outerWing).toBeCloseTo(sampleBossRig(body('attack', 0), 0).outerWing)
    expect(sampleBossRig(body('attack', 1), 0).outerWing).toBeCloseTo(sampleBossRig(body('recover', 0), 0).outerWing)
    for (let i = 0; i <= 100; i++) expect(Math.abs(sampleBossRig(body('attack', i / 100), i / 10).outerWing)).toBeLessThanOrEqual(.12)
  })

  it('keeps legacy art unless the single switch, supported phase and motion are all valid', () => {
    expect(selectBossRig(false, false, snapshot())).toBeNull()
    expect(selectBossRig(true, true, snapshot())).toBeNull()
    expect(selectBossRig(true, false, snapshot())).toBe('abyss-monarch/phase-2')
    expect(selectBossRig(true, false, snapshot('frost-sovereign'))).toBe('frost-sovereign/phase-2')
    expect(selectBossRig(false, false, snapshot('frost-sovereign'))).toBeNull()
    expect(selectBossRig(true, true, snapshot('frost-sovereign'))).toBeNull()
    expect(selectBossRig(true, false, snapshot('frost-sovereign', 1))).toBeNull()
    expect(selectBossRig(true, false, snapshot('frost-sovereign', 3))).toBeNull()
    expect(selectBossRig(true, false, snapshot('infernal-titan'))).toBe('infernal-titan/phase-2')
    expect(selectBossRig(false, false, snapshot('infernal-titan'))).toBeNull()
    expect(selectBossRig(true, true, snapshot('infernal-titan'))).toBeNull()
    expect(selectBossRig(true, false, snapshot('infernal-titan', 1))).toBeNull()
    expect(selectBossRig(true, false, snapshot('infernal-titan', 3))).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot('infernal-titan'), bodyMotion: body('death') })).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot('infernal-titan'), bodyMotion: body('transform') })).toBeNull()
    expect(selectBossRig(true, false, snapshot('eclipse-seraph'))).toBe('eclipse-seraph/phase-2')
    expect(selectBossRig(false, false, snapshot('eclipse-seraph'))).toBeNull()
    expect(selectBossRig(true, true, snapshot('eclipse-seraph'))).toBeNull()
    expect(selectBossRig(true, false, snapshot('eclipse-seraph', 1))).toBeNull()
    expect(selectBossRig(true, false, snapshot('eclipse-seraph', 3))).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot('eclipse-seraph'), bodyMotion: body('death') })).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot('eclipse-seraph'), bodyMotion: body('transform') })).toBeNull()
    expect(selectBossRig(true, false, snapshot('abyss-monarch', 1))).toBeNull()
    expect(selectBossRig(true, false, snapshot('abyss-monarch', 3))).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot(), bodyMotion: body('death') })).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot(), bodyMotion: body('transform') })).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot(), bodyMotion: body('move', NaN) })).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot(), bodyMotion: body('idle', 0, 1) })).toBeNull()
  })

  it('joins windup, release and recovery at the same pose without changing gameplay timing', () => {
    expect(sampleBossRig(body('windup', 0), 0).cast).toBe(0)
    expect(sampleBossRig(body('windup', 1), 0).cast).toBe(1)
    expect(sampleBossRig(body('attack', 0), 0).cast).toBe(1)
    expect(sampleBossRig(body('attack', 1), 0).cast).toBeCloseTo(1)
    expect(sampleBossRig(body('recover', 0), 0).cast).toBe(1)
    expect(sampleBossRig(body('recover', 1), 0).cast).toBe(0)
  })

  it('samples bounded Seraph wing rotation continuously through attack transitions', () => {
    expect(sampleBossRig(body('idle'), 0).wing).toBe(0)
    expect(sampleBossRig(body('idle'), Math.PI / 4).wing).toBeCloseTo(.055)
    expect(sampleBossRig(body('windup', 1), 0).wing).toBeCloseTo(.14)
    expect(sampleBossRig(body('attack', 0), 0).wing).toBeCloseTo(.14)
    expect(sampleBossRig(body('recover', 0), 0).wing).toBeCloseTo(.14)
    expect(sampleBossRig(body('recover', 1), 0).wing).toBe(0)
    for (let i = 0; i <= 100; i++) {
      expect(Math.abs(sampleBossRig(body('attack', i / 100), i / 10).wing)).toBeLessThanOrEqual(.22)
    }
  })

  it('alternates rigid leg swing only during movement', () => {
    expect(sampleBossRig(body('idle'), .5).stride).toBe(0)
    expect(sampleBossRig(body('attack'), .5).stride).toBe(0)
    expect(sampleBossRig(body('move'), Math.PI / 12).stride).toBeCloseTo(.12)
    expect(sampleBossRig(body('move'), Math.PI / 4).stride).toBeCloseTo(-.12)
  })

  it('uses actual facing for movement and a temporary recoil for hurt', () => {
    expect(sampleBossRig({ ...body('move'), facingX: -1 }, 0).lean).toBeLessThan(0)
    expect(sampleBossRig({ ...body('move'), facingX: 1 }, 0).lean).toBeGreaterThan(0)
    expect(sampleBossRig(body('hurt', .5), 0).lean).not.toBe(0)
    expect(sampleBossRig(body('hurt', 1), 0).lean).toBeCloseTo(0)
    expect(sampleBossRig(body('idle'), 0)).not.toEqual(sampleBossRig(body('idle'), 1))
  })
})
