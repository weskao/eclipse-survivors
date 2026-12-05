import { describe, expect, it } from 'vitest'
import { recordBattleFrames } from './phone-battle-sample'

function clock() {
  let callback: FrameRequestCallback | undefined
  return {
    request(next: FrameRequestCallback) { callback = next; return 1 },
    cancel() { callback = undefined },
    frame(time: number) {
      const next = callback
      callback = undefined
      next?.(time)
    },
    pending: () => !!callback,
  }
}

describe('phone Battle frame sampler', () => {
  it('measures callback intervals and reports the actual elapsed time', async () => {
    const c = clock()
    const recording = recordBattleFrames(100, c)
    for (const time of [1200, 1216, 1232, 1248, 1310]) c.frame(time)
    expect(await recording.result).toMatchObject({
      elapsedMs: 110, frames: 4, medianMs: 16, p95Ms: 62, maxMs: 62, gapsOver50Ms: 1,
    })
    expect(c.pending()).toBe(false)
  })

  it('discards unfinished samples on cancellation and does not keep a callback alive', async () => {
    const c = clock()
    const recording = recordBattleFrames(100, c)
    c.frame(1); c.frame(17)
    recording.stop()
    c.frame(101)
    expect(await recording.result).toBeNull()
    expect(c.pending()).toBe(false)
  })

  it('opens coverage on the first frame and closes on completion or interruption', async () => {
    const c = clock()
    const window: boolean[] = []
    const attempt = recordBattleFrames(100, c, active => window.push(active))
    expect(window).toEqual([])
    c.frame(40); c.frame(56)
    expect(window).toEqual([true])
    c.frame(140)
    expect(window).toEqual([true, false])
    expect(await attempt.result).not.toBeNull()
    const interrupted = recordBattleFrames(100, c, active => window.push(active))
    c.frame(200)
    interrupted.stop()
    expect(window).toEqual([true, false, true, false])
    expect(await interrupted.result).toBeNull()
    const unstarted = recordBattleFrames(100, c, active => window.push(active))
    unstarted.stop()
    expect(window).toHaveLength(4)
  })

  it('rejects invalid duration or clocks rather than reporting fabricated intervals', async () => {
    const c = clock()
    expect(() => recordBattleFrames(0, c)).toThrow(RangeError)
    const attempt = recordBattleFrames(100, c)
    c.frame(40); c.frame(30)
    expect(await attempt.result).toBeNull()
    expect(c.pending()).toBe(false)
  })
})
