import assert from 'node:assert/strict'
import {test} from 'node:test'
import {legPlacement, canShowLeg} from './leg.mjs'
const c={hero:'crimson-paladin',direction:'N',kneeSource:[510,725],kneeRest:[327,393],scale:0.21,parts:[{rect:[337,27,686,755],parent:'upper'},{rect:[337,695,686,1491],parent:'lower'}]}
const p={x:327,y:393,rotation:0}
test('shared knee and common scale keep original geometry at rest',()=>{for(const part of c.parts){const o=legPlacement(c,part,[327,393],p);assert.equal(o.x,327);assert.equal(o.y,393);assert.equal(o.ax,(510-part.rect[0])/(part.rect[2]-part.rect[0]));assert.equal(o.ay,(725-part.rect[1])/(part.rect[3]-part.rect[1]));assert.equal(o.scale,.21)}})
test('rotating the parent keeps knee socket coincident',()=>{const r=legPlacement(c,c.parts[0],[330,350],{x:330,y:350,rotation:Math.PI/2});assert.ok(Math.abs(r.x-287)<1e-9);assert.ok(Math.abs(r.y-347)<1e-9);assert.equal(r.rotation,Math.PI/2);assert.equal(r.ax,(510-337)/349);assert.equal(r.ay,(725-27)/728)})
test('only exact hero and direction in opt-in diagnostics',()=>{assert.equal(canShowLeg(c,'crimson-paladin','N','joint',true,false),true);for(const args of [['shadowblade','N','joint',true,false],['crimson-paladin','S','joint',true,false],['crimson-paladin','N','rest',true,false],['crimson-paladin','N','joint',false,false],['crimson-paladin','N','joint',true,true]])assert.equal(canShowLeg(c,...args),false)})
test('rejects invalid geometry and missing parent pose',()=>{assert.throws(()=>legPlacement({...c,scale:0},c.parts[0],[327,393],p));assert.throws(()=>legPlacement(c,{rect:[0,0,1,1]},[327,393],p));assert.throws(()=>legPlacement(c,c.parts[0],[327,393],{...p,rotation:NaN}))})
