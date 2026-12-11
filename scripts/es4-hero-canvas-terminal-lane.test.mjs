import {test} from 'node:test'
import assert from 'node:assert/strict'
import {observedTerminalLane} from './es4-hero-canvas-terminal-lane.mjs'
const setup={hero:'crimson-paladin',pose:'death',settledFacing:4,requestedDirection:'sw',paints:[{
 path:'/docs/art-review/es4-hero-canvas/crimson-paladin/death-w/page-0.webp',
}]}
test('retains a genuine terminal proof only for its actual settled direction',()=>{
  assert.equal(observedTerminalLane(setup),null)
  assert.deepEqual(observedTerminalLane({...setup,observeActual:true}),{
    direction:'w',root:'/docs/art-review/es4-hero-canvas/crimson-paladin/death-w/',
  })
})
test('rejects unknown directions and mixed action or hero sources',()=>{
  assert.equal(observedTerminalLane({...setup,settledFacing:-1,observeActual:true}),null)
  assert.equal(observedTerminalLane({...setup,observeActual:true,pose:'victory'}),null)
  assert.equal(observedTerminalLane({...setup,observeActual:true,paints:[...setup.paints,{path:setup.paints[0].path.replace('paladin/death-w','paladin/death-sw')}]}),null)
})
