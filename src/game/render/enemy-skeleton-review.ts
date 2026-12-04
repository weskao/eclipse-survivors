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
  death?: number
}
type Style = 'walker' | 'heavy' | 'hover' | 'wing' | 'gel'
export const ENEMY_RIG_STYLE: Readonly<Record<EnemyRigKind, Style>> = {
  slime: 'gel', bat: 'wing', goblin: 'walker', golem: 'heavy', warlock: 'hover', boss: 'heavy',
  'shadow-assassin': 'walker', necromancer: 'hover', 'dark-archer': 'walker', 'plague-carrier': 'walker',
  'shield-guardian': 'heavy', phantom: 'hover', 'fire-imp': 'wing', 'frost-wraith': 'hover',
  berserker: 'heavy', 'crystal-sentinel': 'heavy',
}
interface Motion { x: number; y: number; clock: number; gait: number; stride: number; lean: number; action: number; hit: number }
const rows = [0, .34, .67, 1] as const
const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n))
const TAU = Math.PI * 2

/** DEV skin: shared torso and hip joints with separate left/right roots.
 * Only the original art is resampled; no copied parts, new collisions or clocks. */
export function enemyRigVertices(kind: EnemyRigKind, t: number, gait: number, drive: number, lean: number,
  effort: number, recoil: number, death: number, out = new Float64Array(24)) {
  const style = ENEMY_RIG_STYLE[kind]
  const step = Math.sin(gait * TAU) * drive
  const resist = style === 'heavy' ? .62 : 1
  const float = style === 'hover' ? Math.sin(t * 3.2) * .023 : style === 'wing' ? Math.sin(t * 5) * .027 : 0
  const flap = style === 'wing' ? Math.sin(t * 13 + gait) * .10 * (1 - death) : 0
  const squash = style === 'gel' ? Math.sin(gait * TAU + t * 2.4) * (.025 + drive * .07) : 0
  for (let row = 0; row < rows.length; row++) {
    const y = rows[row]!
    for (let col = 0; col < 3; col++) {
      const x = col / 2
      const side = col - 1
      const upper = 1 - y
      const legs = Math.max(0, (y - .67) / .33)
      const shoulder = row === 1 ? 1 : row === 2 ? .55 : 0
      const stride = style === 'walker' || style === 'heavy' ? step * legs * side * resist : 0
      const i = (row * 3 + col) * 2
      out[i] = x + lean * upper * .045 * resist + effort * upper * .026 + recoil * upper * .043
        + stride * .036 + side * (squash * .5 + shoulder * effort * .033 + (style === 'hover' ? step * legs * .024 : 0))
      out[i + 1] = y + float - squash * upper + Math.abs(flap) * .13
        + Math.abs(side) * flap * (row === 1 ? 1 : row === 0 || row === 2 ? .60 : .20)
        - Math.max(0, stride) * .068 + recoil * (.018 + shoulder * .019)
        + death * (upper * .15 + side * upper * .025)
    }
  }
  return out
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
  const vx = (i: number) => joints[i * 2]!
  const vy = (i: number) => joints[i * 2 + 1]!
  return {
    painted: paintCounts,
    startFrame() { for (const key in paintCounts) delete paintCounts[key as EnemyRigKind] },
    draw(ctx, actor, m, image, sx, sy, sw, sh, dx, dy, w, h) {
      if (!ENEMY_RIG_STYLE[m.kind] || !Number.isFinite(m.clock) || sw <= 0 || sh <= 0 ||
          typeof (ctx as CanvasRenderingContext2D).transform !== 'function') return false
      let p = history.get(actor)
      const elapsed = p ? m.clock - p.clock : NaN
      const travelX = p ? actor.x - p.x : 0, travel = p ? Math.hypot(travelX, actor.y - p.y) : 0
      if (!p || !(elapsed >= 0 && elapsed < .25) || travel > elapsed * 850 + 6) {
        p = { x: actor.x, y: actor.y, clock: m.clock, gait: 0, stride: 0, lean: 0, action: 0, hit: 0 }
        history.set(actor, p)
      } else if (elapsed > 0) {
        const blend = 1 - Math.exp(-elapsed / .075)
        const alive = actor.hp > 0
        const speed = alive ? travel / elapsed : 0
        p.gait = (p.gait + (alive ? travel : 0) / (ENEMY_RIG_STYLE[m.kind] === 'heavy' ? 74 : 55)) % 1
        p.stride += (clamp(speed / 70) - p.stride) * blend
        if (travel > .025) p.lean += (travelX / travel - p.lean) * blend
        const goal = alive && m.state === 'attack' ? 1 : alive && m.state === 'windup' ? -.58 : 0
        p.action += (goal - p.action) * blend
        const response = alive ? clamp(m.hit / .16) * clamp(m.direction, -1, 1) : 0
        p.hit += (response - p.hit) * (1 - Math.exp(-elapsed / .032))
        p.x = actor.x; p.y = actor.y; p.clock = m.clock
      }
      enemyRigVertices(m.kind, m.clock, p.gait, p.stride, p.lean, p.action, p.hit, clamp(m.death ?? 0), joints)
      const cnv = ctx as CanvasRenderingContext2D
      // Two affine triangles per cell, with a subpixel clip overlap so
      // adjacent triangles meet without a transparent diagonal seam.
      function tri(a: number, b: number, c: number, x: number, y: number, cellH: number, lower: boolean) {
        const ax = dx + vx(a) * w, ay = dy + vy(a) * h
        const bx = dx + vx(b) * w, by = dy + vy(b) * h
        const cx = dx + vx(c) * w, cy = dy + vy(c) * h
        const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3
        const ox = lower ? bx + cx - ax : ax, oy = lower ? by + cy - ay : ay
        const xx = lower ? ax - cx : bx - ax, xy = lower ? ay - cy : by - ay
        const yx = lower ? ax - bx : cx - ax, yy = lower ? ay - by : cy - ay
        cnv.save(); cnv.beginPath()
        cnv.moveTo(ax + (ax - mx) * .022, ay + (ay - my) * .022)
        cnv.lineTo(bx + (bx - mx) * .022, by + (by - my) * .022)
        cnv.lineTo(cx + (cx - mx) * .022, cy + (cy - my) * .022)
        cnv.closePath(); cnv.clip()
        cnv.transform(xx, xy, yx, yy, ox, oy)
        const u0 = Math.max(0, x - .0035), u1 = Math.min(1, x + .5035)
        const v0 = Math.max(0, y - .0035), v1 = Math.min(1, y + cellH + .0035)
        cnv.drawImage(image, sx + u0 * sw, sy + v0 * sh, sw * (u1 - u0), sh * (v1 - v0),
          2 * (u0 - x), (v0 - y) / cellH, 2 * (u1 - u0), (v1 - v0) / cellH)
        cnv.restore()
      }
      for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) {
        const i = row * 3 + col, y = rows[row]!, step = rows[row + 1]! - y
        tri(i, i + 1, i + 3, col / 2, y, step, false)
        tri(i + 4, i + 1, i + 3, col / 2, y, step, true)
      }
      paintCounts[m.kind] = (paintCounts[m.kind] ?? 0) + 1
      return true
    },
  }
}
