// Presentation metadata only; never part of collision, targeting or saves.
import type { Hero, Shot } from './types'

type Release = { actor: Hero; clock: number; x: number; y: number }
const releases = new WeakMap<Shot, Release>()
export function noteBasicRigRelease(shot: Shot, actor: Hero, clock: number): void {
  releases.set(shot, { actor, clock, x: shot.x, y: shot.y })
}

type Offset = { x: number; y: number }
const offsets = new WeakMap<Shot, Offset>()
const EMPTY: Offset = { x: 0, y: 0 }
const scratch: Offset = { x: 0, y: 0 }

/** Keep the first pixels joined to the held art without moving the real impact. */
export function heroRigShotOffset(shot: Shot, actor: Hero, clock: number,
  socket: readonly [number, number] | undefined): Readonly<Offset> {
  const release = releases.get(shot)
  if (!release || release.actor !== actor || !Number.isFinite(clock)) return EMPTY
  const elapsed = clock - release.clock
  const duration = .072
  if (elapsed < 0 || elapsed >= duration) return EMPTY
  let offset = offsets.get(shot)
  if (!offset) {
    const dx = socket ? actor.x + socket[0] - release.x : 0
    const dy = socket ? actor.y + socket[1] - release.y : 0
    const distance = Math.hypot(dx, dy)
    // Never bridge a broken marker or teleport. A long socket gap converges
    // into the exact physical tracer rather than hiding an impact.
    // Projected front/rear staff crystals can be on the opposite edge of
    // the pose from the base-class emission point. This wider visual ramp is
    // for DEV magic only; arrows and the physical tracer retain their limits.
    const limit = import.meta.env.DEV && shot.kind === 'magic' ? 116 : 96
    // Latch the physical path for missing or invalid sockets instead of
    // adopting a different launch origin on a later paint.
    offset = !Number.isFinite(distance) || distance > limit || distance === 0 ? EMPTY : { x: dx, y: dy }
    offsets.set(shot, offset)
  }
  const p = elapsed / duration, remainder = 1 - p * p * (3 - 2 * p)
  scratch.x = offset.x * remainder
  scratch.y = offset.y * remainder
  return scratch
}
