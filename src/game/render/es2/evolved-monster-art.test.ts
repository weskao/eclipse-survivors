// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { ES5_VARIANT_IDS } from '../../monster-catalog'
import { FACTION_VARIANT_RULES } from '../../content/enemies/runtime'
import { FACTION_VISUAL_SIZE } from './production-factions'
import cueManifest from '../../../assets/es5/evolved-cues/manifest.json'
import actionManifest from '../../../assets/es5/evolved-actions/manifest.json'
import portraitManifest from '../../../assets/es5/evolved-portraits/manifest.json'

const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
it('pins ten distinct transparent marks and ten portraits to exact Battle identities', () => {
  expect(Object.keys(cueManifest.assets).sort()).toEqual([...ES5_VARIANT_IDS].sort())
  expect(Object.keys(portraitManifest.assets).sort()).toEqual([...ES5_VARIANT_IDS].sort())
  expect(Object.keys(actionManifest.assets).sort()).toEqual([...ES5_VARIANT_IDS].sort())
  const seen = new Set<string>()
  const base = resolve('src/assets/es5')
  for (const id of ES5_VARIANT_IDS) {
    const cue = cueManifest.assets[id], portrait = portraitManifest.assets[id], actions = actionManifest.assets[id]
    for (const [folder, asset] of [['evolved-cues', cue], ['evolved-portraits', portrait], ['evolved-actions', actions]] as const) {
      const data = readFileSync(resolve(base, folder, asset.file))
      expect(sha(data), id).toBe(asset.sha256)
      expect(seen.has(asset.sha256), id).toBe(false)
      seen.add(asset.sha256)
      expect(data.subarray(8, 12).toString('ascii')).toBe('WEBP')
      if (data.subarray(12, 16).toString('ascii') === 'VP8L') {
        expect(data[20]).toBe(0x2f)
        const header = data.readUInt32LE(21)
        expect(header >>> 28 & 1).toBe(1)
        expect([(header & 0x3fff) + 1, (header >>> 14 & 0x3fff) + 1]).toEqual(asset.pixelSize)
      } else {
        expect(data.subarray(12, 16).toString('ascii')).toBe('VP8X')
        expect(data[20]! & 0x10).toBe(0x10)
        expect([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]).toEqual(asset.pixelSize)
      }
    }
    expect(sha(readFileSync(resolve(base, portrait.source)))).toBe(portrait.sourceSha256)
    const size = FACTION_VISUAL_SIZE[FACTION_VARIANT_RULES[id].base] * 3
    expect(portrait.pixelSize).toEqual([size, size])
    expect(actions.original).toBe(portrait.source)
    expect(actions.pixelSize).toEqual([size * 2, size])
    expect(actions.frames.map(frame => frame.pose)).toEqual(['hit','land'])
    for (const [index, frame] of actions.frames.entries()) {
      expect(frame.atlasRect).toEqual([index * size, 0, size, size])
      const [x, y, r, b] = frame.alphaBounds as [number, number, number, number]
      expect(x >= 1 && y >= 1 && r < size && b < size).toBe(true)
      expect(r - x).toBeLessThanOrEqual(frame.sourceSize[0]!)
      expect(b - y).toBeLessThanOrEqual(frame.sourceSize[1]!)
    }
  }
})
