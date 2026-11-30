// Compare measured runs only; scenario identity must match independently of ordering.
const contextKeys = ['policyVersion', 'fixtureVersion', 'stepSeconds', 'flags']
const scenarioKeys = ['heroId', 'stage', 'mode', 'policy', 'seed', 'horizonSeconds']
const outcomes = () => ({ win: 0, loss: 0, censored: 0, error: 0 })

function indexRuns(runs) {
  const index = new Map()
  const counts = outcomes()
  for (const run of runs) {
    if (scenarioKeys.slice(0, 4).some(field => typeof run[field] !== 'string' || !run[field])
      || !Number.isInteger(run.seed) || run.seed < 0 || run.seed > 0xffffffff
      || !Number.isFinite(run.horizonSeconds) || run.horizonSeconds <= 0) throw new RangeError('Invalid scenario identity')
    const key = JSON.stringify(scenarioKeys.map(field => run[field]))
    if (index.has(key) || !Object.hasOwn(counts, run.outcome)) throw new RangeError('Duplicate scenario or invalid outcome')
    index.set(key, run)
    counts[run.outcome]++
  }
  return { index, counts }
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const i = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[i] : (sorted[i - 1] + sorted[i]) / 2
}

export function compareRuns(before, after) {
  if (contextKeys.some(key => before[key] == null || before[key] !== after[key]) || !before.configSha || !after.configSha) {
    throw new RangeError('Incompatible simulation context')
  }
  const a = indexRuns(before.runs), b = indexRuns(after.runs)
  if (!a.index.size || a.index.size !== b.index.size) throw new RangeError('Unmatched scenarios')
  const samples = new Map()
  for (const [key, left] of a.index) {
    const right = b.index.get(key)
    if (!right) throw new RangeError('Unmatched scenarios')
    if (left.outcome === 'error' || right.outcome === 'error') continue
    for (const [metric, value] of Object.entries(left.metrics)) {
      const candidate = right.metrics[metric]
      if (!Number.isFinite(value) || !Number.isFinite(candidate)) continue
      if (!samples.has(metric)) samples.set(metric, { before: [], after: [], delta: [] })
      const sample = samples.get(metric)
      sample.before.push(value)
      sample.after.push(candidate)
      sample.delta.push(candidate - value)
    }
  }
  return {
    baselineSha: before.configSha, candidateSha: after.configSha, pairs: a.index.size,
    beforeOutcomes: a.counts, afterOutcomes: b.counts,
    metrics: Object.fromEntries([...samples].map(([key, sample]) => {
      const sorted = [...sample.delta].sort((x, y) => x - y)
      return [key, { count: sorted.length, medianBefore: median(sample.before), medianAfter: median(sample.after), medianDelta: median(sorted), p90Delta: sorted[Math.ceil(sorted.length * 0.9) - 1] }]
    })),
    deviceMetrics: 'not measured',
  }
}

// Offline single-batch evidence: every expected scenario has one slot, including errors.
export function summarizeScreening(expected, runs) {
  const keyOf = row => JSON.stringify(scenarioKeys.map(field => row[field]))
  const cellOf = row => JSON.stringify(scenarioKeys.slice(0, 4).map(field => row[field]).concat(row.horizonSeconds))
  const expectedIndex = indexRuns(expected.map(row => ({ ...row, outcome: 'error' }))).index
  const { index, counts } = indexRuns(runs)
  const cells = new Map()
  for (const row of expected) {
    const key = cellOf(row)
    if (!cells.has(key)) {
      const { heroId, stage, mode, policy, horizonSeconds } = row
      cells.set(key, { heroId, stage, mode, policy, horizonSeconds, expected: 0, measured: 0, missing: 0, outcomes: outcomes(), samples: new Map() })
    }
    const cell = cells.get(key)
    cell.expected++
    const actual = index.get(keyOf(row))
    if (!actual) { cell.missing++; continue }
    cell.outcomes[actual.outcome]++
    if (actual.outcome === 'error') continue
    cell.measured++
    for (const [metric, value] of Object.entries(actual.metrics)) {
      if (!Number.isFinite(value)) continue
      if (!cell.samples.has(metric)) cell.samples.set(metric, [])
      cell.samples.get(metric).push(value)
    }
  }
  for (const key of index.keys()) if (!expectedIndex.has(key)) throw new RangeError('Unexpected scenario')
  const missing = expectedIndex.size - index.size
  return {
    expected: expectedIndex.size, measured: index.size - counts.error, missing, outcomes: counts,
    complete: missing === 0 && counts.error === 0,
    cells: [...cells.values()].map(({ samples, ...cell }) => ({
      ...cell, metrics: Object.fromEntries([...samples].map(([metric, values]) => {
        const sorted = values.sort((a, b) => a - b)
        return [metric, { count: sorted.length, median: median(sorted), p90: sorted[Math.ceil(sorted.length * .9) - 1] }]
      })),
    })),
    deviceMetrics: 'not measured',
  }
}
