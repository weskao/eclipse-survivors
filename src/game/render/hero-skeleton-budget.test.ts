import { describe, expect, it } from 'vitest'
import type { HeroAnimation } from './animation'
import { createFakeCtx } from './fakes'
import {
  createHeroSkeleton, HERO_RIG_MAX_DECODED_CACHE_BYTES, isValidApprovedHeroRigClip, type HeroRigClip,
} from './hero-skeleton'

const MiB = 1024 * 1024
const makeClip = (direction: number, atlas: HeroRigClip['atlas'] = [1024, 1024],
  hero: HeroRigClip['hero'] = 'knight'): HeroRigClip => ({
  hero, direction, approval: 'QA_PENDING', native3x: true, url: '/' + hero + '-' + direction + '.webp',
  atlas, display: [20, 20], reference: [66, 66], anchor: [33, 63], poses: ['idle'],
  bones: [{ parent: -1, role: 'torso', pivot: [30, 39], rect: [2, 2, 30, 50], origin: [16, 14] }],
})
const anim: HeroAnimation = { direction: 0, pose: 'idle', phase: 0, count: 8, frame: 0, reducedMotion: false }

class TestImage {
  complete = false
  naturalWidth = 0
  naturalHeight = 0
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  private currentSource = ''
  constructor(readonly setSource: (old: string, next: string, image: TestImage) => void) {}
  get src() { return this.currentSource }
  set src(value: string) {
    const old = this.currentSource
    this.currentSource = value
    this.setSource(old, value, this)
  }
  deliver(width: number, height: number, notify = true) {
    this.complete = true
    this.naturalWidth = width
    this.naturalHeight = height
    if (notify) this.onload?.()
  }
}

function imagesFor(clips: HeroRigClip[], loadImmediately = true) {
  const opened = new Map<string, Pick<HeroRigClip, 'url' | 'atlas'>>(clips.flatMap(clip =>
    [clip, ...(clip.additionalAtlases ?? [])]
      .map(atlas => [atlas.url, atlas])))
  const events: string[] = []
  const images: TestImage[] = []
  let peakBytes = 0
  const activeBytes = () => images.reduce((sum, image) => {
    const atlas = opened.get(image.src)?.atlas
    return sum + (atlas ? atlas[0] * atlas[1] * 4 : 0)
  }, 0)
  const factory = () => {
    const image = new TestImage((old, next, target) => {
      events.push(next ? '+' + next : '-' + old)
      const atlas = opened.get(next)?.atlas
      peakBytes = Math.max(peakBytes, activeBytes())
      if (atlas && loadImmediately) target.deliver(...atlas)
    })
    images.push(image)
    return image as unknown as HTMLImageElement
  }
  return { events, images, factory, activeBytes, get peakBytes() { return peakBytes } }
}

