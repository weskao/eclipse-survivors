import type { Ctx2D } from './ctx'
import type { Hero } from '../types'
import { HERO_OBSTACLE_RADIUS, type WorldObstacle } from '../world'

type HeroMotion = Pick<Hero, 'x' | 'y' | 'vx' | 'vy'>
/** One renderer-owned lifecycle, not a timer/map per obstacle. */
export interface ObstacleGlint {
  x: number; y: number; radius: number; theme: number
  startedAt: number; lastClock: number; cooldownUntil: number
}
export const createObstacleGlint = (): ObstacleGlint => ({ x: 0, y: 0, radius: 0, theme: 0,
  startedAt: -Infinity, lastClock: -Infinity, cooldownUntil: -Infinity })

/** Surface gap for a nearby, forward trajectory that would intersect the real
 * blocking circle. Tangent passes, stopped movement and actual contact do not qualify. */
export function obstacleApproachDistance(o: WorldObstacle, hero?: HeroMotion | null): number {
  if (!hero) return Infinity
  const dx = hero.x - o.x, dy = hero.y - o.y
  const reach = o.r + HERO_OBSTACLE_RADIUS
  const distance2 = dx * dx + dy * dy
  const speed2 = hero.vx * hero.vx + hero.vy * hero.vy
  if (speed2 < 100 || dx * hero.vx + dy * hero.vy >= -1 ||
    distance2 <= (reach + 1e-5) ** 2 || distance2 > (reach + 90) ** 2) return Infinity
  const cross = dx * hero.vy - dy * hero.vx
  if (cross * cross >= reach * reach * speed2) return Infinity
  return Math.sqrt(distance2) - reach
}

/** Radius zero clears the eligible target. A global quiet interval bounds quick
 * target switches/stop-starts; remaining near one stone never restarts its sweep. */
export function updateObstacleGlint(state: ObstacleGlint, x: number, y: number, radius: number, theme: number, clock: number): void {
  if (clock < state.lastClock) { state.radius = 0; state.cooldownUntil = -Infinity }
  state.lastClock = clock
  if (!radius) { state.radius = 0; return }
  if (state.radius === radius && state.x === x && state.y === y && state.theme === theme) return
  state.x = x; state.y = y; state.radius = radius; state.theme = theme
  state.startedAt = clock >= state.cooldownUntil ? clock : -Infinity
  if (state.startedAt === clock) state.cooldownUntil = clock + 1.8
}

/** A soft brushed-gold material edge, inside the physical rim: no halo, flash,
 * filter, texture or per-frame allocation. Quiet settings keep a steady short edge. */
export function paintObstacleGlint(ctx: Ctx2D, state: ObstacleGlint, ox: number, oy: number, hero: HeroMotion, clock: number, quiet: boolean): void {
  if (!state.radius) return
  const progress = (clock - state.startedAt) / .9
  if (!quiet && (progress <= 0 || progress >= 1)) return
  const angle = Math.atan2(hero.y - state.y, hero.x - state.x)
  const travel = quiet ? 0 : (progress * progress * (3 - 2 * progress) - .5) * .9
  const alpha = quiet ? .3 : .48 * Math.sin(progress * Math.PI) ** 2
  ctx.save()
  ctx.strokeStyle = '#e1c99a'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.globalAlpha = alpha
  ctx.beginPath(); ctx.arc(state.x + ox, state.y + oy, state.radius - 2.5, angle + travel - .18, angle + travel + .18); ctx.stroke()
  ctx.restore()
}
