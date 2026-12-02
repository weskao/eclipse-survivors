import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRig, sampleRig} from './rig.mjs'
const parts=[{id:'arm',pivotWorld:[10,20],parent:null},{id:'hand',pivotWorld:[20,20],parent:'arm'},{id:'blade',pivotWorld:[25,20],parent:'hand'}]
test('rest pose reproduces original absolute pivots',()=>{const r=createRig(parts);assert.deepEqual(r.pose({}),[{x:10,y:20,rotation:0},{x:20,y:20,rotation:0},{x:25,y:20,rotation:0}])})
test('a rotating shoulder carries hand and weapon together',()=>{const p=createRig(parts).pose({arm:Math.PI/2});assert.ok(Math.abs(p[2].x-10)<1e-9);assert.ok(Math.abs(p[2].y-35)<1e-9);assert.equal(p[2].rotation,Math.PI/2)})
test('independent child rotation propagates only to descendants',()=>{const p=createRig(parts).pose({hand:Math.PI/2});assert.deepEqual(p[0],{x:10,y:20,rotation:0});assert.ok(Math.abs(p[2].x-20)<1e-9);assert.ok(Math.abs(p[2].y-25)<1e-9)})
test('rejects duplicate IDs, missing parents, cycles and non-finite pivots',()=>{for(const p of [[parts[0],parts[0]],[{...parts[0],parent:'missing'}],[{...parts[0],parent:'hand'},parts[1]],[{...parts[0],pivotWorld:[NaN,0]}]])assert.throws(()=>createRig(p))})
test('reduced motion and rest are static; diagnostic has bounded angles',()=>{const p=[{...parts[0],motion:{amplitude:0.15,phase:0}}];assert.deepEqual(sampleRig(p,0.25,true),{});assert.deepEqual(sampleRig(p,0.25,false,'rest'),{});assert.ok(Math.abs(sampleRig(p,0.25,false,'joint')[p[0].id]-.15)<1e-9)})
test('invalid pose angles cannot enter renderer',()=>assert.throws(()=>createRig(parts).pose({arm:NaN})))
