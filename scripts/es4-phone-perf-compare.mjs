// Compare two exported DEV Battle timing receipts, not physical-device approval.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const has = (object, key) => object !== null && typeof object === 'object' && Object.hasOwn(object, key)
const nonnegative = number => Number.isFinite(number) && number >= 0
const count = number => Number.isSafeInteger(number) && number >= 0
const dimensions = value => Array.isArray(value) && value.length === 2 && value.every(n => count(n) && n > 0)
const sameSize = (a, b) => a[0] === b[0] && a[1] === b[1]
const label = value => typeof value === 'string' && value.trim().length > 0
const kinds = set => Array.isArray(set) && set.every(label) && new Set(set).size === set.length
const round = value => Number(value.toFixed(2))
const timing = ['medianMs', 'p95Ms', 'maxMs', 'gapsOver50Ms']

function valid(report) {
  return report && ['baseline', 'rig'].includes(report.mode) && label(report.hero) && label(report.runMode) &&
    dimensions(report.viewport) && Number.isFinite(report.dpr) && report.dpr > 0 &&
    nonnegative(report.startRunSeconds) && (!has(report, 'endRunSeconds') ||
      nonnegative(report.endRunSeconds) && report.endRunSeconds >= report.startRunSeconds) &&
    Number.isFinite(report.elapsedMs) && report.elapsedMs >= 20_000 &&
    count(report.frames) && report.frames > 0 && nonnegative(report.medianMs) && report.medianMs > 0 &&
    nonnegative(report.p95Ms) && nonnegative(report.maxMs) && report.medianMs <= report.p95Ms &&
    report.p95Ms <= report.maxMs && report.maxMs <= report.elapsedMs && count(report.gapsOver50Ms) &&
    report.gapsOver50Ms <= report.frames && kinds(report.livingArtSubmitted?.native) &&
    kinds(report.livingArtSubmitted?.original)
}

function validPixi(scene) {
  return scene && typeof scene.requested === 'boolean' && dimensions(scene.backingSize) &&
    count(scene.biome) && count(scene.pixiPasses) && count(scene.canvasFallbacks)
}

const pixiOff = scene => validPixi(scene) && !scene.requested && !scene.pixiPasses && !scene.canvasFallbacks
const samePixiScene = (a, b) => sameSize(a.backingSize,b.backingSize) && a.biome === b.biome

const invalid = reason => ({ status:'not-comparable', reason, manualReviewRequired:true })
const sort = values => [...values].sort()
const only = (first, second) => sort([...first].filter(kind => !second.has(kind)))

const windowOf = report => has(report, 'endRunSeconds') ? {
  startSeconds: report.startRunSeconds,
  endSeconds: report.endRunSeconds,
  spanSeconds: round(report.endRunSeconds - report.startRunSeconds),
} : null

function compareBattleWindow(before, after) {
  const baseline = windowOf(before), candidate = windowOf(after)
  const battleWindow = {baseline, candidate}
  if (!baseline || !candidate) return {status:'battle-span-unmeasured', battleWindow}
  if (before.endRunSeconds === before.startRunSeconds || after.endRunSeconds === after.startRunSeconds)
    return {status:'battle-clock-stalled', battleWindow}
  const deltaEndSeconds = round(candidate.endSeconds - baseline.endSeconds)
  const deltaSpanSeconds = round(candidate.spanSeconds - baseline.spanSeconds)
  return {
    status: Math.abs(deltaEndSeconds) > 1 || Math.abs(deltaSpanSeconds) > 1 ? 'mismatched-battle-span' : 'comparable',
    battleWindow:{...battleWindow,deltaEndSeconds,deltaSpanSeconds},
  }
}

