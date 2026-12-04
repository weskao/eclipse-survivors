import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { ART_URLS } from '../../../../../game/art'

const candidates = dirname(fileURLToPath(import.meta.url))
const base = join(candidates, 'bat-native-living')
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

describe('Bat living art candidate', () => {
  it('records its independently authored resolution and pins the alpha WebP', () => {
    const manifest = JSON.parse(readFileSync(join(base, 'manifest.json'), 'utf8'))
    const bytes = readFileSync(join(base, manifest.path))
    expect(manifest.id).toBe('bat')
    expect(manifest.pose).toBe('forward-flight')
    expect(manifest.authored.pixels).toEqual([1382, 1138])
    expect(manifest.authored.resized).toBe(false)
    expect(manifest.authored.sourceAlphaSha256).toBe(manifest.alpha.sha256)
    expect(manifest.acceptance).toMatchObject({ identity: 'QA_PENDING', runtimeApplied: true, productionApproved: false, runtimeScope: 'DEV automatic rig review only' })
    expect(bytes.toString('ascii', 0, 4)).toBe('RIFF')
    expect(bytes.toString('ascii', 8, 16)).toBe('WEBPVP8X')
    expect(bytes[20]! & 0x10).toBe(0x10)
    expect(bytes[20]! & 0x02).toBe(0)
    expect([bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1]).toEqual(manifest.authored.pixels)
    expect(bytes.byteLength).toBe(manifest.bytes)
    expect(bytes.byteLength).toBeLessThanOrEqual(768 * 1024)
    expect(hash(bytes)).toBe(manifest.sha256)
    const [left, top, right, bottom] = manifest.alpha.bounds128
    const [w, h] = manifest.authored.pixels
    const [eyeX, eyeY] = manifest.alpha.flightEyePx
    const [displayW, displayH] = manifest.nominalBattlePixels
    expect(left).toBeGreaterThanOrEqual(0); expect(top).toBeGreaterThanOrEqual(0)
    expect(right).toBeLessThanOrEqual(w); expect(bottom).toBeLessThanOrEqual(h)
    expect(right - left).toBeGreaterThanOrEqual(3 * displayW)
    expect(bottom - top).toBeGreaterThanOrEqual(3 * displayH)
    expect([eyeX, eyeY]).toEqual([897, 709])
    expect(manifest.canonical.flightEyePx).toEqual([210, 178])
  })

  it('keeps the established Bat sprite as the production source', () => {
    expect(ART_URLS.bat).toMatch(/\/bat\.webp$/)
    const source = readFileSync(join(candidates, '../../../../bat.webp'))
    const manifest = JSON.parse(readFileSync(join(base, 'manifest.json'), 'utf8'))
    expect(hash(source)).toBe(manifest.canonical.sha256)
  })
})
