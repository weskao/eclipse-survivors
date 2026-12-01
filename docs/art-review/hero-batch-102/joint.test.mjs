import {test} from 'node:test';import assert from 'node:assert/strict';import {transform,mayActivate} from './joint.mjs';
test('rest positions unchanged',()=>assert.deepEqual(transform([4,7],[1,2],0),[4,7]));
test('rotation around elbow',()=>{const p=transform([3,2],[1,2],Math.PI/2);assert.ok(Math.abs(p[0]-1)<1e-9);assert.ok(Math.abs(p[1]-4)<1e-9)});
test('unapproved, uncalibrated parts cannot activate',()=>assert.equal(mayActivate({status:'QA_PENDING',pivotVerified:false,native3x:false}),false));
test('approved alone is insufficient',()=>assert.equal(mayActivate({status:'APPROVED',pivotVerified:false,native3x:true}),false));
