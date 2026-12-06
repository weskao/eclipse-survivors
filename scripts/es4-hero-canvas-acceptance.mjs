/** Manual Battle review attaches to a separately verified playback capture. */
const hex = /^[0-9a-f]{64}$/
const profiles = new Set(['desktop', 'portrait'])
const terminalActions = new Set(['death', 'victory'])
const text = value => typeof value === 'string' && Boolean(value.trim())
const reviewDate = value => typeof value === 'string' && !Number.isNaN(Date.parse(value))

function reviewKey(candidate) {
  return [candidate.revision, candidate.manifestSHA256, candidate.hero, candidate.direction, candidate.action, candidate.profile].join('/')
}

export function collectAcceptedReviews(reviews) {
  const approved = new Set()
  for (const r of reviews) {
    if (r?.kind !== 'canvas-clip-review' || !hex.test(r.manifestSHA256 ?? '') || !profiles.has(r.profile) ||
        r.route !== 'ordinary' || r.deviceClass !== 'physical' || !text(r.device) || !text(r.deviceEvidenceRef) ||
        !text(r.visualEvidenceRef) || !text(r.reviewer) || !reviewDate(r.reviewedAt) ||
        r.identityMatches !== true || r.scaleAndAnchorsMatch !== true ||
        r.motionAndActionContinuity !== true || r.noDuplicateBodyOrEffects !== true ||
        (terminalActions.has(r.action) && r.battleActorVisible !== true)) continue
    approved.add(reviewKey(r))
  }
  return approved
}

export function hasActionContinuity(capture) {
  return (['idle', 'run'].includes(capture.action) ? capture.continuousLoop : capture.continuousAction) === true
}

export function confirmsArtAcceptance(capture, approved) {
  return capture.route === 'ordinary' && capture.sourceVerified === true &&
    hasActionContinuity(capture) && hex.test(capture.manifestSHA256 ?? '') &&
    approved.has(reviewKey(capture))
}
