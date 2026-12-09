import assert from 'node:assert/strict'
import test from 'node:test'
import { heroCanvasInventory } from './es4-hero-canvas-inventory.mjs'

const key = 'ranger/basic-w/manifest.json'
const good = { version: 1, heroId: 'ranger', pose: 'basic', direction: 4, frames: Array.from({length:12},()=>({})) }

test('keeps all 384 exact hero/action/facing slots in the work plan', () => {
  const report = heroCanvasInventory(() => null)
  assert.equal(report.total, 384)
  assert.equal(report.missing, 384)
  assert.equal(report.fullLengthCandidate, 0)
  assert.deepEqual(report.byHero.map(h => h.missing), Array(6).fill(64))
})
test('counts exact-length candidates without awarding playable or accepted status', () => {
  const report = heroCanvasInventory(path => path === key ? good : null)
  assert.equal(report.fullLengthCandidate, 1)
  assert.deepEqual(report.slots.find(s => s.path === key), {
    hero: 'ranger', action: 'basic', direction: 'w', facing: 4, requiredFrames: 12,
    path: key, status: 'fullLengthCandidate',
  })
  assert.equal('verified' in report, false)
})
test('separates short or wrong-identity packs from actionable full-length candidates', () => {
  const short = {...good, frames: good.frames.slice(0,4)}
  const slot = input => heroCanvasInventory(path => path === key ? input : null).slots.find(s => s.path === key)
  assert.equal(slot(short).status,'short')
  assert.equal(slot({...good,direction:0}).status,'invalid')
  assert.equal(slot({...good,heroId:'wizard'}).status,'invalid')
  assert.equal(slot({...good,frames: Array(13).fill({})}).status,'invalid')
  assert.equal(slot({malformed:true}).status,'invalid')
})
