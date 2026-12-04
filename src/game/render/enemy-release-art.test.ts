import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BALANCE } from '../config'
import { ENEMY_DEFINITIONS } from '../content/enemies/definitions'
import { ENEMY_RELEASE_ART } from './enemy-motion'

const root = join(process.cwd(), 'src/assets/es2/production/skills/enemy-release')
type Asset = {
  id: string
  width: number
  height: number
  source: string
  sourceSha256: string
  webp: string
  webpSha256: string
  alphaBounds: [number, number, number, number]
  alphaRange: [number, number]
}
const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8')) as { schemaVersion: number; assets: Asset[] }
const sha = (data: Buffer): string => createHash('sha256').update(data).digest('hex')

// Current uncompensated release call-site sizes: named zones or windups
// can be bigger than the sprite itself. The 150px floor covers elite zones.
const eliteSlamSize = 2 * (BALANCE.enemies.ai.slamRadius.elite + BALANCE.enemies.ai.slamContactMargin)
const minimumDisplay: Record<string, readonly [number, number]> = {
  bolt: [68, 68],
  slam: [eliteSlamSize, eliteSlamSize],
  pounce: [128, 128], dive: [128, 128], jab: [128, 128],
}
for (const [id, def] of Object.entries(ENEMY_DEFINITIONS)) {
  const size = Math.max(150, id === 'necromancer' ? 220 : id === 'fire-imp' ? 164
    : id === 'dark-archer' || id === 'frost-wraith' || id === 'plague-carrier' ? 0 : (def.radius + 50) * 2)
  minimumDisplay[id] = id === 'crystal-sentinel' ? [400, 150] : [size, size]
}

describe('canonical enemy release WebP provenance', () => {
  it('pins exactly the authored originals and live WebPs for the 15 releases', () => {
    const expected = Object.keys(minimumDisplay).sort()
    expect(manifest.schemaVersion).toBe(1)
    expect(manifest.assets.map(({ id }) => id).sort()).toEqual(expected)
    expect(Object.keys(ENEMY_RELEASE_ART).sort()).toEqual(expected)
    expect(readdirSync(root).filter(name => name.endsWith('.webp')).sort()).toEqual(expected.map(id => id + '.webp'))
  })

  it.each(manifest.assets)('keeps $id lossless with transparent margins and enough rasterized vector detail', row => {
    expect(row.source).toBe(row.id + '.svg')
    expect(row.webp).toBe(row.id + '.webp')
    const source = readFileSync(join(root, row.source))
    const webp = readFileSync(join(root, row.webp))
    expect(sha(source)).toBe(row.sourceSha256)
    expect(sha(webp)).toBe(row.webpSha256)
    expect(webp.toString('ascii', 0, 4)).toBe('RIFF')
    expect(webp.toString('ascii', 8, 16)).toBe('WEBPVP8L')
    expect(webp[20]).toBe(0x2f)
    const dimensions = webp.readUInt32LE(21)
    expect((dimensions & 0x3fff) + 1).toBe(row.width)
    expect(((dimensions >>> 14) & 0x3fff) + 1).toBe(row.height)
    expect((dimensions >>> 28) & 1).toBe(1)
    const [width, height] = minimumDisplay[row.id]!
    expect(row.width).toBeGreaterThanOrEqual(width * 3)
    expect(row.height).toBeGreaterThanOrEqual(height * 3)
    const [left, top, right, bottom] = row.alphaBounds
    expect(left).toBeGreaterThanOrEqual(0)
    expect(top).toBeGreaterThan(0)
    expect(right).toBeGreaterThan(left)
    expect(right).toBeLessThanOrEqual(row.width)
    expect(bottom).toBeGreaterThan(top)
    expect(bottom).toBeLessThan(row.height)
    expect(row.alphaRange[0]).toBe(0)
    expect(row.alphaRange[1]).toBeGreaterThan(200)
  })
})
