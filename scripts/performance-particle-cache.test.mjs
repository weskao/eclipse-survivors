import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createParticleSpriteCache, particleSprite } from '../src/game/render/particle-cache.ts'

function fixture(available = true) {
  let allocations = 0
  const cache = createParticleSpriteCache((width, height) => {
    allocations++
    const paint = { scale() {}, beginPath() {}, arc() {}, fill() {} }
    return { width, height, getContext: () => available ? paint : null }
  })
  return { cache, count: () => allocations }
}

test('evicts only the least recently used particle and retains warm rasterizations', () => {
  const { cache, count } = fixture()
  const draw = color => particleSprite(cache, color, 4)
  const hot = draw('#ff0000')
  for (let i = 0; i < 63; i++) draw(`rgb(${i},0,0)`)
  assert.equal(draw('#ff0000'), hot)
  draw('#00ff00')
  assert.equal(cache.sprites.size, 64)
  assert.equal(draw('#ff0000'), hot)
  assert.equal(count(), 65)
  draw('rgb(0,0,0)')
  assert.equal(count(), 66)
})

test('reuses quantized variants and caches unavailable contexts within the same bound', () => {
  const { cache, count } = fixture()
  const sprite = particleSprite(cache, '#ffffff', 4.1)
  assert.equal(sprite, particleSprite(cache, '#ffffff', 4.2))
  assert.equal(count(), 1)
  assert.equal(sprite.width, 120)
  const unavailable = fixture(false)
  assert.equal(particleSprite(unavailable.cache, '#ffffff', 4), null)
  assert.equal(particleSprite(unavailable.cache, '#ffffff', 4), null)
  assert.equal(unavailable.count(), 1)
  for (let i = 0; i < 70; i++) particleSprite(unavailable.cache, `rgb(${i},0,0)`, 4)
  assert.ok(unavailable.cache.sprites.size <= 64)
})
