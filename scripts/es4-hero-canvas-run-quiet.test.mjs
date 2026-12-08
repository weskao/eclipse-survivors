import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseQuietRunHop, describePaintGaps } from './es4-hero-canvas-run-quiet.mjs'

test('keeps an already open Southwest path and first seeks room if aiming',()=>{
  const open={position:{x:0,y:0},range:195,targets:[{x:450,y:-350,radius:22}], aiming:false}
  assert.equal(chooseQuietRunHop(open,[-1,1]),null)
  const close={...open,aiming:true,targets:[{x:-80,y:80,radius:22}]}
  const route=chooseQuietRunHop(close,[-1,1])
  assert.ok(route)
  assert.notDeepEqual(route,[-1,1], 'do not run through the active target first')
})

test('separates combat paint gaps from quiet travel and unknown observations',()=>{
  const states=[
    {tick:11,pose:'cast',aiming:true,velocity:{x:-20,y:20}},
    {tick:12,pose:'run',aiming:false,velocity:{x:-20,y:20}},
    {tick:13,pose:'run',aiming:true,velocity:{x:-20,y:20}},
    {tick:14,pose:'run',aiming:false,velocity:{x:20,y:20}},
  ]
  assert.deepEqual(describePaintGaps([{tick:10},{tick:16}],states,[-1,1]),
    {total:5,combatPose:1,aimPreview:1,alignedRunWithoutPaint:1,other:1,unknown:1})
})
