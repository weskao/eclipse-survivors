import { describe, expect, it, vi } from 'vitest'
import type { Ctx2D } from './ctx'
import { createEnemyRigReview, enemyRigVertices, ENEMY_RIG_STYLE, type EnemyRigKind } from './enemy-skeleton-review'

describe('DEV enemy skeletons', () => {
  it('gives grounded, floating, winged, and gelatinous bodies different joint motion without folding cells', () => {
    const kinds = Object.keys(ENEMY_RIG_STYLE) as EnemyRigKind[]
    const styleShapes = new Set<string>()
    for (const kind of kinds) {
      const v = enemyRigVertices(kind, .2, .2, .8, .5, .4, .2, 0)
      styleShapes.add(JSON.stringify([...v]))
      for (let i = 0; i < 25; i++) {
        const t = i / 24
        const v = enemyRigVertices(kind, t, t, 1, -1, 1, 1, t)
        expect([...v].every(x => Number.isFinite(x) && x > -.2 && x < 1.2)).toBe(true)
        for (let i = 0; i < 9; i++) {
          expect(v[(i + 3) * 2 + 1]).toBeGreaterThan(v[i * 2 + 1]!)
          if (i % 3 !== 2) expect(v[(i + 1) * 2]).toBeGreaterThan(v[i * 2]!)
        }
      }
    }
    expect(styleShapes.size).toBe(5)
  })
  it('skins the original cell with bounded source sampling and reports only actual paint', () => {
    const api = createEnemyRigReview()
    const calls = vi.fn(), change = vi.fn()
    const noop = () => {}
    const ctx = { save: noop, restore: noop, beginPath: noop, moveTo: noop, lineTo: noop, closePath: noop,
      clip: noop, transform: change, drawImage: calls } as unknown as Ctx2D
    const actor = { x: 0, y: 0, hp: 10 }, image = {} as CanvasImageSource
    const draw = (clock: number, hit = 0) => api.draw(ctx, actor, { kind: 'goblin', clock, state: 'recover', hit, direction: 1 },
      image, 512, 0, 512, 512, -40, -80, 80, 80)
    expect(draw(0)).toBe(true)
    expect(calls).toHaveBeenCalledTimes(12)
    const original = change.mock.calls[0]
    for (const [, x, y, w, h] of calls.mock.calls) {
      expect(x).toBeGreaterThanOrEqual(512); expect(x + w).toBeLessThanOrEqual(1024)
      expect(y).toBeGreaterThanOrEqual(0); expect(y + h).toBeLessThanOrEqual(512)
    }
    actor.x = 5
    expect(draw(.05, .15)).toBe(true)
    expect(change.mock.calls[12]).not.toEqual(original)
    expect(api.painted).toEqual({ goblin: 2 })
    api.startFrame()
    expect(api.painted).toEqual({})
    expect(api.draw(ctx, actor, { kind: 'bat', clock: .06, hit: 0, direction: 0 }, image, 0, 0, 0, 0, 0, 0, 20, 20)).toBe(false)
  })
})
