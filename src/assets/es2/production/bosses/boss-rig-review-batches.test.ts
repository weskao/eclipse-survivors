import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

type RigPart = {
  id: string
  file: string
  sourcePixels: [number, number]
  alphaBounds: [number, number, number, number]
  sourceSolidEdgeContact: boolean
  pngSHA256: string
  webpSHA256: string
  bytes: number
  native3x: string
  pivot: unknown
}

const root = join(dirname(fileURLToPath(import.meta.url)), 'candidates', 'rigs')
const cases = [
  [68, 'frost-sovereign', 1],
  [69, 'frost-sovereign', 3],
  [70, 'eclipse-seraph', 1],
  [70, 'eclipse-seraph', 3],
] as const
const armIds = ['fore-left', 'fore-right', 'upper-left', 'upper-right']

describe('native-resolution boss arm review batches', () => {
  it.each(cases)('checks Batch %s %s phase %s without promoting the candidates', (batch, boss, phase) => {
    const dir = join(root, 'batch-' + batch, boss, 'phase-' + phase)
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as {
      batch: number; boss: string; phase: number; rigId: string; status: string
      runtimeApplied: boolean; native3x: string; parts: RigPart[]
    }
    expect(manifest).toMatchObject({
      batch, boss, phase, rigId: boss + '/phase-' + phase,
      status: 'QA_PENDING', runtimeApplied: false, native3x: 'UNVERIFIED',
    })
    expect(manifest.parts.map(part => part.id).sort()).toEqual(armIds)
    expect(readdirSync(dir).sort()).toEqual(['manifest.json', ...armIds.map(id => id + '.webp')].sort())
    for (const part of manifest.parts) {
      expect(part.file).toBe(part.id + '.webp')
      const data = readFileSync(join(dir, part.file))
      expect(data.subarray(0, 4).toString()).toBe('RIFF')
      expect(data.readUInt32LE(4) + 8).toBe(data.length)
      expect(data.subarray(8, 16).toString()).toBe('WEBPVP8X')
      expect(data[20]! & 0x10).toBe(0x10)
      const width = data.readUIntLE(24, 3) + 1
      const height = data.readUIntLE(27, 3) + 1
      expect(part.sourcePixels).toEqual([width, height])
      expect(part.alphaBounds).toEqual([12, 12, width - 12, height - 12])
      expect(part.bytes).toBe(data.length)
      expect(part.webpSHA256).toBe(createHash('sha256').update(data).digest('hex'))
      expect(part.pngSHA256).toMatch(/^[a-f0-9]{64}$/)
      expect(part.sourceSolidEdgeContact).toBe(false)
      expect(part.native3x).toBe('UNVERIFIED')
      expect(part.pivot).toBeNull()
    }
    expect(new Set(manifest.parts.map(part => part.webpSHA256)).size).toBe(armIds.length)
  })
})

describe('Batch 71 phase-two rear cloth density candidates', () => {
  it.each([
    ['abyss-monarch', 'cloak-back'],
    ['frost-sovereign', 'cloak-back'],
    ['eclipse-seraph', 'robe-back'],
  ])('%s passes only the preliminary source height screen', (boss, id) => {
    const dir = join(root, 'batch-71', boss, 'phase-2')
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as {
      parts: (RigPart & { preliminaryDensity: {
        sourceAlphaHeight: number; nominalPrototypeHeightPx: number;
        minimumThreeTimesHeightPx: number; status: string
      } })[]
    }
    expect(manifest).toMatchObject({
      batch: 71, boss, phase: 2, rigId: boss + '/phase-2',
      status: 'QA_PENDING', runtimeApplied: false, native3x: 'UNVERIFIED',
    })
    expect(manifest.parts).toHaveLength(1)
    const part = manifest.parts[0]!
    const file = id + '.webp'
    expect(part.id).toBe(id)
    expect(part.file).toBe(file)
    expect(readdirSync(dir).sort()).toEqual([file, 'manifest.json'].sort())
    const data = readFileSync(join(dir, file))
    expect(data.subarray(0, 4).toString()).toBe('RIFF')
    expect(data.readUInt32LE(4) + 8).toBe(data.length)
    expect(data.subarray(8, 16).toString()).toBe('WEBPVP8X')
    expect(data[20]! & 0x10).toBe(0x10)
    const width = data.readUIntLE(24, 3) + 1
    const height = data.readUIntLE(27, 3) + 1
    expect(part.sourcePixels).toEqual([width, height])
    expect(part.alphaBounds).toEqual([12, 12, width - 12, height - 12])
    expect(part.bytes).toBe(data.length)
    expect(part.webpSHA256).toBe(createHash('sha256').update(data).digest('hex'))
    expect(part.pivot).toBeNull()
    expect(part.preliminaryDensity).toMatchObject({
      sourceAlphaHeight: height - 24,
      minimumThreeTimesHeightPx: 703,
      status: 'HEIGHT_SCREEN_ONLY',
    })
    expect(part.preliminaryDensity.nominalPrototypeHeightPx).toBeCloseTo(255 * 1.12 * .82)
    expect(part.preliminaryDensity.sourceAlphaHeight).toBeGreaterThanOrEqual(703)
  })
})
