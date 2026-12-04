import type { Ctx2D } from './ctx'
import type { FactionKind } from '../content/enemies/definitions'
import type { MobType } from '../types'

export type EnemyRigKind = MobType | FactionKind
export interface EnemyRigActor { x: number; y: number; hp: number }
export interface EnemyRigMotion {
  kind: EnemyRigKind
  clock: number
  state?: string
  hit: number
  direction: number
  /** In-source horizontal attack intent; mirrored faction art faces local right. */
  attackX?: number
  death?: number
}
type Style = 'walker' | 'heavy' | 'hover' | 'wing' | 'gel'
export const ENEMY_RIG_STYLE: Readonly<Record<EnemyRigKind, Style>> = {
  slime: 'gel', bat: 'wing', goblin: 'walker', golem: 'heavy', warlock: 'hover', boss: 'heavy',
  'shadow-assassin': 'walker', necromancer: 'hover', 'dark-archer': 'walker', 'plague-carrier': 'walker',
  'shield-guardian': 'heavy', phantom: 'hover', 'fire-imp': 'wing', 'frost-wraith': 'hover',
  berserker: 'heavy', 'crystal-sentinel': 'heavy',
}
interface Motion { x: number; y: number; clock: number; idleOffset: number; gait: number; stride: number; lean: number; action: number; hit: number }
const rows = [0, .34, .67, 1] as const
const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n))
const TAU = Math.PI * 2

interface SpeciesMotion {
  // Unitless deformations of the source cell and world-pixel distance per gait.
  cycle: number; pace: number; stride: number; lift: number; lean: number
  reach: number; brace: number; guard: number; recoil: number
  airRate: number; air: number; appendageRate: number; appendage: number
}
const grounded = (cycle: number, pace: number, stride: number, lift: number, lean: number,
  reach: number, brace: number, guard: number, recoil: number): SpeciesMotion =>
  ({ cycle, pace, stride, lift, lean, reach, brace, guard, recoil, airRate: 0, air: 0, appendageRate: 0, appendage: 0 })
const airborne = (airRate: number, air: number, appendageRate: number, appendage: number,
  lean: number, reach: number, brace: number, guard: number, recoil: number): SpeciesMotion =>
  ({ cycle: 62, pace: 70, stride: 0, lift: 0, lean, reach, brace, guard, recoil, airRate, air, appendageRate, appendage })
const species: Record<Exclude<EnemyRigKind, 'boss'>, SpeciesMotion> = {
  slime: grounded(62, 75, 0, 0, .025, .036, .043, 0, .021),
  bat: airborne(5, .025, 13, .089, .042, .045, .018, .010, .029),
  goblin: grounded(53, 73, .034, .051, .033, .036, .020, .025, .048),
  golem: grounded(79, 59, .018, .030, .018, .026, .036, .012, .027),
  warlock: airborne(3.1, .018, 3.3, .017, .025, .016, .009, .024, .030),
  'shadow-assassin': grounded(54, 102, .039, .046, .039, .057, .017, .016, .032),
  necromancer: airborne(2.5, .016, 2.9, .027, .015, .008, .008, .032, .026),
  'dark-archer': grounded(51, 76, .029, .036, .023, .012, .010, .037, .036),
  'plague-carrier': grounded(65, 67, .024, .041, .032, .020, .030, .016, .044),
  'shield-guardian': grounded(73, 60, .020, .028, .018, .044, .039, .014, .022),
  phantom: airborne(2.1, .029, 4.1, .034, .035, .047, .012, .013, .032),
  'fire-imp': airborne(6.7, .019, 16, .049, .028, .031, .034, .015, .040),
  'frost-wraith': airborne(2.7, .022, 2.6, .024, .021, .013, .014, .027, .023),
  berserker: grounded(79, 85, .030, .047, .032, .050, .035, .016, .033),
  'crystal-sentinel': grounded(86, 56, .016, .021, .013, .010, .025, .011, .018),
}

function legacyBossVertices(gait: number, drive: number, lean: number, effort: number, recoil: number, death: number, out: Float64Array) {
  // The legacy Boss fallback also calls this module. Keep its exact pose math.
  const step = Math.sin(gait * TAU) * drive
  for (let row = 0; row < rows.length; row++) {
    const y = rows[row]!
    for (let col = 0; col < 3; col++) {
      const x = col / 2, side = col - 1, upper = 1 - y
      const legs = Math.max(0, (y - .67) / .33)
      const shoulder = row === 1 ? 1 : row === 2 ? .55 : 0
      const stride = step * legs * side * .62
      const i = (row * 3 + col) * 2
      out[i] = x + lean * upper * .045 * .62 + effort * upper * .026 + recoil * upper * .043
        + stride * .036 + side * shoulder * effort * .033
      out[i + 1] = y - Math.max(0, stride) * .068 + recoil * (.018 + shoulder * .019)
        + death * (upper * .15 + side * upper * .025)
    }
  }
  return out
}

