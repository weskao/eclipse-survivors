import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cachedMobTint } from '../src/game/render/tint-cache.ts'

function fixture() {
  let rasterizations = 0
  const cache = {
    variants: new WeakMap(),
    makeCanvas(width, height) {
      const paint = { filter: 'none', drawImage() { rasterizations++ } }
      return { width, height, getContext: () => paint }
    },
  }
  return { cache, count: () => rasterizations }
}

test('retains hot tint variants while evicting cold ones at the eight-variant limit', () => {
  const { cache, count } = fixture()
  const image = {}
  const draw = filter => cachedMobTint(image, filter, 32, 48, cache)
  const hot = draw('hot')
  for (let i = 0; i < 7; i++) draw(`cold-${i}`)
  assert.equal(draw('hot'), hot)
  draw('new')
  assert.equal(draw('hot'), hot)
  assert.equal(count(), 9)
  assert.equal(cache.variants.get(image).size, 8)
  draw('cold-0')
  assert.equal(count(), 10)
})

test('keeps variants isolated by artwork, dimensions and filter', () => {
  const { cache, count } = fixture()
  const image = {}, other = {}
  const original = cachedMobTint(image, 'sepia(1)', 32, 48, cache)
  assert.equal(original.width, 64)
  assert.equal(original.height, 96)
  assert.equal(cachedMobTint(image, 'sepia(1)', 32, 48, cache), original)
  assert.notEqual(cachedMobTint(other, 'sepia(1)', 32, 48, cache), original)
  assert.notEqual(cachedMobTint(image, 'sepia(1)', 33, 48, cache), original)
  assert.notEqual(cachedMobTint(image, 'none', 32, 48, cache), original)
  assert.equal(count(), 4)
})
