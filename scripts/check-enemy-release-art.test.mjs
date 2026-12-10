import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { checkEnemyReleaseArt } from './check-enemy-release-art.mjs'

const repo = new URL('../', import.meta.url)
const ledger = readFileSync(new URL('docs/art-review/es4-enemy-rig/acceptance.md', repo), 'utf8')
const review = ledger.split('## Exact assets pending art review')[1].split('## Release boundary')[0]
const sources = [...review.matchAll(/\x60([a-f0-9]{40})\x60\]\(\.\.\/\.\.\/\.\.\/([^\n)]+\.webp)\)/g)]

function output(t) {
  const dir = mkdtempSync(join(tmpdir(), 'es4-enemy-release-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'assets', 'nested'), { recursive: true })
  return { dir, url: pathToFileURL(dir + '/') }
}

test('all 25 ledger sources are denied under unrelated output names', t => {
  assert.equal(sources.length, 25)
  const { dir, url } = output(t)
  for (const [, blob, source] of sources) {
    const bytes = readFileSync(new URL(source, repo))
    const gitBlob = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
    assert.equal(gitBlob, blob, source)
    const name = source.split('/').at(-1)
    const aliases = ['renamed.bin', 'assets/nested/texture-89.webp']
    for (const alias of aliases) {
      const file = join(dir, alias)
      writeFileSync(file, bytes)
      assert.throws(() => checkEnemyReleaseArt(url),
        err => err.message.includes('Enemy QA-only bytes must not ship: ' + alias)
          && err.message.includes(name),
        source + ' under ' + alias)
      rmSync(file)
    }
  }
})

test('legitimate output is not rejected because it shares a candidate size', t => {
  const { dir, url } = output(t)
  const source = readFileSync(new URL(sources[0][2], repo))
  const other = Buffer.from(source)
  other[other.length - 1] ^= 1
  writeFileSync(join(dir, 'assets', 'other.webp'), other)
  assert.doesNotThrow(() => checkEnemyReleaseArt(url))
})
