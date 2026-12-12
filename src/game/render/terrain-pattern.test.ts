import { describe, expect, it, vi } from 'vitest'
import { createFakeCtx } from './fakes'
import { paintGroundTiles } from './terrain-pattern'

function tile(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  return canvas
}

describe('ground atlas repeat cache', () => {
  it('retains only the active texture and preserves camera phase and source density', () => {
    const { ctx } = createFakeCtx()
    const matrices: DOMMatrix2DInit[] = []
    const pattern = { setTransform: (matrix: DOMMatrix2DInit) => matrices.push({ ...matrix }) } as CanvasPattern
    const createPattern = vi.fn(() => pattern)
    ctx.createPattern = createPattern
    const a = tile(768, 768), b = tile(384, 384)
    paintGroundTiles(ctx, a, 900, 650, -20.5, 385.25)
    paintGroundTiles(ctx, a, 1100, 650, 363.5, 1.25) // equivalent phase, different viewport
    paintGroundTiles(ctx, a, 1100, 650, 361, 1.25)
    paintGroundTiles(ctx, b, 1100, 650, 361, 1.25)
    paintGroundTiles(ctx, a, 1100, 650, 361, 1.25) // old entry was replaced
    expect(createPattern.mock.calls).toEqual([[a, 'repeat'], [b, 'repeat'], [a, 'repeat']])
    expect(matrices).toEqual([
      { a: .5, d: .5, e: 363.5, f: 1.25 },
      { a: .5, d: .5, e: 361, f: 1.25 },
      { a: 1, d: 1, e: 361, f: 1.25 },
      { a: .5, d: .5, e: 361, f: 1.25 },
    ])
  })

  it('falls back to visible source tiles and never retries the same unavailable pattern per frame', () => {
    const { ctx } = createFakeCtx()
    const source = tile(384, 384)
    ctx.createPattern = vi.fn(() => null)
    const draw = vi.spyOn(ctx, 'drawImage')
    paintGroundTiles(ctx, source, 768, 384, 0, 0)
    expect(draw.mock.calls).toEqual([[source, 0, 0, 384, 384], [source, 384, 0, 384, 384]])
    draw.mockClear()
    paintGroundTiles(ctx, source, 384, 384, -12, 0)
    expect(ctx.createPattern).toHaveBeenCalledTimes(1)
    expect(draw.mock.calls).toEqual([[source, -12, 0, 384, 384], [source, 372, 0, 384, 384]])
  })
  it('keeps the tiled fallback available after a rejected pattern transform', () => {
    const { ctx } = createFakeCtx()
    const tileA = tile(384, 384)
    const transform = vi.fn(() => { throw new TypeError('pattern transform rejected') })
    ctx.createPattern = vi.fn(() => ({ setTransform: transform }) as unknown as CanvasPattern)
    const draw = vi.spyOn(ctx, 'drawImage')
    paintGroundTiles(ctx, tileA, 384, 384, 0, 0)
    paintGroundTiles(ctx, tileA, 384, 384, 0, 0)
    expect(transform).toHaveBeenCalledTimes(1)
    expect(draw.mock.calls).toEqual([[tileA, 0, 0, 384, 384], [tileA, 0, 0, 384, 384]])
  })

})
