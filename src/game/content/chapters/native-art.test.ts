import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { Application } from 'pixi.js'
import { createChapterBossArt } from './battle-art'
import { createFakeCtx } from '../../render/fakes'
vi.mock('pixi.js', () => ({ Application: vi.fn(), Container: vi.fn(), ImageSource: vi.fn(), Sprite: vi.fn(), Texture: vi.fn() }))
describe('native chapter texture density and exact retained provenance', () => {
  it('draws native parts directly into the caller DPR surface without a reduced-density compositor', async () => {
    const before = globalThis.Image
    class NativeImage { naturalWidth=300;naturalHeight=300;src='';async decode(){} }
    globalThis.Image=NativeImage as unknown as typeof Image
    try {
      const art=await createChapterBossArt({order:['head'],sources:{head:{url:'head.webp',width:300,height:300}},
        sample:()=>({parts:{head:{x:0,y:0,rotation:0,scale:1/3,pivot:[.5,.5]}},alpha:1,haloAlpha:1})})
      const {ctx}=createFakeCtx();const draw=vi.spyOn(ctx,'drawImage'),scale=vi.spyOn(ctx,'scale')
      art.paint(ctx,100,200,{clip:'idle',progress:0,phase:1,left:false,flash:false})
      expect(Application).not.toHaveBeenCalled()
      expect(draw.mock.calls[0]![0]).toBeInstanceOf(NativeImage)
      expect(draw.mock.calls[0]).toHaveLength(3)
      expect(scale).toHaveBeenCalledWith(1/3,1/3)
      art.dispose()
    } finally { globalThis.Image=before }
  })
  it('pins all eight retained Stage10 WebP bytes rather than trusting the current source at release time', () => {
    const folder=resolve('src/assets/es5/candidates/batch-04/stage-10')
    const manifest=JSON.parse(readFileSync(resolve(folder,'retained-webp-manifest.json'),'utf8'))
    expect(Object.keys(manifest.assets).sort()).toEqual(['head','torso','upper-left','upper-right','fore-left','fore-right','leg-left','leg-right'].sort())
    for(const record of Object.values(manifest.assets) as {file:string;sha256:string}[]){
      const data=readFileSync(resolve(folder,record.file))
      expect(createHash('sha256').update(data).digest('hex')).toBe(record.sha256)
    }
    const guard=readFileSync(resolve('scripts/check-es5-edition-assets.mjs'),'utf8')
    expect(guard).toContain("readManifest('candidates/batch-04/stage-10/retained-webp-manifest.json')")
    expect(guard).toContain('record.sha256')
  })
})
