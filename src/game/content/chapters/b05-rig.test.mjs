import {describe,expect,it} from 'vitest'
import {b05SlotOrder,b05Clips,sampleB05} from './b05-rig.mjs'
describe('B05 mesh-free anatomical rig',()=>{
 it('draws original and density replacements at genuine 3× or higher',()=>{
  for(const phase of [1,2,3])for(const clip of b05Clips)for(const p of [0,.13,.48,.75,1]){
   const pose=sampleB05(clip,p,phase)
   expect(Object.keys(pose.parts)).toEqual(b05SlotOrder)
   for(const part of Object.values(pose.parts)){
    expect([part.x,part.y,part.rotation,...part.pivot,part.scale].every(Number.isFinite)).toBe(true)
    expect(part.scale).toBeLessThanOrEqual(1/3)
   }
  }
 })
 it('has no pose jumps between consecutive attack stages',()=>{
  for(const phase of [1,2,3]){
   expect(sampleB05('windup',1,phase)).toEqual(sampleB05('action',0,phase))
   expect(sampleB05('action',1,phase)).toEqual(sampleB05('recovery',0,phase))
   expect(sampleB05('recovery',1,phase)).toEqual(sampleB05('windup',0,phase))
  }
 })
})
