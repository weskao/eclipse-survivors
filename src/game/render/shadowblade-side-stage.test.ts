import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import meta from '../../../docs/art-review/es4-hero-rig/shadowblade/side-stage/frames.json'
import type { HeroAnimation } from './animation'
import { createFakeCtx } from './fakes'
import { createShadowbladeSideStage, shadowbladeSideFrame } from './shadowblade-side-stage'

const idle: HeroAnimation = { pose: 'idle', direction: 0, phase: 0, frame: 0, count: 8, reducedMotion: false }

describe('Shadowblade full-body continuity', () => {
  it('uses a single dense atlas with clean non-overlapping frame bounds', () => {
    const bytes = readFileSync('docs/art-review/es4-hero-rig/shadowblade/side-stage/shadowblade-side-stage.webp')
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(meta.sha256)
    expect(meta.frames).toHaveLength(16)
    expect(meta.atlas[0]! * meta.atlas[1]! * 4).toBeLessThan(12 * 1024 * 1024)
    for (const [i, frame] of meta.frames.entries()) {
      const [x, y, w, h] = frame.rect as [number, number, number, number]
      const [ax, ay] = frame.anchor as [number, number]
      expect(x + w).toBeLessThan(meta.atlas[0]!)
      expect(y + h).toBeLessThan(meta.atlas[1]!)
      expect(ax).toBeGreaterThan(0)
      expect(ax).toBeLessThan(w)
      expect(ay).toBeGreaterThan(0)
      expect(ay).toBeLessThanOrEqual(h)
      for (const other of meta.frames.slice(0, i)) {
        const [ox, oy, ow, oh] = other.rect as [number, number, number, number]
        expect(x + w < ox || ox + ow < x || y + h < oy || oy + oh < y).toBe(true)
      }
    }
  })

  it('preserves the original stride and shows an actual strike on the first release tick', () => {
    for (const direction of [0, 4]) {
      const side = { ...idle, direction }
      expect(shadowbladeSideFrame({ ...side, pose: 'run', actionStage: 'hold', actionPhase: 1 })).toBeUndefined()
      expect(shadowbladeSideFrame({ ...side, actionStage: 'windup', actionPhase: .4 })).toBe(0)
      expect(shadowbladeSideFrame({ ...side, actionStage: 'hold', actionPhase: .6 })).toBe(1)
      const attack = { ...side, pose: 'attack' as const }
      expect(shadowbladeSideFrame({ ...attack, actionStage: 'release' })).toBe(2)
      expect(shadowbladeSideFrame({ ...attack, actionStage: 'recover', phase: .5 })).toBe(3)
      expect(shadowbladeSideFrame({ ...attack, actionStage: 'recover', phase: .85 })).toBe(shadowbladeSideFrame(side))
      expect(shadowbladeSideFrame({ ...attack, special: true, phase: .2 })).toBe(5)
      expect(shadowbladeSideFrame({ ...attack, special: true, phase: .95 })).toBe(shadowbladeSideFrame(side))
      expect(shadowbladeSideFrame({ ...side, pose: 'death', phase: .32 })).toBe(10)
      expect(shadowbladeSideFrame({ ...side, pose: 'death', phase: 1 })).toBe(11)
    }
  })

  it('warms lazily, clears on selection changes, and never paints a second body', () => {
    const { ctx } = createFakeCtx()
    const paint = vi.spyOn(ctx, 'drawImage')
    const flip = vi.spyOn(ctx, 'scale')
    const img = { complete: false, src: '', naturalWidth: 0, naturalHeight: 0 }
    const factory = vi.fn(() => img as HTMLImageElement)
    const stage = createShadowbladeSideStage('/side.webp', meta, factory)
    expect(stage.draw(ctx, 'knight', idle, 0)).toBe(false)
    expect(stage.draw(ctx, 'shadowblade', { ...idle, direction: 1 }, 0)).toBe(false)
    expect(factory).not.toHaveBeenCalled()
    expect(stage.draw(ctx, 'shadowblade', { ...idle, pose: 'run' }, 0)).toBe(false)
    expect(stage.draw(ctx, 'shadowblade', idle, .1)).toBe(false)
    expect(factory).toHaveBeenCalledTimes(1)
    Object.assign(img, {complete: true, naturalWidth: meta.atlas[0], naturalHeight: meta.atlas[1]})
    expect(stage.draw(ctx, 'shadowblade', { ...idle, pose: 'attack', direction: 4 }, .2)).toBe(true)
    const frame = meta.frames[2]!
    expect(paint).toHaveBeenCalledExactlyOnceWith(img, ...frame.rect,
      -frame.anchor[0]! / 3, frame.floor - frame.anchor[1]! / 3, frame.rect[2]! / 3, frame.rect[3]! / 3)
    expect(flip).toHaveBeenCalledExactlyOnceWith(-1, 1)
    expect(stage.draw(ctx, 'shadowblade', { ...idle, reducedMotion: true }, .3)).toBe(false)
    expect(img.src).toBe('')
    expect(paint).toHaveBeenCalledTimes(1)
  })
})
