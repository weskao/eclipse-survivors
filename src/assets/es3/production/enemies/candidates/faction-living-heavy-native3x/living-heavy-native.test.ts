import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const dir = dirname(fileURLToPath(import.meta.url))
const sha = (p: Buffer) => createHash('sha256').update(p).digest('hex')
const labels = ['ready-a', 'ready-b', 'windup', 'attack', 'recover', 'phase']

describe('Dev battle native 3x living heavy faction sheets', () => {
  for (const [kind,required] of [['berserker',516],['crystal-sentinel',594]] as const) {
    it(kind + ' has six genuinely native, anchored source frames and alpha-safe WebP cells', () => {
      const v = JSON.parse(readFileSync(join(dir,'manifest.json'),'utf8')).assets[kind]
      expect(v.review).toBe('DEV_QA_PENDING')
      expect(v.cell).toBeGreaterThanOrEqual(required)
      const image = readFileSync(join(dir, v.file))
      expect(image.toString('ascii',0,4)).toBe('RIFF')
      expect(image.toString('ascii',8,12)).toBe('WEBP')
      expect(image.toString('ascii',12,16)).toBe('VP8X')
      expect(image[20] & 0x10).toBe(0x10)
      expect([image.readUIntLE(24,3)+1,image.readUIntLE(27,3)+1]).toEqual([v.cell*6,v.cell])
      expect(sha(image)).toBe(v.sha256)
      expect(v.frames.map((f:{name:string})=>f.name)).toEqual(labels)
      expect(new Set(v.frames.map((f:{rgbaSha256:string})=>f.rgbaSha256)).size).toBe(6)
      v.frames.forEach((f:{sourceSize:number[];sourceScale:number;rect:number[];bounds:number[];groundY:number},index:number)=>{
        expect(Math.min(...f.sourceSize)).toBeGreaterThanOrEqual(required)
        expect(f.sourceScale).toBeLessThanOrEqual(1)
        expect(f.rect).toEqual([index*v.cell,0,v.cell,v.cell])
        const [l,t,r,b] = f.bounds
        expect(Math.min(l,t,v.cell-r,v.cell-b)).toBeGreaterThanOrEqual(5)
        expect(Math.max(r-l,b-t)).toBeGreaterThan(v.cell*0.64)
        expect(Math.abs(b-f.groundY)).toBeLessThan(12)
      })
    })
  }
})
