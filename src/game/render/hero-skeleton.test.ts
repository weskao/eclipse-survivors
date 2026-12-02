import { describe, expect, it, vi } from 'vitest'
import type { HeroAnimation } from './animation'
import { createHeroSkeleton, type HeroRigClip } from './hero-skeleton'
import { createFakeCtx } from './fakes'

const clip: HeroRigClip = {
  hero: 'shadowblade', direction: 2, approval: 'QA_PENDING', native3x: false, url: '/south.webp',
  atlas: [64, 64], display: [20, 20], reference: [64, 64], anchor: [32, 60],
  poses: ['idle', 'attack', 'hurt'],
  bones: [
    { parent: 1, role: 'weapon-arm', pivot: [36, 20], rect: [24, 2, 12, 12], origin: [30, 19] },
    { parent: -1, role: 'torso', pivot: [32, 38], rect: [2, 2, 18, 36], origin: [24, 20] },
    { parent: 0, role: 'weapon', pivot: [42, 26], rect: [40, 2, 10, 16], origin: [40, 26] },
  ],
}
const anim: HeroAnimation = { pose: 'idle', direction: 2, phase: 0, frame: 0, count: 8, reducedMotion: false }
const createImage = () => {
  const image = { complete: false, naturalWidth: 0, naturalHeight: 0, src: '' }
  return { image, factory: vi.fn(() => image as HTMLImageElement) }
}

describe('hero skeleton body pass', () => {
  it('checks approval, native density, identity, exact facing, and supported poses before loading', () => {
    const { factory } = createImage()
    const ctx = createFakeCtx().ctx
    for (const candidate of [clip, { ...clip, approval: 'APPROVED' as const },
      { ...clip, approval: 'APPROVED' as const, native3x: true, display: [40, 40] as const }]) {
      const rig = createHeroSkeleton([candidate], false, factory)
      expect(rig.draw(ctx, 'shadowblade', anim, 0)).toBe(false)
    }
    const rig = createHeroSkeleton([clip], true, factory)
    expect(rig.draw(ctx, 'crimson-paladin', anim, 0)).toBe(false)
    expect(rig.draw(ctx, 'shadowblade', { ...anim, direction: 4 }, 0)).toBe(false)
    expect(rig.draw(ctx, 'shadowblade', { ...anim, pose: 'death' }, 0)).toBe(false)
    expect(rig.draw(ctx, 'shadowblade', { ...anim, reducedMotion: true }, 0)).toBe(false)
    expect(rig.draw(ctx, 'shadowblade', { ...anim, actionStage: 'hold' }, 0)).toBe(false)
    expect(rig.draw(ctx, 'shadowblade', { ...anim, pose: 'attack', special: true }, 0)).toBe(false)
    expect(factory).not.toHaveBeenCalled()
  })

  it('loads only the exact atlas once and falls back for incomplete or wrong-sized images', () => {
    const { image, factory } = createImage()
    const { ctx, drawn } = createFakeCtx()
    const rig = createHeroSkeleton([clip], true, factory)
    expect(rig.draw(ctx, 'shadowblade', anim, 0)).toBe(false)
    Object.assign(image, { complete: true, naturalWidth: 128, naturalHeight: 64 })
    expect(rig.draw(ctx, 'shadowblade', anim, 0)).toBe(false)
    Object.assign(image, { naturalWidth: 64 })
    expect(rig.draw(ctx, 'shadowblade', anim, 0)).toBe(true)
    expect(drawn).toEqual([image, image, image])
    expect(factory).toHaveBeenCalledTimes(1)
    rig.clear()
    rig.clear()
    expect(image.src).toBe('')
    expect(rig.draw(ctx, 'shadowblade', { ...anim, reducedMotion: true }, 0)).toBe(false)
    expect(factory).toHaveBeenCalledTimes(1)
  })

  it('uses a parent-before-child solve and preserves the rendered pose when interrupted', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const rotate = vi.spyOn(ctx, 'rotate')
    const translate = vi.spyOn(ctx, 'translate')
    const rig = createHeroSkeleton([clip], true, factory)
    rig.draw(ctx, 'shadowblade', anim, 0)
    const attack = { ...anim, pose: 'attack' as const, phase: .5, actionStage: 'recover' as const }
    rig.draw(ctx, 'shadowblade', attack, .01)
    rotate.mockClear()
    translate.mockClear()
    rig.draw(ctx, 'shadowblade', attack, .06)
    const angles = rotate.mock.calls.map(([angle]) => angle)
    expect(angles[0]).not.toBeCloseTo(angles[1]!)
    expect(angles[2]).toBeCloseTo(angles[0]!)
    const sockets = translate.mock.calls.map(args => [...args])
    rotate.mockClear()
    translate.mockClear()
    rig.draw(ctx, 'shadowblade', { ...anim, pose: 'hurt' }, .06)
    expect(rotate.mock.calls.map(([angle]) => angle)).toEqual(angles)
    expect(translate.mock.calls).toEqual(sockets)
  })

  it('rejects cyclic chains before requesting images', () => {
    const { factory } = createImage()
    const rig = createHeroSkeleton([{ ...clip, bones: clip.bones.map(bone => ({ ...bone, parent: 0 })) }], true, factory)
    expect(rig.draw(createFakeCtx().ctx, 'shadowblade', anim, 0)).toBe(false)
    expect(factory).not.toHaveBeenCalled()
  })

  it('keeps the three most recently drawn atlases and releases them on hero change or clock rewind', () => {
    const images: ReturnType<typeof createImage>['image'][] = []
    const ctx = createFakeCtx().ctx
    const clips = [0, 1, 2, 3].map(direction => ({ ...clip, direction, url: `/${direction}.webp` }))
    const rig = createHeroSkeleton(clips, true, () => {
      const { image, factory } = createImage()
      Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
      images.push(image)
      return factory()
    })
    for (const direction of [0, 1, 2, 0, 3]) {
      expect(rig.draw(ctx, 'shadowblade', { ...anim, direction }, 2)).toBe(true)
    }
    expect(images.map(image => image.src)).toEqual(['/0.webp', '', '/2.webp', '/3.webp'])
    expect(rig.draw(ctx, 'shadowblade', { ...anim, direction: 0 }, 1)).toBe(true)
    expect(images.map(image => image.src)).toEqual(['', '', '', '', '/0.webp'])
    expect(rig.draw(ctx, 'knight', anim, 2)).toBe(false)
    expect(images.every(image => image.src === '')).toBe(true)
  })
})
