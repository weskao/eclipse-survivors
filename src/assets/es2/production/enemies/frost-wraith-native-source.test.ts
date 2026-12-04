import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { ENEMY_DEFINITIONS } from '../../../../game/content/enemies/definitions'
import manifest from './manifest.json'

const root = dirname(fileURLToPath(import.meta.url))
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

describe('Frost Wraith authored native 3x world art', () => {
  it('retains six authored 228px fallback cells from the original 76px design', () => {
    const entry = manifest.assets.find(a => a.id === 'frost-wraith')
    expect(entry).toMatchObject({
      path: 'frost-wraith-body@3x.webp',
      width: 1368, height: 228, frameWidth: 228, frameHeight: 228,
      frames: 6, columns: 6, rows: 1,
      native3x: true, alpha: true, status: 'approved',
      sourceMaster: 'masters/frost-wraith-6poses-3x2-master-1536x1024.png',
      sourceMasterWidth: 1536, sourceMasterHeight: 1024,
      sourceMasterFrameWidth: 512, sourceMasterFrameHeight: 512,
      sourceMasterSha256: '74892271c0edb463e33300e4b589048386ee278ad96b92ef3242c7d1e79dc67c',
    })
    expect(entry!.frameWidth).toBeGreaterThanOrEqual(
      Math.max(70, ENEMY_DEFINITIONS['frost-wraith'].radius * 4) * 3
    )
    const body = readFileSync(join(root, entry!.path))
    expect(body.length).toBeLessThanOrEqual(entry!.maxBytes)
    expect(body.toString('ascii', 0, 4)).toBe('RIFF')
    expect(body.toString('ascii', 8, 12)).toBe('WEBP')
    expect(body.readUInt32LE(4) + 8).toBe(body.length)
    expect(hash(body)).toBe(entry!.sha256)
  })

  it('retains independently authored 1536x1024 source and SHA-256 proof', () => {
    const source = readFileSync(join(root, 'masters/frost-wraith-6poses-3x2-master-1536x1024.png'))
    expect(source.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    expect(source.readUInt32BE(16)).toBe(1536)
    expect(source.readUInt32BE(20)).toBe(1024)
    expect(hash(source)).toBe('74892271c0edb463e33300e4b589048386ee278ad96b92ef3242c7d1e79dc67c')
  })

  it('keeps the losslessly verified runtime master as a 1536×1024 VP8L WebP', () => {
    const webp = readFileSync(join(root, 'masters/frost-wraith-6poses-3x2-master-1536x1024.webp'))
    expect(webp.toString('ascii', 0, 4)).toBe('RIFF')
    expect(webp.readUInt32LE(4) + 8).toBe(webp.length)
    expect(webp.toString('ascii', 8, 16)).toBe('WEBPVP8L')
    expect(webp[20]).toBe(0x2f)
    const dimensions = webp.readUInt32LE(21)
    expect([(dimensions & 0x3fff) + 1, ((dimensions >>> 14) & 0x3fff) + 1]).toEqual([1536, 1024])
    expect((dimensions >>> 28) & 1).toBe(1) // alpha
    // This exact file was decoded and compared byte-for-byte to the original PNG.
    expect(hash(webp)).toBe('d3ba4334303f064322987b6193bf04abdae3e6055d640cab92a92ddd656006ac')
  })
})
