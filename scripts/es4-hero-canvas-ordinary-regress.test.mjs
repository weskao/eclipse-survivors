import assert from 'node:assert/strict'
import { test } from 'node:test'
import { planOrdinaryCases, plainBattleUrl, readCommittedClips } from './es4-hero-canvas-ordinary-regress.mjs'

function clip(hero, pose, heading, count) {
  return { path: `${hero}/${pose}-${heading}`, data: {
    heroId: hero, pose, direction: ['e','se','s','sw','w','nw','n','ne'].indexOf(heading), frames: Array(count).fill({}),
  } }
}

test('uses only the ordinary Battle entry and rejects query flags and distant URLs', () => {
  assert.equal(plainBattleUrl('http://localhost:46243/').pathname,'/')
  for (const bad of ['http://example.com/', 'http://localhost/?es4HeroRigQa=1', 'http://localhost/#test', 'http://localhost/alternate'])
    assert.throws(() => plainBattleUrl(bad))
})

test('includes the explicit shared West play without claiming an additional native pack', () => {
  const native = readCommittedClips()
  const current = planOrdinaryCases(native)
  const shared = current.filter(x=>x.reflected)
  assert.equal(current.length, native.length + shared.length)
  assert.equal(shared.length, 1)
  const [west] = planOrdinaryCases(readCommittedClips(), { heroes:['shadowblade'], actions:['run'], directions:['w'] })
  assert.equal(west.env.ES4_CANVAS_RUN_DIRECTION,'w')
  assert.equal(west.env.ES4_CANVAS_REQUIRE_ORDINARY_LOOP,'1')
  assert.equal(west.env.ES4_CANVAS_RUN_EXPECT_EXACT_SOURCE,'east-reflection')
  assert.match(west.manifest,/shadowblade\/run-e/)
  const declared = planOrdinaryCases([clip('shadowblade','run','e',10),clip('shadowblade','run','w',10)])
  const nativeWest = declared.find(e=>e.direction==='w')
  assert.equal(nativeWest.skip,undefined)
  assert.equal(nativeWest.reflected,false)
  assert.equal(nativeWest.env.ES4_CANVAS_RUN_EXPECT_EXACT_SOURCE,'native')
  assert.match(nativeWest.manifest,/run-w/)
})

test('labels unimplemented ordinary runners and never substitutes a different hero or action', () => {
  const cases = planOrdinaryCases([clip('wizard','idle','ne',8),clip('wizard','q','ne',12),
    clip('wizard','death','s',8),clip('wizard','victory','s',8),clip('ranger','basic','s',12),
    clip('knight','dash','n',6)])
  assert.equal(cases.filter(x=>x.skip).length, 3)
  const dash = cases.find(e => e.action === 'dash')
  const death = cases.find(e => e.action === 'death')
  const q = cases.find(e => e.action === 'q')
  assert.equal(dash.env.ES4_CANVAS_DASH_DIRECTION,'n')
  assert.equal(death.env.ES4_CANVAS_DEATH_HERO,'wizard')
  assert.equal(death.env.ES4_CANVAS_DEATH_DIRECTION,'s')
  assert.equal(death.skip,undefined)
  assert.equal(q.env.ES4_CANVAS_Q_HERO,'wizard')
  assert.equal(q.env.ES4_CANVAS_Q_DIRECTION,'ne')
  assert.match(q.manifest,/q-ne/)
  assert.throws(() => planOrdinaryCases([clip('ranger','dash','s',7)]),/Invalid authored case/)
  assert.throws(() => planOrdinaryCases([clip('ranger','dash','s',6),clip('ranger','dash','s',6)]),/Duplicate/)
})
