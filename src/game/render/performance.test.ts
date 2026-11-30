import { describe, expect, it, vi } from 'vitest'
import { createState } from '../state'
import { createFakeCtx, fakeArtwork, fakeCanvasFactory } from './fakes'
import { createRenderAssets, drawFrame, preloadCombatArt } from './index'
import * as bossRender from '../content/bosses/render'
import * as heroRender from './es2/hero-special-vfx'

describe('frame allocation behavior', () => {
  it('reuses weather gradients across steady-state frames and invalidates when scene changes', () => {
    const s = createState()
    s.W = 960
    s.H = 540
    const { ctx } = createFakeCtx()
    const original = ctx.createLinearGradient
    let gradients = 0
    ctx.createLinearGradient = (...args) => { gradients++; return original(...args) }
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make)
    drawFrame(ctx, s, 1, assets)
    drawFrame(ctx, s, 1, assets)
    expect(gradients).toBe(1)
    s.currentScene = 1
    drawFrame(ctx, s, 1, assets)
    expect(gradients).toBe(2)
  })
})

it('menu asset creation defers combat-only preloads until the expedition', () => {
  const boss = vi.spyOn(bossRender, 'preloadBossAttackArt')
  const hero = vi.spyOn(heroRender, 'preloadHeroSpecialVfx')
  try {
    const s = createState(); s.W = 960; s.H = 540
    const { ctx } = createFakeCtx()
    const assets = createRenderAssets(fakeArtwork(true), fakeCanvasFactory().make, false)
    drawFrame(ctx, s, 1, assets)
    expect(boss).not.toHaveBeenCalled()
    expect(hero).not.toHaveBeenCalled()
    preloadCombatArt()
    expect(boss).toHaveBeenCalledTimes(1)
    expect(hero).toHaveBeenCalledTimes(1)
  } finally { boss.mockRestore(); hero.mockRestore() }
})
