import type { BossRigPart, BossRigRenderId } from './boss-rig'

type AlphaSpan = readonly [imageHeight: number, opaqueTop: number, opaqueBottomExclusive: number]
type Fit = readonly [previous: AlphaSpan, replacement: AlphaSpan]
// Measured from the exact pinned sources; Seraph's old torso has 20/13 px padding.
const fits = {
  'abyss-monarch/phase-2': {
    'cloak-back': [[342, 12, 330], [1101, 12, 1089]],
    torso: [[434, 12, 422], [1284, 12, 1272]],
  },
  'eclipse-seraph/phase-2': {
    'robe-back': [[357, 12, 345], [1027, 12, 1015]],
    torso: [[442, 20, 429], [1240, 12, 1228]],
  },
} as const satisfies Partial<Record<BossRigRenderId, Partial<Record<BossRigPart, Fit>>>>

export function fitP2Material(id: BossRigRenderId, part: BossRigPart, y: number, height: number) {
  const fit = (fits as Partial<Record<BossRigRenderId, Partial<Record<BossRigPart, Fit>>>>)[id]?.[part]
  if (!fit) return null
  const [[previousH, previousTop, previousBottom], [replacementH, replacementTop, replacementBottom]] = fit
  const fitted = height * ((previousBottom - previousTop) / previousH) / ((replacementBottom - replacementTop) / replacementH)
  return { y: y + height * previousTop / previousH - fitted * replacementTop / replacementH, height: fitted }
}
