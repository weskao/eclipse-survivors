/** Review manually marked body size and support at true Battle CSS scale. Not an acceptance receipt. */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const actions = new Set(['idle', 'run', 'basic', 'q', 'dash', 'hurt', 'death', 'victory'])
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const FLOOR_TOLERANCE_CSS = 1.5
const HEIGHT_TOLERANCE = 0.065
const AIRBORNE_LIMIT_CSS = 36 // Same limit enforced by the source packer.

function height(mark, manifest) {
  return Math.hypot(mark.crown[0] - mark.foot[0], mark.crown[1] - mark.foot[1]) * manifest.scale
}

function validateManifest(manifest) {
  assert.ok(manifest && Number.isFinite(manifest.scale) && manifest.scale > 0 && manifest.scale <= 1 / 3,
    'Use exact native Battle scale, at least 3×')
  assert.ok(Array.isArray(manifest.frames) && manifest.frames.length > 0 && actions.has(manifest.pose))
  assert.ok(Number.isInteger(manifest.direction) && manifest.direction >= 0 && manifest.direction < 8)
}

function pointInCrop(point, frame) {
  const [, , w, h] = frame.rect
  return Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) &&
    point[0] >= 0 && point[0] < w && point[1] >= 0 && point[1] < h
}

function validateMark(mark, manifest, label) {
  const frame = manifest.frames[mark.index]
  assert.ok(Number.isInteger(mark.index) && mark.index >= 0 && frame, `${label}: invalid source cel index`)
  assert.ok(Array.isArray(frame.anchor) && frame.anchor.length === 2 && frame.anchor.every(Number.isFinite),
    `${label}: missing native ground anchor`)
  assert.ok(typeof mark.airborne === 'boolean' && typeof mark.upright === 'boolean' && Array.isArray(mark.contacts),
    `${label}: an artist must mark posture and anatomical contacts`)
  for (const point of [mark.crown, mark.foot, ...mark.contacts]) {
    assert.ok(pointInCrop(point, frame), `${label}: landmark leaves its exact native crop`)
  }
  return frame
}

const offsetCss = (point, frame, manifest) => (point[1] - frame.anchor[1]) * manifest.scale
const median = values => {
  values.sort((a, b) => a - b)
  const half = Math.floor(values.length / 2)
  return values.length % 2 ? values[half] : (values[half - 1] + values[half]) / 2
}
const decimal = value => Number(value.toFixed(2))

export function reviewLandmarks(candidateBytes, referenceBytes, ledger) {
  assert.equal(sha256(candidateBytes), ledger.candidateSha256, 'Review candidate manifest hash differs')
  assert.equal(sha256(referenceBytes), ledger.referenceSha256, 'Review reference manifest hash differs')
  assert.notEqual(ledger.candidateSha256, ledger.referenceSha256,
    'Use an independent original Battle manifest, not the candidate itself')
  const candidate = JSON.parse(candidateBytes)
  const reference = JSON.parse(referenceBytes)
  validateManifest(candidate)
  validateManifest(reference)
  assert.ok(candidate.heroId === ledger.heroId && candidate.pose === ledger.pose &&
    candidate.direction === ledger.direction, 'Review hero, pose or compass direction differs')
  assert.ok(candidate.heroId === reference.heroId && reference.pose === 'idle' &&
    /^[a-f0-9]{64}$/.test(candidate.canonicalBattleArtSHA256) &&
    candidate.canonicalBattleArtSHA256 === reference.canonicalBattleArtSHA256,
  'Choose the same original Battle hero and a known ordinary idle baseline')
  assert.ok(Array.isArray(ledger.reference) && ledger.reference.length >= 3,
    'Mark at least three distinct upright reference cels')
  const seen = new Set()
  const lengths = ledger.reference.map(mark => {
    const frame = validateMark(mark, reference, 'Original')
    assert.ok(!seen.has(mark.index) && mark.upright && !mark.airborne && mark.contacts.length > 0,
      'Original cels must be distinct upright grounded frames')
    seen.add(mark.index)
    assert.ok(mark.contacts.every(p => Math.abs(offsetCss(p, frame, reference)) <= FLOOR_TOLERANCE_CSS),
      'Original contact must match the Battle reference ground')
    return height(mark, reference)
  })
  const referenceHeightCss = median(lengths)
  assert.ok(referenceHeightCss >= 40, 'Original landmarks must measure the whole visible body')
  assert.ok(Array.isArray(ledger.candidate) && ledger.candidate.length === candidate.frames.length,
    'Mark every candidate cel in order')
  let grounded = 0
  let upright = 0
  const errors = []
  const comparisons = ledger.candidate.map((mark, index) => {
    const label = `Candidate cel ${index}`
    assert.equal(mark.index, index, 'Keep exact source frame order')
    const frame = validateMark(mark, candidate, label)
    const offsets = mark.contacts.map(p => offsetCss(p, frame, candidate))
    if (mark.airborne) {
      if (!['run', 'dash'].includes(candidate.pose) || offsets.length) errors.push(`${label}: invalid airborne cel`)
      const gap = -offsetCss(mark.foot, frame, candidate)
      if (gap <= 0 || gap > AIRBORNE_LIMIT_CSS) errors.push(`${label}: airborne clearance ${decimal(gap)} CSS px`)
    } else if (!offsets.length || offsets.some(offset => Math.abs(offset) > FLOOR_TOLERANCE_CSS)) {
      errors.push(`${label}: reviewed contact does not match the original Battle ground`)
    } else {
      grounded++
    }
    const lengthCss = height(mark, candidate)
    if (mark.upright && !mark.airborne) {
      upright++
      if (Math.abs(lengthCss / referenceHeightCss - 1) > HEIGHT_TOLERANCE) {
        errors.push(`${label}: body size ${decimal(lengthCss)} CSS px differs from original ${decimal(referenceHeightCss)}`)
      }
    }
    return { index, lengthCss: decimal(lengthCss), contactOffsetsCss: offsets.map(decimal), airborne: mark.airborne }
  })
  if (!grounded) errors.push('At least one grounded cel must be verified')
  if (!upright && candidate.pose !== 'death') errors.push('Mark a comparable grounded upright pose')
  return { scope: 'art-preflight-only', heroId: candidate.heroId, pose: candidate.pose, direction: candidate.direction,
    referenceHeightCss: decimal(referenceHeightCss), candidateSha256: ledger.candidateSha256,
    referenceSha256: ledger.referenceSha256, candidate: comparisons, errors }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [candidate, reference, ledger, ...rest] = process.argv.slice(2)
    assert.ok(candidate && reference && ledger && !rest.length,
      'Usage: node scripts/es4-hero-canvas-landmarks.mjs candidate.json original.json landmarks.json')
    const result = reviewLandmarks(readFileSync(candidate), readFileSync(reference), JSON.parse(readFileSync(ledger)))
    console.log(JSON.stringify(result, null, 2))
    process.exitCode = result.errors.length ? 1 : 0
  } catch (error) {
    console.error(`Canvas body landmarks rejected: ${error.message}`)
    process.exitCode = 2
  }
}
