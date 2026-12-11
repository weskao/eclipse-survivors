import test from 'node:test'
import assert from 'node:assert/strict'
import { awaitArmedChoice } from './es4-hero-canvas-basic-reward.mjs'

test('waits beyond the real pointer guard and uses an unchanged real offer', async () => {
  const events=[]
  assert.equal(await awaitArmedChoice(
    async()=>{events.push('visible');return 'upgrades-1'},
    async ms=>events.push(ms),
    async()=>{events.push('select')},500),true)
  assert.deepEqual(events,['visible',534,'visible','select'])
})
test('never clicks a replaced or disappeared offer after the arming window',async()=>{
  let picked=false
  const offers=['old','new']
  assert.equal(await awaitArmedChoice(async()=>offers.shift(),async()=>{},async()=>{picked=true},500),false)
  assert.equal(picked,false)
})

test('ordinary running can continue through real relic and world offers without pressing a hidden level card', async () => {
  const { ordinaryRunChoice, selectOrdinaryRunChoice } = await import('./es4-hero-canvas-basic-reward.mjs')
  const events = []
  const step = async state => selectOrdinaryRunChoice(async () => state, async ms => events.push(ms),
    async kind => events.push(kind), 500)
  assert.equal(ordinaryRunChoice({ mode: 'level', relic: 'sealed-amber', level: 'hidden-choice' }), 'relic')
  assert.equal(ordinaryRunChoice({ mode: 'level', emptyRelic: 'true' }), 'emptyRelic')
  assert.equal(ordinaryRunChoice({ mode: 'play', level: 'some-hidden-choice' }), null)
  assert.equal(ordinaryRunChoice({ mode: 'result', world: 'stale-world' }), null)
  assert.equal(await step({ mode: 'level', relic: 'sealed-amber' }), true)
  assert.equal(await step({ mode: 'level', emptyRelic: 'true' }), true)
  assert.equal(await step({ mode: 'play', world: 'monolith' }), true)
  assert.equal(await step({ mode: 'level', level: 'power' }), true)
  assert.equal(await step({ mode: 'level' }), false)
  assert.deepEqual(events, ['relic', 'emptyRelic', 534, 'world', 534, 'level'])
})

test('does not touch a reward that changed while the genuine arming window elapsed', async () => {
  const { selectOrdinaryRunChoice } = await import('./es4-hero-canvas-basic-reward.mjs')
  const snapshots = [{ mode: 'level', level: 'old' }, { mode: 'level', level: 'new' }]
  assert.equal(await selectOrdinaryRunChoice(async () => snapshots.shift(), async () => {},
    async () => assert.fail('stale reward clicked'), 500), false)
})

test('optional stationary-cast QA selects only an actual earned range or protection offer',async()=>{
  const { preferredOrdinaryBasicOffer: pick }=await import('./es4-hero-canvas-basic-reward.mjs')
  assert.equal(pick(['haste','shield','range'],false),0)
  assert.equal(pick(['haste','shield','range'],true),2)
  assert.equal(pick(['magnet','heal','shield'],true),2)
  assert.equal(pick(['magnet','new-offer'],true),0)
  assert.equal(pick([],true),-1)
})
