import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const base = join(dirname(fileURLToPath(import.meta.url)), 'phantom-imp-native-living')
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex')
const dims = (bytes: Buffer) => [
  bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1,
]
const roles = ['approach-a', 'approach-b', 'windup', 'attack', 'recover', 'phase']
describe('native Phantom and Fire Imp living candidates', () => {
  for (const [id, draw] of [['phantom', 152], ['fire-imp', 142]] as const) {
    it(`pins ${id} native independently authored pose pixels and unchanged production fallback`, () => {
      const m = JSON.parse(readFileSync(join(base, id + '.json'), 'utf8'))
      const bytes = readFileSync(join(base, m.path))
      expect(m.id).toBe(id)
      expect(m.productionApproved).toBe(false)
      expect(m.registration.resampled).toBe(false)
      expect(m.columns).toBe(3)
      expect(m.authoredPixels).toEqual([1536, 1024])
      expect(m.cell).toBeGreaterThanOrEqual(draw * 3)
      expect(bytes.toString('ascii', 8, 16)).toBe('WEBPVP8X')
      expect(bytes[20]! & 0x12).toBe(0x10)
      expect(dims(bytes)).toEqual([m.columns * m.cell, Math.ceil(m.frames.length / m.columns) * m.cell])
      expect(sha(bytes)).toBe(m.sha256)
      expect(sha(readFileSync(join(base, '../..', id + '-body@3x.webp')))).toBe(m.canonicalSha256)
      expect(m.frames.map((f: { role: string }) => f.role)).toEqual([...roles, 'hit-recoil'])
      for (const archive of [m.sourceArchive, m.recoilArchive]) {
        const source = readFileSync(join(base, archive.file))
        expect(sha(source)).toBe(archive.sha256)
        expect(dims(source)).toEqual([1536, 1024])
      }
      expect(new Set(m.frames.map((f: { alphaSha256: string }) => f.alphaSha256)).size).toBe(m.frames.length)
      for (const f of m.frames) {
        const [x, y, r, b] = f.bounds128
        const [l0, t0, r0, b0] = f.canonicalBounds128
        expect(Math.min(x, y, m.cell - r, m.cell - b)).toBeGreaterThan(3)
        // Density on actual painted anatomy, relative to canonical Battle footprint (not padding).
        expect((r - x) / ((r0 - l0) / 210 * draw)).toBeGreaterThanOrEqual(3)
        expect((b - y) / ((b0 - t0) / 210 * draw)).toBeGreaterThanOrEqual(3)
        expect(Math.abs(b / m.cell - b0 / 210) * draw).toBeLessThanOrEqual(.3)
      }
    })
  }
})
