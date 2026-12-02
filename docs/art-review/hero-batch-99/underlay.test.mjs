import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canShowCandidate, candidatePlacement } from './underlay.mjs'
const candidate={hero:'shadowblade',direction:'S',size:[713,1175],diagnosticBounds:[310,190,177,255]}
test('underlay never alters rest or reduced motion and requires explicit opt in',()=>{
 assert.equal(canShowCandidate(candidate,'shadowblade','S','joint',true,false),true)
 for(const [hero,dir,mode,enabled,reduced] of [['shadowblade','S','rest',true,false],['shadowblade','S','joint',false,false],['shadowblade','S','joint',true,true],['shadowblade','N','joint',true,false],['crimson-paladin','S','joint',true,false]]) assert.equal(canShowCandidate(candidate,hero,dir,mode,enabled,reduced),false)
})
test('fit preserves proportions, stays inside reference-space box, follows parent transform',()=>{
 const base=candidatePlacement(candidate,[384,384],{x:384,y:384,rotation:0})
 assert.ok(Math.abs(base.width/base.height-713/1175)<1e-9)
 assert.ok(base.width<=177&&base.height<=255)
 assert.equal(base.x,398.5);assert.equal(base.y,317.5)
 const rotated=candidatePlacement(candidate,[384,384],{x:394,y:400,rotation:Math.PI/2})
 assert.ok(Math.abs(rotated.x-460.5)<1e-9);assert.ok(Math.abs(rotated.y-414.5)<1e-9)
 assert.equal(rotated.rotation,Math.PI/2)
})
test('invalid candidate geometry is rejected',()=>{assert.throws(()=>candidatePlacement({...candidate,size:[0,10]},[384,384],{x:384,y:384,rotation:0}))})
