import type { BossBodyMotion, BossSnapshot } from '../../content/bosses/controller'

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
export type BossRigPart = typeof ABYSS_RIG_PARTS[number] | typeof FROST_RIG_PARTS[number] | typeof TITAN_RIG_PARTS[number] | typeof SERAPH_RIG_PARTS[number] | typeof SERAPH_SEGMENTED_WINGS[number] | typeof TITAN_SEGMENTED_LEGS[number] | typeof ABYSS_CLOTH_PARTS[number] | typeof SERAPH_HALO_PARTS[number] | 'robe-back'
export type BossRigId = 'abyss-monarch/phase-2' | 'frost-sovereign/phase-2' | 'infernal-titan/phase-2' | 'eclipse-seraph/phase-2'

/** One routing policy for all Bosses. Unsupported states preserve the existing art. */
export function selectBossRig(enabled: boolean, reduced: boolean, snapshot: BossSnapshot): BossRigId | null {
  const body = snapshot.bodyMotion
  if (!enabled || reduced || !body || !Number.isFinite(body.progress) || body.phase !== snapshot.phase) return null
  if (body.phase !== 2 || body.pose === 'death' || body.pose === 'transform') return null
  if (snapshot.id === 'abyss-monarch') return 'abyss-monarch/phase-2'
  if (snapshot.id === 'frost-sovereign') return 'frost-sovereign/phase-2'
  if (snapshot.id === 'infernal-titan') return 'infernal-titan/phase-2'
  if (snapshot.id === 'eclipse-seraph') return 'eclipse-seraph/phase-2'
  return null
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
  return { cast, lean, stride, kneeLeft, kneeRight, wing, outerWing, bob: Math.sin(clock * 2.2) * .018, cloth: Math.sin(clock * 2.8) * .04, orbit: Math.sin(clock * 1.8) * .06 }
}

type RigPose = ReturnType<typeof sampleBossRig>
const RIG_BLEND_SECONDS = .10
const blendProgress = (seconds: number, start: number) => Math.max(0, Math.min(1, (seconds - start) / RIG_BLEND_SECONDS))
const smoothstep = (t: number) => t * t * (3 - 2 * t)

/** One short visual-only crossfade per rig. No simulation or ticker ownership. */
export function createBossRigPoseSampler() {
  let previous: RigPose | undefined
  let previousPose: BossBodyMotion['pose'] | undefined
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
    } else if (previous && previousPose !== body.pose) {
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
