import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'

const source = new URL('../src/assets/es5/', import.meta.url)
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const readManifest = path => JSON.parse(readFileSync(new URL(path, source), 'utf8')).assets
const parts = ['head','torso','upper-left','upper-right','fore-left','fore-right','leg-left','leg-right']
const exact = []
function admit(path, pinned) {
  const file = new URL(path, source)
  const digest = hash(file)
  if (pinned) assert.equal(digest, pinned, 'ES5 source differs from its recorded bytes: ' + path)
  exact.push({ path, digest, size: statSync(file).size })
}
for (const dir of ['batch-05', 'stage-05-review']) {
  for (const { runtime } of Object.values(readManifest(dir + '/manifest.json'))) {
    admit(dir + '/' + runtime.file, runtime.sha256)
  }
}
for (const dir of ['evolved-portraits', 'evolved-cues', 'evolved-actions']) {
  if (!existsSync(new URL(dir + '/manifest.json', source))) continue
  for (const { file, sha256 } of Object.values(readManifest(dir + '/manifest.json'))) admit(dir + '/' + file, sha256)
}
const distinct = readManifest('evolved-distinct/manifest.json')
const legacyVariantIds = ['batch-05', 'stage-05-review'].flatMap(dir => Object.keys(readManifest(dir + '/manifest.json')))
assert.deepEqual(Object.keys(distinct).sort(), legacyVariantIds.sort(), 'Every ES5 variant needs its own revised body, actions and portrait')
const distinctDigests = new Set()
for (const [id, { body, action, portrait }] of Object.entries(distinct)) {
  assert.deepEqual([body.file, action.file, portrait.file], [id + '@3x.webp', id + '-actions@3x.webp', id + '-portrait@3x.webp'])
  for (const { file, sha256 } of [body, action, portrait]) {
    assert.ok(!distinctDigests.has(sha256) && !exact.some(entry => entry.digest === sha256), 'Revised ES5 art must not reuse an older file or another new sprite: ' + file)
    distinctDigests.add(sha256)
    admit('evolved-distinct/' + file, sha256)
  }
}
for (const id of ['celestial-archon', 'eclipse-devourer']) {
  const dir = 'chapter-bosses/' + id
  for (const { file, sha256 } of Object.values(readManifest(dir + '/native-manifest.json'))) admit(dir + '/' + file, sha256)
}
const retained = readManifest('candidates/batch-04/stage-10/retained-webp-manifest.json')
assert.deepEqual(Object.keys(retained).sort(), [...parts].sort(), 'Retained Archon catalog must remain exact')
for (const part of parts) {
  const record = retained[part]
  assert.equal(record.file, 'webp/celestial-archon-' + part + '.webp')
  admit('candidates/batch-04/stage-10/' + record.file, record.sha256)
}

const sizes = new Set(exact.map(e => e.size))
const byHash = new Map(exact.map(e => [e.digest, e]))
const seen = new Set()
export function checkEs5EditionAssets(dist, isEs5) {
  seen.clear()
  for (const name of readdirSync(dist, { recursive: true })) {
    const file = new URL(name.replaceAll('\\', '/'), dist)
    const info = statSync(file)
    if (!info.isFile() || !sizes.has(info.size)) continue
    const result = byHash.get(hash(file))
    if (!result) continue
    assert.ok(isEs5, 'Explicit ES5-edition bytes must not ship in the default build: ' + name)
    const stem = result.path.split('/').at(-1).slice(0, -5)
    assert.ok(name === 'assets/' + stem + '.webp' || (name.startsWith('assets/' + stem + '-') && !name.slice(7).includes('/')), 'Unexpected output path for ES5 source: ' + name)
    seen.add(result.digest)
  }
  if (isEs5) for (const entry of exact) assert.ok(seen.has(entry.digest), 'Missing ES5 playable asset: ' + entry.path)
}

export function es5VariantOutputIsAdmitted(filename, dist, isEs5) {
  if (!/^(?:spellguard|phantom-hunter|abyss-priest|night-sniper|corruption-apostle|void-walker|molten-bomber|frost-weaver|ragebreaker|astral-artillery)(?:-(?:ability|portrait|actions))?@3x(?:-[^/]+)?\.webp$/i.test(filename)) return true
  if (!isEs5) return false
  const file = new URL('assets/' + filename, dist)
  const sourceMatch = byHash.get(hash(file))
  return sourceMatch?.path.split('/').at(-1).replace(/\.webp$/, '') === filename.replace(/@3x(?:-[^/]+)?\.webp$/i, '@3x')
}