describe('opt-in hero rig decoded atlas reservations', () => {
  const ctx = createFakeCtx().ctx
  it('fits three exact 4 MiB atlases and clears the draw-LRU before requesting a fourth', () => {
    const clips = [0, 1, 2, 3].map(i => makeClip(i))
    const io = imagesFor(clips)
    const rig = createHeroSkeleton(clips, true, io.factory, { maxDecodedBytes: HERO_RIG_MAX_DECODED_CACHE_BYTES })
    for (const direction of [0, 1, 2, 0, 3]) expect(rig.draw(ctx, 'knight', { ...anim, direction }, 1)).toBe(true)
    expect(io.events).toEqual(['+/knight-0.webp', '+/knight-1.webp', '+/knight-2.webp', '-/knight-1.webp', '+/knight-3.webp'])
    expect(io.peakBytes).toBe(12 * MiB)
    expect(io.activeBytes()).toBe(12 * MiB)
    rig.clear()
    expect(io.activeBytes()).toBe(0)
  })

  it('evicts multiple least-recently drawn smaller entries for one measured review-size reservation', () => {
    const clips = [makeClip(0, [1000, 1000]), makeClip(1, [1000, 1000]),
      makeClip(2, [1000, 1000]), makeClip(3, [1120, 1100])]
    const io = imagesFor(clips)
    const rig = createHeroSkeleton(clips, true, io.factory, { maxDecodedBytes: 12 * MiB })
    for (const direction of [0, 1, 2, 0, 3]) expect(rig.draw(ctx, 'knight', { ...anim, direction }, 1)).toBe(true)
    expect(io.events.slice(-3)).toEqual(['-/knight-1.webp', '-/knight-2.webp', '+/knight-3.webp'])
    expect(io.peakBytes).toBe(12_000_000)
    expect(io.activeBytes()).toBe(8_928_000)
  })

  it('charges pending bytes, then unreserves failures without restarting them each frame', () => {
    const clips = [0, 1, 2, 3].map(i => makeClip(i))
    const io = imagesFor(clips, false)
    const rig = createHeroSkeleton(clips, true, io.factory, { maxDecodedBytes: 8 * MiB })
    const draw = (direction: number) => rig.draw(ctx, 'knight', { ...anim, direction }, 1)
    expect(draw(0)).toBe(false)
    io.images[0]!.deliver(1024, 1024)
    expect(draw(0)).toBe(true)
    expect(draw(1)).toBe(false)
    const lateError = io.images[1]!.onerror!
    lateError()
    expect(io.activeBytes()).toBe(4 * MiB)
    expect(draw(1)).toBe(false)
    expect(draw(1)).toBe(false)
    expect(io.images.length).toBe(2)
    expect(draw(2)).toBe(false)
    expect(io.activeBytes()).toBe(8 * MiB)
    io.images[2]!.deliver(1000, 1024)
    expect(io.activeBytes()).toBe(4 * MiB)
    expect(draw(2)).toBe(false)
    expect(draw(3)).toBe(false)
    io.images[3]!.deliver(1024, 1000, false)
    expect(draw(3)).toBe(false) // Wrong completion discovered even if no event arrived.
    expect(io.activeBytes()).toBe(4 * MiB)
    expect(io.images.length).toBe(4)
    expect(io.peakBytes).toBe(8 * MiB)
    expect(io.images[0]!.src).toBe('/knight-0.webp')

    rig.clear()
    expect(draw(1)).toBe(false) // A new lifecycle may retry a failed direction.
    lateError()
    expect(io.images[4]!.src).toBe('/knight-1.webp') // Obsolete callback cannot release the new entry.
    expect(io.activeBytes()).toBe(4 * MiB)
  })

  it('keeps the legacy three-entry behavior when no byte limit is requested', () => {
    const clips = [0, 1, 2, 3].map(i => makeClip(i, [1120, 1100]))
    const io = imagesFor(clips)
    const rig = createHeroSkeleton(clips, true, io.factory)
    for (const direction of [0, 1, 2, 0, 3]) expect(rig.draw(ctx, 'knight', { ...anim, direction }, 1)).toBe(true)
    expect(io.activeBytes()).toBe(14_784_000)
    expect(io.events.slice(-2)).toEqual(['-/knight-1.webp', '+/knight-3.webp'])
  })

  it('unreserves even a rejected src assignment without making the renderer throw', () => {
    const clips = [makeClip(0), makeClip(1)]
    const tests: TestImage[] = []
    const factory = () => {
      const image = new TestImage((_old, next, target) => {
        if (next === clips[0]!.url) throw new Error('Image request rejected')
        if (next === clips[1]!.url) target.deliver(1024, 1024)
      })
      tests.push(image)
      return image as unknown as HTMLImageElement
    }
    const rig = createHeroSkeleton(clips, true, factory, { maxDecodedBytes: 4 * MiB })
    expect(rig.draw(ctx, 'knight', anim, 1)).toBe(false)
    expect(rig.draw(ctx, 'knight', anim, 2)).toBe(false)
    expect(tests.length).toBe(1)
    expect(tests[0]!.src).toBe('')
    expect(tests[0]!.onerror).toBe(null)
    expect(rig.draw(ctx, 'knight', { ...anim, direction: 1 }, 3)).toBe(true)
    expect(tests[1]!.src).toBe(clips[1]!.url)
  })

  it('counts pending sprites before a second cache request can assign its src', () => {
    const clips = [0, 1, 2].map(i => makeClip(i))
    const io = imagesFor(clips, false)
    const rig = createHeroSkeleton(clips, true, io.factory, { maxDecodedBytes: 8 * MiB })
    for (const direction of [0, 1, 2]) expect(rig.draw(ctx, 'knight', { ...anim, direction }, 1)).toBe(false)
    expect(io.events).toEqual(['+/knight-0.webp', '+/knight-1.webp', '-/knight-0.webp', '+/knight-2.webp'])
    expect(io.peakBytes).toBe(8 * MiB)
    expect(io.images[0]!.onerror).toBe(null)
    expect(io.images[0]!.onload).toBe(null)
  })

  it('resets reservations on clock rewind, hero changes, reduced motion, and explicit clear', () => {
    const clips = [makeClip(0), makeClip(1), makeClip(0, [1024, 1024], 'ranger')]
    const io = imagesFor(clips)
    const rig = createHeroSkeleton(clips, true, io.factory, { maxDecodedBytes: 8 * MiB })
    expect(rig.draw(ctx, 'knight', anim, 2)).toBe(true)
    expect(rig.draw(ctx, 'knight', { ...anim, direction: 1 }, 2)).toBe(true)
    expect(io.activeBytes()).toBe(8 * MiB)
    expect(rig.draw(ctx, 'knight', anim, 1)).toBe(true)
    expect(io.images.slice(0, 2).map(image => image.src)).toEqual(['', ''])
    expect(io.activeBytes()).toBe(4 * MiB)
    expect(rig.draw(ctx, 'ranger', anim, 2)).toBe(true)
    expect(io.images[2]!.src).toBe('')
    expect(io.activeBytes()).toBe(4 * MiB)
    expect(rig.draw(ctx, 'ranger', { ...anim, reducedMotion: true }, 3)).toBe(false)
    expect(io.activeBytes()).toBe(0)
    rig.clear()
    rig.clear()
    expect(rig.draw(ctx, 'knight', anim, 0)).toBe(true)
    expect(io.activeBytes()).toBe(4 * MiB)
  })

  it('declines over-budget atlases without evicting or loading and rejects invalid limits', () => {
    const clips = [makeClip(0, [64, 64]), makeClip(1), makeClip(2, [1152, 1152])]
    const io = imagesFor(clips)
    const small = createHeroSkeleton(clips, true, io.factory, { maxDecodedBytes: 64 * 64 * 4 })
    expect(small.draw(ctx, 'knight', anim, 0)).toBe(true)
    for (const direction of [1, 2]) expect(small.draw(ctx, 'knight', { ...anim, direction }, 1)).toBe(false)
    expect(io.events).toEqual(['+/knight-0.webp'])
    const disabled = createHeroSkeleton(clips, true, io.factory, { maxDecodedBytes: 0 })
    expect(disabled.draw(ctx, 'knight', anim, 1)).toBe(false)
    expect(io.images.length).toBe(1)
    for (const maxDecodedBytes of [-1, .5, NaN, Infinity, 12 * MiB + 1]) {
      expect(() => createHeroSkeleton(clips, true, io.factory, { maxDecodedBytes })).toThrow(RangeError)
    }
  })

  it('uses the same pure admission for an approved registry and actual drawing, without widening per-file caps', () => {
    const good = { ...makeClip(0), approval: 'APPROVED' as const }
    const denied = [
      makeClip(1),
      { ...good, direction: 2, native3x: false },
      { ...good, direction: 3, reference: [58, 66] as const },
      { ...good, direction: 4, atlas: [1120, 1100] as const },
      { ...good, direction: 5, bones: good.bones.map(b => ({ ...b, parent: 0 })) },
      { ...good, direction: 6, bones: good.bones.map(b => ({ ...b, angles: { idle: [[0, 0], [1, 1]] as const } })) },
    ]
    const clips = [good, ...denied]
    const io = imagesFor(clips)
    expect(isValidApprovedHeroRigClip(good)).toBe(true)
    for (const candidate of denied) expect(isValidApprovedHeroRigClip(candidate)).toBe(false)
    expect(io.images.length).toBe(0)
    const rig = createHeroSkeleton(clips, false, io.factory, { maxDecodedBytes: 12 * MiB })
    for (const candidate of denied) expect(rig.draw(ctx, 'knight', { ...anim, direction: candidate.direction }, 0)).toBe(false)
    expect(rig.draw(ctx, 'knight', anim, 0)).toBe(true)
    expect(io.images.length).toBe(1)
  })
})


