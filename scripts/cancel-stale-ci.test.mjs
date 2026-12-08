import test from 'node:test'
import assert from 'node:assert/strict'
import { cancelStaleRuns } from './cancel-stale-ci.mjs'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = 'weskao/eclipse-survivors', branch = 'feature/test', sha = 'new'
const run = (id, overrides = {}) => ({ id, head_branch: branch, head_sha: 'old', head_repository: { full_name: repo }, status: 'queued', event: 'push', path: '.github/workflows/test.yml', ...overrides })
const config = { repo, branch, sha, runId: 1 }
test('cancels old queued and running workflows across workflow names, never current or other refs', async () => {
  const cancelled = []
  const runs = [
    run(2), run(3, { status: 'in_progress', path: '.github/workflows/video.yml' }),
    run(4, { status: 'pending' }), run(5, { head_sha: sha }),
    run(6, { head_branch: 'feature/other' }), run(7, { status: 'completed' }),
    run(8, { head_repository: { full_name: 'fork/eclipse-survivors' } }),
    run(9, { path: '.github/workflows/release.yml' }),
    run(10, { event: 'pull_request' }), run(1), run(11, { event: 'workflow_dispatch' }),
    run(12, { status: 'waiting' }), run(13, { status: 'requested' }), run(2),
  ]
  await cancelStaleRuns(config, { getHead: async () => sha, listRuns: async () => runs, cancel: async id => cancelled.push(id) })
  assert.deepEqual(cancelled, [2, 3, 4, 11, 12, 13])
})
test('leaves path-filtered Hero Canvas pixel audits to their own workflow concurrency', async () => {
  const cancelled = []
  const pixelAudit = '.github/workflows/es4-hero-canvas-art.yml'
  const runs = [
    run(2, { path: pixelAudit }),
    run(3, { path: pixelAudit + '@refs/heads/' + branch, status: 'in_progress' }),
    run(4, { path: pixelAudit, status: 'waiting', event: 'workflow_dispatch' }),
    run(5, { path: '.github/workflows/es4-hero-canvas-art-preview.yml' }),
    run(6, { path: '.github/workflows/es4-hall.yml' }),
  ]
  await cancelStaleRuns(config, { getHead: async () => sha, listRuns: async () => runs, cancel: async id => cancelled.push(id) })
  assert.deepEqual(cancelled, [5, 6])
})

test('an obsolete sweeper cannot cancel newer work', async () => {
  const cancelled = []
  await cancelStaleRuns(config, { getHead: async () => 'newer', listRuns: async () => [run(2)], cancel: async id => cancelled.push(id) })
  assert.deepEqual(cancelled, [])
})
test('stops cancelling when branch advances during sweep', async () => {
  let checks = 0
  const cancelled = []
  await cancelStaleRuns(config, { getHead: async () => ++checks <= 2 ? sha : 'newer', listRuns: async () => [run(2), run(3)], cancel: async id => cancelled.push(id) })
  assert.deepEqual(cancelled, [2])
})

test('pinned ES5 screening evidence survives a newer Stage 01 commit, but ordinary verification is cancelled', async () => {
  const branch = 'feature/es5-stage-01-combat-balance'
  const cancelled = []
  await cancelStaleRuns({ ...config, branch }, {
    getHead: async () => sha,
    listRuns: async () => [
      run(20, { head_branch: branch, path: '.github/workflows/es5-screening.yml', status: 'in_progress' }),
      run(21, { head_branch: branch, path: '.github/workflows/es4-skill-ecosystem.yml' }),
    ],
    cancel: async id => cancelled.push(id),
  })
  assert.deepEqual(cancelled, [21])
})

test('preserves pinned ES5 difficulty and hero-trial measurements as well as combat baselines', async () => {
  for (const [branch, path] of [
    ['feature/es5-stage-01-combat-balance','.github/workflows/es5-screening.yml'],
    ['feature/es5-stage-02-difficulty-selection','.github/workflows/es5-difficulty-screening.yml'],
    ['feature/es5-stage-06-hero-trials','.github/workflows/es5-hero-role-screening.yml'],
  ]) {
    const cancelled = []
    await cancelStaleRuns({ ...config, branch }, {
      getHead: async () => sha,
      listRuns: async () => [run(30,{head_branch:branch,path}),run(31,{head_branch:branch})],
      cancel: async id => cancelled.push(id),
    })
    assert.deepEqual(cancelled,[31])
  }
})

test('the sweeper defers GitHub pre-queue 409 and still cancels the next stale run', () => {
  const outcome = runFakeSweep('Cannot cancel a workflow run that has not been queued yet. (HTTP 409)')
  assert.equal(outcome.status, 0, outcome.stderr)
  assert.match(outcome.stdout, /Handled 1 stale CI runs/)
  assert.match(outcome.stdout, /Cancellation requested for stale run 3/)
  assert.doesNotMatch(outcome.stdout, /Cancellation requested for stale run 2/)
  assert.equal(outcome.stdout.match(/Deferred cancellation for stale run not yet queued: 2/g)?.length, 1)
})

test('the sweeper still fails on other 409 and permission errors', () => {
  for (const message of ['Other conflict (HTTP 409)', 'Forbidden (HTTP 403)']) {
    const outcome = runFakeSweep(message)
    assert.equal(outcome.status, 1)
    assert.ok(outcome.stderr.includes(message), outcome.stderr)
    assert.doesNotMatch(outcome.stdout, /Cancellation requested for stale run 3/)
  }
})

function runFakeSweep(message) {
  const directory = mkdtempSync(join(tmpdir(), 'es4-stale-ci-'))
  try {
    writeFileSync(join(directory, 'gh'), `#!/usr/bin/env node
const path=process.argv[3]
if (path.includes('/git/ref/')) console.log(JSON.stringify({object:{sha:'new'}}))
else if (path.endsWith('/actions/runs')) console.log(JSON.stringify([{workflow_runs:
  process.argv.includes('status=pending') ? ${JSON.stringify([run(2, { status: 'pending' }), run(2, { status:'pending' }), run(3, {status:'pending'})])} : []}]))
else if (path.endsWith('/2/cancel')) { console.error('gh: '+process.env.ES4_FAKE_ERROR); process.exitCode=1 }
else if (path.endsWith('/actions/runs/2')) console.log(JSON.stringify({status:'pending'}))
else if (!path.endsWith('/3/cancel')) process.exitCode=2
`, {mode:0o755})
    return spawnSync(process.execPath, [fileURLToPath(new URL('./cancel-stale-ci.mjs', import.meta.url))], {
      encoding:'utf8',
      env:{...process.env, PATH:directory+delimiter+process.env.PATH, GITHUB_REPOSITORY:repo,
        GITHUB_REF:'refs/heads/'+branch, GITHUB_REF_NAME:branch, GITHUB_SHA:sha, GITHUB_RUN_ID:'1',
        ES4_FAKE_ERROR:message},
    })
  } finally { rmSync(directory,{recursive:true,force:true}) }
}
