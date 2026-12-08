import assert from 'node:assert/strict'
import { link, mkdir, mkdtemp, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// These receipts describe individual attempts; only the paired report may authorize coverage.
export async function openVictoryReceipts(output, metadata) {
  await mkdir(output, { recursive: true })
  const dir = await mkdtemp(join(output, 'run-'))
  return { dir, async save(result) {
    assert.ok(['desktop', 'portrait'].includes(result.profile))
    assert.ok([1, 2].includes(result.attempt))
    const observed = result.observed
    const proof = observed?.evidence
    const observedSettlement = observed?.mode === 'result' && proof?.trustedInput &&
      Number.isInteger(proof.outcomeTick) && proof.settledHp === observed.hp &&
      ((proof.pose === 'death' && observed.hp === 0) || (proof.pose === 'victory' && observed.hp > 0))
    const end = join(dir, `${result.profile}-${result.attempt}.json`)
    const tmp = end + '.tmp'
    await writeFile(tmp, JSON.stringify({
      ...result, ...metadata,
      outcome: result.pass ? 'victory' : observedSettlement ? proof.pose : null,
      facing: result.settledFacing ?? (observedSettlement ? proof.settledFacing : null),
      visibleCelVerdict: result.pass && result.baseline !== true,
      pairedAcceptance: false,
    }, null, 2) + '\n', { flag: 'wx', flush: true })
    try { await link(tmp, end) } finally { await unlink(tmp) }
    return end
  } }
}
