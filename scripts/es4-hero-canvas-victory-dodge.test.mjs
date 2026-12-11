import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseTelegraphDodge } from './es4-hero-canvas-victory-dodge.mjs'
test('no action without an actual known warning or already outside the zone',()=>{
  const p={x:190,y:0}
  assert.equal(chooseTelegraphDodge({p,cue:null}),null)
  assert.equal(chooseTelegraphDodge({p,cue:{kind:'darkness-field',origin:{x:0,y:0}}}),null)
})
test('moves out along a safe quadrant, never deeper into the observed obstacle',()=>{
  const result=chooseTelegraphDodge({p:{x:20,y:0},cue:{kind:'darkness-field',origin:{x:0,y:0}},
    hazards:[{x:105,y:0,radius:100}],targets:[{x:-60,y:-40,radius:50}]})
  assert(result.vector[0]<1 && result.vector[1]>0)
})
test('dodges sideways when boss previously warned on the horizontal line',()=>{
  const result=chooseTelegraphDodge({p:{x:12,y:8},cue:{kind:'shadow-fan',origin:{x:0,y:0},axis:[1,0]}})
  assert.equal(result.vector[0],0)
  assert.equal(result.vector[1],1)
})
