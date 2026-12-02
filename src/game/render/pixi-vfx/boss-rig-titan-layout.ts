import type { TitanBossRigCandidateId } from './boss-rig'

type UV = readonly [x: number, y: number]
type Arm = { shoulder: UV; elbow: UV; foreRoot: UV }
type Leg = { hip: UV; knee: UV; shinRoot: UV }
type Layout = {
  arms: readonly [Arm, Arm]
  legs: readonly [Leg, Leg]
  shoulderX: number
  shoulderY: number
  hipX: number
  hipY: number
  waistY: number
  waistHeight: number
}

// Provisional solid source-art pairs; hips/knees/feet follow the real encounter
// pose. Torso-side mounts sample opaque chest/pelvis pixels, with no change to collision, timing, movement, or production settings.
export const TITAN_CANDIDATE_LAYOUT: Readonly<Record<TitanBossRigCandidateId, Layout>> = {
  'infernal-titan/phase-1': {
    arms: [
      { shoulder: [.70, .20], elbow: [.41, .79], foreRoot: [.64, .19] },
      { shoulder: [.29, .20], elbow: [.59, .77], foreRoot: [.36, .17] },
    ],
    legs: [
      { hip: [.55, .19], knee: [.37, .77], shinRoot: [.62, .19] },
      { hip: [.45, .19], knee: [.63, .77], shinRoot: [.38, .19] },
    ],
    shoulderX: .175, shoulderY: -.68, hipX: .137, hipY: -.40, waistY: -.415, waistHeight: .32,
  },
  'infernal-titan/phase-3': {
    arms: [
      { shoulder: [.68, .23], elbow: [.41, .80], foreRoot: [.66, .21] },
      { shoulder: [.33, .23], elbow: [.60, .79], foreRoot: [.35, .20] },
    ],
    legs: [
      { hip: [.56, .20], knee: [.39, .78], shinRoot: [.61, .20] },
      { hip: [.44, .20], knee: [.61, .78], shinRoot: [.39, .20] },
    ],
    shoulderX: .175, shoulderY: -.68, hipX: .137, hipY: -.395, waistY: -.44, waistHeight: .41,
  },
}
