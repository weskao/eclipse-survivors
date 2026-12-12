// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import manifest from '../../assets/es5/boss-native/abyssal-demon-lord/manifest.json'
import { LEGACY_BOSS_POSES, nativeLegacyBossRect } from './legacy-boss-motion'

const sha = (buffer: Buffer) => createHash('sha256').update(buffer).digest('hex')
const base = new URL('../../assets/es5/boss-native/abyssal-demon-lord/', import.meta.url)
function readLosslessSize(bytes: Buffer) {
  expect(bytes.toString('ascii', 0, 4)).toBe('RIFF')
  expect(bytes.toString('ascii', 8, 12)).toBe('WEBP')
  for (let p = 12; p + 8 < bytes.length;) {
    const length = bytes.readUInt32LE(p + 4)
    if (bytes.toString('ascii', p, p + 4) === 'VP8L') {
      expect(bytes[p + 8]).toBe(0x2f)
      const data = bytes.readUInt32LE(p + 9)
      return [1 + (data & 16383), 1 + ((data >>> 14) & 16383), (data >>> 28) & 1]
    }
    p += 8 + length + (length & 1)
  }
  throw new Error('Expected lossless VP8L with alpha')
}

describe('legacy Abyssal Demon Lord original 3× asset set', () => {
  it('keeps the canonical reference and separate authored sources, not an upscale of the legacy file', () => {
    expect(manifest.canonicalSha256).toBe(sha(readFileSync(new URL('../../assets/boss.webp', import.meta.url))))
    expect(Object.keys(manifest.frames)).toEqual(LEGACY_BOSS_POSES)
    expect(new Set(Object.values(manifest.frames).map(row => row.sourceSha256)).size).toBe(LEGACY_BOSS_POSES.length)
    expect(new Set(Object.values(manifest.frames).map(row => row.sha256)).size).toBe(LEGACY_BOSS_POSES.length)
  })

  it.each(LEGACY_BOSS_POSES)('%s pins actual alpha bounds, exact native pixels and a valid anchor', pose => {
    const row = manifest.frames[pose]
    const [w, h] = row.size as [number, number]
    const [l, t, r, b] = row.crop
    expect([r!-l!, b!-t!]).toEqual([w,h])
    expect(r!).toBeLessThanOrEqual(row.sourceSize[0]!)
    expect(b!).toBeLessThanOrEqual(row.sourceSize[1]!)
    const bytes = readFileSync(new URL(row.file, base))
    expect(bytes.length).toBe(row.bytes)
    expect(sha(bytes)).toBe(row.sha256)
    expect(readLosslessSize(bytes)).toEqual([w,h,1])
    const [left,top,right,bottom] = row.alphaBounds
    expect(right! - left!).toBeGreaterThanOrEqual(765)
    expect(bottom! - top!).toBeGreaterThanOrEqual(pose === 'defeat' ? 550 : pose === 'fall' ? 670 : 798)
    expect(row.groundAnchor[0]).toBeGreaterThan(left!)
    expect(row.groundAnchor[0]).toBeLessThan(right!)
    expect(row.groundAnchor[1]).toBeGreaterThan(top!)
    expect(row.groundAnchor[1]).toBeLessThanOrEqual(bottom!)
    const rect = nativeLegacyBossRect(w,h,255,266,pose,row.groundAnchor)
    expect(w / rect.width).toBeGreaterThanOrEqual(3)
    expect(h / rect.height).toBeGreaterThanOrEqual(3)
    expect(rect.y + row.groundAnchor[1]! / h * rect.height).toBeCloseTo(4, 7)
  })

  it('bounds compressed sources and preferred 3.1× resident textures for this fallback encounter', () => {
    const totals = LEGACY_BOSS_POSES.reduce((size, pose) => {
      const row = manifest.frames[pose]
      const [w,h] = row.size as [number,number]
      const rect = nativeLegacyBossRect(w,h,255,266,pose,row.groundAnchor)
      return { sources: size.sources + row.bytes, decoded: size.decoded + Math.ceil(rect.width * 3.1) * Math.ceil(rect.height * 3.1) * 4 }
    }, { sources: 0, decoded: 0 })
    expect(totals.sources).toBeLessThan(22 * 1024 * 1024)
    expect(totals.decoded).toBeLessThan(31 * 1024 * 1024)
  })
})
