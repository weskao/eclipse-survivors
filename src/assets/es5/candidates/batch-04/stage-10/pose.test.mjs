import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sampleRig} from './pose.mjs';
const rig=JSON.parse(fs.readFileSync(new URL('./rig.json',import.meta.url),'utf8'));
test('every slot resolves to its own bone and staff is attached to forearm',()=>{
 const p=sampleRig(rig,'idle',0,1); assert.equal(Object.keys(p.bones).length,rig.bones.length);
 assert.equal(p.bones.body.y,-110);assert.equal(p.bones.head.y,-158);
 assert.equal(rig.bones.find(b=>b.id==='staff').parent,'fore-right');
 assert.equal(new Set(rig.slots.map(s=>s.texture)).size,12);
});
test('separate cloth parts move in opposite directions in an idle cycle',()=>{
 const p=sampleRig(rig,'idle',.6,1);const body=p.bones.body.rotation;
 assert.ok(p.bones['cloak-light'].rotation>body);assert.ok(p.bones['cloak-dark'].rotation<body);
});
test('attack moves staff via parent transform; pose is deterministic',()=>{
 const p=sampleRig(rig,'attack',.9,1);assert.notEqual(p.bones.staff.rotation,0);assert.notDeepEqual(p.bones.staff,sampleRig(rig,'attack',0,1).bones.staff);
 assert.deepEqual(p,sampleRig(rig,'attack',.9,1));
});
test('loop repeats, phases preserve bones, death clamps and invalid clips reject',()=>{
 assert.deepEqual(sampleRig(rig,'idle',0,1),sampleRig(rig,'idle',2.4,1));
 const a=sampleRig(rig,'idle',0,1),b=sampleRig(rig,'idle',0,3);assert.deepEqual(a.bones,b.bones);assert.ok(b.halo.alpha>a.halo.alpha);
 assert.equal(sampleRig(rig,'die',99,1).alpha,0);assert.throws(()=>sampleRig(rig,'unknown',0,1));
});
