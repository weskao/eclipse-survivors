/** Dispatch exact committed Battle cases through their ordinary Playwright runners. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { checkoutStamp, requireLoopback } from './es4-hero-canvas-evidence.mjs'

const roster = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin']
const compass = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
const counts = { idle: 8, run: 10, basic: 12, q: 12, dash: 6, hurt: 4, death: 8, victory: 8 }
const scripts = {
  idle: 'review', run: 'run', basic: 'basic', q: 'paladin-q', dash: 'dash', hurt: 'hurt', death: 'death', victory: 'victory',
}
// A victory can spend two real Quick expeditions per layout (including one
// eligible retry); every bounded timeout still reports an unverified case.
const actionTimeoutMs = { basic: 600_000, victory: 900_000 }
const caseKey = ({ hero, action, direction }) => `${hero}-${action}-${direction}`
const root = 'docs/art-review/es4-hero-canvas'

export function plainBattleUrl(input) {
  const site = new URL(input)
  requireLoopback(site)
  assert.ok(site.pathname === '/' && !site.search && !site.hash, 'Use the ordinary Battle entry URL without query or fragment')
  return site
}

export function readCommittedClips(base = root) {
  return readdirSync(base, { withFileTypes: true }).filter(e => e.isDirectory()).flatMap(hero => {
    const dir = join(base, hero.name)
    return readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()).flatMap(clip => {
      try {
        const path = join(dir, clip.name, 'manifest.json')
        return [{ path: `${hero.name}/${clip.name}`, data: JSON.parse(readFileSync(path, 'utf8')) }]
      } catch (error) {
        if (error.code === 'ENOENT') return []
        throw error
      }
    })
  })
}

export function planOrdinaryCases(manifests, { heroes = roster, actions = Object.keys(counts), directions = compass } = {}) {
  assert.ok(heroes.length && heroes.every(h => roster.includes(h)), 'Unknown hero filter')
  assert.ok(actions.length && actions.every(a => Object.hasOwn(counts, a)), 'Unknown action filter')
  assert.ok(directions.length && directions.every(d => compass.includes(d)), 'Unknown direction filter')
  const seen = new Set()
  const entries = manifests.map(({ path, data }) => {
    const { heroId: hero, pose: action } = data
    const direction = compass[data.direction]
    assert.ok(path === `${hero}/${action}-${direction}` && roster.includes(hero) &&
      direction && Object.hasOwn(counts, action) && data.frames?.length === counts[action], `Invalid authored case: ${path}`)
    const key = caseKey({ hero, action, direction })
    assert.ok(!seen.has(key), `Duplicate authored case: ${key}`)
    seen.add(key)
    return { hero, action, direction, manifest: '/'+root+'/'+path+'/manifest.json', reflected: false }
  })
  // This is an explicitly allowlisted, tested playback direction, not another
  // native source. Its exact provenance stays tied to the East run manifest.
  const eastRun = entries.find(e => e.hero === 'shadowblade' && e.action === 'run' && e.direction === 'e')
  if (eastRun && !seen.has('shadowblade-run-w')) entries.push({ ...eastRun, direction: 'w', reflected: true })

  return entries.filter(({ hero, action, direction }) => heroes.includes(hero) &&
    actions.includes(action) && directions.includes(direction)).map(entry => {
    const { action, hero, direction } = entry
    if (!Object.hasOwn(scripts, action)) return { ...entry, skip: 'No ordinary runner for this exact action/facing yet' }
    const env = action === 'idle' ? { ES4_CANVAS_HEROES: hero, ES4_CANVAS_IDLE_DIRECTION: direction,
      ES4_CANVAS_REQUIRE_ORDINARY_LOOP: '1',
      ...(['ranger','wizard','spirit-summoner'].includes(hero) ? { ES4_CANVAS_IDLE_ROUTE: 'spacing' } : {}) }
      : action === 'run' ? { ES4_CANVAS_RUN_HERO: hero, ES4_CANVAS_RUN_DIRECTION: direction, ES4_CANVAS_REQUIRE_ORDINARY_LOOP: '1',
        ES4_CANVAS_RUN_EXPECT_EXACT_SOURCE: entry.reflected ? 'east-reflection' : 'native',
        ...((hero === 'spirit-summoner' && ['nw','sw'].includes(direction)) ||
          (['ranger','wizard'].includes(hero) && direction === 'nw') ? { ES4_CANVAS_RUN_QUIET: '1' } : {}) }
      : action === 'dash' ? { ES4_CANVAS_DASH_HERO: hero, ES4_CANVAS_DASH_DIRECTION: direction }
      : action === 'hurt' ? { ES4_CANVAS_HURT_HERO: hero, ES4_CANVAS_HURT_DIRECTION: direction }
      : action === 'q' ? { ES4_CANVAS_Q_HERO: hero, ES4_CANVAS_Q_DIRECTION: direction }
      : action === 'basic' ? { ES4_CANVAS_BASIC_HERO: hero, ES4_CANVAS_BASIC_DIRECTION: direction,
        ...(hero === 'crimson-paladin' && direction === 'sw' ? { ES4_CANVAS_BASIC_EXPEDITION: 'standard' } : {}) }
      : action === 'death' ? { ES4_CANVAS_DEATH_HERO: hero, ES4_CANVAS_DEATH_DIRECTION: direction }
      : action === 'victory' ? { ES4_CANVAS_VICTORY_HERO: hero, ES4_CANVAS_VICTORY_DIRECTION: direction } : {}
    // Keep the proven, narrower Knight South default; new cases use the
    // roster-aware runner and must show this exact source and real strike.
    const runner = action === 'basic' && hero === 'knight' && direction === 's' ? 'knight-basic' : scripts[action]
    return { ...entry, script: `scripts/es4-hero-canvas-${runner}-browser.mjs`, env,
      timeoutMs: actionTimeoutMs[action] ?? 420_000 }
  }).sort((a, b) => caseKey(a).localeCompare(caseKey(b)))
}

/** Older results identify what to retry, never proof for the new checkout. */
export function failedCasesForReplay(cases, report) {
  assert.ok(typeof report?.revision === 'string' && /^[a-f0-9]{40}$/.test(report.revision) &&
    Array.isArray(report.results), 'Use a saved ordinary Battle regression report')
  plainBattleUrl(report.url)
  const retry = new Set()
  for (const item of report.results) {
    if (item?.status !== 'failed') continue
    assert.ok(roster.includes(item.hero) && Object.hasOwn(counts, item.action) &&
      compass.includes(item.direction), 'Failed report entry does not identify an exact Battle case')
    const key = caseKey(item)
    assert.ok(!retry.has(key), `Duplicate failed Battle case: ${key}`)
    retry.add(key)
  }
  return cases.filter(item => retry.has(caseKey(item)))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({ options: { heroes: { type: 'string' }, actions: { type: 'string' },
    directions: { type: 'string' },
    'failed-from': { type: 'string' }, 'dry-run': { type: 'boolean' } }, strict: true })
  const site = plainBattleUrl(process.env.PREVIEW_URL ?? 'http://127.0.0.1:5173/')
  const filters = Object.fromEntries(['heroes', 'actions', 'directions']
    .filter(k => values[k] !== undefined).map(k => [k, values[k].split(',')]))
  const allCases = planOrdinaryCases(readCommittedClips(), filters)
  const previous = values['failed-from'] === undefined ? null : JSON.parse(readFileSync(values['failed-from'], 'utf8'))
  const cases = previous ? failedCasesForReplay(allCases, previous) : allCases
  assert.ok(cases.length, 'No authored cases matched the filters')
  const replay = previous ? { retryOf: previous.revision } : {}
  if (values['dry-run']) {
    console.log(JSON.stringify({ url: site.href, ...replay, cases }, null, 2))
  } else {
    const stamp = checkoutStamp()
    const dir = 'artifacts/es4-hero-canvas-ordinary-regress' + (previous ? '-replay' : '')
    mkdirSync(dir, { recursive: true })
    const baseEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('ES4_CANVAS_')))
    const results = []
    let failed = 0, skipped = 0
    for (const item of cases) {
      if (item.skip) { skipped++; results.push({ ...item, status: 'skipped' }); continue }
      const child = spawnSync(process.execPath, [item.script], { encoding: 'utf8', timeout: item.timeoutMs, maxBuffer: 12 * 1024 * 1024,
        env: { ...baseEnv, ...item.env, PREVIEW_URL: site.href } })
      const log = `${dir}/${caseKey(item)}.log`
      writeFileSync(log, [child.stdout, child.stderr, child.error?.message].filter(Boolean).join('\n'))
      const passed = child.status === 0 && !child.error
      if (!passed) failed++
      results.push({ ...item, status: passed ? 'passed' : 'failed',
        ...(child.error?.code === 'ETIMEDOUT' ? { timedOut: true } : {}), log })
      console.log(`${caseKey(item)}: ${passed ? 'passed' : 'failed'}`)
      writeFileSync(`${dir}/report.json`, JSON.stringify({ ...stamp, ...replay, url: site.href, planned: cases.length, results }, null, 2)+'\n')
    }
    const after = checkoutStamp()
    assert.deepEqual(after, stamp, 'The local source revision changed while the suite was running')
    writeFileSync(`${dir}/report.json`, JSON.stringify({ ...stamp, ...replay, url: site.href, planned: cases.length, failed, skipped, results }, null, 2)+'\n')
    process.exitCode = failed || skipped ? 1 : 0
  }
}
