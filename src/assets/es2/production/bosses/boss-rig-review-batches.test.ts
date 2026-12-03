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

function verifiedCandidateHeight(dir: string, part: RigPart): number {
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
  return height - 24
}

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
    for (const part of manifest.parts) verifiedCandidateHeight(dir, part)
    expect(new Set(manifest.parts.map(part => part.webpSHA256)).size).toBe(armIds.length)
  })
})

const densityCases = [
  [71, 'abyss-monarch', 2, [['cloak-back', .82]]],
  [71, 'frost-sovereign', 2, [['cloak-back', .82]]],
  [71, 'eclipse-seraph', 2, [['robe-back', .82]]],
  [72, 'abyss-monarch', 2, [['torso', .69]]],
  [72, 'frost-sovereign', 2, [['torso', .69], ['staff', .77]]],
  [72, 'eclipse-seraph', 2, [['torso', .69]]],
  [73, 'eclipse-seraph', 1, [['robe-back', .82]]],
  [73, 'eclipse-seraph', 3, [['robe-back', .82]]],
  [74, 'infernal-titan', 1, [['waist', .30]]],
  [74, 'infernal-titan', 3, [['waist', .40]]],
  [75, 'abyss-monarch', 1, [['cloak-back', .82]]],
  [75, 'abyss-monarch', 3, [['cloak-back', .82], ['torso', .69]]],
  [76, 'frost-sovereign', 1, [['cloak-back', .82]]],
  [76, 'frost-sovereign', 3, [['cloak-back', .82]]],
  [77, 'frost-sovereign', 1, [['head', .35], ['shin-foot-left', .21], ['shin-foot-right', .21]]],
  [77, 'frost-sovereign', 3, [['head', .35], ['shin-foot-left', .21], ['shin-foot-right', .21]]],
  [78, 'abyss-monarch', 3, [['crescent-left', .49], ['crescent-right', .49]]],
  [79, 'abyss-monarch', 2, [['robe-left', .55], ['robe-right', .55]]],
] as const

describe('boss original-resolution part density screens', () => {
  it.each(densityCases)('marks Batch %s %s phase %s as preliminary only', (batch, boss, phase, expected) => {
    const dir = join(root, 'batch-' + batch, boss, 'phase-' + phase)
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as {
      parts: (RigPart & { preliminaryDensity: {
        sourceAlphaHeight: number; nominalPrototypeHeightPx: number;
        minimumThreeTimesHeightPx: number; status: string
      } })[]
    }
    expect(manifest).toMatchObject({
      batch, boss, phase, rigId: boss + '/phase-' + phase,
      status: 'QA_PENDING', runtimeApplied: false, native3x: 'UNVERIFIED',
    })
    expect(manifest.parts).toHaveLength(expected.length)
    expect(readdirSync(dir).sort()).toEqual(['manifest.json', ...expected.map(([id]) => id + '.webp')].sort())
    for (const [id, factor] of expected) {
      const part = manifest.parts.find(candidate => candidate.id === id)
      expect(part).toBeDefined()
      if (!part) throw new Error('Missing ' + id)
      const alphaHeight = verifiedCandidateHeight(dir, part)
      const nominalHeight = 255 * ({ 1: 1, 2: 1.12, 3: 1.24 }[phase]) * factor
      const minHeight = Math.ceil(nominalHeight * 3)
      expect(part.preliminaryDensity).toMatchObject({
        sourceAlphaHeight: alphaHeight,
        minimumThreeTimesHeightPx: minHeight,
        status: 'HEIGHT_SCREEN_ONLY',
      })
      expect(part.preliminaryDensity.nominalPrototypeHeightPx).toBeCloseTo(nominalHeight)
      expect(alphaHeight).toBeGreaterThanOrEqual(minHeight)
    }
  })
})
