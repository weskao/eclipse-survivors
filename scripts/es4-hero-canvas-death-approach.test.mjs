import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseNearDeathPosition as choose } from './es4-hero-canvas-death-approach.mjs'
const actor = {position:{x:0,y:0}}
const target=(x,y,radius=12)=>({x,y,radius})
test('holds an aligned near-combat threat instead of running through it', () => {
  assert.deepEqual(choose({...actor,targets:[target(24,23)]},[1,1]),[0,0,.24])
})
test('an aligned distant enemy cannot outweigh a closer wrong-facing threat', () => {
  assert.notDeepEqual(choose({...actor,targets:[target(160,160),target(-55,0)]},[1,1]),[1,1,.3])
})
test('an empty field advances on the requested heading', () => {
  assert.deepEqual(choose({...actor,targets:[]},[-1,-1]),[-1,-1,.3])
})
