import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runHallProfiles } from './hall-profile-runner.mjs'

function fakeDriver(events) {
  let id = 0
  return { async launch() {
    const current = ++id
    events.push(`launch:${current}`)
    return { id: current, async close() { events.push(`close:${current}`) } }
  } }
}
test('each viewport starts a fresh browser process and releases it before the next', async () => {
  const events = []
  await runHallProfiles(fakeDriver(events), {}, ['phone', 'tablet'], async (browser, profile) => {
    events.push(`${profile}:${browser.id}`)
  })
  assert.deepEqual(events, ['launch:1', 'phone:1', 'close:1', 'launch:2', 'tablet:2', 'close:2'])
})
test('a failed viewport closes its process and propagates the failure', async () => {
  const events = [], failure = new Error('target crashed')
  await assert.rejects(runHallProfiles(fakeDriver(events), {}, ['phone', 'tablet'], async () => { throw failure }), error => error === failure)
  assert.deepEqual(events, ['launch:1', 'close:1'])
})

test('controls start waits for the genuine settings backdrop to leave, then uses native input', async () => {
  const { activateControlsStart } = await import('./controls-start-profile.mjs')
  for(const touch of [true,false]){
    const events=[]
    await activateControlsStart({
      locator(selector){ return {
        async waitFor(options){events.push([selector,options.state])},
        async tap(){events.push([selector,'tap'])},
        async click(){events.push([selector,'click'])},
      }},
    }, touch)
    assert.deepEqual(events,[['.es2-backdrop-preferences','hidden'],['.es2-start',touch?'tap':'click']])
  }
})
test('controls start retains a real blocked-input failure untouched', async () => {
  const { activateControlsStart } = await import('./controls-start-profile.mjs')
  const failure=new Error('start still obstructed')
  await assert.rejects(activateControlsStart({
    locator(selector){return {async waitFor(){},async tap(){assert.equal(selector,'.es2-start');throw failure}}},
  },true), error=>error===failure)
})
