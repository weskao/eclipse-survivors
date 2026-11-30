import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildMatrix } from './matrix.mjs'
import { compareRuns, summarizeScreening } from './report.mjs'

const readJson = path => JSON.parse(readFileSync(path, 'utf8'))
const heroes = readJson('src/game/balance/heroes.json')
const modes = readJson('src/game/balance/modes.json')
const seeds = Array.from({ length: 10 }, (_, i) => i + 1)
const [command, dir, seedArg] = process.argv.slice(2)
if (!dir) throw new Error('Specify output directory')
mkdirSync(dir, { recursive: true })
if (command === 'plan') {
  const seed = Number(seedArg)
  if (!seeds.includes(seed)) throw new RangeError('Unexpected screening seed')
  const scenarios = buildMatrix(heroes, modes, [seed])
  if (scenarios.length !== 810) throw new Error('Catalog size differs from Stage 01 screening contract')
  writeFileSync(join(dir, 'input.json'), JSON.stringify(scenarios))
} else if (command === 'collect') {
  const codeSha = process.env.GITHUB_SHA
  const configSha = process.env.ES5_CONFIG_SHA
  if (!codeSha || !configSha) throw new Error('Missing pinned screening context')
  const runs = []
  const input = join(dir, 'shards')
  for (const file of existsSync(input) ? readdirSync(input).filter(name => /^seed-\d+\.jsonl$/.test(name)).sort() : []) {
    for (const line of readFileSync(join(input, file), 'utf8').split('\n').filter(Boolean)) {
      const row = JSON.parse(line)
      if (row.codeSha !== codeSha || row.configSha !== configSha) throw new Error('Mixed screening context')
      runs.push(row)
    }
  }
  const expected = buildMatrix(heroes, modes, seeds)
  if (expected.length !== 8100) throw new Error('Unexpected matrix size')
  const summary = summarizeScreening(expected, runs)
  const context = { codeSha, configSha, policyVersion: 'v1', fixtureVersion: 'v1', stepSeconds: 1 / 60, flags: 'hall-isolated', seeds }
  writeFileSync(join(dir, 'runs.json'), JSON.stringify({ ...context, runs }))
  writeFileSync(join(dir, 'summary.json'), JSON.stringify({ ...context, ...summary }, null, 2))
  const fields = ['heroId', 'stage', 'mode', 'policy', 'seed', 'horizonSeconds', 'outcome']
  const metrics = [...new Set(runs.flatMap(row => Object.keys(row.metrics)))].sort()
  const csv = value => value == null ? '' : '"' + String(value).replaceAll('"', '""') + '"'
  writeFileSync(join(dir, 'runs.csv'), [fields.concat(metrics).map(csv).join(','), ...runs.map(row => fields.map(key => row[key]).concat(metrics.map(key => row.metrics[key])).map(csv).join(','))].join('\n') + '\n')
  console.log(JSON.stringify({ ...context, expected: summary.expected, measured: summary.measured, missing: summary.missing, outcomes: summary.outcomes, complete: summary.complete, deviceMetrics: summary.deviceMetrics }))
  if (!summary.complete) process.exitCode = 1
} else if (command === 'compare') {
  const candidate = process.argv[5]
  if (!seedArg || !candidate) throw new Error('Specify baseline and candidate runs.json paths')
  const report = compareRuns(readJson(seedArg), readJson(candidate))
  writeFileSync(join(dir, 'comparison.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify({ pairs: report.pairs, measuredPairs: report.measuredPairs, errorPairs: report.errorPairs, baselineCodeSha: report.baselineCodeSha, candidateCodeSha: report.candidateCodeSha }))
} else throw new Error('Expected plan, collect or compare')
