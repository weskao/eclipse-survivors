import { describe, expect, it, vi } from 'vitest'
import type { Ctx2D } from './ctx'
import { createEnemyRigReview, enemyRigVertices, ENEMY_RIG_STYLE, type EnemyRigKind } from './enemy-skeleton-review'

describe('DEV enemy skeletons', () => {
  it('gives all 15 species distinct gait and attack silhouettes without folding the mesh', () => {
    const kinds = (Object.keys(ENEMY_RIG_STYLE) as EnemyRigKind[]).filter(kind => kind !== 'boss')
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
          if (i % 3 === 2) continue
          expect(v[(i + 1) * 2]).toBeGreaterThan(v[i * 2]!)
          const area = (a: number, b: number, c: number) =>
            (v[b * 2]! - v[a * 2]!) * (v[c * 2 + 1]! - v[a * 2 + 1]!) -
            (v[b * 2 + 1]! - v[a * 2 + 1]!) * (v[c * 2]! - v[a * 2]!)
          expect(area(i, i + 1, i + 3)).toBeGreaterThan(.025)
          expect(area(i + 4, i + 3, i + 1)).toBeGreaterThan(.025)
        }
      }
    }
    expect(styleShapes.size).toBe(15)
  })
  it('plants alternating grounded feet, keeps the slime floor and preserves independent airborne motion', () => {
    for (const kind of ['goblin', 'golem', 'shadow-assassin', 'dark-archer', 'plague-carrier', 'shield-guardian',
      'berserker', 'crystal-sentinel'] as const) {
      const first = enemyRigVertices(kind, .4, .25, .75, .2, 0, 0, 0)
      const second = enemyRigVertices(kind, .4, .75, .75, .2, 0, 0, 0)
      expect(Math.max(first[19]!, first[23]!)).toBe(1)
      expect(Math.max(second[19]!, second[23]!)).toBe(1)
      expect(Math.sign(first[19]! - first[23]!)).toBe(-Math.sign(second[19]! - second[23]!))
      expect(first[21]).toBe(1)
      const restA = enemyRigVertices(kind, .2, 0, 0, 0, 0, 0, 0)
      const restB = enemyRigVertices(kind, .7, 0, 0, 0, 0, 0, 0)
      expect(restA[3]).not.toBe(restB[3])
      expect(restA[21]).toBe(restB[21])
    }
    const gelCrouch = enemyRigVertices('slime', .3, .25, 0, 0, -1, 0, 0)
    const gelReach = enemyRigVertices('slime', .3, .25, 0, 0, 1, 0, 0)
    expect(gelCrouch[3]).toBeGreaterThan(gelReach[3]!)
    expect(gelCrouch[21]).toBe(1)
    expect(gelReach[21]).toBe(1)
    for (const kind of ['bat', 'fire-imp', 'warlock', 'necromancer', 'phantom', 'frost-wraith'] as const) {
      expect(enemyRigVertices(kind, .2, 0, 0, 0, 0, 0, 0)[21]).not.toBe(
        enemyRigVertices(kind, .7, 0, 0, 0, 0, 0, 0)[21])
    }
  })

  it('bends legacy attacks toward their actual facing without flipping baked equipment', () => {
    const sample = (attackX: number) => enemyRigVertices('goblin', .4, 0, 0, 0, 1, 0, 0, undefined, attackX)
    const left = sample(-1), straight = sample(0), right = sample(1)
    expect(left[2]).toBeLessThan(straight[2]!)
    expect(right[2]).toBeGreaterThan(straight[2]!)
    expect(left[3]).toBe(right[3])
    expect(left[20]).toBe(right[20])
  })

  it('does not paint or count invalid gear or sprite dimensions', () => {
    const api = createEnemyRigReview()
    const fn = vi.fn()
    const noop = () => {}
    const ctx = { save: noop, restore: noop, beginPath: noop, moveTo: noop, lineTo: noop, closePath: noop,
      clip: noop, transform: fn, drawImage: fn } as unknown as Ctx2D
    const actor = { x: 0, y: 0, hp: 10 }, image = {} as CanvasImageSource
    const m = { kind: 'dark-archer' as const, clock: 1, hit: 0, direction: 0 }
    expect(api.draw(ctx, actor, m, image, 0, 0, 512, 512, 0, 0, NaN, 100)).toBe(false)
    expect(api.draw(ctx, actor, m, image, 0, 0, Infinity, 512, 0, 0, 100, 100)).toBe(false)
    expect(api.draw(ctx, actor, m, image, 0, 0, 512, 512, 0, 0, 100, -1)).toBe(false)
    expect(fn).not.toHaveBeenCalled()
    expect(api.painted).toEqual({})
  })

  it('seeds an already-visible attack when history is cold without reusing a stale gait after a camera break', () => {
    const api = createEnemyRigReview()
    const transforms = vi.fn()
    const noop = () => {}
    const ctx = { save: noop, restore: noop, beginPath: noop, moveTo: noop, lineTo: noop, closePath: noop,
      clip: noop, transform: transforms, drawImage: noop } as unknown as Ctx2D
    const actor = { x: 0, y: 0, hp: 10 }, image = {} as CanvasImageSource
    const sample = (clock: number, state: string, render = api, subject = actor) => {
      transforms.mockClear()
      expect(render.draw(ctx, subject, { kind: 'crystal-sentinel', clock, state, hit: 0, direction: 1 },
        image, 0, 0, 512, 512, -50, -95, 100, 100)).toBe(true)
      return transforms.mock.calls[0]
    }
    const coldAttack = sample(0, 'attack')
    const reference = createEnemyRigReview(), idleActor = { ...actor }
    const coldIdle = sample(0, 'approach', reference, idleActor)
    expect(coldAttack).not.toEqual(coldIdle)
    sample(1, 'approach')
    actor.x = 8
    sample(1.04, 'approach')
    actor.x = 400
    const staleCameraIdle = sample(2, 'approach')
    idleActor.x = 400
    expect(staleCameraIdle).toEqual(sample(2, 'approach', reference, idleActor))
  })

  it('does not synchronize the flight idle clock for separate actors of the same species', () => {
    const api = createEnemyRigReview(), transform = vi.fn()
    const noop = () => {}
    const ctx = { save: noop, restore: noop, beginPath: noop, moveTo: noop, lineTo: noop, closePath: noop,
      clip: noop, transform, drawImage: noop } as unknown as Ctx2D
    const image = {} as CanvasImageSource
    const sample = (x: number) => {
      transform.mockClear()
      api.draw(ctx, { x, y: 2, hp: 10 }, { kind: 'bat', clock: 2, hit: 0, direction: 0 },
        image, 0, 0, 512, 512, -50, -95, 100, 100)
      return transform.mock.calls[0]
    }
    expect(sample(4)).not.toEqual(sample(120))
  })

  it('shares frame smoothing coefficients across 130 visible enemies without dropping their body draws', () => {
    const api = createEnemyRigReview(), drawImage = vi.fn()
    const noop = () => {}
    const ctx = { save: noop, restore: noop, beginPath: noop, moveTo: noop, lineTo: noop, closePath: noop,
      clip: noop, transform: noop, drawImage } as unknown as Ctx2D
    const image = {} as CanvasImageSource
    const crowd = Array.from({ length: 130 }, (_, i) => ({ x: i, y: 0, hp: 10 }))
    const sample = (clock: number) => {
      for (const actor of crowd) {
        actor.x += 3
        api.draw(ctx, actor, { kind: 'goblin', clock, state: 'attack', hit: 0, direction: 1 },
          image, 0, 0, 512, 512, -50, -95, 100, 100)
      }
    }
    sample(0)
    api.startFrame()
    drawImage.mockClear()
    const exp = vi.spyOn(Math, 'exp')
    try {
      sample(.04)
      expect(exp.mock.calls.length).toBeLessThanOrEqual(6)
      expect(drawImage).toHaveBeenCalledTimes(130 * 12)
      expect(api.painted.goblin).toBe(130)
    } finally {
      exp.mockRestore()
    }
  })

  it('keeps the legacy boss fallback geometry outside the ordinary-enemy update', () => {
    const pose = enemyRigVertices('boss', .2, .25, .8, -.6, .7, -.4, .25, undefined, -1)
    expect(Array.from(pose, value => +value.toFixed(6))).toEqual([
      -.01574, .02405, .48426, .0303, .98426, .03655,
      -.033488, .345825, .489612, .34995, 1.012712, .354075,
      -.017899, .668932, .494806, .670995, 1.007511, .673057,
      -.017856, .9928, .5, .9928, 1.017856, .959072,
    ])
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
