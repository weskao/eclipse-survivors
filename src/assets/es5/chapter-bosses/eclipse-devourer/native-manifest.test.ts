import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe,expect,it } from 'vitest'
import manifest from './native-manifest.json'
describe('native Eclipse Devourer art admission',()=>{
 it.each(Object.entries(manifest.assets))('pins the exact authored %s WebP',(_part,entry)=>{
   const data=readFileSync(new URL('./'+entry.file,import.meta.url))
   expect(data.toString('ascii',0,4)).toBe('RIFF')
   expect(data.toString('ascii',8,16)).toBe('WEBPVP8L')
   // Lossless alpha bit and 14-bit dimensions from the VP8L image header.
   expect(data[20]).toBe(0x2f)
   const header=data.readUInt32LE(21)
   expect([(header&0x3fff)+1,((header>>>14)&0x3fff)+1]).toEqual(entry.dimensions)
   expect((header>>>28)&1).toBe(1)
   expect(createHash('sha256').update(data).digest('hex')).toBe(entry.sha256)
 })
})
