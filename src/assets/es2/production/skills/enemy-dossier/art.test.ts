import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = dirname(fileURLToPath(import.meta.url))
const expected = {
  slime: 'pounce', bat: 'dive', goblin: 'jab', golem: 'slam', warlock: 'bolt',
  'shadow-assassin': 'shadow-assassin', necromancer: 'necromancer',
  'dark-archer': 'dark-archer', 'plague-carrier': 'plague-carrier',
  'shield-guardian': 'shield-guardian', phantom: 'phantom', 'fire-imp': 'fire-imp',
  'frost-wraith': 'frost-wraith', berserker: 'berserker', 'crystal-sentinel': 'crystal-sentinel',
} as const

interface Source {
  path: string
  sha256: string
}
interface Entry {
  enemy: keyof typeof expected
  attack: string
  still: string
  width: number
  height: number
  displayMaximumPx: number
  native3x: boolean
  masterSha256: string
  masterDimensions: [number, number]
  masterCrop: [number, number, number, number]
  sourceVisibleDimensions: [number, number]
  contentBounds: [number, number, number, number]
  bytes: number
  sha256: string
  sources: Source[]
  animated?: { path: string; sha256: string; bytes: number; frames: number }
}
const sha256 = (buffer: Buffer): string => createHash('sha256').update(buffer).digest('hex')
function header(buffer: Buffer) {
  expect(buffer.toString('ascii', 0, 4)).toBe('RIFF')
  expect(buffer.readUInt32LE(4) + 8).toBe(buffer.length)
  expect(buffer.toString('ascii', 8, 16)).toBe('WEBPVP8X')
  expect(buffer[20]! & 0x10).toBe(0x10)
  return { flags: buffer[20]!, width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 }
}
function frameCount(buffer: Buffer): number {
  let frames = 0
  for (let offset = 12; offset + 8 <= buffer.length;) {
    if (buffer.toString('ascii', offset, offset + 4) === 'ANMF') frames++
    const length = buffer.readUInt32LE(offset + 4)
    offset += 8 + length + (length & 1)
  }
  return frames
}
function manifest(): Entry[] {
  return (JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8')) as { entries: Entry[] }).entries
}

describe('enemy skill artwork', () => {
  it('ships one independent still for all 15 ordinary and faction enemy attacks', () => {
    expect(readdirSync(root).filter(file => /@3x\.webp$/.test(file)).sort()).toEqual(
      Object.values(expected).map(stem => `${stem}@3x.webp`).sort(),
    )
    const entries = manifest()
    expect(Object.fromEntries(entries.map(entry => [entry.enemy, entry.attack]))).toEqual(expected)
    expect(entries).toHaveLength(15)
    expect(new Set(entries.map(entry => entry.sha256)).size).toBe(15)
  })

  it('records actual alpha, native delivery size, provenance, and byte budgets', () => {
    for (const entry of manifest()) {
      expect(entry.still).toBe(`${expected[entry.enemy]}@3x.webp`)
      expect(entry.sources.length).toBeGreaterThanOrEqual(2)
      for (const source of entry.sources) {
        expect(source.path.startsWith('src/assets/')).toBe(true)
        expect(sha256(readFileSync(resolve(source.path)))).toBe(source.sha256)
      }
      const buffer = readFileSync(join(root, entry.still))
      const info = header(buffer)
      expect([info.width, info.height]).toEqual([entry.width, entry.height])
      expect(info.flags & 0x02).toBe(0)
      expect(entry.native3x).toBe(true)
      expect(entry.masterSha256).toMatch(/^[\da-f]{64}$/)
      const [left, top, right, bottom] = entry.masterCrop
      const [masterWidth, masterHeight] = entry.masterDimensions
      expect(Math.min(left, top)).toBeGreaterThanOrEqual(0)
      expect(right).toBeLessThanOrEqual(masterWidth)
      expect(bottom).toBeLessThanOrEqual(masterHeight)
      const [sourceWidth, sourceHeight] = entry.sourceVisibleDimensions
      expect(sourceWidth).toBeLessThanOrEqual(right - left)
      expect(sourceHeight).toBeLessThanOrEqual(bottom - top)
      expect(Math.min(sourceWidth, sourceHeight)).toBeGreaterThanOrEqual(entry.displayMaximumPx * 3)
      const [x, y, endX, endY] = entry.contentBounds
      expect(Math.min(x, y, info.width - endX, info.height - endY)).toBeGreaterThanOrEqual(10)
      expect(endX - x).toBeLessThanOrEqual(sourceWidth)
      expect(endY - y).toBeLessThanOrEqual(sourceHeight)
      expect(Math.min(info.width, info.height)).toBeGreaterThanOrEqual(entry.displayMaximumPx * 3)
      expect(buffer.length).toBe(entry.bytes)
      expect(buffer.length).toBeLessThan(90_000)
      expect(sha256(buffer)).toBe(entry.sha256)
    }
  })

  it('pairs animated variants with the original still and records frame counts', () => {
    const entries = manifest().filter(entry => entry.animated)
    expect(entries.map(entry => entry.attack).sort()).toEqual(
      ['bolt', 'crystal-sentinel', 'dark-archer', 'fire-imp', 'frost-wraith', 'necromancer'],
    )
    expect(readdirSync(root).filter(file => /@3x-animated\.webp$/.test(file)).sort()).toEqual(
      entries.map(entry => entry.animated!.path).sort(),
    )
    for (const entry of entries) {
      const animation = entry.animated!
      expect(animation.path).toBe(`${expected[entry.enemy]}@3x-animated.webp`)
      const buffer = readFileSync(join(root, animation.path))
      const info = header(buffer)
      expect(info.flags & 0x02).toBe(0x02)
      expect([info.width, info.height]).toEqual([entry.width, entry.height])
      expect(frameCount(buffer)).toBe(animation.frames)
      expect(animation.frames).toBeGreaterThan(2)
      expect(buffer.length).toBe(animation.bytes)
      expect(buffer.length).toBeLessThan(160_000)
      expect(sha256(buffer)).toBe(animation.sha256)
    }
  })
})
