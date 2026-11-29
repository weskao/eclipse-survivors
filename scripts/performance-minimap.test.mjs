import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drawMinimapEnemies } from '../src/game/render/minimap-enemies.ts'

function paint(mobs) {
  const batches = []
  let path = []
  const ctx = {
    fillStyle: '',
    beginPath() { path = [] },
    moveTo() {},
    arc(x, y, radius) { path.push([x, y, radius]) },
    fill() { batches.push({ color: this.fillStyle, dots: [...path] }) },
  }
  drawMinimapEnemies(ctx, mobs, 0, 0, 1)
  return batches
}

test('batches disjoint normal enemy markers without dropping or moving any visible dot', () => {
  const mobs = Array.from({ length: 12 }, (_, i) => ({ x: -60 + i * 10, y: 0, type: 'bat' }))
  const batches = paint([...mobs, { x: 1000, y: 1000, type: 'bat' }])
  assert.equal(batches.length, 1)
  assert.equal(batches[0].color, '#eb8179')
  assert.deepEqual(batches[0].dots, mobs.map(m => [76 + m.x, 55, 1.6]))
})

test('flushes before overlapping or different-color markers to preserve paint order', () => {
  const batches = paint([
    { x: 0, y: 0, type: 'bat' }, { x: 10, y: 0, type: 'bat' },
    { x: 1, y: 0, type: 'bat' }, { x: 1, y: 0, type: 'boss' },
    { x: 1, y: 0, type: 'bat' },
  ])
  assert.deepEqual(batches, [
    { color: '#eb8179', dots: [[76, 55, 1.6], [86, 55, 1.6]] },
    { color: '#eb8179', dots: [[77, 55, 1.6]] },
    { color: '#f1b47e', dots: [[77, 55, 4]] },
    { color: '#eb8179', dots: [[77, 55, 1.6]] },
  ])
})
