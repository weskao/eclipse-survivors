import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseIdleSpacing } from './es4-hero-canvas-idle-approach.mjs'

test('finds a diagonal corridor between two genuine enemy flanks', () => {
  const info = { range: 160, aiming: false, targets: [
    { x: -115, y: 0, radius: 18 },
    { x: 0, y: 115, radius: 18 },
  ] }
  const plan = chooseIdleSpacing({ x: 0, y: 0 }, info, 12, 150, [-1, 0])
  assert.equal(plan.quiet, false)
  assert.ok(plan.route.dx > 0 && plan.route.dy < 0, 'the firmest natural exit is northeast')
  assert.ok(Math.abs(Math.hypot(plan.route.dx, plan.route.dy) - 1) < 1e-10)
})

test('short spacing keeps a real safety gap without fleeing from an already safe clearing', async () => {
  const { idleSafetyMargin } = await import('./es4-hero-canvas-idle-approach.mjs')
  const position={x:0,y:0}, heading=[-1,0]
  const info={range:160,aiming:false,targets:[{x:310,y:0,radius:18}]}
  assert.equal(chooseIdleSpacing(position,info,10,idleSafetyMargin(true,false),heading).quiet,false)
  assert.equal(chooseIdleSpacing(position,info,10,idleSafetyMargin(true,true),heading).quiet,true)
  assert.equal(chooseIdleSpacing(position,{...info,aiming:true},10,idleSafetyMargin(true,true),heading).quiet,false)
})

test('Shadowblade can seek a real clearing only as an explicit non-isolated test route', async () => {
  const { useMeasuredIdleSpacing } = await import('./es4-hero-canvas-idle-approach.mjs')
  const base = { hero: 'shadowblade', spacing: true, isolated: false, shadowblade: true }
  assert.equal(useMeasuredIdleSpacing(base), true)
  assert.equal(useMeasuredIdleSpacing({ ...base, shadowblade: false }), false)
  assert.equal(useMeasuredIdleSpacing({ ...base, spacing: false }), false)
  assert.equal(useMeasuredIdleSpacing({ ...base, isolated: true }), false)
  assert.equal(useMeasuredIdleSpacing({ ...base, hero: 'wizard', shadowblade: false }), true)
})
