import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseQuietRunHop, describePaintGaps } from './es4-hero-canvas-run-quiet.mjs'

test('keeps an already open Southwest path and first seeks room if aiming',()=>{
  const open={position:{x:0,y:0},range:195,targets:[{x:450,y:-350,radius:22}], aiming:false}
  assert.equal(chooseQuietRunHop(open,[-1,1]),null)
  const close={...open,aiming:true,targets:[{x:-80,y:80,radius:22}]}
  const route=chooseQuietRunHop(close,[-1,1])
  assert.ok(route)
  assert.notDeepEqual(route,[-1,1], 'do not run through the active target first')
})

test('separates combat paint gaps from quiet travel and unknown observations',()=>{
  const states=[
    {tick:11,pose:'cast',aiming:true,velocity:{x:-20,y:20}},
    {tick:12,pose:'run',aiming:false,velocity:{x:-20,y:20}},
    {tick:13,pose:'run',aiming:true,velocity:{x:-20,y:20}},
    {tick:14,pose:'run',aiming:false,velocity:{x:20,y:20}},
  ]
  assert.deepEqual(describePaintGaps([{tick:10},{tick:16}],states,[-1,1]),
    {total:5,combatPose:1,aimPreview:1,alignedRunWithoutPaint:1,other:1,unknown:1})
})

test('a single-layout rerun keeps its own receipts and cannot stand in for a paired run', async () => {
  const { runProfiles, runReceiptDirectory, allRunProfilesPassed } = await import('./es4-hero-canvas-run-quiet.mjs')
  const paired = runProfiles()
  const portrait = runProfiles('portrait')
  assert.deepEqual(paired, ['desktop', 'portrait'])
  assert.deepEqual(portrait, ['portrait'])
  assert.deepEqual(runProfiles('desktop'), ['desktop'])
  assert.throws(() => runProfiles('both'), /desktop or portrait/)
  assert.throws(() => runProfiles(''), /desktop or portrait/)
  const base = 'artifacts/es4-hero-canvas-run-wizard-ne-quiet'
  assert.equal(runReceiptDirectory(base), base)
  assert.equal(runReceiptDirectory(base, 'portrait'), base + '-portrait')
  assert.equal(runReceiptDirectory(base, 'desktop'), base + '-desktop')
  const localPass = { name: 'portrait', pass: true }
  assert.equal(allRunProfilesPassed(portrait, [localPass]), true)
  assert.equal(allRunProfilesPassed(paired, [localPass]), false)
  assert.equal(allRunProfilesPassed(paired, [localPass, localPass]), false)
  assert.equal(allRunProfilesPassed(paired, [localPass, { name: 'desktop', pass: true }]), true)
  assert.equal(allRunProfilesPassed(paired, [localPass, { name: 'desktop', pass: false }]), false)
})

test('saves completed profiles before browser teardown and never upgrades a failed layout', async () => {
  const { checkpointRunProfile } = await import('./es4-hero-canvas-run-quiet.mjs')
  const events = []
  const desktop = { name: 'desktop', pass: true, cels: 10 }
  const portrait = { name: 'portrait', pass: false, error: 'Target crashed' }
  const profiles = [desktop, portrait]
  const warning = await checkpointRunProfile(profiles,
    async receipts => events.push(receipts.map(({ name, pass }) => [name, pass])),
    async () => { events.push('close'); await new Promise(() => {}) }, 15)
  assert.deepEqual(events, [[['desktop', true], ['portrait', false]], 'close'])
  assert.match(warning, /renderer context close.*15 ms/)
  assert.equal(profiles[1].pass, false)
})

test('a disk failure cannot fabricate a persisted run proof and still attempts cleanup', async () => {
  const { checkpointRunProfile } = await import('./es4-hero-canvas-run-quiet.mjs')
  let closed = false
  const disk = new Error('no space')
  await assert.rejects(checkpointRunProfile([{ name: 'desktop', pass: true }],
    async () => { throw disk }, async () => { closed = true }), error => error === disk)
  assert.equal(closed, true)
})
