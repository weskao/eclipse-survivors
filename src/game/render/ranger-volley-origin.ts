import type { ContentVisualFx } from '../types'

type Origin = readonly [x: number, y: number]
// Per-cast visual receipt only. Nothing here may move an effect, its targets,
// its damage, or the simulation. Released arrows never follow the actor again.
const launches = import.meta.env.DEV ? new WeakMap<object, Origin>() : undefined

export function recordReviewVolleyOrigin(
  effect: ContentVisualFx, actor: { x: number; y: number }, socket: Origin,
): void {
  if (!launches || effect.id !== 'combat-vfx:hero-ranger' || launches.has(effect)) return
  const elapsed = effect.max - effect.life
  if (!Number.isFinite(elapsed) || elapsed < .055 || elapsed > .14) return
  const x = actor.x + socket[0] - effect.x, y = actor.y + socket[1] - effect.y + 24
  if (Number.isFinite(x) && Number.isFinite(y)) launches.set(effect, [x, y])
}

export function reviewVolleyOrigin(effect: object): Origin | undefined {
  return launches?.get(effect)
}
