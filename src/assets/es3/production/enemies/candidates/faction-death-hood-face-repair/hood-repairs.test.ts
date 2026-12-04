import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const folder = dirname(fileURLToPath(import.meta.url))
const root = resolve(folder, '../../../../../../..')
const sha = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')
type Repair = {
  id: string; path: string; original: string; livingReference: string
  originalSha256: string; livingReferenceSha256: string; sha256: string; bytes: number
  nativeCellDimensions: number[]; sourceDimensions: number[]; generatedFaceLayerSha256: string
  frameWidth: number; frameHeight: number; native3xAccepted: boolean; status: string
  identicalDecodedFrames: number[]; referenceDrawPx: number
  repairs: { frame: number; atlasBox: number[]; faceDisplayFraction: number[] }[]
}

it('keeps the two native face overlays distinct from their fallback atlases and review-gated', () => {
  const { assets } = JSON.parse(readFileSync(resolve(folder, 'manifest.json'), 'utf8')) as { assets: Repair[] }
  expect(assets.map(a => a.id).sort()).toEqual(['necromancer', 'shadow-assassin'])
  for (const a of assets) {
    const bytes = readFileSync(resolve(folder, a.path))
    expect([a.status, a.native3xAccepted]).toEqual(['review-only', false])
    expect(sha(resolve(folder, a.path))).toBe(a.sha256)
    expect(bytes.length).toBe(a.bytes)
    expect(bytes.toString('ascii', 8, 16)).toBe('WEBPVP8L')
    const bits = bytes.readUInt32LE(21)
    expect([1+(bits & 0x3fff), 1+((bits >>> 14) & 0x3fff), (bits >>> 28) & 1]).toEqual([1254, 1254, 1])
    expect(sha(resolve(root, a.original))).toBe(a.originalSha256)
    expect(sha(resolve(root, a.livingReference))).toBe(a.livingReferenceSha256)
    expect(a.generatedFaceLayerSha256).toMatch(/^[a-f0-9]{64}$/)
    const [w, h] = a.nativeCellDimensions
    expect([2*w!, h]).toEqual(a.sourceDimensions)
    expect(Math.min(w!, h!)).toBeGreaterThanOrEqual(627)
    expect([a.frameWidth, a.frameHeight]).toEqual([627,627])
    expect(a.frameWidth).toBeGreaterThanOrEqual(3*a.referenceDrawPx)
    expect(a.repairs.map(r => r.frame)).toEqual([0,1])
    expect(a.identicalDecodedFrames).toEqual([2,3])
    for (const r of a.repairs) {
      const [l,t,right,bottom] = r.atlasBox as [number,number,number,number]
      expect(l).toBeGreaterThanOrEqual(r.frame*627)
      expect(right).toBeLessThanOrEqual((r.frame+1)*627)
      expect(Math.max(right-l,bottom-t)).toBeLessThan(100)
      expect(t).toBeGreaterThan(0)
      expect(bottom).toBeLessThan(627)
      expect(r.faceDisplayFraction.every(v => v > 0 && v < 1)).toBe(true)
    }
  }
})
