/** Merge positive, exact-revision Battle evidence into the six-hero progress ledger. */
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { collectAcceptedReviews, confirmsArtAcceptance, hasActionContinuity } from './es4-hero-canvas-acceptance.mjs'

const roster = new Set(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'])
const directions = new Set(['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'])
const clips = { idle:8, run:10, basic:12, q:12, dash:6, hurt:4, death:8, victory:8 }
const profiles = ['desktop', 'portrait']
const digest = /^[0-9a-f]{64}$/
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
    if (!clipsByKey.has(key)) clipsByKey.set(key, { byDigest: new Map(), blocked: new Set() })
    const slot = clipsByKey.get(key)
    if (r.pass === false && r.authoritativeFailure === true) {
      slot.blocked.add(r.profile)
      continue
    }
    if (r.pass !== true || r.distinctFrames !== clips[r.action] || !digest.test(r.manifestSHA256 ?? '') ||
        r.wholeFrame !== true || r.controlsVerified !== true) continue
    // The paired profiles must verify the same sequence, not just the same slot title.
    if (!slot.byDigest.has(r.manifestSHA256)) slot.byDigest.set(r.manifestSHA256, new Map())
    const profilesForDigest = slot.byDigest.get(r.manifestSHA256)
    const evidence = profilesForDigest.get(r.profile) ??
      { allCrops: true, ordinary: false, continuous: false, accepted: false }
    profilesForDigest.set(r.profile, evidence)
    evidence.ordinary ||= r.route === 'ordinary'
    evidence.continuous ||= r.route === 'ordinary' && hasActionContinuity(r)
    evidence.accepted ||= confirmsArtAcceptance(r, approvals)
  }
  const matched = field => [...clipsByKey.values()].filter(slot =>
    !slot.blocked.size && [...slot.byDigest.values()].some(byProfile =>
      profiles.every(profile => byProfile.get(profile)?.[field]))).length
  return {
    revision,
    fullCropCoverage: metric(matched('allCrops')),
    ordinaryBattleObserved: metric(matched('ordinary')),
    continuousOrdinaryPlayback: metric(matched('continuous')),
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
