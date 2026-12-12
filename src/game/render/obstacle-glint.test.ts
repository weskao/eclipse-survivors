import { describe, expect, it, vi } from 'vitest'
import { createFakeCtx, fakeArtwork, fakeCanvasFactory } from './fakes'
import { createRenderAssets, drawFrame } from './index'
import { createState, createHero } from '../state'
import { nearbyObstacles } from '../world'
import * as world from '../world'
import { paintEnvironment } from './environment'
import { DEFAULT_ACCESSIBILITY_PREFERENCES } from '../content/accessibility/preferences'
import { resolvePresentationPolicy } from '../content/accessibility/presentation'
import { createObstacleGlint, obstacleApproachDistance, paintObstacleGlint, updateObstacleGlint } from './obstacle-glint'

const o = { x: 100, y: 100, r: 40, variant: 0 }
const approaching = { x: 200, y: 100, vx: -90, vy: 0 }
describe('one-shot obstacle material glint', () => {
  it('selects only a nearby forward blocking trajectory, not stopped/away/tangent/miss/contact', () => {
    expect(obstacleApproachDistance(o, approaching)).toBe(43)
    for (const hero of [undefined, { ...approaching, vx: 0 }, { ...approaching, vx: 90 },
      { ...approaching, vx: 0, vy: 90 }, { ...approaching, y: 160 },
      { ...approaching, x: 300 }, { ...approaching, x: 157 }]) {
      expect(obstacleApproachDistance(o, hero)).toBe(Infinity)
    }
  })
  it('runs once per approach, never loops while held, and bounds quick re-entry', () => {
    const state = createObstacleGlint()
    const { ctx } = createFakeCtx(); const stroke = vi.spyOn(ctx, 'stroke')
    updateObstacleGlint(state, 100, 100, 40, 0, 10)
    paintObstacleGlint(ctx, state, 0, 0, approaching, 10.45, false)
    expect(stroke).toHaveBeenCalledTimes(1)
    expect(ctx.strokeStyle).toBe('#e1c99a'); expect(ctx.lineWidth).toBe(2.5)
    expect(ctx.globalAlpha).toBeCloseTo(.48)
    updateObstacleGlint(state, 100, 100, 40, 0, 11)
    paintObstacleGlint(ctx, state, 0, 0, approaching, 11, false)
    expect(stroke).toHaveBeenCalledTimes(1)
    updateObstacleGlint(state, 0, 0, 0, 0, 11)
    updateObstacleGlint(state, 100, 100, 40, 0, 11.1)
    paintObstacleGlint(ctx, state, 0, 0, approaching, 11.4, false)
    expect(stroke).toHaveBeenCalledTimes(1)
    updateObstacleGlint(state, 0, 0, 0, 0, 12)
    updateObstacleGlint(state, 100, 100, 40, 0, 12.1)
    paintObstacleGlint(ctx, state, 0, 0, approaching, 12.55, false)
    expect(stroke).toHaveBeenCalledTimes(2)
  })
  it('eases in/out and provides identical static geometry/opacity under quiet policies', () => {
    const state = createObstacleGlint(); updateObstacleGlint(state, 100, 100, 40, 0, 0)
    const { ctx } = createFakeCtx(); const arc = vi.spyOn(ctx, 'arc')
    const strokes: number[] = []
    vi.spyOn(ctx, 'stroke').mockImplementation(() => { strokes.push(ctx.globalAlpha) })
    for (const time of [.1, .45, .8]) paintObstacleGlint(ctx, state, 12, -8, approaching, time, false)
    expect(strokes[0]).toBeLessThan(strokes[1]!); expect(strokes[2]).toBeCloseTo(strokes[0]!)
    expect(arc.mock.calls.every(c => c[0] === 112 && c[1] === 92 && c[2] === 37.5)).toBe(true)
    arc.mockClear(); strokes.length = 0
    for (const time of [.1, .45, 10]) paintObstacleGlint(ctx, state, 12, -8, approaching, time, true)
    expect(arc.mock.calls[0]).toEqual(arc.mock.calls[1]); expect(arc.mock.calls[1]).toEqual(arc.mock.calls[2])
    expect(strokes).toEqual([.3, .3, .3])
  })
  it('resets correctly for a new run clock or chapter rather than retaining a stale timer', () => {
    const state = createObstacleGlint(); updateObstacleGlint(state, 100, 100, 40, 0, 20)
    updateObstacleGlint(state, 100, 100, 40, 0, 0)
    expect(state.startedAt).toBe(0)
    updateObstacleGlint(state, 100, 100, 40, 4, 3)
    expect(state.startedAt).toBe(3)
  })
  it('integrates one nearest cue, contact priority, no paused/menu animation and no new cached assets', () => {
    const factory = fakeCanvasFactory(), assets = createRenderAssets(fakeArtwork(false), factory.make, false)
    const s = createState(); s.W = 960; s.H = 540; s.mode = 'play'
    const obstacle = nearbyObstacles(0, 0, 0, 900)[0]!
    const hero = { x: obstacle.x + obstacle.r + 60, y: obstacle.y, vx: -90, vy: 0 }
    s.hero = Object.assign(createHero('knight'), hero); s.cam.x = hero.x; s.cam.y = hero.y
    const { ctx } = createFakeCtx(); const glints: unknown[][] = [], contacts: unknown[][] = []
    const arc = vi.spyOn(ctx, 'arc')
    vi.spyOn(ctx, 'stroke').mockImplementation(() => {
      if (ctx.strokeStyle === '#e1c99a') glints.push(arc.mock.lastCall!)
      if (ctx.strokeStyle === '#fff5db' && ctx.lineWidth === 4) contacts.push(arc.mock.lastCall!)
    })
    const count = factory.made.length
    // Environment alone shares drawFrame's preference and renderer-owned lifecycle wiring.
    {
      const draw = (quiet = false) => paintEnvironment(ctx, s, assets.art, assets.props, assets.biomes, -hero.x+480, -hero.y+270, undefined, assets.obstacleBases, assets.obstacleGlint, quiet)
      draw(); s.worldClock = .45; draw()
      expect(glints).toHaveLength(1)
      s.mode = 'paused'; draw(); s.mode = 'menu'; draw(); expect(glints).toHaveLength(1)
      s.mode = 'play'; s.hero!.x = obstacle.x + obstacle.r + 17; draw()
      expect(glints).toHaveLength(1); expect(contacts).toHaveLength(1)
      s.hero!.x = obstacle.x + obstacle.r + 60; s.worldClock = 3; draw(true)
      expect(glints).toHaveLength(2)
      expect(factory.made).toHaveLength(count)
    }
  })

  it('chooses one nearest visible candidate, keeps the batched rim, and clears when culled', () => {
    const factory = fakeCanvasFactory(), assets = createRenderAssets(fakeArtwork(false), factory.make, false)
    const s = createState(); s.W = 800; s.H = 600; s.mode = 'play'
    s.hero = Object.assign(createHero('knight'), approaching)
    const obstacles = vi.spyOn(world, 'nearbyObstacles').mockReturnValue([{ ...o, x: 80 }, o])
    const { ctx } = createFakeCtx(); let glints = 0, rims = 0
    vi.spyOn(ctx, 'stroke').mockImplementation(() => {
      if (ctx.strokeStyle === '#e1c99a') glints++
      if (ctx.strokeStyle === '#d0bf87' && ctx.lineWidth === 1.5) rims++
    })
    const draw = (ox: number) => paintEnvironment(ctx, s, assets.art, assets.props, assets.biomes, ox, 0, undefined, assets.obstacleBases, assets.obstacleGlint)
    draw(0); s.worldClock = .45; draw(0)
    expect(assets.obstacleGlint.x).toBe(100); expect(glints).toBe(1); expect(rims).toBe(2)
    draw(-1000); expect(glints).toBe(1); expect(rims).toBe(2); expect(assets.obstacleGlint.radius).toBe(0)
    obstacles.mockRestore()
  })
  it.each(['reduceMotion', 'reduceFlashing'] as const)('threads %s through the real frame entry as static feedback', preference => {
    const factory = fakeCanvasFactory(), assets = createRenderAssets(fakeArtwork(false), factory.make, false)
    const s = createState(); s.W = 960; s.H = 540; s.mode = 'play'
    const o = nearbyObstacles(0, 0, 0, 900)[0]!
    s.hero = Object.assign(createHero('knight'), { x: o.x + o.r + 60, y: o.y, vx: -90, vy: 0 })
    s.cam.x = s.hero.x; s.cam.y = s.hero.y
    assets.presentation = () => resolvePresentationPolicy({ ...DEFAULT_ACCESSIBILITY_PREFERENCES, reducedMotion: preference === 'reduceMotion' ? 'on' : 'off', reducedFlashing: preference === 'reduceFlashing' })
    const { ctx } = createFakeCtx(); const arcs = vi.spyOn(ctx, 'arc'); const glints: unknown[][] = [], alphas: number[] = []
    vi.spyOn(ctx, 'stroke').mockImplementation(() => {
      if (ctx.strokeStyle === '#e1c99a') { glints.push(arcs.mock.lastCall!); alphas.push(ctx.globalAlpha) }
    })
    for (const clock of [0, .45, 5]) { s.worldClock = clock; drawFrame(ctx, s, 1, assets) }
    expect(glints).toHaveLength(3); expect(glints[0]).toEqual(glints[1]); expect(glints[1]).toEqual(glints[2])
    expect(alphas).toEqual([.3, .3, .3])
  })
})
