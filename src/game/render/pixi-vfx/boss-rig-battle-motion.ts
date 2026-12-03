import type { BossBodyMotion } from '../../content/bosses/controller'
import { sampleBossRig, type BossRigRenderId } from './boss-rig'
import { sampleBossRigGesture } from './boss-rig-gesture'

const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n))
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t

// A full gait cycle advances with the encounter's world displacement, never
// the camera position or wall clock. The landing foot travels back at a steady
// rate during stance. Its return arc matches that slope at lift-off/landing.
function stepAt(cycle: number) {
  const phase = cycle % 1
  if (phase < .5) return { offset: .25 - phase, lift: 0 }
  const t = (phase - .5) * 2
  return { offset: -.25 + ease(t) * .5 - .5 * t * (1 - t) * (1 - 2 * t), lift: Math.sin(t * Math.PI) ** 2 }
}

export type BossRigBattlePose = ReturnType<ReturnType<typeof createBossRigBattleMotion>>

/** DEV Battle staging only. Samples poses without modifying physics, hitstop or cast timing. */
export function createBossRigBattleMotion(id: BossRigRenderId) {
  const titan = id.startsWith('infernal-titan/')
  const frost = id.startsWith('frost-sovereign/')
  const seraph = id.startsWith('eclipse-seraph/')
  const grounded = titan || frost
  const cycleDistance = titan ? 62 : frost ? 56 : 68
  const continuity: (keyof ReturnType<typeof sampleBossRig>)[] = [
    'cast', 'wing', 'outerWing', 'leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow',
  ]
  let last: { body: BossBodyMotion; clock: number; target: ReturnType<typeof sampleBossRig>; actor: object } | undefined
  let from: ReturnType<typeof sampleBossRig> | undefined
  let blendAt = 0, blendFor = .10, cycle = 0, drive = 0, travelX = 0, hurtAt = -Infinity, recoil = 0
  return (body: BossBodyMotion, clock: number, size: number, actor: object, pursuing: boolean) => {
    const elapsed = last ? clock - last.clock : NaN
    const dx = last ? body.x - last.body.x : 0, dy = last ? body.y - last.body.y : 0
    const distance = Math.hypot(dx, dy)
    const same = !!last && last.actor === actor && last.body.phase === body.phase && elapsed >= 0 &&
      elapsed <= .25 && Number.isFinite(distance) && distance <= 150 * elapsed + 4
    const dt = same ? elapsed : 0
    const moving = same && pursuing && body.pose !== 'transform' && body.pose !== 'death' && body.pose !== 'hurt'
    const speed = dt > 0 && moving ? distance / dt : 0
    const changed = same && last!.body.pose !== body.pose
    if (!same) {
      from = undefined; cycle = 0; drive = 0; travelX = 0; recoil = 0
      hurtAt = body.pose === 'hurt' ? clock : -Infinity
    } else if (dt > 0) {
      if (moving) cycle = (cycle + distance / cycleDistance) % 1
      drive = mix(drive, clamp(speed / (grounded ? 50 : 70)), 1 - Math.exp(-dt / (speed > 0 ? .065 : .080)))
      if (speed > 1) travelX = mix(travelX, dx / distance, 1 - Math.exp(-dt / .10))
      if (body.pose === 'hurt' && (changed || body.progress + .08 < last!.body.progress)) hurtAt = clock
      const age = clock - hurtAt
      const impact = body.pose === 'hurt' ? ease(age / .044) * (1 - .76 * ease((age - .045) / .14)) * (1 - ease((body.progress - .80) / .20)) : 0
      recoil = body.pose === 'hurt' ? impact : mix(recoil, 0, 1 - Math.exp(-dt / .045))
    }

    const target = sampleBossRig(body, clock)
    // These three authored curves already meet at release; crossfading them
    // would visibly delay the gesture behind the real telegraph/attack.
    if (body.pose === 'attack') target.cast = 1 + Math.sin(clamp(body.progress) * Math.PI) ** 2 * .18
    if (body.pose === 'recover' && !body.attackId) target.cast = 0
    Object.assign(target, sampleBossRigGesture(body, target.cast))
    if (body.pose === 'recover' && !body.attackId) {
      target.wing = Math.sin(clock * 2) * .055
      target.outerWing = Math.sin(clock * 2 - .45) * .045
    }
    const continuousCast = !!body.attackId && last?.body.attackId === body.attackId &&
      ((last.body.pose === 'windup' && body.pose === 'attack') || (last.body.pose === 'attack' && body.pose === 'recover'))
    if (same && (changed || last!.body.attackId !== body.attackId) && (dt > 0 || changed)) {
      from = continuousCast ? undefined : last!.target
      blendAt = clock
      blendFor = body.pose === 'hurt' ? .065 : .10
    }
    if (from) {
      const t = ease((clock - blendAt) / blendFor)
      if (t >= 1) from = undefined
      else for (const key of continuity) target[key] = mix(from[key], target[key], t)
    }
    // Track the plain cast pose, not the additive movement and recoil, so
    // restarting a blend cannot double the previous frame's flinch or sway.
    last = { body, clock, target: { ...target }, actor }
    const life = body.pose === 'transform' || body.pose === 'death' ? 0 : 1
    const locomotion = drive * life
    const flinch = recoil * life
    const plantedScale = Math.min(0.34, cycleDistance / Math.max(1, size))
    const left = stepAt(cycle), right = stepAt(cycle + .5)
    const horizontal = locomotion * travelX * plantedScale
    const leftStep = left.offset * horizontal
    const rightStep = right.offset * horizontal
    const leftLift = left.lift * locomotion
    const rightLift = right.lift * locomotion
    const drift = Math.sin(cycle * 2 * Math.PI)
    const passive = 1 - .75 * clamp(target.cast)
    target.lean = locomotion * travelX * (grounded ? .048 : .065) - flinch * .126
    target.stride = (rightStep - leftStep) * 2.2
    target.kneeLeft = leftLift * .14
    target.kneeRight = rightLift * .14
    target.bob = grounded
      ? target.bob * (1 - .92 * locomotion) - Math.max(leftLift, rightLift) * .016 + flinch * .021
      : target.bob - drift * locomotion * .024 + flinch * .018
    target.cloth += (locomotion * travelX * .038 + drift * locomotion * .016) * passive
    const arm = drift * locomotion * (titan ? .08 : .041) * passive
    target.leftShoulder += arm - flinch * .09
    target.rightShoulder += arm + flinch * .11
    target.leftElbow += flinch * .075
    target.rightElbow -= flinch * .085
    if (seraph) {
      target.wing += (drift * .031 + locomotion * .012) * locomotion * passive - flinch * .026
      target.outerWing += (Math.sin(cycle * 2 * Math.PI - .55) * locomotion * .025) * passive
    }
    return { ...target, cycle, locomotion, recoil: flinch, leftStep, rightStep, leftLift, rightLift }
  }
}