export function comparePhoneReports(baseline, candidate) {
  if (!valid(baseline) || !valid(candidate)) return invalid('A complete 20-second timing and living-art receipt is required for each run.')
  if (baseline.hero !== candidate.hero || baseline.runMode !== candidate.runMode ||
      !sameSize(baseline.viewport, candidate.viewport) || baseline.dpr !== candidate.dpr)
    return invalid('Hero, game mode, viewport and DPR must match.')
  if (Math.abs(baseline.startRunSeconds - candidate.startRunSeconds) > 1 ||
      Math.abs(baseline.elapsedMs - candidate.elapsedMs) > 1000)
    return invalid('Use windows starting within one Battle second of one another and lasting within one second of each other.')

  const before = baseline.livingArtSubmitted, after = candidate.livingArtSubmitted
  const allBefore = new Set([...before.native,...before.original]), allAfter = new Set([...after.native,...after.original])
  const originalBefore = new Set(before.original)
  const enemyCoverage = {
    common: sort([...allBefore].filter(kind => allAfter.has(kind))),
    nativePaired: sort(after.native.filter(kind => originalBefore.has(kind))),
    onlyBaseline: only(allBefore, allAfter), onlyCandidate: only(allAfter, allBefore),
  }
  const result = {
    ...compareBattleWindow(baseline,candidate), manualReviewRequired:true,
    delta:Object.fromEntries(timing.map(key => [key, round(candidate[key] - baseline[key])])),
    enemyCoverage,
  }

  const hasPixi = has(baseline,'pixiComparison') || has(candidate,'pixiComparison')
  const a = baseline.pixiComparison, b = candidate.pixiComparison
  if (baseline.mode === 'baseline' && candidate.mode === 'rig') {
    if (hasPixi && (!pixiOff(a) || !pixiOff(b) || !samePixiScene(a,b)))
      return invalid('For the rig pair, use either two plain reports or two verified Pixi-off reports with matching backing size and biome.')
    if (before.native.length || !enemyCoverage.nativePaired.length)
      return invalid('Use a baseline run and a rig run with at least one matching original-to-native enemy draw.')
    const sameCoverage = !enemyCoverage.onlyBaseline.length && !enemyCoverage.onlyCandidate.length
    return {kind:'rig', ...result, status:sameCoverage ? result.status : 'mismatched-enemy-coverage'}
  }
  if (hasPixi) {
    if (baseline.mode !== candidate.mode || !pixiOff(a) || !validPixi(b) ||
        !b.requested || !b.pixiPasses || !samePixiScene(a,b))
      return invalid('Use matching stable backing size and biome, an off run, and an on run with actual Pixi passes.')
    const sources = (report, kind) => ['native','original'].filter(source => report[source].includes(kind))
    const sourceMismatches = sort(new Set([...allBefore, ...allAfter])).flatMap(kind => {
      const baseline = sources(before, kind), candidate = sources(after, kind)
      return baseline.join() === candidate.join() ? [] : [{kind, baseline, candidate}]
    })
    const status = b.canvasFallbacks ? 'mixed-renderer'
      : sourceMismatches.length ? 'mismatched-art'
      : !enemyCoverage.common.length ? 'no-battle-coverage' : result.status
    return {kind:'pixi', ...result, status,
      sourceMismatches, candidateScene:{pixiPasses:b.pixiPasses,canvasFallbacks:b.canvasFallbacks},
      ...(!enemyCoverage.common.length && {
        battleCoverageNote:'Record both runs with at least one common living enemy drawn during the sample.',
      })}
  }
  return invalid('Use a baseline run and a rig run with at least one matching original-to-native enemy draw.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [baseline, candidate, extra] = process.argv.slice(2)
  if (!baseline || !candidate || extra) {
    console.error('Usage: node scripts/es4-phone-perf-compare.mjs baseline.json candidate.json')
    process.exitCode = 2
  } else {
    try {
      const comparison = comparePhoneReports(...[baseline,candidate].map(path => JSON.parse(readFileSync(path,'utf8'))))
      console.log(JSON.stringify(comparison,null,2))
      if (comparison.status !== 'comparable') process.exitCode = 1
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error))
      process.exitCode = 2
    }
  }
}