/** DEV skin on original art. The mesh bends within one silhouette rather than
 * separating limbs or adding a second body; no simulation or collision edits. */
export function enemyRigVertices(kind: EnemyRigKind, t: number, gait: number, drive: number, lean: number,
  effort: number, recoil: number, death: number, out = new Float64Array(24), attackX = 1) {
  if (kind === 'boss') return legacyBossVertices(gait, drive, lean, effort, recoil, death, out)
  const style = ENEMY_RIG_STYLE[kind], profile = species[kind]
  const step = Math.sin(gait * TAU) * drive * (1 - Math.min(.8, Math.abs(effort)))
  const float = profile.air && Math.sin(t * profile.airRate) * profile.air * (1 - death)
  const tip = profile.appendage && Math.sin(t * profile.appendageRate + gait * .6) * profile.appendage * (1 - death)
  const gel = style === 'gel' ? Math.sin(gait * TAU + t * 2.4) * (.017 + drive * .035) : 0
  const compress = style === 'gel' ? gel - effort * profile.brace : 0
  const weightShift = profile.lean * lean + effort * profile.reach * attackX + recoil * profile.recoil
  const grounded = style === 'walker' || style === 'heavy'
  const bodyDip = (grounded
    ? .011 * Math.abs(step) + Math.sin(t * (3.4 - profile.cycle * .018)) * (.003 + profile.guard * .13) * (1 - drive) * (1 - death)
    : 0)
    - effort * (effort < 0 ? profile.brace : profile.brace * .48) + compress
  for (let row = 0; row < rows.length; row++) {
    const y = rows[row]!, upper = 1 - y
    const leg = row === 3 ? 1 : 0
    const shoulder = row === 1 ? 1 : row === 2 ? .45 : 0
    const edgeFlap = style === 'wing' ? tip * (row === 1 ? 1 : row === 3 ? .18 : .55) : 0
    const clothTrail = style === 'hover' ? tip * y * y : 0
    for (let col = 0; col < 3; col++) {
      const x = col / 2, side = col - 1
      const foot = step * side * leg
      const i = (row * 3 + col) * 2
      out[i] = x + weightShift * upper + foot * profile.stride + clothTrail
        + side * (compress * .55 + shoulder * effort * profile.guard)
      out[i + 1] = y + float + bodyDip * upper + Math.abs(side) * edgeFlap
        - Math.max(0, foot) * profile.lift + Math.abs(recoil) * shoulder * .017
        + death * upper * (.13 + side * .02)
    }
  }
  return out
}

const cells = rows.slice(0, -1).flatMap((y, row) => [0, 1].map(col => {
  const x = col / 2, h = rows[row + 1]! - y
  const u0 = Math.max(0, x - .0035), u1 = Math.min(1, x + .5035)
  const v0 = Math.max(0, y - .0035), v1 = Math.min(1, y + h + .0035)
  const uw = u1 - u0, vh = v1 - v0
  return { i: row * 3 + col, u0, v0, uw, vh, x: 2 * (u0 - x), y: (v0 - y) / h, w: 2 * uw, h: vh / h }
}))
type MeshCell = typeof cells[number]

function paintRigTriangle(ctx: CanvasRenderingContext2D, joints: Float64Array, a: number, b: number, c: number, lower: boolean,
  image: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, cell: MeshCell) {
  const ax = joints[a * 2]!, ay = joints[a * 2 + 1]!
  const bx = joints[b * 2]!, by = joints[b * 2 + 1]!
  const cx = joints[c * 2]!, cy = joints[c * 2 + 1]!
  const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3
  const ox = lower ? bx + cx - ax : ax, oy = lower ? by + cy - ay : ay
  const xx = lower ? ax - cx : bx - ax, xy = lower ? ay - cy : by - ay
  const yx = lower ? ax - bx : cx - ax, yy = lower ? ay - by : cy - ay
  ctx.save(); ctx.beginPath()
  ctx.moveTo(ax + (ax - mx) * .022, ay + (ay - my) * .022)
  ctx.lineTo(bx + (bx - mx) * .022, by + (by - my) * .022)
  ctx.lineTo(cx + (cx - mx) * .022, cy + (cy - my) * .022)
  ctx.closePath(); ctx.clip()
  ctx.transform(xx, xy, yx, yy, ox, oy)
  ctx.drawImage(image, sx, sy, sw, sh, cell.x, cell.y, cell.w, cell.h)
  ctx.restore()
}

export interface EnemyRigReview {
  draw(ctx: Ctx2D, actor: EnemyRigActor, m: EnemyRigMotion, image: CanvasImageSource,
    sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, w: number, h: number): boolean
  startFrame(): void
  readonly painted: Readonly<Partial<Record<EnemyRigKind, number>>>
}

