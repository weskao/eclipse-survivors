import { describe, expect, it, vi } from 'vitest'
import { createState } from '../state'
import { createRenderAssets, drawFrame } from './index'
import { createFakeCtx, fakeCanvasFactory, fakeArtwork } from './fakes'
import { buildObstacleBases, obstacleContactAngle, obstacleTheme, paintObstacleEdge } from './obstacle-visual'
import { nearbyObstacles, resolveObstacleCollision } from '../world'

const obstacle = { x: 100, y: 100, r: 40, variant: 0 }
describe('physical obstacle presentation', () => {
  it('gives four biomes and both late chapters distinct cached depth treatments', () => {
    const factory = fakeCanvasFactory()
    const bases = buildObstacleBases(factory.make)
    expect(bases).toHaveLength(6)
    expect(factory.made).toHaveLength(6)
    expect(new Set(bases)).toHaveLength(6)
    expect(obstacleTheme({ currentScene: 0 })).toBe(0)
    expect(obstacleTheme({ currentScene: 3 })).toBe(3)
    expect(obstacleTheme({ currentScene: 0, chapterWorld: {} })).toBe(4)
    expect(obstacleTheme({ currentScene: 2, eclipseWorld: {} })).toBe(5)
  })
  it('keeps six prepainted sprites across frames, scene changes, DPR and reduced motion', () => {
    const factory = fakeCanvasFactory()
    const assets = createRenderAssets(fakeArtwork(false), factory.make, false)
    const count = factory.made.length
    const bases = assets.obstacleBases.slice()
    const s = createState(); s.W = 960; s.H = 540
    const { ctx } = createFakeCtx()
    const allocate = vi.spyOn(ctx, 'createLinearGradient')
    for (const dpr of [1, 2, 3]) {
      for (let scene = 0; scene < 4; scene++) {
        s.currentScene = scene
        assets.prefersReducedMotion = () => dpr === 3
        drawFrame(ctx, s, dpr, assets)
        drawFrame(ctx, s, dpr, assets)
      }
    }
    expect(factory.made).toHaveLength(count)
    expect(assets.obstacleBases).toEqual(bases)
    expect(bases.every(base => base.width >= 42 * 3 * 3)).toBe(true)
    // Only the existing scene grade rebuilds when the scene changes. Terrain
    // bevel gradients are baked at construction, never on the drawing context.
    expect(allocate).toHaveBeenCalledTimes(12)
  })
  it('marks only actual boundary contact while trying to move into the obstacle, not nearby/away/tangent', () => {
    const hero = { x: 157, y: 100, vx: -90, vy: 0 }
    expect(obstacleContactAngle(obstacle, hero)).toBe(0)
    expect(obstacleContactAngle(obstacle, { ...hero, vx: 90 })).toBeUndefined()
    expect(obstacleContactAngle(obstacle, { ...hero, vx: 0, vy: 90 })).toBeUndefined()
    expect(obstacleContactAngle(obstacle, { ...hero, x: 157.01 })).toBeUndefined()
    expect(obstacleContactAngle(obstacle, undefined)).toBeUndefined()
  })
  it('draws the authoritative circular boundary without a flattened proxy or gameplay mutation', () => {
    const { ctx } = createFakeCtx()
    const arc = vi.spyOn(ctx, 'arc')
    const before = JSON.stringify(obstacle)
    paintObstacleEdge(ctx, obstacle, 12, -8, 0, { x: 157, y: 100, vx: -90, vy: 0 })
    expect(arc).toHaveBeenCalledWith(112, 92, 40, 0, Math.PI * 2)
    expect(arc.mock.calls.filter(call => call[2] === 40)).toHaveLength(2)
    expect(JSON.stringify(obstacle)).toBe(before)
  })
  it.each([0,1,2,3])('keeps scene %s real collision position exactly on its drawn footprint', scene => {
    const o = nearbyObstacles(scene, 0, 0, 900)[0]!
    const result = resolveObstacleCollision(scene, o.x + o.r + 10, o.y, 17)
    expect(result.x).toBeCloseTo(o.x + o.r + 17, 6)
    expect(obstacleContactAngle(o, { ...result, vx: -90, vy: 0 })).toBeCloseTo(0, 6)
  })
})
