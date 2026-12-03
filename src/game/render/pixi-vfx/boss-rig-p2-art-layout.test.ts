import { expect, it } from 'vitest'
import { fitP2Material } from './boss-rig-p2-art-layout'

it('preserves both distinct painted vertical edges of the Seraph P2 old torso', () => {
  const fit = fitP2Material('eclipse-seraph/phase-2', 'torso', -.68, .69)!
  expect(fit.y + fit.height * (12 / 1240)).toBeCloseTo(-.68 + .69 * (20 / 442), 10)
  expect(fit.y + fit.height * (1228 / 1240)).toBeCloseTo(-.68 + .69 * (429 / 442), 10)
  expect(1240 / (fit.height * 285.6)).toBeCloseTo(6.67, 2)
  expect(fitP2Material('eclipse-seraph/phase-2', 'head', -.96, .35)).toBeNull()
  expect(fitP2Material('abyss-monarch/phase-2', 'torso', -.68, .69)?.height).toBeCloseTo(.664259, 6)
})
