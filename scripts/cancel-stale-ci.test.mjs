import test from 'node:test'
import assert from 'node:assert/strict'
import { cancelStaleRuns } from './cancel-stale-ci.mjs'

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
