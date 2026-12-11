import assert from 'node:assert/strict'
import { test } from 'node:test'
import { failedCasesForReplay, planOrdinaryCases, plainBattleUrl, readCommittedClips } from './es4-hero-canvas-ordinary-regress.mjs'
import { IdleGameplayInterruption, chooseIdleSpacing, shouldRetryIdleExpedition } from './es4-hero-canvas-idle-approach.mjs'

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

test('falls back to a shared West play only when there is no exact native pack', () => {
  const eastOnly = [clip('shadowblade','run','e',10)]
  const fallback = planOrdinaryCases(eastOnly)
  assert.equal(fallback.length, eastOnly.length + 1)
  const [west] = fallback.filter(x=>x.reflected)
  assert.equal(west.env.ES4_CANVAS_RUN_DIRECTION,'w')
  assert.equal(west.env.ES4_CANVAS_REQUIRE_ORDINARY_LOOP,'1')
  assert.equal(west.env.ES4_CANVAS_RUN_EXPECT_EXACT_SOURCE,'east-reflection')
  assert.match(west.manifest,/shadowblade\/run-e/)
  const packs = [...eastOnly, clip('shadowblade','run','w',10)]
  const exact = planOrdinaryCases(packs)
  assert.equal(exact.length,packs.length)
  const nativeWest = exact.find(e=>e.direction==='w')
  assert.equal(nativeWest.skip,undefined)
  assert.equal(nativeWest.reflected,false)
  assert.equal(nativeWest.env.ES4_CANVAS_RUN_EXPECT_EXACT_SOURCE,'native')
  assert.match(nativeWest.manifest,/run-w/)
})

test('committed West Shadowblade run dispatches exactly one native proof', () => {
  const native = readCommittedClips()
  const cases = planOrdinaryCases(native,{heroes:['shadowblade'],actions:['run'],directions:['w']})
  assert.equal(cases.length, 1)
  assert.equal(cases[0].env.ES4_CANVAS_REQUIRE_ORDINARY_LOOP,'1')
  assert.equal(cases[0].env.ES4_CANVAS_RUN_EXPECT_EXACT_SOURCE,'native')
  assert.equal(cases[0].reflected,false)
  assert.match(cases[0].manifest,/shadowblade\/run-w/)
})

