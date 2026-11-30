import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compareRuns, summarizeScreening } from './report.mjs'

const context = { policyVersion: 'v1', fixtureVersion: 'v1', stepSeconds: 1 / 60, flags: 'hall-isolated' }
const row = (seed, outcome, dps = 10) => ({
  heroId: 'knight', stage: 'fresh', mode: 'endless', policy: 'casual', seed,
  horizonSeconds: 900, outcome, metrics: outcome === 'error' ? {} : { dps },
})
const batch = (runs, changes = {}) => ({ ...context, configSha: 'baseline', runs, ...changes })

test('pairs by scenario, not row position, and reports actual paired deltas', () => {
  const before = batch([row(1, 'loss', 10), row(2, 'censored', 20)])
  const after = batch([row(2, 'censored', 24), row(1, 'win', 12)], { configSha: 'candidate' })
  const result = compareRuns(before, after)
  assert.equal(result.pairs, 2)
  assert.deepEqual(result.metrics.dps, { count: 2, medianBefore: 15, medianAfter: 18, medianDelta: 3, p90Delta: 4 })
  assert.deepEqual(result.beforeOutcomes, { win: 0, loss: 1, censored: 1, error: 0 })
  assert.deepEqual(result.afterOutcomes, { win: 1, loss: 0, censored: 1, error: 0 })
})

test('rejects missing, duplicate or incompatible scenario and context pairs', () => {
  const before = batch([row(1, 'loss'), row(2, 'censored')])
  for (const invalid of [batch([row(1, 'loss')]), batch([row(1, 'loss'), row(1, 'loss')]), batch([row(1, 'loss'), row(3, 'loss')]), batch(before.runs, { policyVersion: 'v2' }), batch(before.runs, { fixtureVersion: 'v2' }), batch(before.runs, { stepSeconds: 0.1 }), batch(before.runs, { flags: 'legacy' })]) {
    assert.throws(() => compareRuns(before, invalid), RangeError)
  }
})

test('retains errors and censored outcomes without inventing missing metrics or hardware data', () => {
  const before = batch([row(1, 'error'), row(2, 'censored', 0)])
  const after = batch([row(1, 'win', 30), row(2, 'censored', 5)])
  const result = compareRuns(before, after)
  assert.equal(result.pairs, 2)
  assert.equal(result.beforeOutcomes.error, 1)
  assert.equal(result.afterOutcomes.censored, 1)
  assert.equal(result.metrics.dps.count, 1)
  assert.equal(result.metrics.dps.medianDelta, 5)
  assert.equal(result.deviceMetrics, 'not measured')
})

test('rejects incomplete scenario identity rather than treating missing values as equal', () => {
  const incomplete = row(1, 'win')
  delete incomplete.seed
  assert.throws(() => compareRuns(batch([incomplete]), batch([incomplete])), RangeError)
})

test('screening reports missing and errored rows separately and preserves per-cell metrics', () => {
  const expected = [row(1, 'loss'), row(2, 'loss'), { ...row(1, 'loss'), heroId: 'wizard' }, { ...row(2, 'loss'), heroId: 'wizard' }]
  const measured = [row(1, 'loss', 10), row(2, 'censored', 30), { ...row(1, 'error'), heroId: 'wizard' }]
  const report = summarizeScreening(expected, measured)
  assert.equal(report.expected, 4)
  assert.equal(report.measured, 2)
  assert.equal(report.missing, 1)
  assert.equal(report.outcomes.error, 1)
  assert.equal(report.complete, false)
  assert.deepEqual(report.cells[0].metrics.dps, { count: 2, median: 20, p90: 30 })
  assert.equal(report.cells[1].metrics.dps, undefined)
  assert.equal(report.cells[1].missing, 1)
  assert.throws(() => summarizeScreening(expected, [...measured, measured[0]]), RangeError)
  assert.throws(() => summarizeScreening(expected, [...measured, row(3, 'loss')]), RangeError)
  assert.equal(summarizeScreening(expected, expected).complete, true)
})

test('paired report separates cells and records code identities even with the same config tree', () => {
  const wizard = (seed, outcome, dps) => ({ ...row(seed, outcome, dps), heroId: 'wizard' })
  const before = batch([row(1, 'loss', 10), row(2, 'error'), wizard(1, 'win', 40), wizard(2, 'loss', 50)], { codeSha: 'old' })
  const after = batch([wizard(2, 'loss', 30), row(2, 'win', 25), row(1, 'loss', 15), wizard(1, 'win', 45)], { codeSha: 'new' })
  const result = compareRuns(before, after)
  assert.equal(result.baselineSha, result.candidateSha)
  assert.equal(result.baselineCodeSha, 'old')
  assert.equal(result.candidateCodeSha, 'new')
  assert.equal(result.measuredPairs, 3)
  assert.equal(result.errorPairs, 1)
  assert.equal(result.cells.length, 2)
  assert.equal(result.cells[0].metrics.dps.medianDelta, 5)
  assert.equal(result.cells[0].measuredPairs, 1)
  assert.equal(result.cells[0].beforeOutcomes.error, 1)
  assert.equal(result.cells[0].afterOutcomes.win, 1)
  assert.equal(result.cells[1].metrics.dps.medianDelta, -7.5)
  assert.equal(result.metrics.dps.count, 3)
})
