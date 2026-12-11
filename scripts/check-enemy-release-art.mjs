import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const entries = JSON.parse(readFileSync(new URL('./es4-enemy-release-blocklist.json', import.meta.url), 'utf8'))
const approved = entries.filter(e => e.status === 'approved-release')
const byHash = new Map(entries.map(e => [e.sha256, e]))
const sizes = new Set(entries.map(e => e.bytes))
const base = file => basename(file, '.webp')
const stem = /^(?:.*-death-candidate@3x|(?:dark-archer|necromancer|berserker|crystal-sentinel|phantom|fire-imp|plague-carrier|shield-guardian)-living(?:-candidate)?@3x|(?:golem-idle-native-v1|bat-flight-native-v1)@3x)(?:-[^/]+)?\.webp$/i
const canonicalName = (name, source) => name === basename(source) ||
  (name.startsWith(base(source) + '-') && name.endsWith('.webp'))

/** Reject excluded bytes regardless of path, and require the approved source bytes rather
 * than accepting a same-looking hashed filename. The non-promoted build policy remains fail-closed. */
export function checkEnemyReleaseArt(outputUrl, { requireApproved = false } = {}) {
  const root = fileURLToPath(outputUrl)
  const included = new Set()
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() && !entry.isSymbolicLink()) continue
    const path = join(entry.parentPath, entry.name)
    const stat = statSync(path)
    if (!stat.isFile()) continue
    const display = relative(root, path).replaceAll('\\', '/')
    const match = sizes.has(stat.size) && byHash.get(createHash('sha256').update(readFileSync(path)).digest('hex'))
    assert.ok(!match || (requireApproved && match.status === 'approved-release'),
      match && `Enemy QA-only bytes must not ship: ${display} (${match.status}: ${match.source})`)
    if (stem.test(entry.name) || match) {
      assert.ok(match && requireApproved && canonicalName(entry.name, match.source),
        `Unapproved enemy release art: ${display}`)
      included.add(match.sha256)
    }
  }
  if (requireApproved) for (const e of approved)
    assert.ok(included.has(e.sha256), `Missing approved enemy release art: ${e.source}`)
}