export function createEnemyRigReview(): EnemyRigReview {
  const history = new WeakMap<EnemyRigActor, Motion>()
  const paintCounts: Partial<Record<EnemyRigKind, number>> = {}
  const joints = new Float64Array(24)
  // The visible crowd normally shares one world Δt. Keep just the latest
  // exact coefficient set; intermittent/re-entering actors cannot affect it
  // after the next different Δt, and no actor or clock map is retained.
  let lastDt = NaN
  let gaitMix = 0, releaseMix = 0, windupMix = 0, settleMix = 0, hitRiseMix = 0, hitFallMix = 0
  return {
    painted: paintCounts,
    startFrame() { for (const key in paintCounts) delete paintCounts[key as EnemyRigKind] },
    draw(ctx, actor, m, image, sx, sy, sw, sh, dx, dy, w, h) {
      if (!ENEMY_RIG_STYLE[m.kind] || !Number.isFinite(m.clock + sx + sy + sw + sh + dx + dy + w + h) ||
          sw <= 0 || sh <= 0 || w <= 0 || h <= 0 ||
          typeof (ctx as CanvasRenderingContext2D).transform !== 'function') return false
      let p = history.get(actor)
      const elapsed = p ? m.clock - p.clock : NaN
      const continuous = p && elapsed >= 0 && elapsed < .25
      const travelX = continuous ? actor.x - p!.x : 0
      const travel = continuous ? Math.hypot(travelX, actor.y - p!.y) : 0
      const alive = actor.hp > 0
      const goal = alive && m.state === 'attack' ? 1 : alive && m.state === 'windup' ? -.58 : 0
      const response = alive && Number.isFinite(m.hit + m.direction) ? clamp(m.hit / .16) * clamp(m.direction, -1, 1) : 0
      const profile = m.kind === 'boss' ? undefined : species[m.kind]
      if (!p || !continuous || travel > elapsed * 850 + 6) {
        // Re-entering the viewport mid-cast must not replay a neutral pose.
        p = { x: actor.x, y: actor.y, clock: m.clock, gait: 0, stride: 0, lean: 0,
          // Deterministic per-actor offset, sampled only at first visible paint
          // and retained across culling; does not consume gameplay randomness.
          idleOffset: profile ? (p?.idleOffset ?? Math.sin(actor.x * .18 + actor.y * .25) * .8) : 0,
          action: profile ? goal : 0, hit: profile ? response : 0 }
        history.set(actor, p)
      } else if (elapsed > 0) {
        if (lastDt !== elapsed) {
          lastDt = elapsed
          gaitMix = 1 - Math.exp(-elapsed / .075)
          releaseMix = 1 - Math.exp(-elapsed / .044)
          windupMix = 1 - Math.exp(-elapsed / .065)
          settleMix = 1 - Math.exp(-elapsed / .105)
          hitRiseMix = 1 - Math.exp(-elapsed / .032)
          hitFallMix = 1 - Math.exp(-elapsed / .068)
        }
        const speed = alive ? travel / elapsed : 0
        p.gait = (p.gait + (alive ? travel : 0) / (profile?.cycle ?? 74)) % 1
        p.stride += (clamp(speed / (profile?.pace ?? 70)) - p.stride) * gaitMix
        if (travel > .025) p.lean += (travelX / travel - p.lean) * gaitMix
        else if (profile) p.lean += -p.lean * gaitMix
        const actionBlend = !profile ? gaitMix : goal > 0 ? releaseMix : goal < 0 ? windupMix : settleMix
        p.action += (goal - p.action) * actionBlend
        p.hit += (response - p.hit) * (profile && Math.abs(response) < Math.abs(p.hit) ? hitFallMix : hitRiseMix)
        p.x = actor.x; p.y = actor.y; p.clock = m.clock
      }
      const death = Number.isFinite(m.death) ? clamp(m.death ?? 0) : 0
      const attackX = Number.isFinite(m.attackX) ? clamp(m.attackX ?? 1, -1, 1) : 1
      enemyRigVertices(m.kind, m.clock + p.idleOffset, p.gait, p.stride, p.lean, p.action, p.hit, death, joints, attackX)
      const cnv = ctx as CanvasRenderingContext2D
      // Twelve shared vertices are projected once, rather than reprojecting
      // three vertices in every overlapping triangle.
      for (let i = 0; i < 24; i += 2) {
        joints[i] = dx + joints[i]! * w
        joints[i + 1] = dy + joints[i + 1]! * h
      }
      // Six fixed crop regions are computed once per input frame and shared by
      // both clipped triangles; the small overlap still prevents diagonal seams.
      for (const cell of cells) {
        const i = cell.i, x = sx + cell.u0 * sw, y = sy + cell.v0 * sh
        const width = sw * cell.uw, height = sh * cell.vh
        paintRigTriangle(cnv, joints, i, i + 1, i + 3, false, image, x, y, width, height, cell)
        paintRigTriangle(cnv, joints, i + 4, i + 1, i + 3, true, image, x, y, width, height, cell)
      }
      paintCounts[m.kind] = (paintCounts[m.kind] ?? 0) + 1
      return true
    },
  }
}
