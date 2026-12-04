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

function addPairedMetrics(samples, left, right) {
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

function pairedMetrics(samples) {
  return Object.fromEntries([...samples].map(([key, sample]) => {
    const sorted = [...sample.delta].sort((x, y) => x - y)
    return [key, { count: sorted.length, medianBefore: median(sample.before), medianAfter: median(sample.after), medianDelta: median(sorted), p90Delta: sorted[Math.ceil(sorted.length * 0.9) - 1] }]
  }))
}

export function compareRuns(before, after) {
  if (contextKeys.some(key => before[key] == null || before[key] !== after[key]) || !before.configSha || !after.configSha) {
    throw new RangeError('Incompatible simulation context')
  }
  const a = indexRuns(before.runs), b = indexRuns(after.runs)
  if (!a.index.size || a.index.size !== b.index.size) throw new RangeError('Unmatched scenarios')
  const samples = new Map(), cells = new Map()
  let measuredPairs = 0
  for (const [key, left] of a.index) {
    const right = b.index.get(key)
    if (!right) throw new RangeError('Unmatched scenarios')
    const { heroId, stage, mode, policy, horizonSeconds } = left
    const cellKey = JSON.stringify([heroId, stage, mode, policy, horizonSeconds])
    if (!cells.has(cellKey)) cells.set(cellKey, { heroId, stage, mode, policy, horizonSeconds, pairs: 0, measuredPairs: 0, beforeOutcomes: outcomes(), afterOutcomes: outcomes(), samples: new Map() })
    const cell = cells.get(cellKey)
    cell.pairs++
    cell.beforeOutcomes[left.outcome]++
    cell.afterOutcomes[right.outcome]++
    if (left.outcome === 'error' || right.outcome === 'error') continue
    measuredPairs++
    cell.measuredPairs++
    addPairedMetrics(samples, left, right)
    addPairedMetrics(cell.samples, left, right)
  }
  return {
    baselineSha: before.configSha, candidateSha: after.configSha,
    baselineCodeSha: before.codeSha ?? null, candidateCodeSha: after.codeSha ?? null,
    pairs: a.index.size, measuredPairs, errorPairs: a.index.size - measuredPairs,
    beforeOutcomes: a.counts, afterOutcomes: b.counts,
    metrics: pairedMetrics(samples),
    cells: [...cells.values()].map(({ samples, ...cell }) => ({ ...cell, errorPairs: cell.pairs - cell.measuredPairs, metrics: pairedMetrics(samples) })),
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

/** Validate the complete planned tier matrix, then compare only common scenarios. */
export function compareDifficultyScreening(expected, runs) {
  const ids = ['d0', 'd1', 'd2']
  const keys = ['codeSha', 'configSha', 'policyVersion', 'fixtureVersion', 'stepSeconds']
  const context = expected[0]
  if (!context || keys.some(key => context[key] == null || context[key] === '') ||
      !Number.isFinite(context.stepSeconds) || context.stepSeconds <= 0) throw new RangeError('Missing screening context')
  for (const row of [...expected, ...runs]) {
    if (!ids.includes(row.difficulty) || keys.some(key => row[key] !== context[key])) throw new RangeError('Mixed screening context or unknown tier')
  }
  const metrics = ['seconds', 'kills', 'damageDealt', 'damageTaken', 'hp', 'maxHp', 'level', 'healing', 'shieldAbsorbed']
  const normalized = runs.map(run => {
    const m = run.metrics
    if (run.outcome === 'error' || !m || metrics.some(key => !Number.isFinite(m[key]) || m[key] < 0) ||
        m.seconds <= 0 || m.maxHp <= 0 || m.hp > m.maxHp || m.level < 1) throw new RangeError('Invalid measured difficulty row')
    return { ...run, metrics: { ...m, damagePerMinute: m.damageTaken * 60 / m.seconds, healingPerMinute: m.healing * 60 / m.seconds } }
  })
  const tiers = {}, groups = {}
  for (const tier of ids) {
    groups[tier] = normalized.filter(row => row.difficulty === tier)
    tiers[tier] = summarizeScreening(expected.filter(row => row.difficulty === tier), groups[tier])
    if (!tiers[tier].complete || !tiers[tier].measured) throw new RangeError('Incomplete difficulty tier')
  }
  const pairs = {}
  for (const [before, after, label] of [['d0', 'd1', 'd0ToD1'], ['d1', 'd2', 'd1ToD2']]) {
    const a = indexRuns(groups[before]).index, b = indexRuns(groups[after]).index
    const shared = [...a.keys()].filter(key => b.has(key))
    const batch = rows => ({ ...context, flags: 'paired-difficulty-screening', runs: rows })
    pairs[label] = compareRuns(batch(shared.map(key => a.get(key))), batch(shared.map(key => b.get(key))))
  }
  return { codeSha: context.codeSha, configSha: context.configSha, tiers, pairs, deviceMetrics: 'not measured' }
}
