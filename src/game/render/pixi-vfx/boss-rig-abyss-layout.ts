import type { AbyssBossRigCandidateId } from './boss-rig'

type UV = readonly [x: number, y: number]
type Arm = { shoulder: UV; elbow: UV; foreRoot: UV }

// Solid-art UVs sampled inside the two pauldrons and matching cloth/bracer
// cuffs. The parent sleeve and forearm share one elbow in source space.
export const ABYSS_CANDIDATE_ARMS: Readonly<Record<AbyssBossRigCandidateId, readonly [Arm, Arm]>> = {
  'abyss-monarch/phase-1': [
    { shoulder: [.73, .20], elbow: [.43, .79], foreRoot: [.72, .17] },
    { shoulder: [.28, .20], elbow: [.56, .79], foreRoot: [.29, .18] },
  ],
  'abyss-monarch/phase-3': [
    { shoulder: [.74, .18], elbow: [.40, .77], foreRoot: [.70, .16] },
    { shoulder: [.27, .18], elbow: [.62, .77], foreRoot: [.30, .16] },
  ],
}
