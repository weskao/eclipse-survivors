import { describe, expect, it } from 'vitest'
import { shadowbladeReviewArm, shadowbladeReviewBladeAngle } from './shadowblade-review-carry'

const facings = [1, 2, 3, 5, 6, 7]
describe('Shadowblade review run carry', () => {
  it.each(facings)('pumps the two elbow drives opposite the legs in direction %s', direction => {
    const leftPlant = shadowbladeReviewArm(direction, .11, 0, 1)
    const rightForward = shadowbladeReviewArm(direction, .11, 1, -1)
    expect(leftPlant.forward).toBeCloseTo(0)
    expect(rightForward.forward).toBeCloseTo(1)
    expect(rightForward.foreDepth).toBeLessThan(leftPlant.foreDepth)
    for (const p of [0, .16, .71]) {
      const f = shadowbladeReviewArm(direction, p, 0, 1)
      const wrap = shadowbladeReviewArm(direction, p + 1, 0, 1)
      expect(f.upper).toBeCloseTo(wrap.upper)
      expect(f.fore).toBeCloseTo(wrap.fore)
    }
  })

  it.each(facings)('rolls the visible blade without inventing one under the far cape in direction %s', direction => {
    const first = shadowbladeReviewBladeAngle(direction, .11, 0)!
    const second = shadowbladeReviewBladeAngle(direction, .61, 0)!
    expect(Number.isFinite(first)).toBe(true)
    expect(Math.abs(first - second)).toBeGreaterThan(.40)
    const other = shadowbladeReviewBladeAngle(direction, .11, 1)
    if (direction === 5 || direction === 7) expect(other).toBeUndefined()
    else expect(Number.isFinite(other)).toBe(true)
  })
})
