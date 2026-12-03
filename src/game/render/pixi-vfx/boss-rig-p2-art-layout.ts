import type { BossRigPart, BossRigRenderId } from './boss-rig'

type AlphaSpan = readonly [imageHeight: number, opaqueTop: number, opaqueBottomExclusive: number]
type Fit = readonly [previous: AlphaSpan, replacement: AlphaSpan]
// Measured from the exact pinned sources; Seraph's old torso has 20/13 px padding.
const fits = {
  'abyss-monarch/phase-2': {
    'cloak-back': [[342, 12, 330], [1101, 12, 1089]],
    torso: [[434, 12, 422], [1284, 12, 1272]],
    'robe-left': [[347, 12, 335], [1782, 12, 1770]],
    'robe-right': [[349, 12, 337], [1827, 12, 1815]],
  },
  'eclipse-seraph/phase-2': {
    'robe-back': [[357, 12, 345], [1027, 12, 1015]],
    torso: [[442, 20, 429], [1240, 12, 1228]],
  },
  'frost-sovereign/phase-2': {
    'cloak-back': [[354, 12, 342], [1141, 12, 1129]],
    torso: [[505, 21, 468], [1343, 12, 1331]],
    staff: [[495, 16, 474], [1551, 12, 1539]],
  },
} as const satisfies Partial<Record<BossRigRenderId, Partial<Record<BossRigPart, Fit>>>>

export function fitP2Material(id: BossRigRenderId, part: BossRigPart, y: number, height: number, anchorY = 0) {
  const fit = (fits as Partial<Record<BossRigRenderId, Partial<Record<BossRigPart, Fit>>>>)[id]?.[part]
  if (!fit) return null
  const [[previousH, previousTop, previousBottom], [replacementH, replacementTop, replacementBottom]] = fit
  const fitted = height * ((previousBottom - previousTop) / previousH) / ((replacementBottom - replacementTop) / replacementH)
  return { y: y + height * (previousTop / previousH - anchorY) -
    fitted * (replacementTop / replacementH - anchorY), height: fitted }
}

// Translate the new source-space hinges to preserve where the gold-trimmed
// upper edge joins the waist. Neither child changes its motion or z-order.
export const ABYSS_P2_ROBE_ANCHOR_X = { 'robe-left': .467, 'robe-right': .538 } as const

// B40 gauntlet: middle claw covers .36/.74; B72 shaft at .70 has solid
// source alpha from x=.229 to .314. Rotate around the middle of the shaft.
export const FROST_P2_STAFF_GRIP = {
  foreRoot: [.75, .08],
  hand: [.36, .74],
  shaft: [.27, .70],
  rotation: -.48,
} as const
