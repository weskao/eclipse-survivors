import type { BossBodyMotion, BossSnapshot } from '../../content/bosses/controller'
import { sampleBossRigGesture } from './boss-rig-gesture'

export const ABYSS_RIG_PARTS = ['head', 'torso', 'cloak', 'upper-left', 'fore-left', 'upper-right', 'fore-right', 'crescent', 'orb'] as const
export const FROST_RIG_PARTS = ['head', 'torso', 'cloak', 'upper-left', 'fore-left', 'upper-right', 'fore-right', 'staff', 'crystal'] as const
export const TITAN_RIG_PARTS = ['head', 'torso', 'waist', 'upper-left', 'fore-left', 'upper-right', 'fore-right', 'leg-left', 'leg-right'] as const
export const SERAPH_RIG_PARTS = ['head', 'torso', 'cloak', 'upper-left', 'fore-left', 'upper-right', 'fore-right', 'wing-left', 'wing-right'] as const
export const SERAPH_SEGMENTED_WINGS = ['wing-root-left', 'wing-root-right', 'wing-outer-left', 'wing-outer-right'] as const
export function hasSegmentedSeraphWings(has: (part: typeof SERAPH_SEGMENTED_WINGS[number]) => boolean): boolean {
  return SERAPH_SEGMENTED_WINGS.every(has)
}
export const TITAN_SEGMENTED_LEGS = ['thigh-left', 'thigh-right', 'shin-foot-left', 'shin-foot-right'] as const
export const ABYSS_CLOTH_PARTS = ['cloak-back', 'robe-left', 'robe-right'] as const
export const SERAPH_HALO_PARTS = ['head-no-halo', 'halo'] as const
export function hasRigParts(parts: readonly BossRigPart[], has: (part: BossRigPart) => boolean): boolean {
  return parts.every(has)
}
export type BossRigPart = typeof ABYSS_RIG_PARTS[number] | typeof FROST_RIG_PARTS[number] | typeof TITAN_RIG_PARTS[number] | typeof SERAPH_RIG_PARTS[number] | typeof SERAPH_SEGMENTED_WINGS[number] | typeof TITAN_SEGMENTED_LEGS[number] | typeof ABYSS_CLOTH_PARTS[number] | typeof SERAPH_HALO_PARTS[number] | 'robe-back' | 'crescent-left' | 'crescent-right' | 'robe-front'
export type BossRigId = 'abyss-monarch/phase-2' | 'frost-sovereign/phase-2' | 'infernal-titan/phase-2' | 'eclipse-seraph/phase-2'
export type SeraphBossRigCandidateId = 'eclipse-seraph/phase-1' | 'eclipse-seraph/phase-3'
export type AbyssBossRigCandidateId = 'abyss-monarch/phase-1' | 'abyss-monarch/phase-3'
export type TitanBossRigCandidateId = 'infernal-titan/phase-1' | 'infernal-titan/phase-3'
export type FrostBossRigCandidateId = 'frost-sovereign/phase-1' | 'frost-sovereign/phase-3'
export type BossRigCandidateId = SeraphBossRigCandidateId | AbyssBossRigCandidateId | TitanBossRigCandidateId | FrostBossRigCandidateId
export type BossRigRenderId = BossRigId | BossRigCandidateId

export function supportsBossP2ArtQa(id: BossSnapshot['id']): boolean {
  return id === 'abyss-monarch' || id === 'eclipse-seraph' || id === 'frost-sovereign'
}

export function bossRigPrototypeIdFor(id: BossSnapshot['id']): BossRigId | null {
  if (id === 'abyss-monarch' || id === 'frost-sovereign' || id === 'infernal-titan' || id === 'eclipse-seraph')
    return `${id}/phase-2`
  return null
}

export function bossRigCandidateIdFor(boss: BossSnapshot['id'], phase: BossSnapshot['phase']): BossRigCandidateId | null {
  if ((boss !== 'eclipse-seraph' && boss !== 'abyss-monarch' && boss !== 'infernal-titan' && boss !== 'frost-sovereign') || (phase !== 1 && phase !== 3)) return null
  return `${boss}/phase-${phase}`
}
export function bossRigPhaseIdFor(id: BossSnapshot['id'], phase: BossSnapshot['phase']): BossRigRenderId | null {
  return phase === 2 ? bossRigPrototypeIdFor(id) : bossRigCandidateIdFor(id, phase)
}

