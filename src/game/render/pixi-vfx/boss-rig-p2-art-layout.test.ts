import { expect, it } from 'vitest'
import { fitP2Material, FROST_P2_STAFF_GRIP } from './boss-rig-p2-art-layout'
import { frostArtworkOffset } from './boss-rig-frost-layout'

it('preserves both distinct painted vertical edges of the Seraph P2 old torso', () => {
  const fit = fitP2Material('eclipse-seraph/phase-2', 'torso', -.68, .69)!
  expect(fit.y + fit.height * (12 / 1240)).toBeCloseTo(-.68 + .69 * (20 / 442), 10)
  expect(fit.y + fit.height * (1228 / 1240)).toBeCloseTo(-.68 + .69 * (429 / 442), 10)
  expect(1240 / (fit.height * 285.6)).toBeCloseTo(6.67, 2)
  expect(fitP2Material('eclipse-seraph/phase-2', 'head', -.96, .35)).toBeNull()
  expect(fitP2Material('abyss-monarch/phase-2', 'torso', -.68, .69)?.height).toBeCloseTo(.664259, 6)
})


it('pins the new Frost P2 shaft center to the original middle claw', () => {
  const grip = FROST_P2_STAFF_GRIP
  const offset = frostArtworkOffset(grip.foreRoot, grip.hand, .25 * 276 / 393, .25)
  expect(offset[0]).toBeCloseTo(-.06847, 4)
  expect(offset[1]).toBeCloseTo(.165)
  expect(grip.shaft[0]).toBeGreaterThan(.229)
  expect(grip.shaft[0]).toBeLessThan(.314)
  expect(grip.rotation).toBe(-.48)
  const fit = fitP2Material('frost-sovereign/phase-2', 'staff', 0, .77)!
  expect(1551 / (fit.height * 285.6)).toBeCloseTo(7.50, 2)
})
