import test from 'node:test'
import assert from 'node:assert/strict'
import { placement } from './placement.mjs'
const part={origin:[10,30],size:[60,80],pivotWorld:[30,60],pivotLocal:[20,30]}
test('sprite anchor and position reconstruct the original source origin at review scale',()=>{
 const p=placement(part,.25)
 assert.equal(p.x-p.ax*part.size[0]*.25,2.5)
 assert.equal(p.y-p.ay*part.size[1]*.25,7.5)
})
test('inconsistent pivot metadata is rejected',()=>{
 assert.throws(()=>placement({...part,pivotLocal:[0,0]},1),/pivot/)
})
