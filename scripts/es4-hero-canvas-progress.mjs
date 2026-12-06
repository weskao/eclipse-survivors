/** Merge positive, exact-revision Battle evidence into the six-hero progress ledger. */
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { collectAcceptedReviews, confirmsArtAcceptance } from './es4-hero-canvas-acceptance.mjs'

const roster = new Set(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'])
const directions = new Set(['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'])
const clips = { idle:8, run:10, basic:12, q:12, dash:6, hurt:4, death:8, victory:8 }
const profiles = ['desktop', 'portrait']
const total = roster.size * directions.size * Object.keys(clips).length
const metric = slots => ({ slots, total, percent: Number((slots / total * 100).toFixed(2)) })

/** Inputs are explicit evidence for the same source/code revision, not source inventory. */
export function heroCanvasProgress(revision, records, reviews = []) {
  if (!/^[0-9a-f]{40}$/.test(revision))
    throw new TypeError('Progress requires a full Git revision')
  const clipsByKey = new Map()
  const approvals = collectAcceptedReviews(reviews)
  for (const r of records) {
    if (!r || r.revision !== revision || r.clean !== true || r.sourceVerified !== true || r.scene !== 'battle-canvas' ||
        (r.route !== 'ordinary' && !(r.route === 'idle-isolation' && r.action === 'idle')) ||
        !roster.has(r.hero) || !directions.has(r.direction) || !Object.hasOwn(clips, r.action) ||
        !profiles.includes(r.profile) || !Number.isInteger(r.distinctFrames)) continue
    const key = `${r.hero}:${r.direction}:${r.action}`
    if (!clipsByKey.has(key)) clipsByKey.set(key, new Map())
    const byProfile = clipsByKey.get(key)
    const evidence = byProfile.get(r.profile) ?? { fullLoop: false, ordinary: false, accepted: false }
    byProfile.set(r.profile, evidence)
    if (r.pass === false && r.authoritativeFailure === true) {
      evidence.blocked = true
      continue
    }
    if (r.pass !== true || r.distinctFrames < 1 || r.distinctFrames > clips[r.action]) continue
    const fullLoop = r.distinctFrames === clips[r.action] && r.wholeFrame === true && r.controlsVerified === true
    evidence.fullLoop ||= fullLoop
    evidence.ordinary ||= r.route === 'ordinary' && r.wholeFrame === true && r.controlsVerified === true
    evidence.accepted ||= fullLoop && confirmsArtAcceptance(r, approvals)
  }
  const matched = field => [...clipsByKey.values()].filter(byProfile =>
    profiles.every(profile => byProfile.get(profile)?.[field] && !byProfile.get(profile)?.blocked)).length
  return {
    revision,
    fullLoopPreview: metric(matched('fullLoop')),
    ordinaryBattleObserved: metric(matched('ordinary')),
    formallyAccepted: metric(matched('accepted')),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [revision, ...paths] = process.argv.slice(2)
  if (!paths.length) throw new TypeError('Usage: node scripts/es4-hero-canvas-progress.mjs <revision> <evidence.json> […]')
  const items = paths.flatMap(path => JSON.parse(readFileSync(path, 'utf8')))
  const reviews = items.filter(item => item?.kind === 'canvas-clip-review')
  console.log(JSON.stringify(heroCanvasProgress(revision, items, reviews), null, 2))
}
