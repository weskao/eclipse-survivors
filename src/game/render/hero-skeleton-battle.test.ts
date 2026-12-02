import { describe, expect, it, vi } from 'vitest'
import { createHero, createState } from '../state'
import type { HeroId } from '../types'
import { createFakeCtx, fakeArtwork, fakeCanvasFactory } from './fakes'
import { createRenderAssets, drawFrame } from './index'

const heroes: HeroId[] = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin']

describe('battle hero body ownership', () => {
  it.each(heroes)('draws the selected %s rig once and preserves its fallback', hero => {
    const s = createState()
    s.heroId = hero
    s.hero = createHero(s.choice)
    s.hero.attack = s.hero.delay
    s.mode = 'play'
    s.W = 800; s.H = 600
    const art = fakeArtwork(true)
    const assets = createRenderAssets(art, fakeCanvasFactory().make)
    assets.prefersReducedMotion = () => false
    const body = document.createElement('canvas')
    const fallback = new Image()
    Object.defineProperties(fallback, {
      complete: { value: true }, naturalWidth: { value: 900 }, naturalHeight: { value: 900 },
    })
    if (hero !== 'knight' && hero !== 'ranger' && hero !== 'wizard') {
      Object.assign(assets, { productionHeroes: { [hero]: fallback } })
    }
    const { ctx, drawn } = createFakeCtx()
    const clear = vi.fn()
    const draw = vi.fn<NonNullable<typeof assets.heroSkeleton>['draw']>((context) => {
      context.drawImage(body, 0, 0)
      return true
    })
    assets.heroSkeleton = { clear, draw }

    drawFrame(ctx, s, 1, assets)
    expect(draw).toHaveBeenCalledExactlyOnceWith(ctx, hero, expect.objectContaining({ pose: 'idle' }), s.worldClock)
    expect(drawn.filter(image => image === body)).toHaveLength(1)
    expect(drawn).not.toContain(fallback)
    expect(drawn).not.toContain(art[s.choice])

    draw.mockReturnValue(false)
    drawn.length = 0
    drawFrame(ctx, s, 1, assets)
    expect(drawn).not.toContain(body)
    expect(drawn).toContain(assets.productionHeroes ? fallback : art[s.choice])

    assets.prefersReducedMotion = () => true
    draw.mockClear()
    drawFrame(ctx, s, 1, assets)
    expect(draw).not.toHaveBeenCalled()
    expect(clear).toHaveBeenCalledTimes(1)

    assets.prefersReducedMotion = () => false
    s.mode = 'menu'
    clear.mockClear()
    drawFrame(ctx, s, 1, assets)
    expect(draw).not.toHaveBeenCalled()
    expect(clear).toHaveBeenCalledTimes(1)
  })
})
