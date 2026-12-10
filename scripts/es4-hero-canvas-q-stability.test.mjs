import assert from 'node:assert/strict'
import test from 'node:test'
import { stableQReadiness, readyQControl } from './es4-hero-canvas-q-stability.mjs'
const frame = (tick, aim=4, ready=true, mode='play') => ({ tick, aim, ready, mode })
test('ensures exact current ready aim persisted across actual consecutive render ticks', () => {
  assert.equal(stableQReadiness([frame(7),frame(8),frame(9)],4,9),true)
  assert.equal(stableQReadiness([frame(7),frame(8),frame(9)],4,11),false)
  assert.equal(stableQReadiness([frame(7),frame(7),frame(9)],4,9),false)
  assert.equal(stableQReadiness([frame(6),frame(8),frame(9)],4,9),false)
})
test('a retarget, paused game, or cold asset must not count as stable readiness', () => {
  for (const prior of [frame(8,3),frame(8,4,false),frame(8,4,true,'paused')])
    assert.equal(stableQReadiness([frame(7),prior,frame(9)],4,9),false)
  assert.equal(stableQReadiness([frame(8),frame(9)],4,9),false)
})

test('after a large genuine retreat, corrects toward a real off-axis target using shorter walks', async () => {
  const { ordinaryQMovement } = await import('./es4-hero-canvas-q-stability.mjs')
  const read = { direction: [0, -1], distance: 30 }
  assert.deepEqual(ordinaryQMovement([-1, 0], 242, undefined, 0), { vector: [-1, 0], distance: 242, dash: true })
  assert.deepEqual(ordinaryQMovement([-1, 0], 190, read, 1), { vector: [0, 1], distance: 30, dash: false })
  assert.deepEqual(ordinaryQMovement([-1, 0], 115, { hold: true }, 2), null)
  assert.deepEqual(ordinaryQMovement([-1, 0], 115, null, 2), { vector: [-1, 0], distance: 115, dash: false })
})

test('uses only a visible, real ready Q control in the sampled frame', () => {
  const box={left:5, top:10, width:40, height:32}
  assert.equal(readyQControl(false,box,true),null)
  assert.equal(readyQControl(true,box,false),null)
  assert.equal(readyQControl(true,{...box,width:0},true),null)
  assert.deepEqual(readyQControl(true,box,true),{x:25,y:26})
})
