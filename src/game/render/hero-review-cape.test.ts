import { describe, expect, it, vi } from 'vitest'
import { drawHeroReviewCape, HERO_REVIEW_CAPE_BAND_COUNT, isHeroReviewCape, rangerCapeCollarFit, sampleHeroReviewCape } from './hero-review-cape'

describe('layered running capes', () => {
  it('rests at the shoulder, trails travel, and ranges over distinct hem phases in all directions', () => {
    for (let dir = 0; dir < 8; dir++) {
      const samples = Array.from({ length: 36 }, (_, i) => sampleHeroReviewCape('ranger', dir, i / 36, 1))
      const x = samples.map(v => v[0])
      const y = samples.map(v => v[1])
      expect(Math.max(...x) - Math.min(...x)).toBeGreaterThan(10)
      expect(Math.max(...y) - Math.min(...y)).toBeGreaterThan(4)
      for (const phase of [0, .19, .64, 1]) {
        const [shoulderX, shoulderY] = sampleHeroReviewCape('ranger', dir, phase, .18)
        expect(shoulderX).toBeCloseTo(0, 8)
        expect(shoulderY).toBeCloseTo(0, 8)
        const hem = sampleHeroReviewCape('ranger', dir, phase, 1)
        const section = sampleHeroReviewCape('ranger', dir, phase, .65)
        const opposite = sampleHeroReviewCape('ranger', dir, phase + 1, 1)
        expect(hem[0]).toBeCloseTo(opposite[0], 10)
        expect(hem[1]).toBeCloseTo(opposite[1], 10)
        expect(Math.abs(hem[0] - section[0]) + Math.abs(hem[1] - section[1])).toBeGreaterThan(.2)
      }
    }
    const avg = (dir: number, axis: 0 | 1) => Array.from({ length: 24 }, (_, i) =>
      sampleHeroReviewCape('ranger', dir, i / 24, 1)[axis]).reduce((a, b) => a + b, 0) / 24
    expect(avg(0, 0)).toBeLessThan(-8) // eastern sprint trails to the west
    expect(avg(4, 0)).toBeGreaterThan(8)
    expect(avg(6, 1)).toBeGreaterThan(avg(2, 1) + 9) // rear view trails toward the camera
  })

  it('retains signed wind load across a turn and loses bias briefly on reversal', () => {
    const p = .46
    const old = sampleHeroReviewCape('ranger', 4, p, 1, [1, 0])
    const eased = sampleHeroReviewCape('ranger', 4, p, 1, [0, 0])
    const newLoad = sampleHeroReviewCape('ranger', 4, p, 1)
    expect(old).toEqual(sampleHeroReviewCape('ranger', 0, p, 1))
    expect(old[0]).toBeLessThan(eased[0])
    expect(eased[0]).toBeLessThan(newLoad[0])
  })

  it('only admits shoulder cape tiles and gives light and heavy fabrics distinct damping', () => {
    const heroes = ['knight', 'ranger', 'wizard', 'shadowblade', 'crimson-paladin'] as const
    for (const hero of heroes) {
      expect(isHeroReviewCape(hero, 'cape')).toBe(true)
      expect(isHeroReviewCape(hero, 'torso')).toBe(false)
      expect(isHeroReviewCape(hero, 'shared-skirt')).toBe(false)
      expect(isHeroReviewCape(hero, undefined)).toBe(false)
      for (let dir = 0; dir < 8; dir++) {
        const x = Array.from({ length: 18 }, (_, i) => sampleHeroReviewCape(hero, dir, i / 18, 1)[0])
        expect(Math.max(...x) - Math.min(...x)).toBeGreaterThan(7)
      }
    }
    expect(isHeroReviewCape('spirit-summoner', 'cape')).toBe(false)
    expect(sampleHeroReviewCape('spirit-summoner', 2, .6, 1)).toEqual([0, 0])
    expect(sampleHeroReviewCape('knight', 2, .6, 1)).not.toEqual(sampleHeroReviewCape('ranger', 2, .6, 1))
  })

  it('drops only the flagged left-facing Ranger outer edge even when still', () => {
    const rect = [10, 5, 140, 180] as const
    const dest = [-42, -12, 145, 180] as const
    const image = {} as HTMLImageElement
    for (const direction of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const ctx = { save: vi.fn(), restore: vi.fn(), transform: vi.fn(), drawImage: vi.fn() }
      const adjusted = [3, 4, 5].includes(direction)
      expect(drawHeroReviewCape(ctx, image, rect, dest, 'ranger', direction, 0, 0, [.24, .24])).toBe(adjusted)
      if (!adjusted) continue
      const fit = rangerCapeCollarFit('ranger', direction)!
      expect(fit[1] * 50).toBeGreaterThanOrEqual(12) // 50 px of free cape drops, not the pinned clasp.
      expect(ctx.transform).toHaveBeenCalledWith(fit[0], fit[1], 0, 1, 0, 0)
      expect(ctx.drawImage).toHaveBeenCalledExactlyOnceWith(image, ...rect, ...dest)
      expect(ctx.restore).toHaveBeenCalledOnce()
    }
    expect(rangerCapeCollarFit('knight', 4)).toBeUndefined()
  })

  it('covers the crop once and joins each neighboring warp boundary without folding', () => {
    const origin = [30, 4, 355, 403] as const
    const destination = [-195, -12, 300, 317] as const
    const scale = [.232, .262] as const
    const img = {} as HTMLImageElement
    for (let dir = 0; dir < 8; dir++) for (const phase of [0, .12, .26, .48, .71, .91]) {
      const transform = vi.fn<CanvasRenderingContext2D['transform']>()
      const drawImage = vi.fn<(image: CanvasImageSource, sx: number, sy: number, sw: number, sh: number,
        dx: number, dy: number, dw: number, dh: number) => void>()
      const ctx = { save: vi.fn(), restore: vi.fn(), transform,
        drawImage: (source: CanvasImageSource, ...args: number[]) => {
          if (args.length !== 8) throw new Error('cape must draw a source rectangle')
          drawImage(source, args[0]!, args[1]!, args[2]!, args[3]!, args[4]!, args[5]!, args[6]!, args[7]!)
        } }
      expect(drawHeroReviewCape(ctx, img, origin, destination, 'ranger', dir, phase, 1, scale)).toBe(true)
      const fit = rangerCapeCollarFit('ranger', dir)
      const prefix = fit ? 1 : 0
      expect(ctx.save).toHaveBeenCalledTimes(HERO_REVIEW_CAPE_BAND_COUNT + prefix)
      expect(ctx.restore).toHaveBeenCalledTimes(HERO_REVIEW_CAPE_BAND_COUNT + prefix)
      if (fit) expect(transform.mock.calls[0]).toEqual([fit[0], fit[1] * scale[0] / scale[1], 0, 1, 0, 0])
      expect(drawImage).toHaveBeenCalledTimes(HERO_REVIEW_CAPE_BAND_COUNT)
      let sourceEnd = origin[1]
      let worldEndX = destination[0]
      let worldEndY = destination[1]
      for (let i = 0; i < HERO_REVIEW_CAPE_BAND_COUNT; i++) {
        const [, srcX, srcY, width, height, dx, dy, drawWidth, drawHeight] = drawImage.mock.calls[i]!
        const [, , skew, yScale, wx, wy] = transform.mock.calls[i + prefix]!
        expect(srcX).toBe(origin[0])
        expect(srcY).toBe(sourceEnd)
        expect(width).toBe(origin[2])
        expect(dx).toBe(0)
        expect(dy).toBe(0)
        expect(drawWidth).toBe(destination[2])
        expect(yScale).toBeGreaterThan(.68)
        expect(yScale).toBeLessThan(1.32)
        expect(wx).toBeCloseTo(worldEndX, 8)
        expect(wy).toBeCloseTo(worldEndY, 8)
        sourceEnd += height
        worldEndX = wx + skew * drawHeight
        worldEndY = wy + yScale * drawHeight
      }
      expect(sourceEnd).toBe(origin[1] + origin[3])
      const hem = sampleHeroReviewCape('ranger', dir, phase, 1)
      expect(worldEndX).toBeCloseTo(destination[0] + hem[0] / scale[0], 8)
      expect(worldEndY).toBeCloseTo(destination[1] + destination[3] + hem[1] / scale[1], 8)
    }
  })
})
