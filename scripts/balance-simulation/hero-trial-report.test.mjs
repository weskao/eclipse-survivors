import assert from 'node:assert/strict'
import { test } from 'node:test'
import { trialMatrix, collectTrialEvidence } from './hero-trial-report.mjs'

const context = { codeSha: 'code', configSha: 'config' }
const rows = () => trialMatrix().map(({ kind, hero, tier, stage, seed, policy, timedKnightGuard, tacticalRanger }) => ({
  kind, hero, row: { ...context, heroId: hero, tier, stage, seed, policy, timedKnightGuard, tacticalRanger,
    outcome: 'censored', stars: null, roleEvents: 0 }
}))
test('requires the exact 402 observations including later tiers and both paired policies', () => {
  const data = rows()
  const result = collectTrialEvidence(data, context)
  assert.equal(result.expected, 402)
  assert.equal(result.valid, 402)
  assert.equal(result.ok, true)
  assert.equal(result.groups['knight:1'].censored, 45)
  assert.equal(result.groups['knight:guard'].censored, 30)
  assert.equal(result.groups['ranger:3'].censored, 6)
  assert.equal(result.groups['ranger:movement-false'].censored, 15)
  assert.equal(result.groups['ranger:movement-true'].censored, 15)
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
