import type { Ctx2D } from './ctx'

const TILE_SIZE = 384
type GroundTile = HTMLCanvasElement | HTMLImageElement
type GroundPattern = {
  tile: GroundTile
  width: number
  height: number
  pattern: CanvasPattern | null
  matrix: Required<Pick<DOMMatrix2DInit, 'a' | 'd' | 'e' | 'f'>>
}

// One active native pattern per drawing context, not a new bitmap per scene or DPR.
const groundPatterns = new WeakMap<Ctx2D, GroundPattern>()

export function paintGroundTiles(ctx: Ctx2D, tile: GroundTile, w: number, h: number, ox: number, oy: number): void {
  const px = ((ox % TILE_SIZE) + TILE_SIZE) % TILE_SIZE
  const py = ((oy % TILE_SIZE) + TILE_SIZE) % TILE_SIZE
  const width = 'naturalWidth' in tile ? tile.naturalWidth : tile.width
  const height = 'naturalHeight' in tile ? tile.naturalHeight : tile.height
  if (ctx.createPattern && width > 0 && height > 0) {
    let entry = groundPatterns.get(ctx)
    if (!entry || entry.tile !== tile || entry.width !== width || entry.height !== height) {
      const pattern = ctx.createPattern(tile, 'repeat')
      entry = { tile, width, height, pattern: typeof pattern?.setTransform === 'function' ? pattern : null,
        matrix: { a: TILE_SIZE / width, d: TILE_SIZE / height, e: NaN, f: NaN } }
      groundPatterns.set(ctx, entry)
    }
    const { matrix } = entry
    if (entry.pattern && (px !== matrix.e || py !== matrix.f)) {
      matrix.e = px; matrix.f = py
      try { entry.pattern.setTransform(matrix) }
      catch { entry.pattern = null } // Fall back once if this context rejects pattern transforms.
    }
    if (entry.pattern) {
      ctx.save()
      ctx.fillStyle = entry.pattern
      ctx.fillRect(0, 0, w, h)
      ctx.restore()
      return
    }
  }
  // The same texture/phase remain available if a context cannot use repeat transforms.
  for (let x = px > 0 ? px - TILE_SIZE : 0; x < w; x += TILE_SIZE) {
    for (let y = py > 0 ? py - TILE_SIZE : 0; y < h; y += TILE_SIZE) ctx.drawImage(tile, x, y, TILE_SIZE, TILE_SIZE)
  }
}
