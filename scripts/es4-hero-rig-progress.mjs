/** Summarize exact, same-revision DEV Battle evidence. Not a release gate. */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const heroActions = {
  knight: 'attack', ranger: 'attack', wizard: 'cast', shadowblade: 'attack',
  'spirit-summoner': 'cast', 'crimson-paladin': 'attack',
}
const directions = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
const shared = ['idle', 'run', 'special', 'dash', 'hurt', 'death', 'victory', 'windup', 'hold']
const devices = ['desktop', 'portrait']
const sha256 = /^[0-9a-f]{64}$/
const shadowPath = '/docs/art-review/es4-hero-rig/shadowblade/'

function labelFor(device, hero, pose, facing) {
  return ['chromium', device, hero, 'rig', pose === 'idle' ? '' : pose, facing].filter(Boolean).join('-')
}

function hasSource(result) {
  const source = result.exactSource
  if (!source || !sha256.test(source.atlasSha256) || !(result.rigFrames > 0)) return false
  if (source.fullBody === true) {
    return result.hero === 'shadowblade' && [0, 4].includes(result.direction) &&
      source.path === shadowPath + (result.pose === 'run'
        ? 'run-stage/shadowblade-run-stage.webp' : 'side-stage/shadowblade-side-stage.webp')
  }
  return sha256.test(source.poseTrackSha256)
}

export function summarize(revision, journals) {
  const passes = new Set()
  const failures = new Set()
  let ignoredJournals = 0
  for (const [header, ...records] of journals) {
    if (header?.revision !== revision || header.workingTree !== '' || header.mode !== 'review' || header.baseline) {
      ignoredJournals++
      continue
    }
    for (const { result, failure } of records) {
      if (failure?.label) failures.add(failure.label)
      if (!result || !Object.hasOwn(heroActions, result.hero) || !Number.isInteger(result.direction)) continue
      const facing = directions[result.direction]
      const { pose, label } = result
      const device = result.device?.name
      if (facing && devices.includes(device) &&
          (shared.includes(pose) || heroActions[result.hero] === pose) &&
          label === labelFor(device, result.hero, pose, facing) && hasSource(result)) passes.add(label)
    }
  }
  for (const failure of failures) passes.delete(failure)

  let verified = 0
  let total = 0
  const heroes = {}
  for (const [hero, action] of Object.entries(heroActions)) {
    const poses = [...shared, action]
    const size = poses.length * directions.length
    let passed = 0
    for (const direction of directions) for (const pose of poses) {
      if (devices.every(device => passes.has(labelFor(device, hero, pose, direction)))) passed++
    }
    heroes[hero] = { verified: passed, total: size }
    verified += passed
    total += size
  }
  return {
    revision, scope: 'chromium-desktop-and-portrait-development-battle',
    verified, total, percent: Math.round(10000 * verified / total) / 100,
    devicePasses: passes.size, totalDeviceChecks: total * devices.length, ignoredJournals, heroes,
  }
}

function readJournal(path) {
  const lines = readFileSync(path, 'utf8').split('\n')
  // The running harness appends newline-terminated records. An incomplete
  // final record is not yet a result and should never be counted.
  lines.pop()
  return lines.filter(Boolean).map(line => JSON.parse(line))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const paths = process.argv.slice(2)
  if (!paths.length) throw new Error('Usage: node scripts/es4-hero-rig-progress.mjs <case-journal.jsonl> [...]')
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  console.log(JSON.stringify(summarize(revision, paths.map(readJournal)), null, 2))
}