export function isSeraphBossRigCandidate(id: BossRigRenderId): id is SeraphBossRigCandidateId {
  return id === 'eclipse-seraph/phase-1' || id === 'eclipse-seraph/phase-3'
}
export function isAbyssBossRigCandidate(id: BossRigRenderId): id is AbyssBossRigCandidateId {
  return id === 'abyss-monarch/phase-1' || id === 'abyss-monarch/phase-3'
}
export function isTitanBossRigCandidate(id: BossRigRenderId): id is TitanBossRigCandidateId {
  return id === 'infernal-titan/phase-1' || id === 'infernal-titan/phase-3'
}
export function isFrostBossRigCandidate(id: BossRigRenderId): id is FrostBossRigCandidateId {
  return id === 'frost-sovereign/phase-1' || id === 'frost-sovereign/phase-3'
}
export function isBossRigCandidate(id: BossRigRenderId): id is BossRigCandidateId {
  return isSeraphBossRigCandidate(id) || isAbyssBossRigCandidate(id) || isTitanBossRigCandidate(id) || isFrostBossRigCandidate(id)
}

export function selectBossRigCandidate(
  requested: BossRigCandidateId | undefined, reduced: boolean, snapshot: BossSnapshot,
): BossRigCandidateId | null {
  const body = snapshot.bodyMotion
  if (!import.meta.env.DEV || !requested || reduced ||
      !body || !Number.isFinite(body.progress) || body.phase !== snapshot.phase ||
      body.pose === 'death' || body.pose === 'transform') return null
  return bossRigCandidateIdFor(snapshot.id, snapshot.phase) === requested ? requested : null
}

/** Explicit DEV candidate selection is never inferred from the persisted preference. */
export function selectBossRigForFrame(
  enabled: boolean, reduced: boolean, snapshot: BossSnapshot, candidate?: BossRigCandidateId, finalTransformQa = false, defeatRigQa?: BossRigRenderId, entryTransformQa?: BossRigId | false, bossP2ArtQa = false,
): BossRigRenderId | null {
  const body = snapshot.bodyMotion
  if (import.meta.env.DEV && bossP2ArtQa && (!supportsBossP2ArtQa(snapshot.id) || snapshot.phase !== 2)) return null
  if (import.meta.env.DEV && !reduced && defeatRigQa && body?.pose === 'death' &&
      body.phase === snapshot.phase && defeatRigQa === bossRigPhaseIdFor(snapshot.id, snapshot.phase) &&
      Number.isFinite(body.progress) && body.progress >= 0 && body.progress <= 1) return defeatRigQa
  if (import.meta.env.DEV && !reduced && snapshot.phase === 3 && body?.phase === 3 &&
      finalTransformQa && body.pose === 'transform' &&
      Number.isFinite(body.progress) && body.progress >= 0 && body.progress <= 1 &&
      candidate && candidate === bossRigCandidateIdFor(snapshot.id, 3)) return candidate
  if (import.meta.env.DEV && snapshot.phase === 2 && entryTransformQa !== undefined) {
    if (!entryTransformQa || reduced || entryTransformQa !== bossRigPrototypeIdFor(snapshot.id) ||
        body?.phase !== 2 || body.pose === 'death' || !Number.isFinite(body.progress) ||
        body.progress < 0 || body.progress > 1) return null
    return entryTransformQa
  }
  if (import.meta.env.DEV && bossP2ArtQa) return selectBossRig(true, reduced, snapshot)
  return selectBossRigCandidate(candidate, reduced, snapshot) ?? selectBossRig(enabled, reduced, snapshot)
}

/** One routing policy for all Bosses. Unsupported states preserve the existing art. */
export function selectBossRig(enabled: boolean, reduced: boolean, snapshot: BossSnapshot): BossRigId | null {
  const body = snapshot.bodyMotion
  if (!enabled || reduced || !body || !Number.isFinite(body.progress) || body.phase !== snapshot.phase) return null
  if (body.phase !== 2 || body.pose === 'death' || body.pose === 'transform') return null
  return bossRigPrototypeIdFor(snapshot.id)
}

