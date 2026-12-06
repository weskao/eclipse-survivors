import assert from 'node:assert/strict'
import { test } from 'node:test'
import { failedCasesForReplay, planOrdinaryCases, plainBattleUrl, readCommittedClips } from './es4-hero-canvas-ordinary-regress.mjs'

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
  assert.equal(cases.filter(x=>x.skip).length, 2)
  const dash = cases.find(e => e.action === 'dash')
  const death = cases.find(e => e.action === 'death')
  const basic = cases.find(e => e.action === 'basic')
  assert.equal(basic.env.ES4_CANVAS_BASIC_HERO,'ranger')
  assert.equal(basic.env.ES4_CANVAS_BASIC_DIRECTION,'s')
  assert.match(basic.script,/es4-hero-canvas-basic-browser/)
  assert.match(basic.manifest,/ranger\/basic-s/)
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

test('failed retries resolve the latest exact case, not old sources or passed evidence', () => {
  const cases = planOrdinaryCases([
    clip('wizard','idle','s',8), clip('crimson-paladin','idle','s',8),
    clip('crimson-paladin','run','s',10), clip('crimson-paladin','dash','n',6),
  ])
  const old = { revision: 'a'.repeat(40), url: 'http://localhost:46261/', results: [
    { hero:'crimson-paladin', action:'idle', direction:'s', status:'failed', manifest:'/not-a-current-source' },
    { hero:'crimson-paladin', action:'run', direction:'s', status:'passed' },
    { hero:'crimson-paladin', action:'dash', direction:'n', status:'skipped' },
    { hero:'wizard', action:'dash', direction:'ne', status:'failed' },
  ] }
  const [retry, extra] = failedCasesForReplay(cases, old)
  assert.equal(extra, undefined)
  assert.equal(retry.hero, 'crimson-paladin')
  assert.equal(retry.action, 'idle')
  assert.match(retry.manifest,/crimson-paladin\/idle-s\/manifest.json/)
  assert.throws(() => failedCasesForReplay(cases, { ...old, url: old.url + '?es4HeroRigQa=1' }), /ordinary Battle/)
  assert.throws(() => failedCasesForReplay(cases, { ...old, results: [old.results[0], old.results[0]] }), /Duplicate failed/)
  assert.throws(() => failedCasesForReplay(cases, { ...old, results: [{ ...old.results[0], direction:'nw2' }] }), /exact Battle case/)
})

test('every roster role and exact heading resolves to its own native basic proof', () => {
  const fixtures = [
    clip('knight','basic','s',12), clip('knight','basic','w',12), clip('ranger','basic','ne',12),
    clip('wizard','basic','n',12), clip('shadowblade','basic','se',12),
    clip('spirit-summoner','basic','sw',12), clip('crimson-paladin','basic','e',12),
  ]
  const cases = planOrdinaryCases(fixtures)
  assert.equal(cases.length, fixtures.length)
  for (const entry of cases) {
    assert.equal(entry.skip, undefined)
    assert.equal(entry.env.ES4_CANVAS_BASIC_HERO, entry.hero)
    assert.equal(entry.env.ES4_CANVAS_BASIC_DIRECTION, entry.direction)
    assert.ok(entry.manifest.endsWith('/'+entry.hero+'/basic-'+entry.direction+'/manifest.json'))
    assert.equal(entry.script.includes('knight-basic'), entry.hero === 'knight' && entry.direction === 's')
  }
})
