import type { HeroId } from '../types'
import type { HeroRigClip } from './hero-skeleton'
import { shadowbladeReviewArm, shadowbladeReviewBladeAngle } from './shadowblade-review-carry'

// The engine advances step by distance/18. Match its visual distance, not
// wall-clock FPS. During stance the boot goes backwards at that exact rate.
const cycleDistance = Math.PI * 36
const stance = .27
const axes = [
  [1, 0], [Math.SQRT1_2, Math.SQRT1_2], [0, 1], [-Math.SQRT1_2, Math.SQRT1_2],
  [-1, 0], [-Math.SQRT1_2, -Math.SQRT1_2], [0, -1], [Math.SQRT1_2, -Math.SQRT1_2],
] as const

const style = {
  shadowblade: { clearance: 14, bounce: 4.7, swing: .26, drape: .15 },
  ranger: { clearance: 12, bounce: 3.7, swing: .22, drape: .11 },
  knight: { clearance: 10, bounce: 3.2, swing: .25, drape: .105 },
  'crimson-paladin': { clearance: 10, bounce: 3, swing: .21, drape: .11 },
  wizard: { clearance: 11, bounce: 3.4, swing: .19, drape: .095 },
  'spirit-summoner': { clearance: 10, bounce: 3.0, swing: .17, drape: .09 },
} as const satisfies Record<HeroId, { clearance: number; bounce: number; swing: number; drape: number }>

export const wrapsRun = (p: number): number => ((p % 1) + 1) % 1
const smooth = (p: number): number => p * p * (3 - 2 * p)
const wave = (p: number) => Math.sin(2 * Math.PI * p)

export interface ReviewStep {
  x: number
  y: number
  pitch: number
  knee: number
  planted: boolean
}

/** One closed alternating stride in Battle CSS px. Ground travel, swing
 * height and toe roll are separate so a northward step does not become a
 * flat side swing or an illusion of stretching the entire actor. */
export function sampleReviewStep(out: ReviewStep, hero: HeroId, direction: number, phase: number, side: number) {
  const [dx, dy] = axes[direction]!
  const p = wrapsRun(phase + .5 * side)
  const reach = cycleDistance * stance / 2
  const support = p < stance
  const u = support ? p / stance : (p - stance) / (1 - stance)
  const lift = support ? 0 : Math.sin(Math.PI * u) ** 2
  // Add a small counter-motion at toe-off and heel strike so velocity does not
  // abruptly reverse at the two boundaries. Endpoint positions still match.
  const turn = support ? 0 : -.085 * Math.sin(2 * Math.PI * u)
  const along = support ? reach - p * cycleDistance : reach * (2 * smooth(u) - 1 + turn)
  out.x = dx * along
  out.y = dy * along - lift * style[hero].clearance * (1 - Math.abs(dy) * .37)
  out.pitch = support ? 0 : dx * (.19 * Math.sin(2 * Math.PI * u) - .13 * lift)
  out.knee = lift * (dx * 3.5 + (side ? 1 : -1) * (1 - Math.abs(dx)) * 1.8)
  out.planted = support
}

// Keep head motion smaller than the torso and don't animate attachment
// bones directly. Their pivots inherit the real hand/elbow transforms.
export function reviewRunAccent(hero: HeroId, direction: number, phase: number, role: string,
  side: number, burdened: boolean): number {
  const [dx, dy] = axes[direction]!
  const p = phase + .5 * side
  const sway = wave(phase)
  const swing = Math.cos(2 * Math.PI * (p - .12))
  const carry = style[hero]
  // Match the retained side sprint: a low shoulder leads the silhouette,
  // the head looks where the body is going, and each dagger stays in its grip.
  const sprint = hero === 'shadowblade'
  switch (role) {
    case 'torso': return dx * (sprint ? .31 : .043) + sway * (.021 + Math.abs(dy) * .013)
    case 'head': return -dx * (sprint ? .115 : .026) - sway * .024
    case 'weapon-arm': return -swing * carry.swing * (burdened ? .32 : .86) * (dx || .40)
    case 'forearm': return -wave(p - .09) * carry.swing * (burdened ? .20 : .52) * (dx || .34)
    // Drag behind the torso, then recover a fraction of a stride later.
    case 'cloth': return -dx * (sprint ? .16 : .05) + wave(phase - .16) * carry.drape * (.65 + Math.abs(dx) * .35)
    default: return 0
  }
}
export function reviewRunArmDepth(direction: number, phase: number, side: number, burdened: boolean): number {
  // Going into or out of the screen moves the elbow in depth, not into its
  // neighbor's lane. The hand follows; the held object itself is never scaled.
  const [, dy] = axes[direction]!
  return 1 - Math.abs(dy) * (burdened ? .065 : .135) *
    (.5 + .5 * wave(phase + .5 * side - .09) * Math.sign(dy))
}
export function reviewRunClothDepth(direction: number, phase: number): number {
  // Same value for all pieces cut from the same robe panel; no seam shears.
  const [dx] = axes[direction]!
  return .94 + (.030 + Math.abs(dx) * .014) * wave(2 * phase - .16)
}
export function reviewRunTorsoDepth(hero: HeroId, direction: number): number {
  if (hero !== 'shadowblade') return 1
  // Project the forward pitch along the view direction. Keep the head and
  // carried equipment at their native size, including on a front/rear run.
  const [, dy] = axes[direction]!
  return 1 - Math.abs(dy) * .048
}