function makeTwoPageClip(direction: number) {
  const clip = makeClip(direction)
  return {
    ...clip, approval: 'APPROVED' as const,
    additionalAtlases: [{ atlas: [1024, 768] as const, url: `/knight-${direction}-p2.webp` }],
    bones: [
      clip.bones[0]!,
      { parent: 0, role: 'head' as const, pivot: [24, 12] as const, rect: [3, 710, 35, 50] as const,
        origin: [10, 3] as const, atlasPage: 1 as const },
      { ...clip.bones[0]!, parent: 0, role: 'weapon' as const, atlasPage: 0 as const },
    ],
  }
}

describe('two atlas pages per approved hero facing', () => {
  it('waits for both pages and paints source bones in their original order', () => {
    const clip = makeTwoPageClip(0)
    const io = imagesFor([clip], false)
    const { ctx, drawn } = createFakeCtx()
    const rig = createHeroSkeleton([clip], false, io.factory, { maxDecodedBytes: 12 * MiB })
    expect(rig.draw(ctx, 'knight', anim, 1)).toBe(false)
    expect(io.events).toEqual(['+/knight-0.webp', '+/knight-0-p2.webp'])
    expect(io.activeBytes()).toBe(7 * MiB)
    io.images[0]!.deliver(1024, 1024)
    expect(rig.draw(ctx, 'knight', anim, 2)).toBe(false)
    expect(drawn).toEqual([])
    io.images[1]!.deliver(1024, 768)
    expect(rig.draw(ctx, 'knight', anim, 3)).toBe(true)
    expect(drawn).toEqual([io.images[0], io.images[1], io.images[0]])
    expect(io.peakBytes).toBe(7 * MiB)
  })

  it('requests the validated page URLs and sizes even if source metadata is replaced', () => {
    const base = makeTwoPageClip(0)
    const page = { ...base.additionalAtlases[0]! }
    const clip = { ...base, additionalAtlases: [page] }
    const io = imagesFor([clip], false)
    const { ctx } = createFakeCtx()
    const rig = createHeroSkeleton([clip], false, io.factory)
    clip.url = '/changed-primary.webp'
    page.url = '/changed-secondary.webp'
    expect(rig.draw(ctx, 'knight', anim, 0)).toBe(false)
    expect(io.events).toEqual(['+/knight-0.webp', '+/knight-0-p2.webp'])
    io.images[0]!.deliver(1024, 1024)
    io.images[1]!.deliver(1024, 768)
    expect(rig.draw(ctx, 'knight', anim, .01)).toBe(true)
  })

  it('evicts the entire previous facing before requesting a second facing', () => {
    const clips = [makeTwoPageClip(0), makeTwoPageClip(1)]
    const io = imagesFor(clips)
    const { ctx } = createFakeCtx()
    const rig = createHeroSkeleton(clips, false, io.factory) // Multipage cannot escape the global production cap.
    expect(rig.draw(ctx, 'knight', anim, 0)).toBe(true)
    const oldError = io.images[1]!.onerror!
    expect(rig.draw(ctx, 'knight', { ...anim, direction: 1 }, .01)).toBe(true)
    expect(io.events).toEqual(['+/knight-0.webp', '+/knight-0-p2.webp', '-/knight-0.webp',
      '-/knight-0-p2.webp', '+/knight-1.webp', '+/knight-1-p2.webp'])
    expect(io.peakBytes).toBe(7 * MiB)
    oldError()
    expect(rig.draw(ctx, 'knight', { ...anim, direction: 1 }, .02)).toBe(true)
    rig.clear()
    expect(io.activeBytes()).toBe(0)
  })

  it('rejects a combined reservation before requesting either individual page', () => {
    const keep = { ...makeClip(1), approval: 'APPROVED' as const }
    const clips = [makeTwoPageClip(0), keep]
    const io = imagesFor(clips)
    const { ctx } = createFakeCtx()
    const rig = createHeroSkeleton(clips, false, io.factory, { maxDecodedBytes: 6 * MiB })
    expect(rig.draw(ctx, 'knight', { ...anim, direction: 1 }, 0)).toBe(true)
    expect(rig.draw(ctx, 'knight', anim, .01)).toBe(false)
    expect(io.events).toEqual(['+/knight-1.webp'])
    expect(io.activeBytes()).toBe(4 * MiB)
  })

  it('does not request the second page after a synchronous primary failure', () => {
    const requests: string[] = []
    const factory = () => new TestImage((_old, next, image) => {
      if (next) {
        requests.push(next)
        image.onerror?.()
      }
    }) as unknown as HTMLImageElement
    const { ctx, drawn } = createFakeCtx()
    const rig = createHeroSkeleton([makeTwoPageClip(0)], false, factory)
    expect(rig.draw(ctx, 'knight', anim, 0)).toBe(false)
    expect(rig.draw(ctx, 'knight', anim, .01)).toBe(false)
    expect(requests).toEqual(['/knight-0.webp'])
    expect(drawn).toEqual([])
  })

  it.each(['error', 'wrong size', 'silent wrong size'])('releases both pages on second-page %s without retrying', reason => {
    const clips = [makeTwoPageClip(0), makeTwoPageClip(1)]
    const io = imagesFor(clips, false)
    const { ctx, drawn } = createFakeCtx()
    const rig = createHeroSkeleton(clips, false, io.factory, { maxDecodedBytes: 7 * MiB })
    expect(rig.draw(ctx, 'knight', anim, 0)).toBe(false)
    const first = io.images[0]!, second = io.images[1]!
    if (reason === 'error') second.onerror!()
    else second.deliver(1024, 767, reason !== 'silent wrong size')
    expect(rig.draw(ctx, 'knight', anim, 1)).toBe(false)
    expect(rig.draw(ctx, 'knight', anim, 2)).toBe(false)
    expect(io.activeBytes()).toBe(0)
    expect(io.images).toHaveLength(2)
    expect(first.onload).toBe(null)
    expect(second.onerror).toBe(null)
    expect(drawn).toEqual([])
    expect(rig.draw(ctx, 'knight', { ...anim, direction: 1 }, 3)).toBe(false)
    expect(io.activeBytes()).toBe(7 * MiB)
  })
})
