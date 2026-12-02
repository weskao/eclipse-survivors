import {test} from 'node:test';import assert from 'node:assert/strict';import {wingPose} from './joint.mjs';
test('neutral and reduced motion preserve both roots',()=>{assert.deepEqual(wingPose(0),{left:0,right:0});assert.deepEqual(wingPose(.25,true),{left:0,right:0})});
test('paired movement is bounded and counterrotates',()=>{for(let i=0;i<100;i++){const p=wingPose(i/100);assert.ok(Math.abs(p.left)<=.12);assert.ok(Math.abs(p.left+p.right)<1e-12)}});
test('nonfinite phase freezes',()=>assert.deepEqual(wingPose(NaN),{left:0,right:0}));
