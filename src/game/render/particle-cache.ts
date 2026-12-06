import type { MakeCanvas } from './sprites'

/** Reuse detailed 3x particle glows instead of doing a blurred Canvas fill per hit. */
export interface ParticleSpriteCache {
  makeCanvas: MakeCanvas
  sprites: Map<string, HTMLCanvasElement | null>
}

export function createParticleSpriteCache(makeCanvas: MakeCanvas): ParticleSpriteCache {
  return { makeCanvas, sprites: new Map() }
}

export function particleSprite(cache: ParticleSpriteCache, color: string, radius: number): HTMLCanvasElement | null {
  // Quantize only cosmetic pixels, never gameplay hit radius. Fixed dimensions
  // allow the same low-cost drawImage path regardless of individual spark size.
  const r = Math.max(1, Math.min(15, Math.round(radius * 2) / 2))
  const key = color + ':' + r
  const cached = cache.sprites.get(key)
  if (cached !== undefined) {
    cache.sprites.delete(key)
    cache.sprites.set(key, cached)
    return cached
  }
  // Retain warm sprites rather than clearing the whole cache at capacity.
  if (cache.sprites.size >= 64) {
    const oldest = cache.sprites.keys().next()
    if (!oldest.done) cache.sprites.delete(oldest.value)
  }
  const canvas = cache.makeCanvas(120, 120)
  const paint = canvas.getContext('2d')
  if (!paint) { cache.sprites.set(key, null); return null }
  paint.scale(3, 3)
  paint.shadowColor = color
  paint.shadowBlur = 21 // Seven CSS px after 3x rasterization.
  paint.fillStyle = color
  paint.beginPath()
  paint.arc(20, 20, r, 0, Math.PI * 2)
  paint.fill()
  cache.sprites.set(key, canvas)
  return canvas
}
