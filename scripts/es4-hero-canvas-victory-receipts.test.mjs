import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openVictoryReceipts } from './es4-hero-canvas-victory-receipts.mjs'

test('keeps distinct durable attempts without granting paired acceptance', async () => {
  const root = await mkdtemp(join(tmpdir(), 'victory-receipts-test-'))
  try {
    const stamp = { revision: 'revision', tree: 'tree', manifestSHA256: 'digest' }
    const a = await openVictoryReceipts(root, stamp)
    const b = await openVictoryReceipts(root, stamp)
    assert.notEqual(a.dir, b.dir)
    const result = { profile: 'desktop', attempt: 1, pass: false, observed: { mode: 'result', hp: 25,
      evidence: { pose: 'victory', outcomeTick: 1900, trustedInput: true, settledHp: 25, settledFacing: { direction: 5 } } } }
    const name = await a.save(result)
    const receipt = JSON.parse(await readFile(name))
    assert.deepEqual(stamp, Object.fromEntries(Object.keys(stamp).map(k => [k, receipt[k]])))
    assert.equal(receipt.outcome, 'victory')
    assert.equal(receipt.facing.direction, 5)
    assert.equal(receipt.visibleCelVerdict, false)
    assert.equal(receipt.pairedAcceptance, false)
    assert.equal((await readdir(a.dir)).length, 1)
    await assert.rejects(a.save(result), /EEXIST/)
    await assert.rejects(a.save({ ...result, profile: '../x' }))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
