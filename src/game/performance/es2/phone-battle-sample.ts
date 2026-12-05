import { distribution } from './metrics'

export interface BattleFrameSample {
  elapsedMs: number
  frames: number
  medianMs: number
  p95Ms: number
  maxMs: number
  gapsOver50Ms: number
}

export type ObserveEnemyArt = (kind: string, native: boolean) => void

interface FrameClock {
  request(callback: FrameRequestCallback): number
  cancel(id: number): void
}

// rAF callback intervals on the foreground Battle page, not render time or GPU telemetry.
export function recordBattleFrames(durationMs: number, clock: FrameClock, onWindow?: (active: boolean) => void) {
  if (!Number.isFinite(durationMs) || durationMs <= 0) throw new RangeError('Expected a positive sample duration')
  let complete!: (sample: BattleFrameSample | null) => void
  const result = new Promise<BattleFrameSample | null>(resolve => { complete = resolve })
  let first: number | undefined
  let last: number | undefined
  let queued: number | undefined
  let finished = false
  const intervals: number[] = []
  function finish(sample: BattleFrameSample | null): void {
    if (finished) return
    finished = true
    if (queued !== undefined) clock.cancel(queued)
    queued = undefined
    if (first !== undefined) onWindow?.(false)
    complete(sample)
  }
  function tick(time: number): void {
    queued = undefined
    if (finished) return
    if (!Number.isFinite(time) || (last !== undefined && time <= last)) { finish(null); return }
    if (first === undefined) {
      first = time
      onWindow?.(true)
    }
    if (last !== undefined) intervals.push(time - last)
    last = time
    if (time - first >= durationMs) {
      const summary = distribution(intervals)
      finish({
        elapsedMs: time - first, frames: intervals.length, medianMs: summary.median, p95Ms: summary.p95,
        maxMs: summary.max, gapsOver50Ms: intervals.filter(gap => gap > 50).length,
      })
      return
    }
    queued = clock.request(tick)
  }
  queued = clock.request(tick)
  return { result, stop: () => finish(null) }
}
