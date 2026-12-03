import type { SeraphBossRigCandidateId } from './boss-rig'

type UV = readonly [x: number, y: number]
type CandidateArm = { shoulder: UV; elbow: UV; foreRoot: UV }

// Art-local UVs, measured on the visible Batch 70 pauldron, upper-arm fabric
// and forearm sockets. The lower arm keeps sharing the exact same elbow hinge
// when it rotates. These are provisional QA pivots, not release calibration.
export const SERAPH_CANDIDATE_ARMS: Readonly<Record<SeraphBossRigCandidateId, readonly [CandidateArm, CandidateArm]>> = {
  'eclipse-seraph/phase-1': [
    { shoulder: [.72, .17], elbow: [.37, .66], foreRoot: [.68, .17] },
    { shoulder: [.27, .17], elbow: [.65, .66], foreRoot: [.67, .16] },
  ],
  'eclipse-seraph/phase-3': [
    { shoulder: [.69, .19], elbow: [.41, .67], foreRoot: [.72, .13] },
    { shoulder: [.35, .19], elbow: [.60, .67], foreRoot: [.39, .13] },
  ],
}

type CandidateWing = { backRoot: UV; distalHinge: UV; outerRoot: UV }
// Match each half's feather overlap at the distal hinge, rather than reusing
// the wider generic P2 offsets (which visibly separate P3's shorter roots).
export const SERAPH_CANDIDATE_WINGS: Readonly<Record<SeraphBossRigCandidateId, readonly [CandidateWing, CandidateWing]>> = {
  'eclipse-seraph/phase-1': [
    { backRoot: [.76, .38], distalHinge: [.28, .42], outerRoot: [.76, .19] },
    { backRoot: [.24, .38], distalHinge: [.72, .42], outerRoot: [.24, .19] },
  ],
  'eclipse-seraph/phase-3': [
    { backRoot: [.76, .40], distalHinge: [.28, .38], outerRoot: [.75, .20] },
    { backRoot: [.24, .40], distalHinge: [.72, .38], outerRoot: [.25, .20] },
  ],
}
