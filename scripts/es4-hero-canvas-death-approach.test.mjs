import test from 'node:test'
import assert from 'node:assert/strict'
import { usePreciseTerminalBearing, chooseNearDeathPosition as choose } from './es4-hero-canvas-death-approach.mjs'
const actor = {position:{x:0,y:0}}
const target=(x,y,radius=12)=>({x,y,radius})
test('holds an aligned near-combat threat instead of running through it', () => {
  assert.deepEqual(choose({...actor,targets:[target(24,23)]},[1,1]),[0,0,.24])
})
test('an aligned distant enemy cannot outweigh a closer wrong-facing threat', () => {
  assert.notDeepEqual(choose({...actor,targets:[target(160,160),target(-55,0)]},[1,1]),[1,1,.3])
})
test('an empty field advances on the requested heading', () => {
  assert.deepEqual(choose({...actor,targets:[]},[-1,-1]),[-1,-1,.3])
})

test('holds exact terminal pressure only if the nearest live threat actually shares the requested heading',async()=>{
  const {chooseWeakTerminalStep:choose}=await import('./es4-hero-canvas-death-approach.mjs')
  const frame={position:{x:0,y:0},facing:2,targets:[{x:0,y:33,radius:12}]}
  assert.deepEqual(choose(frame,[0,1],2),[0,0,.13])
  assert.deepEqual(choose({...frame,facing:4},[0,1],2),[0,1,.075])
  const flank=choose({...frame,targets:[{x:-18,y:0,radius:12},{x:4,y:65,radius:12}]},[0,1],2)
  assert.notDeepEqual(flank,[0,0,.13])
  assert.ok(flank[2]<=.21)
})

test('allows explicitly precise controls for any hero without changing normal default approaches',()=>{
  assert.equal(usePreciseTerminalBearing('knight', true, 15),true)
  assert.equal(usePreciseTerminalBearing('wizard', true, 30),true)
  assert.equal(usePreciseTerminalBearing('knight', false, 15),false)
  assert.equal(usePreciseTerminalBearing('crimson-paladin', false, 15),true)
  assert.equal(usePreciseTerminalBearing('knight', true, 50),false)
})

test('earlier terminal turn is still bounded to injured living bodies and explicit real-input runs', async () => {
  const { useCommittedTerminalHeading: use } = await import('./es4-hero-canvas-death-approach.mjs')
  assert.equal(use(true,31),false)
  assert.equal(use(true,31,42),true)
  assert.equal(use(false,12,42),false)
  assert.equal(use(true,0,42),false)
  assert.equal(use(true,43,42),false)
  assert.throws(()=>use(true,31,64),RangeError)
})

test('continuous low-health input has a bounded opt-in duration and preserves the original default', async () => {
  const { committedTerminalHoldSeconds } = await import('./es4-hero-canvas-death-approach.mjs')
  assert.equal(committedTerminalHoldSeconds(), .215)
  assert.equal(committedTerminalHoldSeconds('0.82'), .82)
  for (const raw of ['0', '1.3', 'Infinity', 'bogus', '']) {
    assert.throws(() => committedTerminalHoldSeconds(raw), RangeError)
  }
})
