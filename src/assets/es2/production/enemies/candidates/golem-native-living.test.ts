import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { ART_URLS } from '../../../../../game/art'

const candidates = dirname(fileURLToPath(import.meta.url))
const base = join(candidates, 'golem-native-living')
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

describe('Golem living art candidate', () => {
  it('records its independently authored resolution and pins the alpha WebP', () => {
    const manifest = JSON.parse(readFileSync(join(base, 'manifest.json'), 'utf8'))
    const bytes = readFileSync(join(base, manifest.path))
    expect(manifest.id).toBe('golem')
    expect(manifest.pose).toBe('forward-idle')
    expect(manifest.authored.pixels).toEqual([1278, 1230])
    expect(manifest.authored.resized).toBe(false)
    expect(manifest.authored.sourceAlphaSha256).toBe(manifest.alpha.sha256)
    expect(manifest.acceptance).toMatchObject({ identity: 'QA_PENDING', runtimeApplied: true, productionApproved: false, runtimeScope: 'DEV es4HeroRigQa=1 living mesh only' })
    expect(bytes.toString('ascii', 0, 4)).toBe('RIFF')
    expect(bytes.toString('ascii', 8, 16)).toBe('WEBPVP8X')
    expect(bytes[20]! & 0x10).toBe(0x10)
    expect(bytes[20]! & 0x02).toBe(0)
    expect([bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1]).toEqual(manifest.authored.pixels)
    expect(bytes.byteLength).toBe(manifest.bytes)
    expect(bytes.byteLength).toBeLessThanOrEqual(640 * 1024)
    expect(hash(bytes)).toBe(manifest.sha256)
    const [left, top, right, bottom] = manifest.alpha.bounds128
    const [w, h] = manifest.authored.pixels
    const [groundX, groundY] = manifest.alpha.frontFootContactPx
    const [displayW, displayH] = manifest.nominalBattlePixels
    expect(Math.min(left, top, w - right, h - bottom)).toBeGreaterThanOrEqual(15)
    expect(right - left).toBeGreaterThanOrEqual(3 * displayW)
    expect(bottom - top).toBeGreaterThanOrEqual(3 * displayH)
    expect(groundX).toBeLessThan(w / 2)
    expect(groundY).toBe(bottom - 1)
  })

  it('keeps the established Golem sprite as the production source', () => {
    expect(ART_URLS.golem).toMatch(/\/golem\.webp$/)
    const source = readFileSync(join(candidates, '../../../../golem.webp'))
    const manifest = JSON.parse(readFileSync(join(base, 'manifest.json'), 'utf8'))
    expect(hash(source)).toBe(manifest.canonical.sha256)
  })
})
