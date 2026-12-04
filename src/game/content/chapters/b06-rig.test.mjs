import {describe,expect,it} from 'vitest'
import {sampleB06,b06SlotOrder,b06Clips} from './b06-rig.mjs'
import manifest from '../../../assets/es5/chapter-bosses/eclipse-devourer/native-manifest.json'
describe('B06 chapter candidate skeletal parts',()=>{
 it('has fifteen independently bound, native density pieces in every phase and clip',()=>{
   expect(new Set(b06SlotOrder)).toEqual(new Set(Object.keys(manifest.assets)))
   for(const phase of [1,2,3]) for(const clip of b06Clips) for(let i=0;i<=20;i++){
     const {parts}=sampleB06(clip,i/20,phase)
     for(const id of b06SlotOrder){
       const {x,y,rotation,scale,pivot}=parts[id]
       expect([x,y,rotation,scale,...pivot].every(Number.isFinite),id).toBe(true)
       expect(scale).toBeLessThanOrEqual(1/3)
     }
   }
 })
 it('meets continuously from windup to contact to recovery',()=>{
   const exact = (l,lt,r,rt) => expect(sampleB06(l,lt,3)).toEqual(sampleB06(r,rt,3))
   exact('windup',1,'action',0);exact('action',1,'recovery',0);exact('recovery',1,'windup',0)
   expect(sampleB06('death',1,1).alpha).toBe(0)
 })
 it('keeps exactly the same bone separation under child rotations',()=>{
   for(const phase of [1,2,3]) for(const clip of b06Clips) {
     const p=sampleB06(clip,.46,phase).parts
     const l=(a,b)=>Math.hypot(p[a].x-p[b].x,p[a].y-p[b].y)
     expect(l('near-upper-arm','near-forearm')).toBeCloseTo(Math.hypot(4,40))
     expect(l('far-upper-arm','far-forearm')).toBeCloseTo(Math.hypot(-9,38))
     expect(l('near-forearm','near-claw')).toBeCloseTo(Math.hypot(16,37))
     expect(l('far-forearm','far-claw')).toBeCloseTo(Math.hypot(15,34))
   }
 })
})
