import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const source = new URL('../src/assets/es5/boss-native/abyssal-demon-lord/', import.meta.url)
const required = ['idle', 'step-a', 'step-a-pass', 'step-b', 'step-b-pass', 'windup', 'release', 'cast', 'recover', 'hurt', 'fall', 'defeat']
const prefix = 'abyssal-demon-lord-'

/** Selected authored stills only; release must not pick other of the same name. */
export function checkEs5LegacyBossArt(dist, isEs5) {
  const root = new URL('assets/', dist)
  const files = readdirSync(root).filter(name => name.startsWith(prefix) && name.endsWith('.webp'))
  if (!isEs5) {
    assert.equal(files.length, 0, 'ES5 legacy Boss native art must not enter the compatibility release')
    return
  }
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', source), 'utf8'))
  assert.deepEqual(Object.keys(manifest.frames).sort(), [...required].sort(), 'Incomplete legacy Boss animation sources')
  assert.equal(files.length, required.length, 'Exactly twelve separate legacy Boss cels must be emitted')
  const seen = new Set()
  for (const id of required) {
    const row = manifest.frames[id]
    const expected = prefix + id + '@3x.webp'
    assert.equal(row.file, expected)
    const exactSource = readFileSync(new URL(expected, source))
    assert.equal(digest(exactSource), row.sha256, 'Legacy Boss source hash mismatch: ' + id)
    assert.ok(!seen.has(row.sha256), 'Do not reuse the same file as a different legacy pose')
    seen.add(row.sha256)
    const basename = expected.slice(0, -5)
    const matches = files.filter(name => name === expected || name.startsWith(basename + '-'))
    assert.equal(matches.length, 1, 'Missing or duplicate emitted legacy Boss pose: ' + id)
    assert.equal(digest(readFileSync(new URL(matches[0], root))), row.sha256, 'Unexpected legacy Boss release bytes: ' + id)
  }
}
