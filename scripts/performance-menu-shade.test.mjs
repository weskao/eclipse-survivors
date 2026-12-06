import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drawMenuShade } from '../src/game/render/menu-shade.ts'

function fixture() {
  const gradients = [], fills = []
  const ctx = {
    fillStyle: null,
    createRadialGradient(...args) {
      const stops = []
      const gradient = { args, stops, addColorStop(...stop) { stops.push(stop) } }
      gradients.push(gradient)
      return gradient
    },
    fillRect(...rect) { fills.push({ rect, gradient: this.fillStyle }) },
  }
  return { ctx, gradients, fills }
}

test('retains the original menu shade while avoiding per-frame gradient allocation', () => {
  const { ctx, gradients, fills } = fixture()
  for (let i = 0; i < 120; i++) drawMenuShade(ctx, 800, 600, 1)
  assert.equal(gradients.length, 1)
  assert.equal(fills.length, 120)
  assert.deepEqual(gradients[0].args, [400, 294, 55, 400, 294, 608])
  assert.deepEqual(gradients[0].stops, [[0, '#090f1207'], [1, '#03070ab8']])
  assert.ok(fills.every(f => f.gradient === gradients[0] && f.rect.join() === '0,0,800,600'))
})

test('rebuilds only for a new viewport, pixel ratio or Canvas context', () => {
  const a = fixture(), b = fixture()
  drawMenuShade(a.ctx, 800, 600, 1)
  drawMenuShade(a.ctx, 800, 600, 1.5)
  drawMenuShade(a.ctx, 600, 800, 1.5)
  drawMenuShade(a.ctx, 600, 800, 1.5)
  drawMenuShade(b.ctx, 600, 800, 1.5)
  assert.equal(a.gradients.length, 3)
  assert.equal(b.gradients.length, 1)
})
