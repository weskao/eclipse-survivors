import type { BossRigRenderId } from './boss-rig'

/** Incoming final-phase articulation, evaluated on the controller clock.
 * All movement is applied to existing joints/sockets; no phase layers mix. */
export function sampleFinalTransform(id: BossRigRenderId, progress: number) {
  const t = Number.isFinite(progress) && id.endsWith('/phase-3') ? Math.max(0, Math.min(1, progress)) : 0
  const pulse = Math.sin(Math.PI * t) ** 2
  const titan = id === 'infernal-titan/phase-3'
  const frost = id === 'frost-sovereign/phase-3'
  const seraph = id === 'eclipse-seraph/phase-3'
  return {
    rise: pulse * (titan ? 0 : frost ? -.037 : -.028),
    lean: pulse * (titan ? .065 : -.018),
    shoulder: pulse * (titan ? .30 : frost ? .22 : .34),
    elbow: pulse * (titan ? .23 : .16),
    wing: pulse * (seraph ? .18 : frost ? .085 : 0),
    knee: pulse * (titan ? .10 : 0),
    orbit: pulse * (id === 'abyss-monarch/phase-3' ? .12 : .035),
  }
}

/** Must start neutral so a real living pose can settle without a cut. */
export function sampleFinalDefeat(id: BossRigRenderId, progress: number) {
  const t = Number.isFinite(progress) && id.endsWith('/phase-3') ? Math.max(0, Math.min(1, progress)) : 0
  const settle = t * t * (3 - 2 * t)
  const titan = id === 'infernal-titan/phase-3'
  const frost = id === 'frost-sovereign/phase-3'
  const seraph = id === 'eclipse-seraph/phase-3'
  return {
    rise: settle * (titan ? .076 : .048),
    lean: settle * (titan ? .13 : -.08),
    shoulder: settle * (titan ? .17 : .31),
    elbow: settle * (titan ? .26 : .23),
    wing: settle * (seraph ? -.21 : frost ? -.095 : 0),
    knee: settle * (titan ? .27 : 0),
    orbit: settle * (id === 'abyss-monarch/phase-3' ? -.21 : -.085),
  }
}
