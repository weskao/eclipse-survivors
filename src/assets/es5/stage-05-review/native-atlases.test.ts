import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import manifest from './manifest.json'

type RuntimeAtlas = {
  base: string
  logicalSize: number[]
  nativeCell: number[]
  anchor: number[]
  runtime: { file: string; dimensions: number[]; bytes: number; sha256: string }
  frames: { pose: string; rect: number[]; alphaBounds: number[] }[]
}
const assets: Partial<Record<string, RuntimeAtlas>> = manifest.assets
const roles = ['approach-0', 'approach-1', 'windup', 'attack', 'late-recovery', 'phase']
describe('isolated Stage 05 native battle atlases', () => {
  it.each([
    ['frost-weaver', 'frost-wraith', 166], ['molten-bomber', 'fire-imp', 142],
    ['void-walker', 'phantom', 152], ['ragebreaker', 'berserker', 172],
    ['astral-artillery', 'crystal-sentinel', 198],
  ] as const)('keeps the authored six-pose WebP for %s on the canonical base %s', (id, base, size) => {
    const item = assets[id]
    expect(item).toBeDefined()
    if (!item) return
    const cell = size * 3
    const data = readFileSync(new URL(item.runtime.file, import.meta.url))
    expect(item.base).toBe(base)
    expect(item.logicalSize).toEqual([size, size])
    expect(item.nativeCell).toEqual([cell, cell])
    expect(item.anchor).toEqual([cell / 2, cell])
    expect(data.toString('ascii', 8, 16)).toBe('WEBPVP8X')
    expect(data[20]! & 0x10).toBe(0x10)
    expect([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]).toEqual([cell * 6, cell])
    expect(item.runtime.dimensions).toEqual([cell * 6, cell])
    expect(data.byteLength).toBe(item.runtime.bytes)
    expect(createHash('sha256').update(data).digest('hex')).toBe(item.runtime.sha256)
    expect(item.frames.map(f => f.pose)).toEqual(roles)
    for (const [i, f] of item.frames.entries()) {
      expect(f.rect).toEqual([i * cell, 0, cell, cell])
      const [l,t,r,b] = f.alphaBounds as [number,number,number,number]
      expect(l >= 0 && t >= 0 && l < r && t < b && r < cell && b < cell).toBe(true)
    }
  })
})
