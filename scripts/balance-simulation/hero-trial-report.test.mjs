import assert from 'node:assert/strict'
import { test } from 'node:test'
import { trialMatrix, collectTrialEvidence } from './hero-trial-report.mjs'

const context = { codeSha: 'code', configSha: 'config' }
const rows = () => trialMatrix().map(({ kind, hero, tier, stage, seed, policy, timedKnightGuard, tacticalRanger, survivalRanger }) => ({
  kind, hero, row: { ...context, heroId: hero, tier, stage, seed, policy, timedKnightGuard, tacticalRanger, survivalRanger,
    outcome: 'censored', stars: null, roleEvents: 0, seconds: 180 }
}))
test('requires the exact 432 observations including later tiers and all paired policies', () => {
  const data = rows()
  const result = collectTrialEvidence(data, context)
  assert.equal(result.expected, 432)
  assert.equal(result.valid, 432)
  assert.equal(result.ok, true)
  assert.equal(result.groups['knight:1'].censored, 45)
  assert.equal(result.groups['knight:guard'].censored, 30)
  assert.equal(result.groups['ranger:3'].censored, 6)
  assert.equal(result.groups['ranger:movement-false'].censored, 15)
  assert.equal(result.groups['ranger:movement-true'].censored, 15)
  assert.equal(result.groups['ranger:build-survival'].censored,15)
  assert.equal(result.groups['ranger:build-combined'].censored,15)
  assert.equal(collectTrialEvidence(data.slice(1), context).ok, false)
  assert.equal(collectTrialEvidence([...data, data[0]], context).ok, false)
})
test('rejects mismatched SHA, unexpected identities and error rows', () => {
  for (const patch of [{codeSha:'wrong'}, {configSha:'wrong'}, {seed:99}, {outcome:'error'}, {heroId:'ranger'}]) {
    const data = rows()
    Object.assign(data[0].row, patch)
    assert.equal(collectTrialEvidence(data, context).ok, false)
  }
})
test('keeps censored separate from losses and accepts only consistent stars', () => {
  const data = rows()
  data[0].row = {...data[0].row, outcome:'win', stars:{trialId:'hero-trial:knight:1', runId:'a',clear:true,role:true,time:true}, roleEvents:3}
  data[1].row = {...data[1].row, outcome:'loss', stars:{trialId:'hero-trial:knight:1', runId:'b',clear:false,role:true,time:false},roleEvents:1}
  const result = collectTrialEvidence(data, context)
  assert.equal(result.ok,true)
  assert.deepEqual(result.groups['knight:1'], {win:1,loss:1,censored:43,role:2,three:1})
  data[1].row.stars.time = true
  assert.equal(collectTrialEvidence(data, context).ok,false)
})

test('matches 15 survival candidates to existing fixed movement controls and rejects invalid candidate evidence',()=>{
  const cases=trialMatrix()
  const candidate=cases.filter(c=>c.kind==='ranger-build'&&!c.tacticalRanger)
  const control=cases.filter(c=>c.kind==='ranger-move'&&!c.tacticalRanger)
  assert.equal(candidate.length,15)
  assert.deepEqual(candidate.map(({stage,seed})=>[stage,seed]),control.map(({stage,seed})=>[stage,seed]))
  const data=rows(),i=data.findIndex(x=>x.kind==='ranger-build')
  assert.equal(collectTrialEvidence(data.filter((_,j)=>i!==j),context).ok,false)
  assert.equal(collectTrialEvidence([...data,data[i]],context).ok,false)
  data[i].row.survivalRanger=false
  assert.equal(collectTrialEvidence(data,context).ok,false)
})

test('rejects missing, negative or non-finite elapsed seconds in every screening group', () => {
  for (const kind of ['first','later','guard','ranger-move','ranger-build']) {
    for (const seconds of [undefined, null, -1, NaN, Infinity, '180']) {
      const data = rows(), entry = data.find(x => x.kind === kind)
      entry.row.seconds = seconds
      const result = collectTrialEvidence(data, context)
      assert.equal(result.ok, false, `${kind}: ${String(seconds)}`)
      assert.equal(result.valid, 431)
    }
  }
})

test('requires all 15 combined movement and survival build cases with exact paired controls',()=>{
  const cases=trialMatrix(),candidate=cases.filter(c=>c.kind==='ranger-build'&&c.tacticalRanger===true)
  const control=cases.filter(c=>c.kind==='ranger-move'&&c.tacticalRanger===true)
  assert.equal(candidate.length,15)
  assert.deepEqual(candidate.map(({stage,seed})=>[stage,seed]),control.map(({stage,seed})=>[stage,seed]))
  const data=rows(),i=data.findIndex(x=>x.kind==='ranger-build'&&x.row.tacticalRanger===true)
  assert.equal(collectTrialEvidence(data.filter((_,j)=>i!==j),context).ok,false)
  data[i].row.tacticalRanger=undefined
  assert.equal(collectTrialEvidence(data,context).ok,false)
})
