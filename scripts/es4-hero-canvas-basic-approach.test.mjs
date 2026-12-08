import test from 'node:test'
import assert from 'node:assert/strict'
import { basicApproach } from './es4-hero-canvas-basic-approach.mjs'
const target=(x,y)=>({x,y,radius:10})
const base={position:{x:0,y:0},spacing:{range:115,targets:[target(91,4)]}}
test('holds genuine real attack range and exact directional bearing',()=> {
  assert.deepEqual(basicApproach(base,[1,0]),{hold:true})
})
test('won’t credit a different-nearer enemy just because a farther enemy is aligned',()=> {
  const frame={...base,spacing:{...base.spacing,targets:[target(90,0),target(-44,2)]}}
  const result=basicApproach(frame,[1,0]);assert.equal(result.hold,false);assert.ok(result.distance<=100)
})
test('uses the real ordinary starting approach if no enemies are observed',()=> {
  assert.equal(basicApproach({...base,spacing:{range:115,targets:[]}},[1,0]),null)
})
