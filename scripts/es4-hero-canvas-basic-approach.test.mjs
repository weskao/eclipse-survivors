import test from 'node:test'
import assert from 'node:assert/strict'
import { basicApproach } from './es4-hero-canvas-basic-approach.mjs'
const target=(x,y)=>({x,y,radius:10})
const base={position:{x:0,y:0},spacing:{range:115,targets:[target(91,4)]}}
test('holds genuine real attack range and exact directional bearing',()=> {
  assert.deepEqual(basicApproach(base,[1,0]),{hold:true})
})
test('won’t credit a different-nearer enemy just because a farther enemy is aligned',()=> {
  const frame={...base,spacing:{...base.spacing,targets:[target(90,0),target(-44,2)]}}
  const result=basicApproach(frame,[1,0]);assert.equal(result.hold,false);assert.ok(result.distance<=100)
})
test('uses the real ordinary starting approach if no enemies are observed',()=> {
  assert.equal(basicApproach({...base,spacing:{range:115,targets:[]}},[1,0]),null)
})

test('does not mistake west from the feet for west from the firing hand',()=> {
  const grips={left:{x:-32,y:-62},right:{x:32,y:-62}}
  const frame=(y)=>({...base,spacing:{...base.spacing,targets:[target(-90,y)]}})
  assert.deepEqual(basicApproach(frame(0),[-1,0]),{hold:true})
  const correction=basicApproach(frame(0),[-1,0],grips)
  assert.equal(correction.hold,false)
  assert.ok(correction.direction[1]>0,'the hero must move south to line the hand up with the target')
  assert.deepEqual(basicApproach(frame(-62),[-1,0],grips),{hold:true})
})

test('optional ordinary observation window is bounded and cannot shorten the baseline budget', async () => {
  const { ordinaryBasicRounds } = await import('./es4-hero-canvas-basic-approach.mjs')
  assert.equal(ordinaryBasicRounds(undefined),3)
  assert.equal(ordinaryBasicRounds('6'),6)
  assert.throws(()=>ordinaryBasicRounds('2'),RangeError)
  assert.throws(()=>ordinaryBasicRounds('9'),RangeError)
  assert.throws(()=>ordinaryBasicRounds('5.5'),RangeError)
})
test('opt-in Shadowblade melee approach avoids an immediate real body overlap without leaving attack range', async () => {
  const { ordinaryMeleeBasicPilot: pilot } = await import('./es4-hero-canvas-basic-approach.mjs')
  const options=pilot('shadowblade',true)
  assert.equal(pilot('shadowblade',false),undefined)
  assert.equal(pilot('ranger',true),undefined)
  const frame=x=>({position:{x:0,y:0},spacing:{range:100,targets:[target(x,0)]}})
  const tooClose=frame(-34)
  assert.equal(basicApproach(tooClose,[-1,0]).hold,true)
  const move=basicApproach(tooClose,[-1,0],undefined,options)
  assert.equal(move.hold,false)
  assert.ok(move.direction[0]>0)
  assert.deepEqual(basicApproach(frame(-82),[-1,0],undefined,options),{hold:true})
})

test('optional Wizard formation reads the actual casting hand', async () => {
  const { ordinaryRangedGripJob }=await import('./es4-hero-canvas-basic-approach.mjs')
  assert.equal(ordinaryRangedGripJob('wizard',true),'wizard')
  assert.equal(ordinaryRangedGripJob('wizard',false),undefined)
  assert.equal(ordinaryRangedGripJob('ranger',true),'ranger')
  assert.equal(ordinaryRangedGripJob('shadowblade',true),undefined)
})

test('opt-in Knight formation keeps the real swipe at range without changing the default route', async () => {
  const { ordinaryMeleeBasicPilot }=await import('./es4-hero-canvas-basic-approach.mjs')
  assert.equal(ordinaryMeleeBasicPilot('knight',false),undefined)
  const options=ordinaryMeleeBasicPilot('knight',true)
  assert.ok(options?.clearanceRatio>=.35)
  const frame=x=>({position:{x:0,y:0},spacing:{range:95,targets:[target(x,0)]}})
  assert.equal(basicApproach(frame(-27),[-1,0],undefined,options).hold,false)
  assert.deepEqual(basicApproach(frame(-72),[-1,0],undefined,options),{hold:true})
})

test('opt-in Summoner basic formation uses the true magic-grip job without changing its normal route', async()=>{
  const { ordinaryRangedGripJob }=await import('./es4-hero-canvas-basic-approach.mjs')
  assert.equal(ordinaryRangedGripJob('spirit-summoner',true),'spirit-summoner')
  assert.equal(ordinaryRangedGripJob('spirit-summoner',false),undefined)
})

test('keeps the proven default touch route unless the selected QA case opts into verified pad movement', async () => {
  const { ordinaryBasicUsesVerifiedPad }=await import('./es4-hero-canvas-basic-approach.mjs')
  assert.equal(ordinaryBasicUsesVerifiedPad(),false)
  assert.equal(ordinaryBasicUsesVerifiedPad('0'),false)
  assert.equal(ordinaryBasicUsesVerifiedPad('1'),true)
  assert.throws(()=>ordinaryBasicUsesVerifiedPad('auto'),RangeError)
})

test('opt-in West Wizard keeps a safe real recovery gap from the nearest damaging enemy', async () => {
  const { ordinaryRangedClearancePilot } = await import('./es4-hero-canvas-basic-approach.mjs')
  const options=ordinaryRangedClearancePilot('wizard','w',true)
  assert.equal(ordinaryRangedClearancePilot('wizard','se',true),undefined)
  assert.equal(ordinaryRangedClearancePilot('wizard','w',false),undefined)
  const grips={left:{x:-35,y:-58},right:{x:35,y:-58}}
  const frame=x=>({position:{x:0,y:0},spacing:{range:165,targets:[target(x,-58)]}})
  const tooClose=frame(-50)
  assert.deepEqual(basicApproach(tooClose,[-1,0],grips),{hold:true})
  const correction=basicApproach(tooClose,[-1,0],grips,options)
  assert.equal(correction.hold,false)
  assert.ok(correction.direction[0]>0)
  assert.deepEqual(basicApproach(frame(-120),[-1,0],grips,options),{hold:true})
})
