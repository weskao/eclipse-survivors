import assert from 'node:assert/strict'
import test from 'node:test'
import {paladinBossOpening} from './es4-hero-canvas-victory-boss-window.mjs'
const frame={time:96, hp:210, range:165, bossHP:85,warning:null,impacts:0}
const boss={x:235,y:0,radius:46}
test('handles an ordinary clear opening with trusted movement only',()=>{
  const next=paladinBossOpening({frame,boss,targets:[boss]})
  assert.deepEqual(next.vector,[1,0]);assert.equal(next.dash,false)
  const near={...boss,x:150}
  assert.deepEqual(paladinBossOpening({frame,boss:near,targets:[near]}).vector,[0,0])
})
test('does not act on approximate radar, a cue, fragile HP, or dangerous floor',()=>{
  for(const [f,b,h] of [
    [frame,{...boss,marker:true},[]],
    [{...frame,warning:'shadow-fan'},boss,[]],
    [{...frame,hp:82},boss,[]],
    [frame,boss,[{x:0,y:0,radius:60,weight:1}]]
  ]) assert.equal(paladinBossOpening({frame:f,boss:b,hazards:h}),null)
})
