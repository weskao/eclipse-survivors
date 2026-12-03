import type { BossRigId, BossRigRenderId } from './boss-rig'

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

/** P2 prototype joints have smaller clearances than the P3 authored parts.
 * Keep the staff, wing roots and the shared ornaments with their parent joints. */
export function sampleEntryTransform(id: BossRigId, progress: number) {
  const t = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0
  const pulse = Math.sin(Math.PI * t) ** 2
  const titan = id === 'infernal-titan/phase-2'
  const frost = id === 'frost-sovereign/phase-2'
  const seraph = id === 'eclipse-seraph/phase-2'
  return {
    rise: pulse * (titan ? .030 : -.018),
    lean: pulse * (titan ? .036 : -.012),
    shoulder: pulse * (frost ? .085 : .13),
    elbow: pulse * (titan ? .11 : .075),
    wing: pulse * (seraph ? .11 : 0),
    knee: pulse * (titan ? .075 : 0),
    orbit: pulse * (id === 'abyss-monarch/phase-2' ? .12 : 0),
  }
}

/** Must start neutral so a real living pose can settle without a cut. */
export function sampleBossDefeat(id: BossRigRenderId, progress: number) {
  const scale = id.endsWith('/phase-3') ? 1 : id.endsWith('/phase-2') ? .74 : .62
  const t = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0
  const settle = t * t * (3 - 2 * t) * scale
  const titan = id.startsWith('infernal-titan/')
  const frost = id.startsWith('frost-sovereign/')
  const seraph = id.startsWith('eclipse-seraph/')
  return {
    rise: settle * (titan ? .076 : .048),
    lean: settle * (titan ? .13 : -.08),
    shoulder: settle * (titan ? .17 : .31),
    elbow: settle * (titan ? .26 : .23),
    wing: settle * (seraph ? -.21 : frost ? -.095 : 0),
    knee: settle * (titan ? .27 : 0),
    orbit: settle * (id.startsWith('abyss-monarch/') ? -.21 : -.085),
  }
}
