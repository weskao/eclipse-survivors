import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import stride from '../../../docs/art-review/es4-hero-rig/shadowblade/run-stage/stride.json'
import type { HeroAnimation } from './animation'
import { createFakeCtx } from './fakes'
import { productionHeroQAEastRect } from './es2/production-heroes'
import { createShadowbladeRunStage, shadowbladeRunFrame } from './shadowblade-run-stage'

const run: HeroAnimation = { pose: 'run', direction: 4, phase: 0, frame: 0, count: 10, reducedMotion: false }

describe('Shadowblade registered Canvas-reference run', () => {
  it('pins the authored source bytes and packs protected 3x crops under one 18MiB decode', () => {
    const digest = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')
    const [w, h] = stride.atlas as [number, number]
    expect(w * h * 4).toBeLessThanOrEqual(18 * 1024 * 1024)
    expect(digest('docs/art-review/es4-hero-rig/shadowblade/run-stage/shadowblade-run-stage.webp')).toBe(stride.sha256)
    for (const source of Object.values(stride.sources)) expect(digest(source.path)).toBe(source.sha256)
    const frames = Object.values(stride.tracks).flat()
    expect(frames).toHaveLength(28)
    for (let i = 0; i < frames.length; i++) {
      const { rect, anchor, floor } = frames[i]!
      const [x, y, width, height] = rect as [number, number, number, number]
      expect(x >= 4 && y >= 4 && x + width <= w - 4 && y + height <= h - 4).toBe(true)
      expect(height).toBeGreaterThan(250)
      expect(anchor[0]).toBeGreaterThan(0)
      expect(anchor[0]).toBeLessThan(width)
      expect(anchor[1]).toBeLessThanOrEqual(height)
      expect(floor >= 0 && floor <= 4).toBe(true)
      for (const other of frames.slice(0, i)) {
        const [ox, oy, ow, oh] = other.rect as [number, number, number, number]
        expect(x >= ox + ow + 4 || ox >= x + width + 4 || y >= oy + oh + 4 || oy >= y + height + 4).toBe(true)
      }
    }
  })

  it('plays four equally spaced moving contacts on the six native non-side tracks', () => {
    const sharedPhases = [0, .249, .25, .499, .5, .749, .75, .999, 1]
    const reference = [0, 0, 1, 1, 2, 2, 3, 3, 0]
    for (const direction of [1, 2, 3, 5, 6, 7]) {
      const expected = stride.tracks[String(direction) as keyof typeof stride.tracks]
      const samples = sharedPhases.map(phase => shadowbladeRunFrame(stride, { ...run, direction, phase }))
      expect(samples.map(s => s?.frame)).toEqual(reference.map(i => expected[i]))
      expect(samples.every(s => s?.mirrored === false)).toBe(true)
      expect(new Set(samples.map(s => s?.frame.rect.join(','))).size).toBe(4)
    }
  })

  it('uses the same E/W contact before and after DEV artwork decode', () => {
    for (const direction of [0, 4] as const) {
      for (let i = 0; i < 100; i++) {
        const anim = { ...run, direction, phase: i / 100, frame: Math.floor(i / 10) }
        const original = productionHeroQAEastRect(anim, direction)!.rect
        const contact = original.x / original.size + 2 * original.y / original.size
        expect(shadowbladeRunFrame(stride, anim), `direction ${direction}, phase ${anim.phase}`).toEqual({
          frame: stride.tracks['0'][contact], mirrored: direction === 4,
        })
      }
    }
  })

  it('decodes once, draws exactly one opaque body, and leaves other actions to their owner', () => {
    const image = { complete: false, naturalWidth: 0, naturalHeight: 0, src: '' }
    const makeImage = vi.fn(() => image as HTMLImageElement)
    const stage = createShadowbladeRunStage('/stride.webp', stride, makeImage)
    const { ctx, drawn } = createFakeCtx()
    const scale = vi.spyOn(ctx, 'scale')
    expect(stage.draw(ctx, 'shadowblade', run, 1)).toBe(false)
    Object.assign(image, { complete: true, naturalWidth: stride.atlas[0], naturalHeight: stride.atlas[1] })
    expect(stage.draw(ctx, 'shadowblade', { ...run, phase: .5 }, 1.1)).toBe(true)
    expect(drawn).toEqual([image])
    expect(scale).toHaveBeenCalledExactlyOnceWith(-1, 1)
    for (const pose of ['idle', 'attack', 'cast', 'hurt', 'dash', 'death', 'victory'] as const) {
      expect(stage.draw(ctx, 'shadowblade', { ...run, pose }, 1.2)).toBe(false)
    }
    expect(stage.draw(ctx, 'shadowblade', { ...run, special: true }, 1.3)).toBe(false)
    expect(stage.draw(ctx, 'shadowblade', { ...run, reducedMotion: true }, 1.4)).toBe(false)
    expect(stage.draw(ctx, 'ranger', run, 1.5)).toBe(false)
    expect(image.src).toBe('')
    expect(makeImage).toHaveBeenCalledTimes(1)
  })
})
