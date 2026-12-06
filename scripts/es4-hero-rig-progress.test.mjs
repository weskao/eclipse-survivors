import assert from 'node:assert/strict'
import { test } from 'node:test'
import { summarize } from './es4-hero-rig-progress.mjs'

const revision = 'a'.repeat(40)
const header = { revision, workingTree: '', mode: 'review' }
const track = 'b'.repeat(64)
function passed(device, pose = 'run', overrides = {}) {
  return { result: {
    label: `chromium-${device}-knight-rig${pose === 'idle' ? '' : '-' + pose}-e`,
    hero: 'knight', direction: 0, pose, device: { name: device }, rigFrames: 4,
    exactSource: { atlasSha256: track, poseTrackSha256: track },
    ...overrides,
  } }
}

test('counts exact paired desktop and portrait passes, not repeated cases or stale and dirty runs', () => {
  const progress = summarize(revision, [
    [header, passed('desktop'), passed('portrait'), passed('portrait'), passed('desktop', 'idle')],
    [{ ...header, revision: 'c'.repeat(40) }, passed('portrait', 'idle')],
    [{ ...header, workingTree: ' M src/game/render/example.ts' }, passed('portrait', 'idle')],
    [header, passed('portrait', 'idle', { exactSource: undefined })],
  ])
  assert.equal(progress.verified, 1)
  assert.equal(progress.total, 480)
  assert.equal(progress.devicePasses, 3)
  assert.deepEqual(progress.heroes.knight, { verified: 1, total: 80 })
  assert.equal(progress.ignoredJournals, 2)
})

test('does not treat a fallback, unapproved source, or pass contradicted by a failure as verified', () => {
  const progress = summarize(revision, [[header,
    passed('desktop'), passed('portrait'), { failure: { label: passed('portrait').result.label } },
    passed('desktop', 'idle'), passed('portrait', 'idle', { rigFrames: 0 }),
    passed('portrait', 'idle', { label: 'chromium-portrait-knight-action-fallback-e' }),
    { transient: { label: passed('desktop').result.label } },
  ]])
  assert.equal(progress.verified, 0)
  assert.equal(progress.devicePasses, 2)
})

test('counts the canonical Shadowblade side run as a verified runtime owner', () => {
  const side = device => ({ result: {
    label: `chromium-${device}-shadowblade-rig-run-w`,
    hero: 'shadowblade', direction: 4, pose: 'run', device: { name: device },
    rigFrames: 3, exactSource: {
      path: '/docs/art-review/es4-hero-rig/shadowblade/run-stage/shadowblade-run-stage.webp',
      atlasSha256: track, fullBody: true,
    },
  } })
  const progress = summarize(revision, [[header, side('desktop'), side('portrait')]])
  assert.equal(progress.heroes.shadowblade.verified, 1)
})
