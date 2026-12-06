import { describe, expect, it, vi } from 'vitest'
import { createHero, createState } from '../state'
import { markHeroSpecialAnimation, sampleHeroAnimation, type HeroAnimation } from './animation'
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

  it('holds one decoded adjacent running body only for the short DEV decode window', () => {
    const east = createImage(), southEast = createImage(), west = createImage()
    Object.assign(east.image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const factory = vi.fn().mockReturnValueOnce(east.image).mockReturnValueOnce(southEast.image)
      .mockReturnValueOnce(west.image)
    const { ctx, drawn } = createFakeCtx()
    const clips: HeroRigClip[] = [0, 1, 4].map(direction => ({
      ...clip, url: '/' + direction + '.webp', direction, poses: ['idle', 'run', 'attack'],
    }))
    const rig = createHeroSkeleton(clips, true, factory, { steadyAdjacentTurns: true })
    const run = { ...anim, pose: 'run' as const, direction: 0 }
    expect(rig.draw(ctx, 'shadowblade', run, 1)).toBe(true)
    drawn.length = 0
    expect(rig.draw(ctx, 'shadowblade', { ...run, direction: 1, phase: .3 }, 1.048)).toBe(true)
    expect(drawn).toEqual([east.image, east.image, east.image])
    expect(rig.launchSocket()).toBeUndefined()
    expect(rig.draw(ctx, 'shadowblade', { ...run, direction: 1 }, 1.086)).toBe(false)
    Object.assign(southEast.image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    drawn.length = 0
    expect(rig.draw(ctx, 'shadowblade', { ...run, direction: 1 }, 1.092)).toBe(true)
    expect(drawn).toEqual([southEast.image, southEast.image, southEast.image])
    expect(rig.draw(ctx, 'shadowblade', { ...run, direction: 4 }, 1.10)).toBe(false)
    expect(factory).toHaveBeenCalledTimes(3)
  })

  it('never holds a stale direction for windup or attack or outside the DEV opt-in', () => {
    for (const steadyAdjacentTurns of [true, false]) {
      const east = createImage(), southEast = createImage()
      Object.assign(east.image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
      const factory = vi.fn().mockReturnValueOnce(east.image).mockReturnValueOnce(southEast.image)
      const clips: HeroRigClip[] = [0, 1].map(direction => ({
        ...clip, direction, poses: ['idle', 'run', 'attack', 'windup'],
      }))
      const rig = createHeroSkeleton(clips, true, factory, { steadyAdjacentTurns })
      const { ctx } = createFakeCtx()
      expect(rig.draw(ctx, 'shadowblade', { ...anim, direction: 0 }, 1)).toBe(true)
      const next = { ...anim, direction: 1 }
      const nonOwning = steadyAdjacentTurns ? { ...next, pose: 'attack' as const } : next
      expect(rig.draw(ctx, 'shadowblade', nonOwning, 1.025)).toBe(false)
    }
  })

  it('keeps lower angles moving through upper-body prep in QA without changing ordinary/approved blending', () => {
    const running = {
      ...clip, poses: ['idle', 'run', 'windup', 'hold'] as const,
      bones: [...clip.bones, {
        parent: 1, role: 'thigh' as const, side: 0 as const, pivot: [36, 38] as const,
        rect: [2, 40, 4, 10] as const, origin: [35, 39] as const,
        angles: { run: [[0, -.4], [.5, .4], [1, -.4]] as const },
      }],
    }
    for (const continuousRunPrep of [true, false]) {
      const { image, factory } = createImage()
      Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
      const ctx = createFakeCtx().ctx
      const rotate = vi.spyOn(ctx, 'rotate')
      const rig = createHeroSkeleton([running], true, factory, { continuousRunPrep })
      const sample = { ...anim, pose: 'run' as const, phase: 0 }
      expect(rig.draw(ctx, 'shadowblade', sample, 1)).toBe(true)
      const before = rotate.mock.lastCall![0]
      expect(rig.draw(ctx, 'shadowblade', { ...sample, phase: .5, actionPhase: .1, actionStage: 'windup' }, 1.02)).toBe(true)
      const inPrep = rotate.mock.lastCall![0]
      expect(inPrep - before).toBeCloseTo(continuousRunPrep ? .8 : 0)
    }
  })

  it('admits bounded authored depth for native QA and approved run limbs, never changing idle geometry', () => {
    const leg = {
      parent: 1, role: 'thigh' as const, pivot: [36, 39] as const,
      rect: [2, 40, 8, 18] as const, origin: [34, 39] as const,
      motion: 0, runDepthScale: [[0, 1], [.5, .9], [1, 1]] as const,
    }
    const foot = {
      parent: 3, role: 'foot' as const, pivot: [36, 55] as const,
      rect: [11, 40, 8, 8] as const, origin: [35, 53] as const, motion: 0,
    }
    const native = { ...clip, native3x: true, poses: ['idle', 'run'] as const, bones: [...clip.bones, leg, foot] }
    for (const approval of ['QA_PENDING', 'APPROVED'] as const) {
      const { image, factory } = createImage()
      Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
      const ctx = createFakeCtx().ctx
      const scale = vi.spyOn(ctx, 'scale')
      const move = vi.spyOn(ctx, 'translate')
      const rig = createHeroSkeleton([{ ...native, approval }], approval === 'QA_PENDING', factory)
      expect(rig.draw(ctx, 'shadowblade', { ...anim, pose: 'run', phase: .5 }, 1)).toBe(true)
      expect(scale).toHaveBeenCalledWith(1, .9)
      expect(move.mock.lastCall![1]).toBeCloseTo(53.4, 0)
      scale.mockClear()
      expect(rig.draw(ctx, 'shadowblade', { ...anim, phase: .5 }, 2)).toBe(true)
      expect(scale).not.toHaveBeenCalledWith(1, .9)
      expect(move.mock.lastCall![1]).toBeCloseTo(55)
    }
    const { factory } = createImage()
    const { ctx } = createFakeCtx()
    for (const approval of ['QA_PENDING', 'APPROVED'] as const) {
      for (const bad of [
        { ...native, poses: ['idle'] as const },
        { ...native, bones: [...clip.bones, { ...leg, role: 'head' as const }, foot] },
        { ...native, bones: [...clip.bones, { ...leg, role: 'weapon' as const }, foot] },
        { ...native, bones: [...clip.bones, { ...leg, runDepthScale: [[0, 1], [.5, .5], [1, 1]] as const }, foot] },
        { ...native, bones: [...clip.bones, { ...leg, runDepthScale: [[0, 1], [.5, 1.09], [1, 1]] as const }, foot] },
        { ...native, bones: [...clip.bones, { ...leg, runDepthScale: [[0, 1], [.5, NaN], [1, 1]] as const }, foot] },
        { ...native, bones: [...clip.bones, { ...leg, runDepthScale: [[0, 1], [.5, .9], [1, .9]] as const }, foot] },
      ]) expect(createHeroSkeleton([{ ...bad, approval }], approval === 'QA_PENDING', factory).draw(ctx, 'shadowblade', anim, 1)).toBe(false)
    }
    expect(factory).not.toHaveBeenCalled()
  })

  it('retains native 3× density through maximum approved run-depth expansion including neutral', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const { ctx } = createFakeCtx()
    const leg = {
      parent: 1, role: 'thigh' as const, pivot: [36, 39] as const,
      rect: [2, 40, 8, 18] as const, origin: [34, 39] as const,
      runDepthScale: [[0, 1], [.5, 1.08], [1, 1]] as const,
    }
    const approved = { ...clip, approval: 'APPROVED' as const, native3x: true, poses: ['idle', 'run'] as const }
    const run = { ...anim, pose: 'run' as const, phase: .5 }
    const draw = (testClip: HeroRigClip) => createHeroSkeleton([testClip], false, factory).draw(ctx, 'shadowblade', run, 1)
    const accepted = { ...approved, bones: [...clip.bones, { ...leg, drawSize: [8, 16] as const }] }
    expect(draw(accepted)).toBe(true)
    expect(draw({ ...approved, bones: [...clip.bones, { ...leg, drawSize: [8, 19] as const }] })).toBe(false)
    expect(draw({
      ...approved, bones: [...clip.bones, { ...leg, drawSize: [8, 20] as const,
        runDepthScale: [[0, .9], [1, .9]] as const }],
    })).toBe(false)
    // The art rotates under potentially anisotropic reference-to-display scaling.
    expect(draw({ ...approved, reference: [60, 64],
      bones: [...clip.bones, { ...leg, drawSize: [8, 17] as const }] })).toBe(false)
    expect(factory).toHaveBeenCalledTimes(1)
  })

  it('draws calibrated parts at their reference-space size without changing the atlas crop or origin', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const drawImage = vi.spyOn(ctx, 'drawImage')
    const bones = clip.bones.map((bone, i) => i === 0 ? { ...bone, drawSize: [3, 5] as const } : bone)
    const rig = createHeroSkeleton([{ ...clip, bones }], true, factory)
    expect(rig.draw(ctx, 'shadowblade', anim, 0)).toBe(true)
    expect(drawImage).toHaveBeenNthCalledWith(1, image, 24, 2, 12, 12, -6, -1, 3, 5)
    expect(drawImage).toHaveBeenNthCalledWith(2, image, 2, 2, 18, 36, -8, -18, 18, 36)
  })

  it('rejects invalid destination sizes and out-of-bounds crops before loading', () => {
    const { factory } = createImage()
    const ctx = createFakeCtx().ctx
    const [first, ...rest] = clip.bones
    for (const badPart of [
      { ...first!, drawSize: [0, 10] as const },
      { ...first!, drawSize: [10, -1] as const },
      { ...first!, drawSize: [NaN, 10] as const },
      { ...first!, drawSize: [10, Infinity] as const },
      { ...first!, rect: undefined, drawSize: [2, 2] as const },
      { ...first!, rect: [54, 2, 12, 12] as const, drawSize: [2, 2] as const },
    ]) {
      const rig = createHeroSkeleton([{ ...clip, bones: [badPart, ...rest] }], true, factory)
      expect(rig.draw(ctx, 'shadowblade', anim, 0)).toBe(false)
    }
    expect(factory).not.toHaveBeenCalled()
  })

  it('checks native3x against each crop and its calibrated size on both axes', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const native = { ...clip, native3x: true, display: [16, 20] as const }
    for (const [width, height] of [[16, 12.8], [16.1, 12.8], [16, 12.9]] as const) {
      const isNative = width === 16 && height === 12.8
      const bones = clip.bones.map((bone, i) => i === 0 ? { ...bone, drawSize: [width, height] as const } : bone)
      for (const approval of ['APPROVED', 'QA_PENDING'] as const) {
        const rig = createHeroSkeleton([{ ...native, approval, bones }], approval === 'QA_PENDING', factory)
        expect(rig.draw(ctx, 'shadowblade', anim, 0)).toBe(isNative)
      }
    }
    expect(factory).toHaveBeenCalledTimes(2)
  })

  it('allows the bounded native review atlas without extending the production atlas cap', () => {
    const { image, factory } = createImage()
    const ctx = createFakeCtx().ctx
    const atlas = [1120, 1100] as const
    const candidate = { ...clip, native3x: true, atlas }
    Object.assign(image, { complete: true, naturalWidth: atlas[0], naturalHeight: atlas[1] })
    expect(createHeroSkeleton([candidate], true, factory).draw(ctx, 'shadowblade', anim, 0)).toBe(true)
    expect(createHeroSkeleton([{ ...candidate, approval: 'APPROVED' }], true, factory)
      .draw(ctx, 'shadowblade', anim, 0)).toBe(false)
    expect(createHeroSkeleton([{ ...candidate, atlas: [1152, 1152] }], true, factory)
      .draw(ctx, 'shadowblade', anim, 0)).toBe(false)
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

  it('samples authored attack and Q angles on the engine phase and preserves untracked motion', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const rotate = vi.spyOn(ctx, 'rotate')
    const bones: HeroRigClip['bones'] = clip.bones.map((bone, i) => i === 0 ? { ...bone, motion: 0, angles: {
      attack: [[0, -.4], [.2, .6], [1, .2]], special: [[0, .1], [.5, -.5], [1, .3]],
    } } : bone)
    const hero = createHero('knight')
    const state = createState()
    state.hero = hero
    state.mode = 'play'
    state.heroId = 'shadowblade'
    hero.aimAngle = Math.PI / 2
    const rig = createHeroSkeleton([{ ...clip, poses: [...clip.poses, 'special'], bones }], true, factory)
    function pose() {
      rotate.mockClear()
      const sample = sampleHeroAnimation(state, hero)
      expect(rig.draw(ctx, 'shadowblade', { ...sample, actionPhase: .99 }, state.worldClock)).toBe(true)
      const [arm, torso, weapon] = rotate.mock.calls.map(([angle]) => angle)
      expect(weapon).toBeCloseTo(arm!)
      return { sample, localArm: arm! - torso!, torso: torso! }
    }
    hero.strike = .29 * (1 - .10 - .90 * .10)
    let actual = pose()
    expect(actual.sample).toMatchObject({ pose: 'attack', actionStage: 'release' })
    expect(actual.sample.phase).toBeCloseTo(.1)
    expect(actual.localArm).toBeCloseTo(.1)
    expect(actual.torso).toBeCloseTo(.65 * (.65 + .35 * .1 / .22) * .08)

    state.worldClock = .04
    hero.strike = .29 * (1 - .10 - .90 * .60)
    actual = pose()
    expect(actual.sample).toMatchObject({ pose: 'attack', actionStage: 'recover' })
    expect(actual.sample.phase).toBeCloseTo(.6)
    expect(actual.localArm).toBeCloseTo(.4)

    markHeroSpecialAnimation(hero, 10)
    state.worldClock = 10.28
    actual = pose()
    expect(actual.sample).toMatchObject({ pose: 'cast', special: true })
    expect(actual.sample.phase).toBeCloseTo(.5)
    expect(actual.localArm).toBeCloseTo(-.5)
  })

  it('plays one-shot prep from cooldown phase and never blends a single-frame hold away', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const rotate = vi.spyOn(ctx, 'rotate')
    const bones: HeroRigClip['bones'] = clip.bones.map((bone, i) => ({ ...bone, motion: 0, ...(i === 0 ? { angles: {
      windup: [[0, .05], [1, .45]], hold: [[0, .45], [1, .72]], attack: [[0, -.3], [1, -.3]],
    } } : {}) }))
    const rig = createHeroSkeleton([{ ...clip, poses: [...clip.poses, 'windup', 'hold'], bones }], true, factory)
    const angle = (clock: number, next: Partial<HeroAnimation> = {}) => {
      rotate.mockClear()
      expect(rig.draw(ctx, 'shadowblade', { ...anim, phase: .89, ...next }, clock)).toBe(true)
      return rotate.mock.calls[0]![0]
    }
    expect(angle(0)).toBe(0)
    expect(angle(.012, { actionStage: 'windup', actionPhase: .25 })).toBe(0)
    expect(angle(.024, { actionStage: 'windup', actionPhase: .5 })).toBeCloseTo(.125)
    expect(angle(.036, { actionStage: 'windup', actionPhase: .8 })).toBeCloseTo(.37)
    // A 30ms hold can yield just this one sample before release. It owns the pose immediately.
    expect(angle(.043, { actionStage: 'hold', actionPhase: .5 })).toBeCloseTo(.585)
    const release = { pose: 'attack', actionStage: 'release', phase: .1 } as const
    expect(angle(.050, release)).toBeCloseTo(.585)
    expect(angle(.066, release)).toBeCloseTo(.1425)
    expect(angle(.082, release)).toBeCloseTo(-.3)
  })

  it('keeps the stride phase in the legs while the arms hold a live attack', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const rotate = vi.spyOn(ctx, 'rotate')
    const bones: HeroRigClip['bones'] = [
      { ...clip.bones[0]!, parent: 1, angles: { hold: [[0, .7], [1, .7]] } },
      { ...clip.bones[1]!, motion: 0 },
      { ...clip.bones[2]!, parent: 1, role: 'thigh', angles: {
        run: [[0, 0], [.5, -.4], [1, 0]], hold: [[0, .9], [1, .9]],
      } },
    ]
    const rig = createHeroSkeleton([{ ...clip, poses: [...clip.poses, 'run', 'hold'], bones }], true, factory)
    expect(rig.draw(ctx, 'shadowblade', { ...anim, pose: 'run', phase: .5, actionStage: 'hold', actionPhase: .1 }, 0)).toBe(true)
    expect(rotate.mock.calls.map(([r]) => r)).toEqual([.7, 0, -.4])
  })

  it('grounds a painted boot by its authored sole marker rather than its ankle', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const offsets = vi.spyOn(ctx, 'translate')
    const bones: HeroRigClip['bones'] = [
      { ...clip.bones[1]!, motion: 0 },
      { ...clip.bones[0]!, parent: 0, pivot: [40, 40], role: 'foot', angles: { run: [[0, 0], [.5, Math.PI / 2], [1, 0]] } },
      { parent: 1, pivot: [40, 48], role: 'foot' },
    ]
    const rig = createHeroSkeleton([{ ...clip, poses: [...clip.poses, 'run'], bones }], true, factory)
    expect(rig.draw(ctx, 'shadowblade', { ...anim, pose: 'run', phase: .5 }, 0)).toBe(true)
    expect(offsets.mock.calls[0]![1]).toBeCloseTo(4 - (60 - 8) * (20 / 64))
  })

  it('uses fall-only markers for collapse and preserves different sole rest depths while running', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const bones: HeroRigClip['bones'] = [
      { ...clip.bones[1]!, motion: 0 },
      { ...clip.bones[0]!, parent: 0, pivot: [40, 40], role: 'foot', angles: {
        run: [[0, 0], [.5, -Math.PI / 2], [1, 0]],
        death: [[0, 0], [1, -Math.PI / 2]],
      } },
      { parent: 1, pivot: [30, 42], role: 'foot' },
      { parent: 0, pivot: [41, 48], role: 'foot' },
      { parent: 1, pivot: [12, 60], role: 'foot', supportPoses: ['death'] },
    ]
    const poses = [...clip.poses, 'run', 'death'] as const
    const sample = (pose: 'run' | 'death', relativeRunContact: boolean) => {
      const { ctx } = createFakeCtx()
      const translate = vi.spyOn(ctx, 'translate')
      const rig = createHeroSkeleton([{ ...clip, poses, bones, relativeRunContact }], true, factory)
      expect(rig.draw(ctx, 'shadowblade', { ...anim, pose, phase: pose === 'run' ? .5 : 1 }, 0)).toBe(true)
      return translate.mock.calls[0]![1]
    }
    const y = (correction: number) => 4 - (60 - correction) * 20 / 64
    expect(sample('run', false)).toBeCloseTo(y(-2))
    expect(sample('run', true)).toBeCloseTo(y(-8))
    expect(sample('death', true)).toBeCloseTo(y(-8))
  })

  it('pulls the Ranger string to the authored finger on hold and releases it within the same draw', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const move = vi.spyOn(ctx, 'moveTo'), line = vi.spyOn(ctx, 'lineTo')
    const bones: HeroRigClip['bones'] = [
      { ...clip.bones[1]!, motion: 0 },
      { ...clip.bones[2]!, parent: 0, motion: 0, bowstring: { upper: [42, 10], lower: [42, 42], drawHand: 2 } },
      { parent: 0, role: 'weapon', pivot: [29, 26] },
      { parent: 1, role: 'weapon', pivot: [47, 23], launchSocket: true },
    ]
    const candidate: HeroRigClip = { ...clip, hero: 'ranger', bones, poses: [...clip.poses, 'hold'] }
    const rig = createHeroSkeleton([candidate], true, factory)
    const hold: HeroAnimation = { ...anim, actionStage: 'hold', actionPhase: .1 }
    expect(rig.draw(ctx, 'ranger', hold, 0)).toBe(true)
    expect(move).toHaveBeenLastCalledWith(42, 10)
    expect(line.mock.calls).toEqual([[29, 26], [42, 42]])
    expect(rig.launchSocket()).toBeUndefined()
    line.mockClear()
    stressRelease()
    expect(line.mock.calls).toEqual([[42, 42]])
    expect(rig.launchSocket()).toEqual([15 * (20 / 64), 4 - 37 * (20 / 64)])
    expect(rig.draw(ctx, 'ranger', { ...anim, reducedMotion: true }, .04)).toBe(false)
    expect(rig.launchSocket()).toBeUndefined()
    function stressRelease() {
      expect(rig.draw(ctx, 'ranger', { ...anim, pose: 'attack', actionStage: 'release' }, .03)).toBe(true)
    }
  })

  it('draws the QA Starfall cord and reports a dedicated bow origin before snapping the cord back', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const line = vi.spyOn(ctx, 'lineTo')
    const candidate: HeroRigClip = {
      ...clip, hero: 'ranger', poses: ['idle', 'special'],
      bones: [
        { ...clip.bones[1]!, motion: 0 },
        { ...clip.bones[2]!, parent: 0, motion: 0, bowstring: { upper: [42, 10], lower: [42, 42], drawHand: 2 } },
        { parent: 0, role: 'weapon', pivot: [29, 26] },
        { parent: 1, role: 'weapon', pivot: [47, 23], launchSocket: true },
      ],
    }
    const special: HeroAnimation = { ...anim, pose: 'cast', special: true, phase: .07 }
    const rig = createHeroSkeleton([candidate], true, factory, { reviewRangerVolley: true })
    expect(rig.draw(ctx, 'ranger', { ...special, phase: 0 }, .99)).toBe(true)
    expect(line.mock.calls).toEqual([[42, 42]])
    line.mockClear()
    expect(rig.draw(ctx, 'ranger', special, 1)).toBe(true)
    expect(line.mock.calls).toEqual([[29, 26], [42, 42]])
    expect(rig.launchSocket()).toBeUndefined()
    expect(rig.specialSocket()).toEqual([15 * (20 / 64), 4 - 37 * (20 / 64)])
    line.mockClear()
    expect(rig.draw(ctx, 'ranger', { ...special, phase: .18 }, 1.1)).toBe(true)
    expect(line.mock.calls).toEqual([[42, 42]])
    expect(rig.draw(ctx, 'ranger', anim, 1.2)).toBe(true)
    expect(rig.specialSocket()).toBeUndefined()
  })

  it('fails closed for invalid procedural equipment markers', () => {
    const { factory } = createImage()
    const ctx = createFakeCtx().ctx
    const marks: HeroRigClip['bones'] = [{
      ...clip.bones[2]!, bowstring: { upper: [42, 10], lower: [42, 42], drawHand: 1 },
    }]
    const invalid: HeroRigClip = { ...clip, hero: 'ranger', bones: [clip.bones[0]!, clip.bones[1]!, ...marks] }
    const paintedSocket: HeroRigClip = { ...clip, hero: 'ranger', bones: clip.bones.map((b, i) =>
      i === 0 ? { ...b, launchSocket: true as const } : b) }
    for (const candidate of [invalid, paintedSocket]) {
      expect(createHeroSkeleton([candidate], true, factory).draw(ctx, 'ranger', anim, 0)).toBe(false)
    }
    expect(factory).not.toHaveBeenCalled()
  })

  it('opts only Shadowblade east/west run into ordinary art in the preview', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const clips: HeroRigClip[] = [0, 1, 4].map(direction => ({ ...clip, direction, poses: ['idle', 'run', 'attack', 'dash', 'windup', 'hold'] }))
    const rig = createHeroSkeleton(clips, true, factory, { originalShadowbladeSideRun: true })
    for (const direction of [0, 4]) {
      expect(rig.draw(ctx, 'shadowblade', { ...anim, direction, pose: 'run' }, 0)).toBe(false)
      expect(rig.draw(ctx, 'shadowblade', { ...anim, direction, pose: 'run', actionStage: 'hold', actionPhase: .5 }, 0)).toBe(false)
    }
    expect(factory).not.toHaveBeenCalled()
    for (const direction of [0, 4]) {
      for (const pose of ['idle', 'attack', 'dash'] as const)
        expect(rig.draw(ctx, 'shadowblade', { ...anim, direction, pose }, 0)).toBe(true)
    }
    expect(rig.draw(ctx, 'shadowblade', { ...anim, direction: 1, pose: 'run' }, 0)).toBe(true)
  })

  it('does not load or substitute idle/run phase for an unowned or malformed prep sample', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const [first, ...rest] = clip.bones
    const part: NonNullable<typeof first> = { ...first!, angles: { hold: [[0, .2], [1, .6]] } }
    const rig = createHeroSkeleton([{ ...clip, poses: [...clip.poses, 'hold'], bones: [part, ...rest] }], true, factory)
    for (const actionPhase of [undefined, NaN, Infinity, -Infinity, -.01, 1.01]) {
      expect(rig.draw(ctx, 'shadowblade', { ...anim, phase: .33, actionStage: 'hold', actionPhase }, 0)).toBe(false)
    }
    expect(rig.draw(ctx, 'shadowblade', { ...anim, actionStage: 'windup', actionPhase: .1 }, 0)).toBe(false)
    expect(rig.draw(ctx, 'shadowblade', { ...anim, actionStage: 'hold', actionPhase: .1, reducedMotion: true }, 0)).toBe(false)
    expect(factory).not.toHaveBeenCalled()
    expect(rig.draw(ctx, 'shadowblade', { ...anim, actionStage: 'hold', actionPhase: 0 }, 0)).toBe(true)
    expect(factory).toHaveBeenCalledTimes(1)
  })

  it('blends authored poses from the last visible transform, but not across a legacy fallback', () => {
    const { image, factory } = createImage()
    Object.assign(image, { complete: true, naturalWidth: 64, naturalHeight: 64 })
    const ctx = createFakeCtx().ctx
    const rotate = vi.spyOn(ctx, 'rotate')
    const bones: HeroRigClip['bones'] = clip.bones.map((bone, i) => ({ ...bone, motion: 0, ...(i === 0 ? { angles: {
      idle: [[0, 0], [1, 0]], attack: [[0, .8], [1, .8]], hurt: [[0, -1], [1, -1]],
    } } : {}) }))
    const rig = createHeroSkeleton([{ ...clip, bones }], true, factory)
    const sampleAngle = (pose: HeroAnimation['pose'], clock: number) => {
      rotate.mockClear()
      expect(rig.draw(ctx, 'shadowblade', { ...anim, pose, phase: .5 }, clock)).toBe(true)
      return rotate.mock.calls[0]![0]
    }
    expect(sampleAngle('idle', 0)).toBe(0)
    expect(sampleAngle('attack', .01)).toBe(0)
    expect(sampleAngle('attack', .06)).toBeCloseTo(.4)
    expect(sampleAngle('hurt', .06)).toBeCloseTo(.4)
    expect(sampleAngle('hurt', .079)).toBeCloseTo(-.3)
    expect(sampleAngle('hurt', .098)).toBeCloseTo(-1)
    expect(rig.draw(ctx, 'shadowblade', { ...anim, pose: 'cast', special: true }, .12)).toBe(false)
    expect(sampleAngle('attack', .13)).toBeCloseTo(.8)
    expect(sampleAngle('hurt', .14)).toBeCloseTo(.8)
    image.complete = false
    expect(rig.draw(ctx, 'shadowblade', { ...anim, pose: 'hurt' }, .15)).toBe(false)
    image.complete = true
    expect(sampleAngle('hurt', .16)).toBeCloseTo(-1)
    expect(factory).toHaveBeenCalledTimes(1)
  })

  it('rejects invalid or unsupported authored tracks before loading and keeps the legacy path', () => {
    const { factory } = createImage()
    const ctx = createFakeCtx().ctx
    const [first, ...rest] = clip.bones
    const badTracks: unknown[] = [
      null, [], { attack: [[0, 0], [1, 0], [1, 0]] }, { attack: [[0, 0], [.2, 0], [.1, 0], [1, 0]] },
      { attack: [[.1, 0], [1, 0]] }, { attack: [[0, 0], [.9, 0]] }, { attack: [[0, 0], [1, 2]] },
      { attack: [[0, NaN], [1, 0]] }, { attack: [[0, 0], [1, Infinity]] }, { attack: [[0, 0, 0], [1, 0]] },
      { attack: Array.from({ length: 17 }, (_, i) => [i / 16, 0]) },
      { idle: [[0, 0], [1, .1]] }, { special: [[0, 0], [1, 0]] }, { nope: [[0, 0], [1, 0]] },
    ]
    for (const data of badTracks) {
      const badPart = { ...first!, angles: data as NonNullable<typeof first>['angles'] }
      const rig = createHeroSkeleton([{ ...clip, bones: [badPart, ...rest] }], true, factory)
      expect(rig.draw(ctx, 'shadowblade', anim, 0)).toBe(false)
    }
    expect(factory).not.toHaveBeenCalled()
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
