import type { FrostBossRigCandidateId } from './boss-rig'

type UV = readonly [x: number, y: number]

type FrostArm = {
  readonly shoulder: UV
  readonly elbow: UV
  readonly foreRoot: UV
}

type FrostWing = {
  readonly backRoot: UV
  readonly distalHinge: UV
  readonly outerRoot: UV
}

type FrostLayout = {
  readonly arms: readonly [left: FrostArm, right: FrostArm]
  readonly shoulderX: number
  readonly shoulderY: number
  readonly upperHeight: number
  readonly foreHeight: number
  readonly staff: {
    readonly handGrip: UV
    readonly shaftGrip: UV
    readonly height: number
    readonly restRotation: number
    readonly canonicalVisible: boolean
  }
  readonly iceWings?: {
    readonly hinges: readonly [left: FrostWing, right: FrostWing]
    readonly rootX: number
    readonly rootY: number
    readonly rootHeight: number
    readonly outerHeight: number
  }
}

// UVs refer to the whole decoded textures, including transparent guard pixels.
// Batch 68/69 arm and Batch 55/54 wing contacts are inside the matching
// material, not the alpha edge. Offsets in body space remain DEV-pose starts.
export const FROST_CANDIDATE_LAYOUT: Readonly<Record<FrostBossRigCandidateId, FrostLayout>> = {
  'frost-sovereign/phase-1': {
    arms: [
      { shoulder: [.72, .33], elbow: [.24, .82], foreRoot: [.29, .19] },
      { shoulder: [.29, .34], elbow: [.76, .82], foreRoot: [.71, .18] },
    ],
    shoulderX: .134,
    shoulderY: -.63,
    upperHeight: .29,
    foreHeight: .25,
    // Batch 56 straight staff: measured center of the metal shaft at grip row.
    staff: { handGrip: [.70, .72], shaftGrip: [.509, .54], height: .83, restRotation: 0, canonicalVisible: true },
  },
  'frost-sovereign/phase-3': {
    arms: [
      { shoulder: [.72, .32], elbow: [.24, .84], foreRoot: [.27, .19] },
      { shoulder: [.28, .32], elbow: [.77, .84], foreRoot: [.72, .18] },
    ],
    shoulderX: .19,
    shoulderY: -.69,
    upperHeight: .29,
    foreHeight: .26,
    // Keep Batch 66 calibrated for art inspection only: the canonical P3
    // body has two open hands and no staff, unlike P1.
    staff: { handGrip: [.70, .70], shaftGrip: [.489, .54], height: .80, restRotation: 0, canonicalVisible: false },
    iceWings: {
      hinges: [
        { backRoot: [.76, .56], distalHinge: [.43, .46], outerRoot: [.80, .36] },
        { backRoot: [.24, .56], distalHinge: [.57, .46], outerRoot: [.20, .36] },
      ],
      rootX: .16,
      rootY: -.69,
      rootHeight: .28,
      outerHeight: .41,
    },
  },
}

// Place a child socket in the parent sprite's rendered local space. In
// particular, mount the staff shaft grip at the left forearm's hand grip
// under the same elbow transform, behind the foreground gauntlet sprite.
export function frostArtworkOffset(anchor: UV, socket: UV, width: number, height: number): UV {
  return [(socket[0] - anchor[0]) * width, (socket[1] - anchor[1]) * height]
}

// Counter-rotate *around* the coincident grip, not around the shaft center.
// Rotation never changes the position of the hand/socket.
export function frostHeldStaffLocalRotation(parentRotation: number, restRotation: number): number {
  const world = Math.max(-.35, Math.min(.35, parentRotation + restRotation))
  return world - parentRotation
}