export function sampleBossRig(body: BossBodyMotion, seconds: number) {
  const p = Math.max(0, Math.min(1, body.progress))
  const ease = p * p * (3 - 2 * p)
  const clock = Number.isFinite(seconds) ? seconds : 0
  const cast = body.pose === 'windup' ? ease : body.pose === 'attack' ? 1 + Math.sin(p * Math.PI) * .18 : body.pose === 'recover' ? 1 - ease : 0
  const lean = body.pose === 'move' ? (body.facingX ?? 0) * .085 : body.pose === 'hurt' ? -.15 * Math.sin(p * Math.PI) : 0
  const stride = body.pose === 'move' ? Math.sin(clock * 6) * .12 : 0
  const wing = Math.sin(clock * 2) * .055 + Math.min(1, cast) * .14
  const outerWing = Math.sin(clock * 2 - .45) * .045 + Math.min(1, cast) * .065
  const kneeLeft = Math.max(0, stride / .12) * .18
  const kneeRight = Math.max(0, -stride / .12) * .18
  return { cast, lean, stride, kneeLeft, kneeRight, wing, outerWing, ...sampleBossRigGesture(body, cast), bob: Math.sin(clock * 2.2) * .018, cloth: Math.sin(clock * 2.8) * .04, orbit: Math.sin(clock * 1.8) * .06 }
}

type RigPose = ReturnType<typeof sampleBossRig>
const RIG_BLEND_SECONDS = .10
const blendProgress = (seconds: number, start: number) => Math.max(0, Math.min(1, (seconds - start) / RIG_BLEND_SECONDS))
const smoothstep = (t: number) => t * t * (3 - 2 * t)

/** One short visual-only crossfade per rig. No simulation or ticker ownership. */
export function createBossRigPoseSampler() {
  let previous: RigPose | undefined
  let previousPose: BossBodyMotion['pose'] | undefined
  let previousAttack: BossBodyMotion['attackId']
  let from: RigPose | undefined
  let previousFacing: BossBodyMotion['facingX']
  let turnFrom: number | undefined
  let turnStart = 0
  let start = 0
  let lastClock = NaN
  return (body: BossBodyMotion, seconds: number) => {
    const target = sampleBossRig(body, seconds)
    const elapsed = seconds - lastClock
    if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed > .25) {
      from = undefined
      turnFrom = undefined
    } else if (previous && (previousPose !== body.pose || previousAttack !== body.attackId)) {
      from = previous
      start = seconds
      turnFrom = undefined
    } else if (previous && body.pose === 'move' && previousFacing !== body.facingX) {
      // Redirect upper-body lean from the rendered turn without restarting the gait.
      turnFrom = previous.lean
      turnStart = seconds
    }
    previousPose = body.pose
    previousFacing = body.facingX
    previousAttack = body.attackId
    previousFacing = body.facingX
    lastClock = seconds
    if (from) {
      const t = blendProgress(seconds, start)
      if (t >= 1) from = undefined
      else {
        const blend = smoothstep(t)
        const mix = (a: number, b: number) => a + (b - a) * blend
        target.cast = mix(from.cast, target.cast)
        target.lean = mix(from.lean, target.lean)
        target.stride = mix(from.stride, target.stride)
        target.kneeLeft = mix(from.kneeLeft, target.kneeLeft)
        target.kneeRight = mix(from.kneeRight, target.kneeRight)
        target.wing = mix(from.wing, target.wing)
        target.outerWing = mix(from.outerWing, target.outerWing)
        target.leftShoulder = mix(from.leftShoulder, target.leftShoulder)
        target.rightShoulder = mix(from.rightShoulder, target.rightShoulder)
        target.leftElbow = mix(from.leftElbow, target.leftElbow)
        target.rightElbow = mix(from.rightElbow, target.rightElbow)
      }
    }
    if (turnFrom !== undefined) {
      const t = blendProgress(seconds, turnStart)
      if (t >= 1) turnFrom = undefined
      else target.lean = turnFrom + (target.lean - turnFrom) * smoothstep(t)
    }
    previous = target
    return target
  }
}
