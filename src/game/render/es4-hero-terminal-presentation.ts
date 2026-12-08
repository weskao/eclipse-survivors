import type { HeroAnimation } from './animation'
import type { Hero } from '../types'

export type TerminalPose = 'death' | 'victory'
export type TerminalReadiness = () => 'loading' | 'ready' | 'unavailable'

const CEL_COUNT = 8
// Only a registered exact result may wait for its cold native frames. A
// sudden real defeat can turn the actor on its final few ticks. Give that
// exact source a little more room without holding an unregistered result.
const MAX_LOAD_MS: Record<TerminalPose, number> = { death: 500, victory: 300 }
// Keep a visible sequence alive through one ordinary rendering hitch.
// Hidden/replaced views still fail open, and the absolute ceiling is unchanged.
const MAX_DRAW_GAP_MS = 430
const MAX_OVERRUN_MS = 600
const LAST_DRAW_GRACE_MS = 160
const DURATION_MS: Record<TerminalPose, number> = { death: 800, victory: 1200 }

interface Pending {
  readonly hero: Hero
  readonly pose: TerminalPose
  readonly direction: number
  readonly readiness: TerminalReadiness
  queuedAt?: number
  startedAt?: number
  lastPaintAt?: number
  previous?: number
  painted?: boolean
}

/** Presentation only. The existing frame loop drives this; result settlement,
 * clocks, rewards and controls do not wait on image IO or a timeout. */
export function createHeroTerminalPresentation() {
  let pending: Pending | undefined
  let sample: HeroAnimation | undefined

  function clear() {
    pending = sample = undefined
  }

  return {
    begin(hero: Hero, pose: TerminalPose, direction: number, readiness: TerminalReadiness | undefined): boolean {
      clear()
      if (!readiness || !Number.isInteger(direction) || direction < 0 || direction > 7 || readiness() === 'unavailable') return false
      pending = { hero, pose, direction, readiness }
      return true
    },
    clear,
    beforePaint(now: number, hero: Hero | null, allowed: boolean): boolean {
      sample = undefined
      if (!pending) return false
      if (!allowed || hero !== pending.hero || !Number.isFinite(now)) {
        clear()
        return false
      }
      const { pose, direction, readiness, previous } = pending
      pending.queuedAt ??= now
      const ready = readiness()
      if (ready === 'unavailable' || previous !== undefined && (!pending.painted || ready !== 'ready') ||
          (previous === undefined && now - pending.queuedAt >= MAX_LOAD_MS[pose])) {
        clear()
        return false
      }
      if (ready !== 'ready') return true
      // Begin at the first frame only, after all exact pages are decoded.
      pending.startedAt ??= now
      const elapsed = now - pending.startedAt
      const duration = DURATION_MS[pose]
      const gap = now - (pending.lastPaintAt ?? now)
      // Do not cut short a visible animation that's literally one painted
      // cel from completion. This cannot extend a stalled or slower sequence.
      const extraTail = previous === CEL_COUNT - 2 && pending.painted ? LAST_DRAW_GRACE_MS : 0
      if (elapsed < 0 || gap < 0 || gap > MAX_DRAW_GAP_MS ||
          elapsed >= duration + MAX_OVERRUN_MS + extraTail ||
          elapsed >= duration && previous === CEL_COUNT - 1) {
        clear()
        return false
      }
      const preferred = Math.min(CEL_COUNT - 1, Math.floor(elapsed / duration * CEL_COUNT))
      // Keep the normal wall-clock rhythm when possible. For a temporarily
      // slow foreground display, don't silently skip authored cels. A
      // suspended viewport and the hard upper result deadline still fail open.
      const frame = previous === undefined ? 0 : Math.min(preferred, previous + 1)
      const phase = Math.min(elapsed / duration, (frame + .9999) / CEL_COUNT)
      pending.lastPaintAt = now
      pending.previous = frame
      pending.painted = false
      sample = { pose, direction, frame, count: CEL_COUNT, phase, reducedMotion: false, authoredTerminal: true }
      return true
    },
    sample(hero: Hero): HeroAnimation | undefined {
      return pending?.hero === hero ? sample : undefined
    },
    painted(hero: Hero, anim: HeroAnimation): void {
      if (pending?.hero === hero && sample === anim) pending.painted = true
    },
  }
}