test('dispatches each ordinary runner without substituting a different hero or action', () => {
  const cases = planOrdinaryCases([clip('wizard','idle','ne',8),clip('wizard','q','ne',12),
    clip('wizard','death','s',8),clip('wizard','victory','s',8),clip('ranger','basic','s',12),
    clip('knight','dash','n',6)])
  assert.equal(cases.filter(x=>x.skip).length, 0)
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
  const idle = cases.find(e => e.action === 'idle')
  assert.equal(idle.env.ES4_CANVAS_IDLE_DIRECTION,'ne')
  assert.equal(idle.env.ES4_CANVAS_IDLE_ROUTE,'spacing')
  assert.match(idle.manifest,/idle-ne/)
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

test('quiet-spacing rehearsal uses copied threat geometry and never invents an idle draw', () => {
  const hero = { x:0, y:0 }
  const live = { range:430, aiming:true, targets:[{ x:-100, y:0, radius:18 }] }
  const before = JSON.stringify(live)
  const plan = chooseIdleSpacing(hero,live,7)
  assert.equal(plan.quiet,false)
  assert.equal(plan.route.dx,1)
  assert.equal(plan.route.dy,0)
  assert.equal(JSON.stringify(live),before)
  assert.equal(chooseIdleSpacing(hero,{range:430,aiming:false,targets:[]},8).quiet,true)
  assert.equal(chooseIdleSpacing(hero,{range:430,aiming:true,targets:[]},8).quiet,false)
  assert.equal(chooseIdleSpacing(hero,null,8),null)
})

test('a nominally clear spot is not quiet when the required turn walks into attack range', () => {
  const pos = { x:0, y:0 }
  const geometry = { range:100, aiming:false, targets:[{ x:0, y:200, radius:10 }] }
  assert.equal(chooseIdleSpacing(pos,geometry,8,75,[0,-1]).quiet,true)
  assert.equal(chooseIdleSpacing(pos,geometry,8,75,[0,1]).quiet,false)
})

test('ordinary idle retries only genuine interruptions, only once and never after browser errors', () => {
  const failure = new IdleGameplayInterruption('crowd remained in range')
  const first = { failure, pageErrorCount:0, attempt:1, limit:2 }
  assert.equal(shouldRetryIdleExpedition(first),true)
  assert.equal(shouldRetryIdleExpedition({ ...first, limit:1 }),false)
  assert.equal(shouldRetryIdleExpedition({ ...first, attempt:2 }),false)
  assert.equal(shouldRetryIdleExpedition({ ...first, pageErrorCount:1 }),false)
  assert.equal(shouldRetryIdleExpedition({ ...first, failure:new Error('crop does not match manifest') }),false)
})

test('selects the real quiet travel approach for the interrupted Summoner diagonals only', () => {
  const cases = planOrdinaryCases([
    clip('spirit-summoner','run','nw',10), clip('spirit-summoner','run','sw',10),
    clip('spirit-summoner','run','w',10), clip('knight','run','nw',10)
  ])
  assert.deepEqual(cases.filter(c=>c.env.ES4_CANVAS_RUN_QUIET==='1').map(c=>c.direction),['nw','sw'])
  assert.ok(cases.every(c=>c.env.ES4_CANVAS_REQUIRE_ORDINARY_LOOP==='1'))
})

test('Northwest Ranger uses real spacing inputs without relaxing the exact run loop', () => {
  const [c] = planOrdinaryCases([clip('ranger','run','nw',10)])
  assert.equal(c.env.ES4_CANVAS_RUN_QUIET,'1')
  assert.equal(c.env.ES4_CANVAS_REQUIRE_ORDINARY_LOOP,'1')
  assert.equal(c.env.ES4_CANVAS_RUN_EXPECT_EXACT_SOURCE,'native')
})

test('Northwest Wizard can find a quiet path while still requiring a full native run', () => {
  const [c] = planOrdinaryCases([clip('wizard','run','nw',10)])
  assert.equal(c.env.ES4_CANVAS_RUN_QUIET,'1')
  assert.equal(c.env.ES4_CANVAS_REQUIRE_ORDINARY_LOOP,'1')
})

test('Southwest Paladin basic uses the actual Standard expedition, not a staged strike', () => {
  const [c] = planOrdinaryCases([clip('crimson-paladin','basic','sw',12)])
  assert.equal(c.env.ES4_CANVAS_BASIC_EXPEDITION,'standard')
  assert.equal(c.env.ES4_CANVAS_BASIC_HERO,'crimson-paladin')
  assert.equal(c.env.ES4_CANVAS_BASIC_DIRECTION,'sw')
  assert.match(c.script,/basic-browser\.mjs$/)
})

test('replays all committed victory directions on the ordinary exact-facing runner', () => {
  const native = readCommittedClips().filter(({data}) => data.pose === 'victory')
  const cases = planOrdinaryCases(native, { actions: ['victory'] })
  const expected = {
    'crimson-paladin': ['e','n','ne','nw','s','se','sw','w'],
    knight: ['s'],
  }
  assert.equal(cases.length, native.length)
  for (const [hero, headings] of Object.entries(expected)) {
    for (const direction of headings) assert.ok(cases.some(c => c.hero === hero && c.direction === direction))
  }
  for (const c of cases) {
    assert.equal(c.skip, undefined)
    assert.equal(c.script, 'scripts/es4-hero-canvas-victory-browser.mjs')
    assert.deepEqual(c.env, { ES4_CANVAS_VICTORY_HERO: c.hero, ES4_CANVAS_VICTORY_DIRECTION: c.direction })
    assert.ok(c.manifest.endsWith('/' + c.hero + '/victory-' + c.direction + '/manifest.json'))
    assert.ok(Number.isFinite(c.timeoutMs) && c.timeoutMs >= 600_000 && c.timeoutMs <= 900_000)
  }
})
