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
