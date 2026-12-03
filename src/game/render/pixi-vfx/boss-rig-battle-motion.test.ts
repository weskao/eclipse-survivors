import { describe, expect, it } from 'vitest'
import type { BossBodyMotion } from '../../content/bosses/controller'
import { createBossRigBattleMotion } from './boss-rig-battle-motion'

const body = (pose: BossBodyMotion['pose'], x = 0, y = 0, progress = 0, attackId?: BossBodyMotion['attackId']): BossBodyMotion =>
  ({ pose, phase: 1, x, y, progress, attackId })
const dt = 1 / 60
const size = 250

describe('DEV Boss battle motion', () => {
  it('paces a walk by displacement, not render time, and rolls onto a new stance foot', () => {
    const run = (pace: number) => {
      const actor = {}
      const sample = createBossRigBattleMotion('infernal-titan/phase-1')
      return Array.from({ length: 121 }, (_, i) => sample(body('move', Math.min(62, pace * i * dt), 0), i * dt, size, actor, true))
    }
    const fast = run(100), slow = run(40)
    expect(fast[25]!.cycle).toBeGreaterThan(slow[25]!.cycle)
    expect(fast.at(-1)!.cycle).toBeCloseTo(slow.at(-1)!.cycle)
    for (const p of [...fast, ...slow]) {
      expect(Math.min(p.leftLift, p.rightLift)).toBe(0)
      expect(Math.abs(p.leftStep)).toBeLessThan(.09)
      expect(Math.abs(p.rightStep)).toBeLessThan(.09)
    }
    expect(fast.some(p => p.leftLift > .5)).toBe(true)
    expect(fast.some(p => p.rightLift > .5)).toBe(true)
    expect(fast.at(-1)!.locomotion).toBeLessThan(.01)
  })

  it('plants a stance foot relative to actual travel and eases into a turn', () => {
    const actor = {}
    const sample = createBossRigBattleMotion('frost-sovereign/phase-1')
    const straight = Array.from({ length: 27 }, (_, i) => sample(body('recover', i, 0, .9, 'ice-fan'), i * dt, size, actor, true))
    const last = straight.at(-1)!
    expect(last.locomotion).toBeGreaterThan(.95)
    expect(last.leftLift).toBe(0)
    const a = straight[25]!
    // Body advances one unit; the planted offset counters nearly all of it
    // once the blend is settled. The lifting foot is independent.
    expect(Math.abs(1 + (last.leftStep - a.leftStep) * size)).toBeLessThan(.12)
    const turn = sample(body('recover', 25, 0, .9, 'ice-fan'), 27 * dt, size, actor, true)
    expect(Math.abs(turn.lean - last.lean)).toBeLessThan(.03)
    expect(turn.cycle).toBeGreaterThan(last.cycle)
  })

  it('preserves the exact release gesture and does not raise the arms again during neutral recovery', () => {
    const actor = {}
    const sample = createBossRigBattleMotion('eclipse-seraph/phase-1')
    sample(body('windup', 0, 0, .83, 'light-ring'), 0, size, actor, false)
    const cast = sample(body('attack', 0, 0, 0, 'light-ring'), dt, size, actor, false)
    expect(cast.cast).toBe(1)
    expect(sample(body('recover', 0, 0, 0, 'light-ring'), 2 * dt, size, actor, false).cast).toBe(1)
    sample(body('recover', 0, 0, 1, 'light-ring'), 3 * dt, size, actor, false)
    expect(sample(body('recover', 0, 0, 0), 4 * dt, size, actor, false).cast).toBe(0)
    expect(sample(body('recover', 0, 0, .1), .20, size, actor, false).cast).toBe(0)
  })

  it('responds early to real hurt and unwinds without carrying across actors, jumps or phase changes', () => {
    const actor = {}, other = {}
    const sample = createBossRigBattleMotion('abyss-monarch/phase-1')
    sample(body('idle'), 0, size, actor, false)
    expect(sample(body('hurt'), dt, size, actor, false).recoil).toBe(0)
    const early = sample(body('hurt', 0, 0, .04), 4 * dt, size, actor, false)
    expect(early.recoil).toBeGreaterThan(.8)
    expect(early.lean).toBeLessThan(-.08)
    expect(sample(body('hurt', 0, 0, .04), 4 * dt, size, actor, false)).toEqual(early)
    const settle = sample(body('windup', 0, 0, .02, 'shadow-fan'), 5 * dt, size, actor, false)
    expect(settle.recoil).toBeGreaterThan(0)
    expect(settle.recoil).toBeLessThan(early.recoil)
    const newActor = sample(body('move', 2), 6 * dt, size, other, true)
    expect(newActor.recoil).toBe(0)
    expect(newActor.cycle).toBe(0)
    expect(sample(body('move', 3), 7 * dt, size, other, true).cycle).toBeGreaterThan(0)
    expect(sample(body('move', 310), 8 * dt, size, other, true).cycle).toBe(0)
    expect(sample({ ...body('transform', 310), phase: 2 }, 9 * dt, size, other, false).locomotion).toBe(0)
  })
})