export function reviewRunBodyShift(hero: HeroId, direction: number, phase: number): readonly [number, number] {
  const [dx, dy] = axes[direction]!
  const sprint = hero === 'shadowblade'
  return [dx * (sprint ? 5.4 : 2.4) + dy * wave(phase - .12) * 2.1,
    dy * 1.3 + (sprint ? 2.3 : 0) + style[hero].bounce * (.5 - .5 * wave(2 * phase + .18))]
}

interface JointFrame { x: number; y: number; rotation: number; depthScale: number }
interface Leg { thigh: number; shin: number; boot: number | undefined; sole: number; side: 0 | 1 }
type Point = readonly [number, number]
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

const minDepth = .60, maxDepth = 1.22
const anglesMatch = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/** Aim a painted segment from its joint to its child, with limited depth
 * projection along local Y only. Return the actual joined child point. */
function aimSegment(segment: JointFrame, from: Point, to: Point, x: number, y: number): readonly [number, number] {
  const dx = to[0] - from[0], dy = to[1] - from[1]
  const vx = x - segment.x, vy = y - segment.y
  if (Math.abs(dy) < 1 || Math.hypot(vx, vy) < 1) return [x, y]
  const depth = clamp(Math.sqrt(Math.max(0, vx * vx + vy * vy - dx * dx)) / Math.abs(dy), minDepth, maxDepth)
  const angle = Math.atan2(vy, vx) - Math.atan2(dy * depth, dx)
  segment.rotation += anglesMatch(segment.rotation, angle)
  segment.depthScale = depth
  const c = Math.cos(segment.rotation), s = Math.sin(segment.rotation)
  return [segment.x + c * dx - s * dy * depth, segment.y + s * dx + c * dy * depth]
}

/** Find the knee of the two depth-projected art segments. Prefer the
 * authored knee ray; correct only when its exact joins exceed the art bounds. */
function fitKnee(hip: JointFrame, restHip: Point, restKnee: Point, restEnd: Point,
  x: number, y: number, endX: number, endY: number, flex: number): readonly [number, number] {
  const ux = endX - hip.x, uy = endY - hip.y
  const d = Math.hypot(ux, uy)
  if (d < 1) return [x, y]
  const tdx = restKnee[0] - restHip[0], tdy = restKnee[1] - restHip[1]
  const sdx = restEnd[0] - restKnee[0], sdy = restEnd[1] - restKnee[1]
  const loA = Math.hypot(tdx, tdy * minDepth), hiA = Math.hypot(tdx, tdy * maxDepth)
  const loB = Math.hypot(sdx, sdy * minDepth), hiB = Math.hypot(sdx, sdy * maxDepth)
  const wantA = Math.hypot(x - hip.x, y - hip.y), wantB = Math.hypot(endX - x, endY - y)
  if (wantA >= loA && wantA <= hiA && wantB >= loB && wantB <= hiB) return [x, y]
  let a = clamp(wantA, loA, hiA), b = clamp(wantB, loB, hiB)
  const need = d + .001 - a - b
  if (need > 0) {
    const share = (hiA - a) / Math.max(.001, hiA + hiB - a - b)
    a = Math.min(hiA, a + need * share)
    b = Math.min(hiB, b + need * (1 - share))
  }
  if (a > b + d) a = Math.max(loA, b + d)
  if (b > a + d) b = Math.max(loB, a + d)
  const along = clamp((a * a - b * b + d * d) / (2 * d), 0, d)
  const normal = ((x - hip.x) * uy - (y - hip.y) * ux) / d
  const side = Math.sign(Math.abs(normal) > .4 ? normal : flex || 1)
  const away = Math.sqrt(Math.max(0, a * a - along * along)) * side
  return [hip.x + (along * ux + away * uy) / d, hip.y + (along * uy - away * ux) / d]
}

