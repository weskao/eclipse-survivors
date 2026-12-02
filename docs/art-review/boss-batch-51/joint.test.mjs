import test from 'node:test'; import assert from 'node:assert/strict'; import {pose,relative} from './joint.mjs';
test('rest and reduced motion',()=>{assert.deepEqual(pose(.25,true),{root:0,outer:0});assert.deepEqual(pose(0,false),{root:0,outer:0})});
test('independent outer flex bounded',()=>{for(let i=0;i<100;i++){const p=pose(i/100,false);assert.ok(Math.abs(p.root)<=.12&&Math.abs(p.outer)<=.09)}});
test('parent local coordinate',()=>assert.deepEqual(relative([570,320],[776,397]),[-206,-77]));
