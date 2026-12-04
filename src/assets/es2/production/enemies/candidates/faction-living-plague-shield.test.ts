import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const base = join(dirname(fileURLToPath(import.meta.url)), 'faction-living-plague-shield')
const hash = (b:Buffer) => createHash('sha256').update(b).digest('hex')
const slots = ['move-a', 'move-b', 'windup', 'attack', 'recover', 'phase', 'hit']

describe('Plague Carrier and Shield Guardian native living review atlases', () => {
  for(const [kind, display] of [['plague-carrier',176],['shield-guardian',198]] as const) {
    it(kind + ': seven unique right-facing, grounded, native-density slots and isolated QA scope', () => {
      const m = JSON.parse(readFileSync(join(base, kind + '.json'), 'utf8'))
      const b = readFileSync(join(base, m.path))
      expect(m).toMatchObject({kind, columns:4, rows:2, frames:7, displaySize:display, facing:'right', approval:'QA_PENDING', productionApproved:false})
      expect(b.toString('ascii',0,4)).toBe('RIFF'); expect(b.toString('ascii',8,16)).toBe('WEBPVP8X')
      expect(b[20]! & 0x10).toBe(16);expect(b[20]! & 2).toBe(0)
      expect([b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1]).toEqual([m.cell*4,m.cell*2])
      expect(m.cell*4).toBeLessThanOrEqual(4096);expect(m.cell).toBeGreaterThanOrEqual(3*display)
      expect(hash(b)).toBe(m.sha256);expect(b.length).toBe(m.bytes);expect(b.length).toBeLessThan(1250*1024)
      const canonical = readFileSync(join(base, '../../masters', m.canonical.file))
      expect(hash(canonical)).toBe(m.canonical.sha256)
      expect(m.poses).toHaveLength(7);const uniques=new Set<string>()
      for(let i=0;i<7;i++) {
        const p=m.poses[i];expect(p).toMatchObject({native3x:true,approval:'QA_PENDING',facing:'right'});expect(p.name).toBe(slots[i]);expect(p.rect).toEqual([(i%4)*m.cell,Math.floor(i/4)*m.cell,m.cell,m.cell])
        expect(p.sourceSha256).toMatch(/^[a-f0-9]{64}$/);expect(p.sourceToAtlasScale).toBeLessThanOrEqual(1)
        const [l,t,r,d]=p.alphaBounds128;expect(Math.min(l,t,m.cell-r,m.cell-d)).toBeGreaterThan(12)
        expect(p.outerAlphaMax8px).toBeLessThan(5)
        expect(d).toBe(m.baselineY)
        expect(p.alphaSha256).toMatch(/^[a-f0-9]{64}$/);uniques.add(p.alphaSha256)
      }
      expect(uniques.size).toBe(7);expect(m.untouchedLastCellMaxAlpha).toBe(0)
    })
  }
})