export function createDirectionalReviewRun(clip: HeroRigClip) {
  const { bones, hero, direction } = clip
  if (clip.approval !== 'QA_PENDING' || !clip.native3x || !clip.poses.includes('run') || direction === 0 || direction === 4) return
  const legs: Leg[] = []
  for (let sole = 0; sole < bones.length; sole++) {
    const mark = bones[sole]!
    if (mark.role !== 'foot' || mark.rect || mark.supportPoses) continue
    const parent = bones[mark.parent]
    const boot = parent?.role === 'foot' && parent.rect ? mark.parent : undefined
    const shin = boot === undefined ? mark.parent : parent!.parent
    const thigh = bones[shin]?.parent ?? -1
    if (bones[shin]?.role !== 'shin' || bones[thigh]?.role !== 'thigh') continue
    legs.push({ thigh, shin, boot, sole, side: bones[shin]!.side ?? (legs.length ? 1 : 0) })
  }
  if (legs.length !== 2 || legs[0]!.side === legs[1]!.side) return
  const solved = new Set(legs.flatMap(l => [l.thigh, l.shin, l.sole, l.boot ?? l.sole]))
  // A seam-carried hem or underlay must follow the actual thigh/shin rather
  // than the outgoing authored transform. Preserve its local bend.
  const riders: number[] = []
  function bindRider(index: number): boolean {
    if (index < 0) return false
    if (solved.has(index) || riders.includes(index)) return true
    if (!bindRider(bones[index]!.parent)) return false
    riders.push(index)
    return true
  }
  for (let i = 0; i < bones.length; i++) bindRider(i)
  const equipped = new Set<number>()
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i]!
    if (b.role !== 'weapon' || !b.rect) continue
    for (let parent = b.parent; parent >= 0; parent = bones[parent]!.parent) {
      const role = bones[parent]!.role
      if (role === 'weapon-arm' || role === 'forearm') equipped.add(parent)
    }
  }
  // Both casters place their staff's emitter under a painted weapon bone.
  // Summoner splits the staff into several layers at the same grip; rotate
  // all of those layers together and leave the hand on the original joint.
  const staffSocket = hero === 'wizard' || hero === 'spirit-summoner' ? bones.find(b => b.launchSocket) : undefined
  const staff = staffSocket && bones[staffSocket.parent]
  const staffParts = new Set<number>()
  if (staff?.role === 'weapon' && staff.rect) {
    for (let i = 0; i < bones.length; i++) {
      const b = bones[i]!
      if (b.role === 'weapon' && b.rect && b.parent === staff.parent &&
          b.pivot[0] === staff.pivot[0] && b.pivot[1] === staff.pivot[1]) staffParts.add(i)
    }
  }
  const shoulderOutward = (index: number) => {
    const arm = bones[index]!
    const upper = arm.role === 'forearm' ? bones[arm.parent]! : arm
    const torso = bones[upper.parent]
    // Positive Canvas rotation moves a down-pointing limb toward screen left.
    return Math.sign((torso?.pivot[0] ?? clip.anchor[0]) - upper.pivot[0]) || (upper.side ? -1 : 1)
  }
  const sx = clip.display[0] / clip.reference[0], sy = clip.display[1] / clip.reference[1]
  const scratch: ReviewStep = { x: 0, y: 0, pitch: 0, knee: 0, planted: false }
  return {
    accent(index: number, phase: number) {
      const b = bones[index]!
      if (hero === 'shadowblade' && (b.role === 'weapon-arm' || b.role === 'forearm')) {
        const frame = shadowbladeReviewArm(direction, phase, b.side ?? 0, shoulderOutward(index))
        return b.role === 'weapon-arm' ? frame.upper : frame.fore
      }
      return reviewRunAccent(hero, direction, phase, b.role, b.side ?? 0, equipped.has(index))
    },
    armDepth(index: number, phase: number) {
      const b = bones[index]!
      if (hero === 'shadowblade' && (b.role === 'weapon-arm' || b.role === 'forearm')) {
        const frame = shadowbladeReviewArm(direction, phase, b.side ?? 0, shoulderOutward(index))
        return b.role === 'weapon-arm' ? frame.upperDepth : frame.foreDepth
      }
      return reviewRunArmDepth(direction, phase, b.side ?? 0, equipped.has(index))
    },
    bladeAngle(index: number, phase: number) {
      const b = bones[index]!
      if (hero !== 'shadowblade' || b.role !== 'weapon' || !b.rect || !b.name?.includes('dagger')) return
      return shadowbladeReviewBladeAngle(direction, phase, b.side ?? 0)
    },
    gearAccent(index: number, phase: number) {
      if (!staffParts.has(index)) return 0
      // Pitch outward on the visible carry side instead of passing the crown
      // across the face. Do not apply to windup/cast, where aim owns the tip.
      const side = direction < 4 ? -1 : 1
      return side * (.235 + .042 * wave(phase - .10))
    },
    torsoDepth() { return reviewRunTorsoDepth(hero, direction) },
    clothDepth(phase: number) { return reviewRunClothDepth(direction, phase) },
    body(phase: number): readonly [number, number] {
      const [x, y] = reviewRunBodyShift(hero, direction, phase)
      sampleReviewStep(scratch, hero, direction, phase, 0)
      const a = scratch.y
      sampleReviewStep(scratch, hero, direction, phase, 1)
      // A reaching boot toward the camera needs room beneath the pelvis.
      // Move the whole hip/shoulder chain by a small continuous weight shift
      // instead of stretching the shin to meet the ground.
      const reach = Math.max(0, a - 3, scratch.y - 3)
      const tuck = Math.min(0, a + 5, scratch.y + 5)
      return [x / sx, (y + reach * .77 + tuck * .31) / sy]
    },
    feet(world: JointFrame[], angles: Float64Array, phase: number, mix: number) {
      if (mix <= 0) return
      for (const leg of legs) {
        sampleReviewStep(scratch, hero, direction, phase, leg.side)
        const hip = world[leg.thigh]!, knee = world[leg.shin]!, sole = world[leg.sole]!
        const foot = leg.boot === undefined ? undefined : world[leg.boot]!
        const restHip = bones[leg.thigh]!.pivot, restKnee = bones[leg.shin]!.pivot
        const restSole = bones[leg.sole]!.pivot, restEnd = foot ? bones[leg.boot!]!.pivot : restSole
        const px = restSole[0] + scratch.x / sx, py = restSole[1] + scratch.y / sy
        const goalX = sole.x + (px - sole.x) * mix, goalY = sole.y + (py - sole.y) * mix
        const r = foot ? foot.rotation + anglesMatch(foot.rotation, scratch.pitch) * mix : 0
        const fx = restSole[0] - restEnd[0], fy = restSole[1] - restEnd[1]
        const cx = Math.cos(r) * fx - Math.sin(r) * fy, cy = Math.sin(r) * fx + Math.cos(r) * fy
        const endX = goalX - cx, endY = goalY - cy
        const t = clamp((restKnee[1] - restHip[1]) / (restEnd[1] - restHip[1]), .25, .72)
        const kneeX = restKnee[0] + (hip.x - restHip[0]) * (1 - t) + (endX - restEnd[0]) * t + scratch.knee / sx
        const kneeY = restKnee[1] + (hip.y - restHip[1]) * (1 - t) + (endY - restEnd[1]) * t
        const joined = fitKnee(hip, restHip, restKnee, restEnd, knee.x + (kneeX - knee.x) * mix,
          knee.y + (kneeY - knee.y) * mix, endX, endY, scratch.knee || (leg.side ? 1 : -1))
        ;[knee.x, knee.y] = aimSegment(hip, restHip, restKnee, joined[0], joined[1])
        const end = aimSegment(knee, restKnee, restEnd, endX, endY)
        if (foot) {
          ;[foot.x, foot.y] = end
          foot.rotation = r
        }
        sole.x = end[0] + cx
        sole.y = end[1] + cy
      }
      for (const i of riders) {
        const bone = bones[i]!, frame = world[i]!, parent = world[bone.parent]!
        const base = bones[bone.parent]!.pivot
        const dx = bone.pivot[0] - base[0], dy = (bone.pivot[1] - base[1]) * parent.depthScale
        const c = Math.cos(parent.rotation), s = Math.sin(parent.rotation)
        frame.x = parent.x + c * dx - s * dy
        frame.y = parent.y + s * dx + c * dy
        frame.rotation = parent.rotation + angles[i]!
        if (bone.role === 'thigh' && dx === 0 && dy === 0) frame.depthScale = parent.depthScale
      }
    },
  }
}

/** Keep discrete original images on the user's accepted E/W profiles only. */
export function isOriginalReviewRun(direction: number): boolean {
  return direction === 0 || direction === 4
}
