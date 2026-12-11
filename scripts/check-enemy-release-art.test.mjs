import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { checkEnemyReleaseArt } from './check-enemy-release-art.mjs'

const repo = new URL('../', import.meta.url)
const entries = JSON.parse(readFileSync(new URL('./es4-enemy-release-blocklist.json', import.meta.url), 'utf8'))
const ledger = readFileSync(new URL('docs/art-review/es4-enemy-rig/acceptance.md', repo), 'utf8')
const scope = ledger.slice(ledger.search(/## Exact .*art/), ledger.indexOf('## Release boundary'))
const blobs = new Map([...scope.matchAll(/\x60([a-f0-9]{40})\x60\]\(\.\.\/\.\.\/\.\.\/([^\n)]+\.webp)\)/g)]
  .map(([, blob, file]) => [file, blob]))
const approved = entries.filter(e=>e.status==='approved-release')
const excluded = entries.filter(e=>e.status==='excluded-dev-fallback')
const readSource = e => readFileSync(new URL(e.source, repo))
const outputName = (e, index) => 'assets/' + e.source.split('/').at(-1).replace(/\.webp$/, '-verified' + index + '.webp')

function output(t) {
  const dir = mkdtempSync(join(tmpdir(), 'es4-enemy-release-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'assets', 'nested'), { recursive: true })
  const put = (file, bytes) => writeFileSync(join(dir, file), bytes)
  return { dir, url: pathToFileURL(dir + '/'), put }
}

test('release manifest pins all 20 owner-reviewed blobs and all 5 excluded fallbacks', () => {
  assert.deepEqual([approved.length, excluded.length, blobs.size], [20, 5, 25])
  for (const e of entries) {
    const bytes = readSource(e)
    assert.equal(bytes.length, e.bytes, e.source)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), e.sha256, e.source)
    assert.equal(createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'), blobs.get(e.source), e.source)
  }
})

test('promoted release requires all approved exact bytes; matching names alone cannot substitute', t => {
  const { url, put } = output(t)
  const missing = approved[0]
  for (const [i,e] of approved.entries()) if (e !== missing) put(outputName(e,i),readSource(e))
  assert.throws(()=>checkEnemyReleaseArt(url, {requireApproved:true}), /Missing approved enemy release art/)
  const altered = readSource(missing); altered[0] ^= 1
  put(outputName(missing,0), altered)
  assert.throws(()=>checkEnemyReleaseArt(url, {requireApproved:true}), /Unapproved enemy release art/)
  put(outputName(missing,0), readSource(missing))
  assert.doesNotThrow(()=>checkEnemyReleaseArt(url, {requireApproved:true}))
  assert.throws(()=>checkEnemyReleaseArt(url), /Enemy QA-only bytes must not ship/)
})

test('five old face fallbacks are forbidden even when renamed or nested', t => {
  const {dir,url,put} = output(t)
  for (const e of excluded) for (const alias of ['renamed.bin','assets/nested/texture-89.webp',outputName(approved[0],0)]) {
    put(alias,readSource(e))
    assert.throws(()=>checkEnemyReleaseArt(url,{requireApproved:true}),
      error=>error.message.includes('Enemy QA-only bytes must not ship: '+alias) && error.message.includes(e.source),e.source)
    rmSync(join(dir,alias))
  }
})

test('unrelated output is not rejected just because it shares a candidate size', t => {
  const {url,put} = output(t)
  const altered = readSource(excluded[0]); altered[0] ^= 1
  put('assets/other.webp',altered)
  assert.doesNotThrow(()=>checkEnemyReleaseArt(url))
})
