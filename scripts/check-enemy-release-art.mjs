import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const rejected = JSON.parse(readFileSync(new URL('./es4-enemy-release-blocklist.json', import.meta.url), 'utf8'))
const bySize = new Map()
for (const entry of rejected) {
  const peers = bySize.get(entry.bytes) ?? new Map()
  peers.set(entry.sha256, entry)
  bySize.set(entry.bytes, peers)
}

/** Keep byte-identical DEV art out regardless of its name, extension or output directory. */
export function checkEnemyReleaseArt(outputUrl) {
  const root = fileURLToPath(outputUrl)
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() && !entry.isSymbolicLink()) continue
    const path = join(entry.parentPath, entry.name)
    const stat = statSync(path)
    const peers = stat.isFile() && bySize.get(stat.size)
    if (!peers) continue
    const match = peers.get(createHash('sha256').update(readFileSync(path)).digest('hex'))
    assert.ok(!match, match && `Enemy QA-only bytes must not ship: ${relative(root, path).split('\\').join('/')} (${match.status}: ${match.source})`)
  }
}
