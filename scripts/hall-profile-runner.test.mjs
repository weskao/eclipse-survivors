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
