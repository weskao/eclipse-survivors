import {test} from 'node:test'; import assert from 'node:assert/strict';
import {localJoint,pose} from './joint.mjs';
test('shared knee is parent-local',()=>assert.deepEqual(localJoint([12,30],[17,50]),[5,20]));
test('invalid coordinates rejected',()=>assert.throws(()=>localJoint([NaN,0],[1,2])));
test('reduced motion stays still',()=>assert.deepEqual(pose(.25,true),{hip:0,knee:0,ring:0}));
test('bounded motion',()=>{for(let i=0;i<100;i++){let p=pose(i/100);assert.ok(Math.abs(p.hip)<=.12&&p.knee>=0&&p.knee<=.18)}});
