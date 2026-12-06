import type { HeroAnimation } from './animation'
import type { Hero } from '../types'

export type TerminalPose = 'death' | 'victory'
export type TerminalReadiness = () => 'loading' | 'ready' | 'unavailable'

const CEL_COUNT = 8
const MAX_LOAD_MS = 180
const DURATION_MS: Record<TerminalPose, number> = { death: 800, victory: 1200 }

interface Pending {
  readonly hero: Hero
  readonly pose: TerminalPose
  readonly direction: number
  readonly readiness: TerminalReadiness
  queuedAt?: number
  startedAt?: number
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
          (previous === undefined && now - pending.queuedAt >= MAX_LOAD_MS)) {
        clear()
        return false
      }
      if (ready !== 'ready') return true
      // Begin at the first frame only, after all exact pages are decoded.
      pending.startedAt ??= now
      const elapsed = now - pending.startedAt
      if (elapsed < 0 || elapsed >= DURATION_MS[pose]) {
        clear()
        return false
      }
      const phase = elapsed / DURATION_MS[pose]
      const frame = Math.min(CEL_COUNT - 1, Math.floor(phase * CEL_COUNT))
      // If a stalled tab misses a cel, release the result instead of stretching
      // or restarting the animation after the terminal outcome is already final.
      if (previous !== undefined && frame > previous + 1) {
        clear()
        return false
      }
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
