import { describe, expect, it } from 'vitest'
import { MAX_BATTLE_FRAME_STEP } from '../constants'
import { NATIVE_BASIC_PREP_SECONDS, NATIVE_BASIC_STRIKE_SECONDS, nativeBasicPrepFrame, nativeBasicStrikeFrame, nativeBasicTiming } from './native-basic-clock'

describe('a fully drawn basic timeline', () => {
  it('can show four prep cels and eight strike cels at every capped-tick alignment', () => {
    for (let n = 0; n < 100; n++) {
      const pre = new Set<number | undefined>(), post = new Set<number | undefined>()
      for (let r = NATIVE_BASIC_PREP_SECONDS - n * MAX_BATTLE_FRAME_STEP / 100; r > 0; r -= MAX_BATTLE_FRAME_STEP)
        pre.add(nativeBasicPrepFrame(r))
      for (let r = NATIVE_BASIC_STRIKE_SECONDS; r > 0; r -= MAX_BATTLE_FRAME_STEP)
        post.add(nativeBasicStrikeFrame(r))
      expect([...pre, ...post]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    }
  })

  it('fits Ranger prep and recovery into the unchanged fast cooldown, with release at cel 4', () => {
    const timing = nativeBasicTiming(.36)
    expect(timing.prepSeconds + timing.strikeSeconds).toBeCloseTo(.36)
    expect(timing.prepSeconds).toBeLessThan(NATIVE_BASIC_PREP_SECONDS)
    expect(timing.strikeSeconds).toBeLessThan(NATIVE_BASIC_STRIKE_SECONDS)
    for (let offset = 0; offset < 12; offset++) {
      const pre = new Set<number | undefined>(), post = new Set<number | undefined>()
      for (let r = timing.prepSeconds - offset * .001; r > 0; r -= 1 / 60)
        pre.add(nativeBasicPrepFrame(r, timing.prepSeconds))
      for (let r = NATIVE_BASIC_STRIKE_SECONDS; r > 0; r -= 1 / 60)
        post.add(nativeBasicStrikeFrame(r, timing.strikeSeconds))
      expect([...pre, ...post]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    }
    expect(nativeBasicStrikeFrame(.29, timing.strikeSeconds)).toBe(4)
    expect(nativeBasicStrikeFrame(.044, timing.strikeSeconds)).toBe(11)
    expect(nativeBasicTiming(.57)).toEqual({ prepSeconds: NATIVE_BASIC_PREP_SECONDS, strikeSeconds: NATIVE_BASIC_STRIKE_SECONDS })
  })

  it('never paints a sheet frame outside the live clocks', () => {
    for (const sample of [NaN, -Infinity, Infinity, 0, -.01, 1]) {
      expect(nativeBasicPrepFrame(sample)).toBeUndefined()
      expect(nativeBasicStrikeFrame(sample)).toBeUndefined()
    }
    expect(nativeBasicPrepFrame(.001)).toBe(3)
    expect(nativeBasicStrikeFrame(.29)).toBe(4)
    expect(nativeBasicStrikeFrame(.001)).toBe(11)
  })
})
