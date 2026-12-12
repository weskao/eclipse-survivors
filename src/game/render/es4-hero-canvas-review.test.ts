import type { HeroId } from '../types'
import { describe, expect, it, vi } from 'vitest'
import type { HeroAnimation } from './animation'
import { createHeroCanvasReview } from './es4-hero-canvas-review'
import { createFakeCtx } from './fakes'
import knightSouthVictory from '../../../docs/art-review/es4-hero-canvas/knight/victory-s/manifest.json'

const base = (hero = 'wizard') => `/docs/art-review/es4-hero-canvas/${hero}/idle-s/`
const idle: HeroAnimation = { pose: 'idle', direction: 2, frame: 0, count: 8, phase: 0, reducedMotion: false }
const manifest = (heroId = 'wizard') => ({
  version: 1, status: 'QA_PENDING', heroId, pose: 'idle', direction: 2, scale: .25,
  pages: ['page-1.webp', 'page-2.webp'].map(file => ({ file, width: 1000, height: 1000 })),
  frames: Array.from({ length: 8 }, (_, index) => {
    const i = index % 4
    return { page: Math.floor(index / 4), rect: [i % 2 * 500, (i >> 1) * 500, 500, 500], anchor: [240 + i, 470] }
  }),
})
const fakeImage = (width = 1000, height = 1000): HTMLImageElement =>
  ({ naturalWidth: width, naturalHeight: height, complete: true }) as HTMLImageElement

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((good, fail) => { resolve = good; reject = fail })
  return { promise, resolve, reject }
}
const settle = () => new Promise<void>(resolve => setTimeout(resolve, 0))

describe('DEV exact whole-frame Canvas review', () => {
  it('loads the eight committed Knight South victory cels only at that exact result facing', async () => {
    const loadManifest = vi.fn(async () => knightSouthVictory)
    const loadPage = vi.fn(async (url: string) => {
      const page = knightSouthVictory.pages.find(page => url.endsWith('/' + page.file))!
      return fakeImage(page.width, page.height)
    })
    const review = createHeroCanvasReview({ loadManifest, loadPage })
    expect(review.prepareTerminal?.('knight', 'victory', 0)).toBeUndefined()
    expect(review.prepareTerminal?.('wizard', 'victory', 2)).toBeUndefined()
    expect(loadManifest).not.toHaveBeenCalled()

    const path = '/docs/art-review/es4-hero-canvas/knight/victory-s/'
    const ready = review.prepareTerminal?.('knight', 'victory', 2)
    expect(ready?.()).toBe('loading')
    await settle()
    expect(ready?.()).toBe('ready')
    expect(loadManifest).toHaveBeenCalledExactlyOnceWith(path + 'manifest.json', expect.any(AbortSignal))
    expect(loadPage.mock.calls.map(([url]) => url)).toEqual(knightSouthVictory.pages.map(page => path + page.file))

    const { ctx, drawn } = createFakeCtx()
    for (const frame of knightSouthVictory.frames.keys()) {
      expect(review.draw(ctx, 'knight', { ...idle, pose: 'victory', authoredTerminal: true, frame }, 0, 0)).toBe(true)
    }
    expect(drawn).toHaveLength(8)
  })

  it('warms a uniquely available loss early but never substitutes the wrong settled facing', async () => {
    const loadManifest = vi.fn(async () => ({ ...manifest(), pose: 'death', direction: 2 }))
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage() },
      { terminal: [{ heroId: 'wizard', pose: 'death', direction: 2 }] })
    review.primeLikelyDeath?.('ranger', 0)
    expect(loadManifest).not.toHaveBeenCalled()
    review.primeLikelyDeath?.('wizard', 0)
    await settle()
    expect(loadManifest).toHaveBeenCalledExactlyOnceWith(
      '/docs/art-review/es4-hero-canvas/wizard/death-s/manifest.json', expect.any(AbortSignal))
    expect(review.prepareTerminal?.('wizard', 'death', 0)).toBeUndefined()
    expect(review.prepareTerminal?.('wizard', 'death', 2)?.()).toBe('ready')
    expect(loadManifest).toHaveBeenCalledTimes(1)
  })

  it('does not guess a direction when multiple defeat paintings are registered', () => {
    const loadManifest = vi.fn(async () => null)
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage() },
      { terminal: [{ heroId: 'wizard', pose: 'death', direction: 2 }, { heroId: 'wizard', pose: 'death', direction: 4 }] })
    review.primeLikelyDeath?.('wizard', 0)
    expect(loadManifest).not.toHaveBeenCalled()
    review.primeLikelyDeath?.('wizard', 4)
    expect(loadManifest).toHaveBeenCalledExactlyOnceWith(
      '/docs/art-review/es4-hero-canvas/wizard/death-w/manifest.json', expect.any(AbortSignal))
  })

  it('decodes only exact terminal registrations, never plays legacy result pose samples, and releases the lane', async () => {
    const loadManifest = vi.fn(async () => ({ ...manifest(), pose: 'death', direction: 5 }))
    const a = deferred<HTMLImageElement>(), b = deferred<HTMLImageElement>()
    const loadPage = vi.fn((url: string) => url.endsWith('page-1.webp') ? a.promise : b.promise)
    const review = createHeroCanvasReview({ loadManifest, loadPage }, { terminal: [{ heroId: 'wizard', pose: 'death', direction: 5 }] })
    const { ctx, drawn } = createFakeCtx()
    const legacy = { ...idle, pose: 'death' as const, direction: 5 }
    const exact = { ...legacy, authoredTerminal: true } as const
    expect(review.prepareTerminal?.('knight', 'death', 5)).toBeUndefined()
    expect(review.prepareTerminal?.('wizard', 'death', 4)).toBeUndefined()
    expect(review.prepareTerminal?.('wizard', 'victory', 5)).toBeUndefined()
    expect(loadManifest).not.toHaveBeenCalled()
    const status = review.prepareTerminal?.('wizard', 'death', 5)!
    expect(status()).toBe('loading')
    expect(review.draw(ctx, 'wizard', exact, 0, 0)).toBe(false)
    expect(loadManifest).toHaveBeenCalledExactlyOnceWith(
      '/docs/art-review/es4-hero-canvas/wizard/death-nw/manifest.json', expect.any(AbortSignal),
    )
    a.resolve(fakeImage())
    await settle()
    expect(status()).toBe('loading')
    b.resolve(fakeImage())
    await settle()
    expect(status()).toBe('ready')
    expect(review.draw(ctx, 'wizard', legacy, 0, 0)).toBe(false)
    expect(review.draw(ctx, 'wizard', { ...exact, direction: 4 }, 0, 0)).toBe(false)
    for (let frame = 0; frame < 8; frame++) expect(review.draw(ctx, 'wizard', { ...exact, frame }, 0, 0)).toBe(true)
    expect(drawn).toHaveLength(8)
    expect(review.lastPaintedDirection).toBe(5)
    vi.spyOn(ctx, 'drawImage').mockImplementationOnce(() => { throw new DOMException('No image') })
    expect(review.draw(ctx, 'wizard', exact, 0, 0)).toBe(false)
    expect(review.lastPaintedDirection).toBeUndefined()
    review.clear()
    expect(status()).toBe('unavailable')
  })

  it('carries the Ranger single in-flight north defeat request across a real late facing settlement', async () => {
    const input = deferred<unknown>()
    const loadManifest = vi.fn((_url: string, _signal: AbortSignal) => input.promise)
    const loadPage = vi.fn(async (_url: string) => fakeImage())
    const review = createHeroCanvasReview({ loadManifest, loadPage },
      { terminal: [{ heroId: 'ranger', pose: 'death', direction: 6 }] })
    const path = '/docs/art-review/es4-hero-canvas/ranger/death-n/'
    expect(review.primeTerminal?.('ranger', 'death', 6)).toBe(true)
    expect(loadManifest).toHaveBeenCalledExactlyOnceWith(path + 'manifest.json', expect.any(AbortSignal))
    const signal = loadManifest.mock.calls[0]![1]
    const ready = review.prepareTerminal?.('ranger', 'death', 6)!
    expect(ready()).toBe('loading')
    expect(signal.aborted).toBe(false)
    expect(loadPage).not.toHaveBeenCalled()
    input.resolve({ ...manifest('ranger'), pose: 'death', direction: 6 })
    await settle()
    expect(ready()).toBe('ready')
    expect(loadManifest).toHaveBeenCalledTimes(1)
    expect(loadPage.mock.calls.map(([url]) => url)).toEqual([path + 'page-1.webp', path + 'page-2.webp'])
    const { ctx, drawn } = createFakeCtx()
    for (let frame = 0; frame < 8; frame++)
      expect(review.draw(ctx, 'ranger', { ...idle, pose: 'death', direction: 6, authoredTerminal: true, frame }, 0, 0)).toBe(true)
    expect(drawn).toHaveLength(8)
    review.clear()
    expect(signal.aborted).toBe(true)
    expect(ready()).toBe('unavailable')
  })

  it('warms an exact terminal clip and adopts it without another decode at the outcome', async () => {
    const loadManifest = vi.fn(async () => ({ ...manifest(), pose: 'death', direction: 4 }))
    const loadPage = vi.fn(async () => fakeImage())
    const review = createHeroCanvasReview({ loadManifest, loadPage }, { terminal: [{ heroId: 'wizard', pose: 'death', direction: 4 }] })
    review.primeTerminal?.('knight', 'death', 4)
    review.primeTerminal?.('wizard', 'victory', 4)
    review.primeTerminal?.('wizard', 'death', 5)
    expect(loadManifest).not.toHaveBeenCalled()
    review.primeTerminal?.('wizard', 'death', 4)
    review.primeTerminal?.('wizard', 'death', 4)
    await settle()
    expect(loadManifest).toHaveBeenCalledTimes(1)
    expect(loadPage).toHaveBeenCalledTimes(2)
    const state = review.prepareTerminal?.('wizard', 'death', 4)!
    expect(state()).toBe('ready')
    expect(loadManifest).toHaveBeenCalledExactlyOnceWith(
      '/docs/art-review/es4-hero-canvas/wizard/death-w/manifest.json', expect.any(AbortSignal))
    expect(loadPage).toHaveBeenCalledTimes(2)
    review.clear()
    expect(state()).toBe('unavailable')
  })

  it('reserves an exact northwest defeat ahead of retained idle without evicting live motion', async () => {
    const large = (pose: string, direction: number, count: number) => ({
      ...manifest(), pose, direction,
      pages: [0, 1].map(i => ({ file: `page-${i}.webp`, width: 1200, height: 1200 })),
      frames: Array.from({ length: count }, (_, i) => ({
        page: i % 2, rect: [i * 100, 0, 100, 100], anchor: [40, 97],
      })),
    })
    const loadManifest = vi.fn(async (url: string, _signal: AbortSignal) =>
      url.includes('/run-s/') ? large('run', 2, 10) :
        url.includes('/death-nw/') ? large('death', 5, 8) : large('idle', 2, 8))
    const loadPage = vi.fn(async (_url: string) => fakeImage(1200, 1200))
    const review = createHeroCanvasReview({ loadManifest, loadPage }, {
      idle: [{ heroId: 'wizard', direction: 2 }],
      run: [{ heroId: 'wizard', direction: 2 }],
      terminal: [{ heroId: 'wizard', pose: 'death', direction: 5 }],
      hurt: [], dash: [], q: [],
    })
    const { ctx } = createFakeCtx()
    const run = { ...idle, pose: 'run' as const, count: 10 }
    expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(true)
    expect(review.draw(ctx, 'wizard', run, 0, 0)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'wizard', run, 0, 0)).toBe(true)
    const idleSignal = loadManifest.mock.calls.find(([url]) => url.includes('/idle-s/'))?.[1]
    const runSignal = loadManifest.mock.calls.find(([url]) => url.includes('/run-s/'))?.[1]
    expect(idleSignal?.aborted).toBe(false)
    review.primeLikelyDeath?.('wizard', 5)
    await settle()
    expect(idleSignal?.aborted).toBe(true)
    expect(runSignal?.aborted).toBe(false)
    expect(review.draw(ctx, 'wizard', run, 0, 0)).toBe(true)
    expect(review.prepareTerminal?.('wizard', 'death', 5)?.()).toBe('ready')
    expect(loadPage.mock.calls.filter(([url]) => url.includes('/death-nw/'))).toHaveLength(2)
  })

  it('resumes the exact decoded idle body immediately after a real motion change', async () => {
    const run = { ...idle, pose: 'run' as const, count: 10 }
    const loadManifest = vi.fn(async (url: string) => url.includes('/run-s/') ? {
      ...manifest('ranger'), pose: 'run',
      pages: [{ file: 'page-0.webp', width: 600, height: 500 }],
      frames: Array.from({ length: 10 }, (_, index) => ({
        page: 0, rect: [index % 5 * 100, Math.floor(index / 5) * 100, 100, 100], anchor: [45, 97],
      })),
    } : manifest('ranger'))
    const loadPage = vi.fn(async (url: string) => url.includes('/run-s/') ? fakeImage(600, 500) : fakeImage())
    const review = createHeroCanvasReview({ loadManifest, loadPage })
    const { ctx } = createFakeCtx()
    const painted = vi.spyOn(ctx, 'drawImage')

    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'ranger', idle, 17, 21)).toBe(true)
    const original = painted.mock.lastCall
    expect(review.draw(ctx, 'ranger', run, 17, 21)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'ranger', run, 17, 21)).toBe(true)
    expect(review.draw(ctx, 'ranger', idle, 17, 21)).toBe(true)
    expect(painted.mock.lastCall).toEqual(original)
    expect(loadManifest.mock.calls.filter(([url]) => url.includes('/idle-s/'))).toHaveLength(1)
    expect(loadPage.mock.calls.filter(([url]) => url.includes('/idle-s/'))).toHaveLength(2)
    review.clear()
    expect(review.draw(ctx, 'ranger', idle, 17, 21)).toBe(false)
  })

  it.each(['manifest', 'pages'])('does not discard a pending exact idle %s on a short real run', async barrier => {
    const run = { ...idle, pose: 'run' as const, count: 10 }
    const idleManifest = deferred<ReturnType<typeof manifest>>()
    const idleImage = deferred<HTMLImageElement>()
    const loadManifest = vi.fn((url: string, _signal: AbortSignal) => url.includes('/run-s/') ?
      Promise.resolve({
        ...manifest('ranger'), pose: 'run',
        pages: [{ file: 'page-0.webp', width: 600, height: 500 }],
        frames: Array.from({ length: 10 }, (_, i) => ({
          page: 0, rect: [i % 5 * 100, Math.floor(i / 5) * 100, 100, 100], anchor: [45, 97],
        })),
      }) : idleManifest.promise)
    const loadPage = vi.fn((url: string, _signal: AbortSignal) =>
      url.includes('/run-s/') ? Promise.resolve(fakeImage(600, 500)) : idleImage.promise)
    const review = createHeroCanvasReview({ loadManifest, loadPage })
    const { ctx, drawn } = createFakeCtx()
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(false)
    if (barrier === 'pages') {
      idleManifest.resolve(manifest('ranger'))
      await settle()
      expect(loadPage).toHaveBeenCalledTimes(2)
    }
    expect(review.draw(ctx, 'ranger', run, 0, 0)).toBe(false)
    const pendingIdle = loadManifest.mock.calls.find(([url]) => url.includes('/idle-s/'))
    expect(pendingIdle?.[1].aborted).toBe(false)
    if (barrier === 'manifest') idleManifest.resolve(manifest('ranger'))
    idleImage.resolve(fakeImage())
    await settle()
    expect(review.draw(ctx, 'ranger', run, 0, 0)).toBe(true)
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(true)
    expect(drawn).toHaveLength(2)
    expect(loadManifest.mock.calls.filter(([url]) => url.includes('/idle-s/'))).toHaveLength(1)
    expect(loadPage.mock.calls.filter(([url]) => url.includes('/idle-s/'))).toHaveLength(2)
    review.clear()
    expect(pendingIdle?.[1].aborted).toBe(true)
  })

  it('does not allow late retained idle pages to take memory from allocated active lanes', async () => {
    const held = deferred<unknown>()
    const fixture = (pose: string, direction: number, count: number, pages: number) => ({
      ...manifest('ranger'), pose, direction,
      pages: Array.from({ length: pages }, (_, i) => ({ file: `page-${i}.webp`, width: 1200, height: 1200 })),
      frames: Array.from({ length: count }, (_, i) => ({
        page: i % pages, rect: [i * 100, 0, 100, 100], anchor: [45, 98],
      })),
    })
    const loadManifest = vi.fn((url: string, _signal: AbortSignal) => {
      if (url.includes('/idle-s/')) return held.promise
      return Promise.resolve(url.includes('/run-s/') ? fixture('run', 2, 10, 2) : fixture('dash', 0, 6, 1))
    })
    const loadPage = vi.fn(async (_url: string) => fakeImage(1200, 1200))
    const review = createHeroCanvasReview({ loadManifest, loadPage })
    const run = { ...idle, pose: 'run' as const, count: 10 }
    const { ctx } = createFakeCtx()
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(false)
    expect(review.draw(ctx, 'ranger', run, 0, 0)).toBe(false)
    review.primeDash?.('ranger', 0)
    await settle()
    const idleSignal = loadManifest.mock.calls.find(([url]) => url.includes('/idle-s/'))?.[1]
    expect(idleSignal?.aborted).toBe(false)
    held.resolve(fixture('idle', 2, 8, 2))
    await settle()
    expect(idleSignal?.aborted).toBe(true)
    expect(loadPage.mock.calls.filter(([url]) => url.includes('/idle-s/'))).toHaveLength(0)
    expect(review.draw(ctx, 'ranger', run, 0, 0)).toBe(true)
    expect(review.draw(ctx, 'ranger', { ...idle, pose: 'dash', direction: 0, count: 6 }, 0, 0, false, 0, undefined, 0)).toBe(true)
  })

  it.each([false, true])('warms exact idle only in spare capacity without evicting Q (extra hurt: %s)', async extraHurt => {
    const fixture = (pose: string, direction: number, count: number, side: number, pages: number) => ({
      ...manifest('wizard'), pose, direction,
      pages: Array.from({ length: pages }, (_, i) => ({ file: `page-${i}.webp`, width: side, height: side })),
      frames: Array.from({ length: count }, (_, i) => ({
        page: i % pages, rect: [i*80,0,70,100], anchor: [35,97],
      })),
    })
    const loadManifest = vi.fn(async (url: string) => url.includes('/q-e/') ? fixture('q', 0, 12, 1200, 2)
      : url.includes('/hurt-s/') ? fixture('hurt', 2, 4, 1000, 1) : fixture('idle', 2, 8, 1200, 2))
    const loadPage = vi.fn(async (url: string) => url.includes('/hurt-s/') ? fakeImage(1000, 1000) : fakeImage(1200, 1200))
    const review = createHeroCanvasReview({ loadManifest, loadPage }, {
      idle: [{ heroId: 'wizard', direction: 2 }],
      hurt: extraHurt ? [{ heroId: 'wizard', direction: 2 }] : [],
    })
    review.warm('wizard')
    await settle()
    expect(review.isQReady?.('wizard', 0)).toBe(true)
    review.primeIdle?.('ranger', 2)
    review.primeIdle?.('wizard', 6)
    expect(loadManifest.mock.calls.filter(([url])=>url.includes('/idle-'))).toHaveLength(0)

    review.primeIdle?.('wizard', 2)
    review.primeIdle?.('wizard', 2)
    await settle()
    expect(review.isQReady?.('wizard', 0)).toBe(true)
    expect(loadManifest.mock.calls.filter(([url])=>url.includes('/idle-'))).toHaveLength(1)
    expect(loadPage.mock.calls.filter(([url])=>url.includes('/idle-'))).toHaveLength(extraHurt ? 0 : 2)
    review.primeIdle?.('wizard', 2)
    expect(loadManifest.mock.calls.filter(([url])=>url.includes('/idle-'))).toHaveLength(1)

    const { ctx } = createFakeCtx()
    expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(!extraHurt)
    if (extraHurt) {
      await settle()
      expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(true)
      expect(loadManifest.mock.calls.filter(([url])=>url.includes('/idle-'))).toHaveLength(2)
    }
  })

  it('releases the inactive idle pack if actual dash pages need its memory', async () => {
    const fixture = (pose: string, direction: number, num: number, pages: number) => ({
      ...manifest('ranger'), pose, direction,
      pages: Array.from({length:pages}, (_, i) => ({ file: `page-${i}.webp`, width: 1200, height: 1200 })),
      frames: Array.from({ length: num }, (_, i) => ({
        page: i % pages, rect: [i * 100, 0, 100, 100], anchor: [50, 100],
      })),
    })
    const loadManifest = vi.fn(async (url: string) => url.includes('run-s') ? fixture('run', 2, 10, 2)
      : url.includes('dash-e') ? fixture('dash', 0, 6, 1) : fixture('idle', 2, 8, 2))
    const loadPage = vi.fn(async (_: string, __: AbortSignal) => fakeImage(1200, 1200))
    const review = createHeroCanvasReview({ loadManifest, loadPage })
    const { ctx } = createFakeCtx()
    const run = { ...idle, pose: 'run' as const, count: 10 }
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(true)
    const rest = loadPage.mock.calls.filter(([url]) => url.includes('idle-s'))
    expect(review.draw(ctx, 'ranger', run, 0, 0)).toBe(false)
    await settle()
    expect(rest.every(([, signal]) => !signal.aborted)).toBe(true)
    review.primeDash?.('ranger', 0)
    await settle()
    expect(rest.every(([, signal]) => signal.aborted)).toBe(true)
    expect(review.draw(ctx, 'ranger', { ...idle, pose: 'dash', count: 6 }, 0, 0, false, 0, undefined, 0)).toBe(true)
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(false)
  })

  it('evicts speculative terminal textures before they can displace live motion', async () => {
    const fixture = (pose: string, direction: number, num: number, onePage = false) => ({
      ...manifest(), pose, direction,
      pages: ['page-0.webp', ...onePage ? [] : ['page-1.webp']].map(file => ({ file, width: 1200, height: 1200 })),
      frames: Array.from({ length: num }, (_, index) => ({
        page: onePage ? 0 : Math.floor(index / 4), rect: [index % 4 * 100, onePage && index >= 4 ? 100 : 0, 100, 100],
        anchor: [50, 100],
      })),
    })
    const loadManifest = vi.fn(async (url: string) => url.includes('death-s') ? fixture('death', 2, 8)
      : url.includes('dash-e') ? fixture('dash', 0, 6, true) : fixture('idle', 2, 8))
    const loadPage = vi.fn(async (_: string, __: AbortSignal) => fakeImage(1200, 1200))
    const review = createHeroCanvasReview({ loadManifest, loadPage }, { terminal: [{ heroId: 'wizard', pose: 'death', direction: 2 }] })
    const { ctx } = createFakeCtx()
    expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(false)
    await settle()
    review.primeTerminal?.('wizard', 'death', 2)
    await settle()
    const terminal = loadPage.mock.calls.filter(([url]) => url.includes('death-s'))
    expect(terminal).toHaveLength(2)
    expect(terminal.every(([, signal]) => !signal.aborted)).toBe(true)
    review.primeDash?.('wizard', 0)
    await settle()
    expect(terminal.every(([, signal]) => signal.aborted)).toBe(true)
    expect(loadPage.mock.calls.filter(([url]) => url.includes('dash-e'))).toHaveLength(1)
    expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(true)
    const ready = review.prepareTerminal?.('wizard', 'death', 2)!
    await settle()
    expect(ready()).toBe('ready')
    expect(loadManifest.mock.calls.filter(([url]) => url.includes('death-s'))).toHaveLength(1)
    expect(loadPage.mock.calls.filter(([url]) => url.includes('death-s'))).toHaveLength(4)
  })

  it.each([
    ['denied', 'keep current prediction'],
    ['denied', 'warm defeat instead'],
    ['evicted', 'keep current prediction'],
    ['evicted', 'warm defeat instead'],
  ] as const)('does not report %s victory pages as warming: %s', async (ordering, fallback) => {
    const fixture = (pose: string, direction: number, frames: number, pages: number) => ({
      ...manifest(), pose, direction,
      pages: Array.from({ length: pages }, (_, i) => ({ file: `page-${i}.webp`, width: 1200, height: 1200 })),
      frames: Array.from({ length: frames }, (_, i) => ({
        page: i % pages, rect: [i * 100, 0, 100, 100], anchor: [50, 100],
      })),
    })
    const loadManifest = vi.fn(async (url: string) => url.includes('/victory-s/') ? fixture('victory', 2, 8, 2)
      : url.includes('/dash-e/') ? fixture('dash', 0, 6, 1)
      : url.includes('/death-s/') ? fixture('death', 2, 8, 1) : fixture('idle', 2, 8, 2))
    const loadPage = vi.fn(async (_: string, __: AbortSignal) => fakeImage(1200, 1200))
    const review = createHeroCanvasReview({ loadManifest, loadPage }, { terminal: [
      { heroId: 'wizard', pose: 'victory', direction: 2 }, { heroId: 'wizard', pose: 'death', direction: 2 },
    ] })
    const { ctx } = createFakeCtx()
    const victoryLoads = () => loadPage.mock.calls.filter(([url]) => url.includes('/victory-s/'))
    const victoryRequests = () => loadManifest.mock.calls.filter(([url]) => url.includes('/victory-s/'))
    review.draw(ctx, 'wizard', idle, 0, 0)
    await settle()
    if (ordering === 'denied') {
      review.primeDash?.('wizard', 0)
      await settle()
    }
    expect(review.primeTerminal?.('wizard', 'victory', 2)).toBe(true)
    await settle()
    if (ordering === 'evicted') {
      expect(victoryLoads()).toHaveLength(2)
      review.primeDash?.('wizard', 0)
      await settle()
    } else expect(victoryLoads()).toHaveLength(0)
    expect(victoryLoads().every(([, signal]) => signal.aborted)).toBe(true)
    expect(review.primeTerminal?.('wizard', 'victory', 2)).toBe(false)
    const warmDefeat = fallback === 'warm defeat instead'
    for (let frame = 0; frame < 3; frame++) {
      expect(review.primeTerminal?.('wizard', 'victory', 2)).toBe(false)
      if (warmDefeat) review.primeLikelyDeath?.('wizard', 2)
      await settle()
    }
    const death = loadPage.mock.calls.filter(([url]) => url.includes('/death-s/'))
    expect(death).toHaveLength(warmDefeat ? 1 : 0)
    expect(death.every(([, signal]) => !signal.aborted)).toBe(true)
    expect(victoryRequests()).toHaveLength(1)
    expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(true)
    expect(review.draw(ctx, 'wizard', { ...idle, pose: 'dash', count: 6 }, 0, 0, false, 0, undefined, 0)).toBe(true)

    review.primeDash?.('wizard', 8) // Release the optional east dash reservation.
    expect(review.primeTerminal?.('wizard', 'victory', 2)).toBe(true)
    expect(review.primeTerminal?.('wizard', 'victory', 2)).toBe(true)
    await settle()
    expect(victoryRequests()).toHaveLength(warmDefeat ? 2 : 1)
    expect(victoryLoads().filter(([, signal]) => !signal.aborted)).toHaveLength(2)
    const ready = review.prepareTerminal?.('wizard', 'victory', 2)
    expect(ready?.()).toBe('ready')
    expect(victoryRequests()).toHaveLength(warmDefeat ? 2 : 1)
  })

  it('makes a mismatched terminal manifest unavailable without decoding an image', async () => {
    const loadPage = vi.fn(async () => fakeImage())
    const review = createHeroCanvasReview({ loadManifest: async () => manifest(), loadPage },
      { terminal: [{ heroId: 'wizard', pose: 'victory', direction: 5 }] })
    const status = review.prepareTerminal?.('wizard', 'victory', 5)!
    await settle()
    expect(status()).toBe('unavailable')
    expect(loadPage).not.toHaveBeenCalled()
  })

  it('draws Shadowblade’s original West run without mirroring once the exact clip is registered', async () => {
    const frames = Array.from({ length: 10 }, (_, i) => ({
      page: 0, rect: [100 * i, 0, 100, 100], anchor: [43, 98],
    }))
    const loadManifest = vi.fn(async (url: string) => ({
      ...manifest('shadowblade'), pose: 'run', direction: url.includes('/run-w/') ? 4 : 0,
      pages: [{ file: 'page-0.webp', width: 1000, height: 100 }], frames,
    }))
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage(1000, 100) })
    const { ctx } = createFakeCtx()
    const mirror = vi.spyOn(ctx, 'scale')
    const run = { ...idle, pose: 'run' as const, direction: 4, count: 10 }
    expect(review.draw(ctx, 'shadowblade', run, 37, 22)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'shadowblade', run, 37, 22)).toBe(true)
    expect(loadManifest.mock.calls[0]?.[0]).toBe('/docs/art-review/es4-hero-canvas/shadowblade/run-w/manifest.json')
    expect(review.lastPaintedDirection).toBe(4)
    expect(mirror).not.toHaveBeenCalled()
  })

  it('reflects only Shadowblade’s validated East run around the actor’s own ground anchor', async () => {
    const frames = Array.from({ length: 10 }, (_, i) => ({
      page: 0, rect: [100 * i, 0, 100, 100], anchor: [43, 98],
    }))
    const loadManifest = vi.fn(async () => ({
      ...manifest('shadowblade'), pose: 'run', direction: 0,
      pages: [{ file: 'page-0.webp', width: 1000, height: 100 }], frames,
    }))
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage(1000, 100) },
      { run: [{ heroId: 'shadowblade', direction: 0 }] })
    const { ctx } = createFakeCtx()
    const paint = vi.spyOn(ctx, 'drawImage'), scale = vi.spyOn(ctx, 'scale')
    const translate = vi.spyOn(ctx, 'translate'), save = vi.spyOn(ctx, 'save'), restore = vi.spyOn(ctx, 'restore')
    const run = { ...idle, pose: 'run' as const, direction: 0, count: 10 }
    expect(review.draw(ctx, 'shadowblade', run, 37, 22)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'shadowblade', run, 37, 22)).toBe(true)
    expect(scale).not.toHaveBeenCalled()
    expect(review.lastPaintedDirection).toBe(0)
    expect(review.draw(ctx, 'shadowblade', { ...run, direction: 4 }, 37, 22)).toBe(true)
    expect(review.lastPaintedDirection).toBe(4)
    expect(loadManifest).toHaveBeenCalledExactlyOnceWith('/docs/art-review/es4-hero-canvas/shadowblade/run-e/manifest.json', expect.any(AbortSignal))
    expect(paint.mock.calls[0]).toEqual(paint.mock.calls[1])
    expect(save).toHaveBeenCalledTimes(1)
    expect(translate).toHaveBeenCalledExactlyOnceWith(74, 0)
    expect(scale).toHaveBeenCalledExactlyOnceWith(-1, 1)
    expect(restore).toHaveBeenCalledTimes(1)
    expect(review.draw(ctx, 'shadowblade', { ...run, direction: 3 }, 37, 22)).toBe(false)
    expect(review.lastPaintedDirection).toBeUndefined()
    expect(review.draw(ctx, 'ranger', { ...run, direction: 4 }, 37, 22)).toBe(false)
    expect(scale).toHaveBeenCalledTimes(1)
  })

  it('makes a newly registered hurt facing visible only at real impact onset', async () => {
    const frames = Array.from({ length: 4 }, (_, index) => ({
      page: 0, rect: [index * 100, 0, 100, 100], anchor: [50, 98],
    }))
    const loadManifest = vi.fn(async () => ({
      ...manifest('ranger'), pose: 'hurt', direction: 4,
      pages: [{ file: 'page-0.webp', width: 400, height: 100 }], frames,
    }))
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage(400, 100) },
      { idle: [], q: [], hurt: [{ heroId: 'ranger', direction: 4 }] })
    const { ctx, drawn } = createFakeCtx()
    const hurt = { ...idle, pose: 'hurt' as const, direction: 4, count: 4 }

    review.warm('ranger')
    await settle()
    expect(review.draw(ctx, 'ranger', { ...hurt, direction: 3 }, 0, 0, false, 0, 0)).toBe(false)
    expect(review.draw(ctx, 'ranger', hurt, 0, 0, false, 4, .2)).toBe(false)
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(false)
    expect(review.draw(ctx, 'ranger', hurt, 0, 0, false, 4, 0)).toBe(true)
    for (const phase of [.26, .52, .77]) expect(review.draw(ctx, 'ranger', hurt, 0, 0, false, 4, phase)).toBe(true)
    expect(drawn).toHaveLength(4)
    expect(review.draw(ctx, 'ranger', hurt, 0, 0, false, 4, 1)).toBe(false)
    expect(loadManifest).toHaveBeenCalledExactlyOnceWith(
      '/docs/art-review/es4-hero-canvas/ranger/hurt-w/manifest.json', expect.any(AbortSignal))
  })

  it('keys a newly registered idle and run separately by their actual facings', async () => {
    const loadManifest = vi.fn(async (url: string) => {
      const pose = url.includes('/run-n/') ? 'run' : 'idle'
      const count = pose === 'idle' ? 8 : 10
      return { ...manifest('crimson-paladin'), pose, direction: 6, frames: Array.from({ length: count }, (_, i) => ({
        page: i % 2, rect: [Math.floor(i / 2) * 150, 0, 150, 200], anchor: [75, 195],
      })) }
    })
    const registration = [{ heroId: 'crimson-paladin', direction: 6 }] as const
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage() },
      { idle: registration, run: registration, q: [] })
    const { ctx, drawn } = createFakeCtx()
    const northRun = { ...idle, pose: 'run' as const, direction: 6, count: 10 }

    expect(review.draw(ctx, 'crimson-paladin', idle, 0, 0, false, 1)).toBe(false)
    expect(loadManifest).not.toHaveBeenCalled()
    expect(review.draw(ctx, 'crimson-paladin', idle, 0, 0, false, 6)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'crimson-paladin', idle, 0, 0, false, 6)).toBe(true)
    expect(review.draw(ctx, 'crimson-paladin', { ...northRun, direction: 0 }, 0, 0, false, 6)).toBe(false)
    expect(review.draw(ctx, 'crimson-paladin', northRun, 0, 0, false, 0)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'crimson-paladin', northRun, 0, 0, false, 0)).toBe(true)
    expect(review.draw(ctx, 'crimson-paladin', idle, 0, 0, false, 6)).toBe(true)
    expect(loadManifest.mock.calls.map(([url]) => url)).toEqual([
      '/docs/art-review/es4-hero-canvas/crimson-paladin/idle-n/manifest.json',
      '/docs/art-review/es4-hero-canvas/crimson-paladin/run-n/manifest.json',
    ])
    expect(drawn).toHaveLength(3)
  })

  it('accepts only a registered dash in the real velocity octant, even when the pose faces elsewhere', async () => {
    const frames = Array.from({ length: 6 }, (_, index) => ({
      page: 0, rect: [index * 100, 0, 100, 100], anchor: [50, 104],
    }))
    const loadManifest = vi.fn(async (url: string) => url.includes('/dash-n/') ?
      { ...manifest('spirit-summoner'), pose: 'dash', direction: 6,
        pages: [{ file: 'page-0.webp', width: 600, height: 100 }], frames }
      : null)
    const review = createHeroCanvasReview({loadManifest, loadPage: async () => fakeImage(600, 100)},
      { dash: [{ heroId: 'spirit-summoner', direction: 6 }] })
    const { ctx, drawn } = createFakeCtx()
    const pose = { ...idle, pose: 'dash' as const, direction: 0, count: 6 }

    review.warm('spirit-summoner')
    review.primeDash?.('spirit-summoner', 7)
    await settle()
    expect(review.draw(ctx, 'spirit-summoner', pose, 0, 0, false, 0, undefined, 7)).toBe(false)
    expect(loadManifest.mock.calls.some(([url]) => url.includes('/dash-ne/'))).toBe(false)

    // The wrong-facing attempt already selected fallback. Begin a new dash
    // after the real pose returns to neutral, rather than replacing it.
    review.draw(ctx, 'spirit-summoner', idle, 0, 0)
    review.primeDash?.('spirit-summoner', 6)
    await settle()
    for (let i = 0; i < 6; i++)
      expect(review.draw(ctx, 'spirit-summoner', { ...pose, frame: i, phase: (i+.15)/6 },
        0, 0, false, 0, undefined, 6)).toBe(true)
    expect(drawn).toHaveLength(6) // no separate duplicate hero, staff, or companion
    expect(review.lastPaintedDirection).toBe(6)
    review.clear()
    expect(review.lastPaintedDirection).toBeUndefined()
    expect(loadManifest.mock.calls.filter(([url]) => url.includes('/dash-n/'))).toEqual([
      ['/docs/art-review/es4-hero-canvas/spirit-summoner/dash-n/manifest.json', expect.any(AbortSignal)],
    ])
  })

  it('warms and paints only the registered Q direction, never a regular cast or an in-flight turn', async () => {
    const frames = Array.from({ length: 12 }, (_, index) => ({
      page: 0, rect: [index % 4 * 100, Math.floor(index / 4) * 100, 100, 100], anchor: [50, 97],
    }))
    const loadManifest = vi.fn(async () => ({
      ...manifest(), pose: 'q', direction: 7, pages: [{ file: 'page-0.webp', width: 400, height: 300 }], frames,
    }))
    // This fixture exercises fallback Q warming when the direction has no idle clip.
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage(400, 300) },
      { idle: [], q: [{ heroId: 'wizard', direction: 7 }] })
    const { ctx, drawn } = createFakeCtx()
    const waiting = { ...idle, direction: 7 }
    const ordinary = { ...waiting, pose: 'cast' as const }
    const special = { ...ordinary, special: true, count: 12 }

    expect(review.draw(ctx, 'wizard', waiting, 0, 0)).toBe(false)
    await settle()
    expect(review.isQReady?.('wizard', 7)).toBe(true)
    expect(review.isQReady?.('wizard', 0)).toBe(false)
    expect(review.draw(ctx, 'wizard', ordinary, 0, 0)).toBe(false)

    for (let i = 0; i < 12; i++)
      expect(review.draw(ctx, 'wizard', { ...special, phase: (i + .1) / 12 }, 0, 0)).toBe(true)
    expect(drawn).toHaveLength(12)
    expect(review.draw(ctx, 'wizard', { ...special, direction: 0, phase: .98 }, 0, 0)).toBe(false)
    expect(review.draw(ctx, 'wizard', { ...special, phase: .99 }, 0, 0)).toBe(false)
    expect(drawn).toHaveLength(12)
    expect(loadManifest).toHaveBeenCalledExactlyOnceWith(
      '/docs/art-review/es4-hero-canvas/wizard/q-ne/manifest.json', expect.any(AbortSignal),
    )
  })

  it('caches only encoded Wizard southeast pages on a real warm, without selecting or decoding the basic', async () => {
    const fixture = (pose: string, direction: number) => ({
      ...manifest('wizard'), pose, direction,
      frames: Array.from({length:12}, (_, i)=>({ page:0, rect:[i%4*100,Math.floor(i/4)*100,100,100], anchor:[50,95] })),
      pages: [{file:'page-0.webp',width:400,height:300}],
    })
    const loadManifest = vi.fn(async (url:string)=>url.includes('/basic-se/') ? fixture('basic',1) : fixture('q',0))
    const loadPage = vi.fn(async (_url:string)=>fakeImage(400,300))
    const preloadEncodedPage = vi.fn(async (_url:string)=>{})
    const review=createHeroCanvasReview({loadManifest,loadPage,preloadEncodedPage},{
      q:[{heroId:'wizard',direction:0}], basic:[{heroId:'wizard',direction:1}], idle:[], hurt:[],
    })
    review.warm('wizard')
    await settle()
    review.warm('wizard')
    expect(preloadEncodedPage).toHaveBeenCalledExactlyOnceWith(
      '/docs/art-review/es4-hero-canvas/wizard/basic-se/page-0.webp',expect.any(AbortSignal))
    expect(loadPage.mock.calls.filter(([url])=>url.includes('/basic-'))).toHaveLength(0)
    expect(review.isQReady?.('wizard',0)).toBe(true)
    const {ctx,drawn}=createFakeCtx()
    const prep=(remaining:number)=>review.draw(ctx,'wizard',idle,0,0,false,2,undefined,undefined,{stage:'prep',direction:1,remaining})
    expect(prep(.245)).toBe(false)
    await settle()
    expect(prep(.142)).toBe(true)
    expect(drawn).toHaveLength(1)
    expect(loadManifest.mock.calls.filter(([url])=>url.includes('/basic-'))).toHaveLength(1)
    review.clear()
  })

  it('can transfer the six measured Wizard encodings but never prefetches unrelated bearings', async () => {
    const loadManifest = vi.fn(async (url:string)=>{
      const direction=url.includes('/basic-se/')?1:url.includes('/basic-w/')?4:url.includes('/basic-n/')?6:url.includes('/basic-ne/')?7:url.includes('/basic-nw/')?5:url.includes('/basic-sw/')?3:0
      const pose=url.includes('/basic-')?'basic':'q'
      return {...manifest('wizard'),pose,direction,
        frames:Array.from({length:12},(_,i)=>({page:0,rect:[i%4*100,Math.floor(i/4)*100,100,100],anchor:[50,95]})),
        pages:[{file:'page-0.webp',width:400,height:300}]}
    })
    const loadPage = vi.fn(async (_url:string)=>fakeImage(400,300))
    const preloadEncodedPage = vi.fn(async (_url:string)=>{})
    const review=createHeroCanvasReview({loadManifest,loadPage,preloadEncodedPage},{
      q:[{heroId:'wizard',direction:0}], basic:[0,1,3,4,5,6,7].map(direction=>({heroId:'wizard',direction})), idle:[], hurt:[],
    })
    review.warm('wizard'); await settle()
    review.warm('wizard')
    expect(preloadEncodedPage.mock.calls.map(([url])=>url).sort()).toEqual([
      '/docs/art-review/es4-hero-canvas/wizard/basic-e/page-0.webp',
      '/docs/art-review/es4-hero-canvas/wizard/basic-n/page-0.webp',
      '/docs/art-review/es4-hero-canvas/wizard/basic-ne/page-0.webp',
      '/docs/art-review/es4-hero-canvas/wizard/basic-nw/page-0.webp',
      '/docs/art-review/es4-hero-canvas/wizard/basic-se/page-0.webp',
      '/docs/art-review/es4-hero-canvas/wizard/basic-w/page-0.webp',
    ])
    expect(loadPage.mock.calls.filter(([url])=>url.includes('/basic-'))).toHaveLength(0)
    expect(review.isQReady?.('wizard',0)).toBe(true)
    review.clear()
  })

  it('prefetches only measured Summoner encodings without using the decoded lane', async () => {
    const loadManifest=vi.fn(async (url:string)=>{
      const isBasic=url.includes('/basic-')
      return {...manifest('spirit-summoner'),pose:isBasic?'basic':'idle',direction:isBasic?(url.includes('/basic-se/')?1:url.includes('/basic-nw/')?5:url.includes('/basic-n/')?6:url.includes('/basic-ne/')?7:url.includes('/basic-sw/')?3:0):2,
        frames:Array.from({length:isBasic?12:8},(_,i)=>({page:0,rect:[i%4*100,Math.floor(i/4)*100,100,100],anchor:[50,95]})),
        pages:[{file:'page-0.webp',width:400,height:300}]}
    })
    const loadPage=vi.fn(async (_:string)=>fakeImage(400,300))
    const preloadEncodedPage=vi.fn(async (_:string)=>{})
    const review=createHeroCanvasReview({loadManifest,loadPage,preloadEncodedPage},{
      idle:[{heroId:'spirit-summoner',direction:2}], q:[],hurt:[],
      basic:[0,1,3,5,6,7].map(direction=>({heroId:'spirit-summoner',direction})),
    })
    review.warm('spirit-summoner'); await settle(); review.warm('spirit-summoner')
    expect(preloadEncodedPage.mock.calls.map(([url])=>url).sort()).toEqual([
      '/docs/art-review/es4-hero-canvas/spirit-summoner/basic-e/page-0.webp',
      '/docs/art-review/es4-hero-canvas/spirit-summoner/basic-n/page-0.webp',
      '/docs/art-review/es4-hero-canvas/spirit-summoner/basic-ne/page-0.webp',
      '/docs/art-review/es4-hero-canvas/spirit-summoner/basic-nw/page-0.webp',
      '/docs/art-review/es4-hero-canvas/spirit-summoner/basic-se/page-0.webp',
    ])
    expect(loadPage.mock.calls.map(([path])=>path)).toEqual(['/docs/art-review/es4-hero-canvas/spirit-summoner/idle-s/page-0.webp'])
    review.clear()
  })

  it('fetches only the encoded West Summoner Q early, without a decoded slot or changed aim', async () => {
    const heroId='spirit-summoner' as const
    const loadManifest=vi.fn(async (url:string) => {
      const isQ=url.includes('/q-w/')
      return {...manifest(heroId),pose:isQ?'q':'idle',direction:isQ?4:2,
        frames:Array.from({length:isQ?12:8},(_,index)=>({
          page:0,rect:[index%4*100,Math.floor(index/4)*100,100,100],anchor:[50,95],
        })),
        pages:[{file:'page-0.webp',width:400,height:300}],
      }
    })
    const loadPage=vi.fn(async (_url:string)=>fakeImage(400,300))
    const preloadEncodedPage=vi.fn(async (_url:string,_signal:AbortSignal)=>{})
    const review=createHeroCanvasReview({loadManifest,loadPage,preloadEncodedPage},{
      idle:[{heroId,direction:2}],q:[{heroId,direction:4},{heroId,direction:6}],basic:[],hurt:[],
    })
    review.warm(heroId); await settle()
    expect(preloadEncodedPage.mock.calls.map(([url])=>url)).toEqual([
      '/docs/art-review/es4-hero-canvas/spirit-summoner/q-w/page-0.webp',
    ])
    expect(loadPage.mock.calls.map(([url])=>url)).toEqual([
      '/docs/art-review/es4-hero-canvas/spirit-summoner/idle-s/page-0.webp',
    ])
    expect(review.isQReady?.(heroId,4)).toBe(false)
    expect(review.lastPaintedDirection).toBeUndefined()
    review.primeQ?.(heroId,4); await settle()
    expect(review.isQReady?.(heroId,4)).toBe(true)
    expect(loadManifest.mock.calls.filter(([url])=>url.includes('/q-w/'))).toHaveLength(1)
    review.clear()
    expect(preloadEncodedPage.mock.calls[0]?.[1].aborted).toBe(true)
  })

  it('retains the decoded Spirit Summoner west Q through a one-tick retarget', async () => {
    const heroId='spirit-summoner' as const
    const frames=Array.from({length:12},(_,i)=>({
      page:0,rect:[i%4*100,(i/4|0)*100,100,100],anchor:[50,97],
    }))
    const loadManifest=vi.fn(async (url:string)=>url.includes('/q-')
      ? {...manifest(heroId),pose:'q',direction:url.includes('/q-w/')?4:6,
        pages:[{file:'page-0.webp',width:400,height:300}],frames}
      : manifest(heroId))
    const review=createHeroCanvasReview({loadManifest,loadPage:async (url:string)=>url.includes('/q-')?fakeImage(400,300):fakeImage()},
      {idle:[{heroId,direction:2}],q:[{heroId,direction:4},{heroId,direction:6}],hurt:[],dash:[]})
    review.warm(heroId); await settle()
    review.primeQ?.(heroId,4); await settle()
    expect(review.isQReady?.(heroId,4)).toBe(true)
    review.primeQ?.(heroId,6); await settle()
    expect(review.isQReady?.(heroId,4)).toBe(true)
    expect(review.isQReady?.(heroId,6)).toBe(false)
    review.primeQ?.(heroId,4)
    review.primeQ?.(heroId,6); await settle()
    expect(review.isQReady?.(heroId,4)).toBe(true)
    review.primeQ?.(heroId,6); await settle()
    expect(review.isQReady?.(heroId,6)).toBe(true)
    expect(review.isQReady?.(heroId,4)).toBe(false)
  })

  it('keeps an in-flight Summoner west decode across brief retargets but yields to a sustained heading', async () => {
    const heroId='spirit-summoner' as const
    const frames=Array.from({length:12},(_,i)=>({page:0,rect:[i%4*100,(i/4|0)*100,100,100],anchor:[50,97]}))
    const westPage=deferred<HTMLImageElement>()
    const loadManifest=vi.fn(async (url:string)=>url.includes('/q-')
      ? {...manifest(heroId),pose:'q',direction:url.includes('/q-w/')?4:6,
         pages:[{file:'page-0.webp',width:400,height:300}],frames}
      : manifest(heroId))
    const loadPage=vi.fn(async (url:string,_signal:AbortSignal)=>url.includes('/q-w/')?westPage.promise
        : url.includes('/q-n/')?fakeImage(400,300):fakeImage())
    const review=createHeroCanvasReview({loadManifest,loadPage},
      {idle:[{heroId,direction:2}],q:[{heroId,direction:4},{heroId,direction:6}],hurt:[],dash:[]})
    review.warm(heroId); await settle()
    review.primeQ?.(heroId,4); await settle()
    const pending=loadPage.mock.calls.find(([url])=>url.includes('/q-w/'))?.[1]
    expect(pending?.aborted).toBe(false)
    for(let i=0;i<4;i++) review.primeQ?.(heroId,6)
    await settle()
    expect(pending?.aborted).toBe(false)
    expect(loadPage.mock.calls.some(([url])=>url.includes('/q-n/'))).toBe(false)
    review.primeQ?.(heroId,6); await settle()
    expect(pending?.aborted).toBe(true)
    expect(review.isQReady?.(heroId,6)).toBe(true)
    westPage.resolve(fakeImage(400,300)); await settle()
    expect(review.isQReady?.(heroId,4)).toBe(false)
  })

  it('keeps West Summoner Q when dropping dormant idle alone makes the live attack fit', async () => {
    const heroId='spirit-summoner' as const
    const fixture=(pose:string,direction:number)=>({
      ...manifest(heroId),pose,direction,
      pages:Array.from({length:3},(_,i)=>({file:`page-${i}.webp`,width:920,height:920})),
      frames:Array.from({length:12},(_,i)=>({page:i%3,rect:[Math.floor(i/3)*100,0,100,100],anchor:[50,96]})),
    })
    const loadManifest=vi.fn(async (url:string)=>url.includes('/q-w/')?fixture('q',4)
      : url.includes('/basic-w/')?fixture('basic',4):manifest(heroId))
    const loadPage=vi.fn(async (url:string,_signal:AbortSignal)=>url.includes('/q-w/')||url.includes('/basic-w/')
      ? fakeImage(920,920):fakeImage())
    const review=createHeroCanvasReview({loadManifest,loadPage},{
      idle:[{heroId,direction:2}],q:[{heroId,direction:4}],basic:[{heroId,direction:4}],hurt:[],dash:[],
    })
    review.warm(heroId); await settle()
    review.primeQ?.(heroId,4); await settle()
    expect(review.isQReady?.(heroId,4)).toBe(true)
    const readyWest=loadPage.mock.calls.filter(([url])=>url.includes('/q-w/'))
    const oldIdle=loadPage.mock.calls.filter(([url])=>url.includes('/idle-s/'))
    const {ctx}=createFakeCtx()
    review.draw(ctx,heroId,idle,0,0,false,2,undefined,undefined,{stage:'prep',direction:4,remaining:.25,duration:.25})
    await settle()
    expect(review.isQReady?.(heroId,4)).toBe(true)
    expect(readyWest.every(([,s])=>!s.aborted)).toBe(true)
    expect(oldIdle.every(([,s])=>s.aborted)).toBe(true)
    expect(loadPage.mock.calls.filter(([url])=>url.includes('/basic-w/'))).toHaveLength(3)
  })

  it('releases a dormant Summoner dash reserve only when it lets the live body and West cast coexist', async () => {
    const heroId='spirit-summoner' as const
    const make=(pose:string,direction:number,count:number,pages:number,span:number)=>({
      ...manifest(heroId),pose,direction,
      pages:Array.from({length:pages},(_,i)=>({file:`page-${i}.webp`,width:span,height:span})),
      frames:Array.from({length:count},(_,i)=>({page:i%pages,rect:[Math.floor(i/pages)*100,0,100,100],anchor:[50,96]})),
    })
    const loadManifest=vi.fn(async (url:string)=>url.includes('/q-w/')?make('q',4,12,3,920)
      : url.includes('/basic-w/')?make('basic',4,12,3,920)
      : url.includes('/dash-e/')?make('dash',0,6,1,1200):manifest(heroId))
    const loadPage=vi.fn(async (url:string,_signal:AbortSignal)=>url.includes('/q-w/')||url.includes('/basic-w/')
      ? fakeImage(920,920):url.includes('/dash-e/')?fakeImage(1200,1200):fakeImage())
    const review=createHeroCanvasReview({loadManifest,loadPage},{
      idle:[{heroId,direction:2}],q:[{heroId,direction:4}],basic:[{heroId,direction:4}],hurt:[],dash:[{heroId,direction:0}],
    })
    review.warm(heroId); await settle()
    review.primeDash?.(heroId,0); await settle()
    review.primeQ?.(heroId,4); await settle()
    const dash=loadPage.mock.calls.find(([url])=>url.includes('/dash-e/'))?.[1]
    expect(dash?.aborted).toBe(false)
    expect(review.isQReady?.(heroId,4)).toBe(true)
    const {ctx}=createFakeCtx()
    review.draw(ctx,heroId,idle,0,0,false,2,undefined,undefined,{stage:'prep',direction:4,remaining:.25,duration:.25})
    await settle()
    expect(review.isQReady?.(heroId,4)).toBe(true)
    expect(dash?.aborted).toBe(true)
    expect(loadPage.mock.calls.filter(([url])=>url.includes('/basic-w/'))).toHaveLength(3)
  })

  it('binds a registered ranged basic to its true aim and never substitutes those frames for Q', async () => {
    const frames = Array.from({ length: 12 }, (_, i) => ({
      page: 0, rect: [i % 4 * 100, Math.floor(i / 4) * 100, 100, 100], anchor: [50, 97],
    }))
    const loadManifest = vi.fn(async (url: string) => url.includes('/basic-e/') ?
      { ...manifest(), pose: 'basic', direction: 0, pages: [{ file: 'page-0.webp', width: 400, height: 300 }], frames }
      : null)
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage(400, 300) },
      { basic: [{ heroId: 'wizard', direction: 0 }] })
    const { ctx, drawn } = createFakeCtx()
    const action = { ...idle, pose: 'cast' as const, direction: 0 }
    const prep = (remaining: number) => review.draw(ctx, 'wizard', idle, 0, 0, false, 2, undefined, undefined,
      { stage: 'prep', direction: 0, remaining })
    const release = (remaining: number, anim: HeroAnimation = action) => review.draw(ctx, 'wizard', anim, 0, 0, false,
      undefined, undefined, undefined, { stage: 'strike', direction: 0, remaining })

    expect(review.hasBasicClip?.('wizard')).toBe(true)
    expect(review.hasBasicClip?.('wizard', 1)).toBe(false)
    expect(prep(.25)).toBe(false)
    await settle()
    for (const r of [.142, .105, .067, .028]) expect(prep(r)).toBe(true)
    for (let i = 0; i < 8; i++) expect(release(.29 * (1 - (i + .5) / 8))).toBe(true)
    expect(drawn).toHaveLength(12)
    expect(release(.29, { ...action, direction: 1 })).toBe(false)
    expect(release(.29, { ...action, special: true })).toBe(false)
    expect(drawn).toHaveLength(12)
    expect(loadManifest.mock.calls.filter(([url]) => url.includes('/basic-e/'))).toHaveLength(1)
    expect(loadManifest.mock.calls.find(([url]) => url.includes('/basic-e/'))?.[0])
      .toBe('/docs/art-review/es4-hero-canvas/wizard/basic-e/manifest.json')
  })

  it.each(['crimson-paladin', 'ranger', 'knight', 'wizard', 'shadowblade', 'spirit-summoner'] as const)('keeps one decoded %s basic through a real idle/run break without inserting skipped frames', async (heroId) => {
    const fixture = (pose: string, direction: number, count: number) => ({
      ...manifest(heroId), pose, direction,
      pages: [{ file: 'page-0.webp', width: 400, height: 300 }],
      frames: Array.from({ length: count }, (_, i) => ({
        page: 0, rect: [i % 4 * 100, Math.floor(i / 4) * 100, 100, 100], anchor: [50, 97],
      })),
    })
    const loadManifest = vi.fn(async (url: string) => url.includes('/basic-se/') ? fixture('basic', 1, 12)
      : url.includes('/run-s/') ? fixture('run', 2, 10) : fixture('idle', 2, 8))
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage(400, 300) }, {
      basic: [{ heroId, direction: 1 }], idle: [{ heroId, direction: 2 }],
      run: [{ heroId, direction: 2 }], hurt: [], q: [],
    })
    const { ctx } = createFakeCtx()
    const prep = (remaining: number) => review.draw(ctx, heroId, idle, 0, 0, false, 2, undefined, undefined,
      { stage: 'prep', direction: 1, remaining })
    expect(prep(.25)).toBe(false)
    await settle()
    expect(prep(.142)).toBe(true)
    expect(review.draw(ctx, heroId, idle, 0, 0)).toBe(false)
    await settle()
    review.draw(ctx, heroId, { ...idle, pose: 'run' }, 0, 0)
    await settle()
    expect(prep(.065)).toBe(false)
    expect(prep(.142)).toBe(true)
    expect(loadManifest.mock.calls.filter(([url]) => url.includes('/basic-se/'))).toHaveLength(1)
  })

  it('reuses an exact decoded basic when the target bearing changes and returns without attaching any interrupted cels', async () => {
    const frames = Array.from({ length: 12 }, (_, index) => ({
      page: 0, rect: [index % 4 * 100, Math.floor(index / 4) * 100, 100, 100], anchor: [50, 95],
    }))
    const loadManifest = vi.fn(async (url: string) => ({
      ...manifest('knight'), pose: 'basic', direction: url.endsWith('/basic-se/manifest.json') ? 1 : 2,
      frames, pages: [{ file: 'page-0.webp', width: 400, height: 300 }],
    }))
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage(400, 300) }, {
      idle: [], hurt: [], dash: [], basic: [{ heroId: 'knight', direction: 1 }, { heroId: 'knight', direction: 2 }],
    })
    const { ctx, drawn } = createFakeCtx()
    const prep = (direction: number, remaining: number) =>
      review.draw(ctx, 'knight', idle, 0, 0, false, 2, undefined, undefined, { stage: 'prep', direction, remaining })
    expect(prep(2, .25)).toBe(false)
    await settle()
    expect(prep(2, .142)).toBe(true)
    expect(prep(1, .25)).toBe(false)
    await settle()
    expect(prep(1, .142)).toBe(true)
    expect(prep(2, .065)).toBe(false)
    expect(prep(2, .142)).toBe(true)
    expect(drawn).toHaveLength(3)
    expect(loadManifest.mock.calls.map(([url]) => url)).toEqual([
      '/docs/art-review/es4-hero-canvas/knight/basic-s/manifest.json',
      '/docs/art-review/es4-hero-canvas/knight/basic-se/manifest.json',
    ])
  })

  it('uses one full planted south attack only after its uninterrupted warm prep', async () => {
    const frames = Array.from({ length: 12 }, (_, index) => ({
      page: 0, rect: [index % 4 * 100, Math.floor(index / 4) * 100, 100, 100], anchor: [50, 95],
    }))
    const basic = { ...manifest('knight'), pose: 'basic', frames,
      pages: [{ file: 'page-0.webp', width: 400, height: 300 }] }
    const loadManifest = vi.fn(async (_url: string, _signal: AbortSignal) => basic)
    // Isolate the unsupported-retarget invariant from the expanding roster.
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage(400, 300) },
      { basic: [{ heroId: 'knight', direction: 2 }] })
    const { ctx, drawn } = createFakeCtx()
    const strike = { ...idle, pose: 'attack' as const }
    const prep = (remaining: number) => review.draw(ctx, 'knight', idle, 0, 0, false, 2, undefined, undefined,
      { stage: 'prep', remaining })
    const release = (remaining: number, direction = 2) => review.draw(ctx, 'knight', { ...strike, direction }, 0, 0,
      false, 2, undefined, undefined, { stage: 'strike', remaining })

    expect(prep(.25)).toBe(false) // warm only
    expect(prep(.14)).toBe(false) // decode is still pending at start
    await settle()
    expect(prep(.13)).toBe(false) // never insert art mid-cel
    expect(prep(.10)).toBe(false)
    expect(release(.29)).toBe(false)
    expect(prep(.25)).toBe(false)
    for (const r of [.142, .105, .067, .028]) expect(prep(r)).toBe(true)
    expect(release(.29, 1)).toBe(false) // real retarget
    expect(release(.275)).toBe(false)
    expect(prep(.25)).toBe(false)
    for (const r of [.142, .105, .067, .028]) expect(prep(r)).toBe(true)
    for (let i = 0; i < 8; i++) expect(release(.29 * (1 - (i + .5) / 8))).toBe(true)
    expect(drawn).toHaveLength(16)
    expect(loadManifest.mock.calls.filter(([url]) => url.endsWith('/basic-s/manifest.json'))).toEqual([
      ['/docs/art-review/es4-hero-canvas/knight/basic-s/manifest.json', expect.any(AbortSignal)],
    ])
  })

  it('evicts a ready Q under live dash pressure and retries only after capacity falls', async () => {
    const fixture = (pose: string, direction: number, count: number, pages: number) => ({
      ...manifest('ranger'), pose, direction,
      pages: Array.from({ length: pages }, (_, i) => ({ file: `page-${i}.webp`, width: 1200, height: 1200 })),
      frames: Array.from({ length: count }, (_, i) => ({
        page: i % pages, rect: [i * 80, 0, 70, 100], anchor: [35, 98],
      })),
    })
    const loadManifest = vi.fn(async (url: string) => url.includes('/q-s/') ? fixture('q', 2, 12, 2)
      : url.includes('/dash-e/') ? fixture('dash', 0, 6, 1) : fixture('idle', 2, 8, 2))
    const loadPage = vi.fn(async (_: string, __: AbortSignal) => fakeImage(1200, 1200))
    const review = createHeroCanvasReview({ loadManifest, loadPage }, {
      idle: [{ heroId: 'ranger', direction: 2 }], q: [{ heroId: 'ranger', direction: 2 }], hurt: [],
      dash: [{ heroId: 'ranger', direction: 0 }],
    })
    review.warm('ranger')
    await settle()
    review.primeQ?.('ranger', 2)
    await settle()
    expect(review.isQReady?.('ranger', 2)).toBe(true)
    const first = loadPage.mock.calls.filter(([url]) => url.includes('/q-s/'))
    review.primeDash?.('ranger', 0)
    await settle()
    expect(first.every(([, signal]) => signal.aborted)).toBe(true)
    expect(review.isQReady?.('ranger', 2)).toBe(false)
    review.primeQ?.('ranger', 2)
    review.primeQ?.('ranger', 2)
    expect(loadManifest.mock.calls.filter(([url]) => url.includes('/q-s/'))).toHaveLength(1)
    review.primeDash?.('ranger', 8)
    review.primeQ?.('ranger', 2)
    await settle()
    expect(review.isQReady?.('ranger', 2)).toBe(true)
    expect(loadManifest.mock.calls.filter(([url]) => url.includes('/q-s/'))).toHaveLength(2)
  })

  it('lets exact Summoner West Q replace only dormant neutral pages under observed pressure', async () => {
    const heroId = 'spirit-summoner' as const
    const fixture = (pose: string, direction: number, side: number, pageCount: number) => {
      const tile=side/2
      return { ...manifest(heroId), pose, direction,
        pages:Array.from({length:pageCount},(_,i)=>({file:'page-'+i+'.webp',width:side,height:side})),
        frames:Array.from({length:pageCount*4},(_,i)=>({page:Math.floor(i/4),
          rect:[i%2*tile,(i%4>>1)*tile,tile,tile],anchor:[tile*.45,tile*.95]}))}
    }
    const loadManifest=vi.fn(async (url:string)=>url.includes('/q-w/') ? fixture('q',4,950,3)
      : fixture('idle',url.includes('/idle-w/')?4:2,1180,2))
    const loadPage=vi.fn(async(url:string,_signal:AbortSignal)=>url.includes('/q-w/')?fakeImage(950,950):fakeImage(1180,1180))
    const review=createHeroCanvasReview({loadManifest,loadPage},{
      idle:[{heroId,direction:2},{heroId,direction:4}],q:[{heroId,direction:4}],hurt:[],dash:[],
    })
    review.warm(heroId); await settle()
    review.primeIdle?.(heroId,4); await settle()
    const dormant=loadPage.mock.calls.filter(([url])=>url.includes('/idle-w/'))
    const live=loadPage.mock.calls.filter(([url])=>url.includes('/idle-s/'))
    expect(dormant).toHaveLength(2)
    review.primeQ?.(heroId,4); await settle()
    expect(review.isQReady?.(heroId,4)).toBe(true)
    expect(dormant.every(([,signal])=>signal.aborted)).toBe(true)
    expect(live.every(([,signal])=>!signal.aborted)).toBe(true)
    const {ctx,drawn}=createFakeCtx()
    expect(review.draw(ctx,heroId,idle,0,0)).toBe(true)
    expect(drawn).toHaveLength(1)
    for (let i=0;i<12;i++) {
      const cast={...idle,pose:'cast' as const,special:true,direction:4,count:12,phase:(i+.25)/12}
      expect(review.draw(ctx,heroId,cast,0,0)).toBe(true)
    }
    expect(drawn).toHaveLength(13)
  })

  it('rewarms a valid Q after the hero aims away and later returns', async () => {
    const loadManifest = vi.fn(async (url: string) => {
      if (url.includes('/q-ne/')) return null // A true malformed source is not retried.
      if (!url.includes('/q-')) return manifest('ranger')
      return {
        ...manifest('ranger'), pose: 'q', direction: url.includes('/q-sw/') ? 3 : 2,
        pages: [{ file: 'page-0.webp', width: 1200, height: 1200 }],
        frames: Array.from({ length: 12 }, (_, i) => ({
          page: 0, rect: [i * 80, 0, 70, 100], anchor: [35, 98],
        })),
      }
    })
    const loadPage = vi.fn(async (url: string, _signal: AbortSignal) =>
      url.includes('/q-') ? fakeImage(1200, 1200) : fakeImage())
    const review = createHeroCanvasReview({ loadManifest, loadPage }, {
      idle: [{ heroId: 'ranger', direction: 2 }],
      q: [2, 3, 7].map(direction => ({ heroId: 'ranger', direction })),
      hurt: [], dash: [],
    })
    review.warm('ranger')
    await settle()
    review.primeQ?.('ranger', 3)
    await settle()
    expect(review.isQReady?.('ranger', 3)).toBe(true)
    const oldSouthwest = loadPage.mock.calls.find(([url]) => url.includes('/q-sw/'))?.[1]
    review.primeQ?.('ranger', 2)
    await settle()
    expect(oldSouthwest?.aborted).toBe(true)
    expect(review.isQReady?.('ranger', 3)).toBe(false)
    expect(review.isQReady?.('ranger', 2)).toBe(true)
    review.primeQ?.('ranger', 3)
    review.primeQ?.('ranger', 3)
    await settle()
    expect(review.isQReady?.('ranger', 3)).toBe(true)
    expect(loadManifest.mock.calls.filter(([url]) => url.includes('/q-sw/'))).toHaveLength(2)
    review.primeQ?.('ranger', 7)
    await settle()
    review.primeQ?.('ranger', 2)
    await settle()
    review.primeQ?.('ranger', 7)
    await settle()
    expect(review.isQReady?.('ranger', 7)).toBe(false)
    expect(loadManifest.mock.calls.filter(([url]) => url.includes('/q-ne/'))).toHaveLength(1)
  })

  it('keeps an exact primed Q available across a native idle and never paints it before a real cast', async () => {
    const qFrames = Array.from({ length: 12 }, (_, index) => ({
      page: Math.floor(index / 4), rect: [index % 2 * 160, (index % 4 >> 1) * 160, 160, 160],
      anchor: [80, 156],
    }))
    const loadManifest = vi.fn(async (url: string) => url.includes('/q-s/') ? {
      ...manifest('ranger'), pose: 'q', pages: Array.from({ length: 3 }, (_, i) => ({ file: 'page-' + i + '.webp', width: 320, height: 320 })),
      frames: qFrames,
    } : manifest('ranger'))
    const review = createHeroCanvasReview({
      loadManifest, loadPage: async url => url.includes('/q-s/') ? fakeImage(320, 320) : fakeImage(),
    }, { idle: [{ heroId: 'ranger', direction: 2 }], q: [{ heroId: 'ranger', direction: 2 }], hurt: [], dash: [] })
    const { ctx, drawn } = createFakeCtx()
    review.warm('ranger')
    expect(review.isQReady?.('ranger', 2)).toBe(false)
    review.primeQ?.('ranger', 4)
    await settle()
    expect(loadManifest).toHaveBeenCalledTimes(1)
    review.primeQ?.('ranger', 2)
    await settle()
    expect(review.isQReady?.('ranger', 2)).toBe(true)
    expect(review.isQReady?.('ranger', 4)).toBe(false)
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(true)
    expect(drawn).toHaveLength(1)
    const special = { ...idle, pose: 'cast' as const, special: true, count: 12 }
    for (let i = 0; i < 12; i++)
      expect(review.draw(ctx, 'ranger', { ...special, phase: (i + .5) / 12 }, 0, 0)).toBe(true)
    expect(loadManifest).toHaveBeenCalledTimes(2)
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(true)
    await settle()
    expect(review.isQReady?.('ranger', 2)).toBe(true)
    expect(loadManifest).toHaveBeenCalledTimes(2)
    review.clear()
    expect(review.isQReady?.('ranger', 2)).toBe(false)
  })

  it('loads on the first exact idle request, waits for every page, then paints each intact frame once', async () => {
    const early = deferred<HTMLImageElement>(), late = deferred<HTMLImageElement>()
    const a = fakeImage(), b = fakeImage()
    const loadManifest = vi.fn(async () => manifest())
    const loadPage = vi.fn((url: string) => url.endsWith('page-1.webp') ? early.promise : late.promise)
    const review = createHeroCanvasReview({ loadManifest, loadPage },
      { idle: [{ heroId: 'wizard', direction: 2 }], q: [] })
    const { ctx, calls, drawn } = createFakeCtx()
    const drawImage = vi.spyOn(ctx, 'drawImage')

    expect(review.draw(ctx, 'wizard', { ...idle, direction: 1 }, 50, 72)).toBe(false)
    expect(review.draw(ctx, 'wizard', { ...idle, pose: 'cast' }, 50, 72)).toBe(false)
    expect(review.draw(ctx, 'wizard', { ...idle, special: true }, 50, 72)).toBe(false)
    expect(review.draw(ctx, 'wizard', { ...idle, reducedMotion: true }, 50, 72)).toBe(false)
    expect(loadManifest).not.toHaveBeenCalled()
    expect(review.draw(ctx, 'wizard', idle, 50, 72)).toBe(false)
    expect(review.draw(ctx, 'wizard', idle, 50, 72)).toBe(false)
    expect(loadManifest).toHaveBeenCalledExactlyOnceWith(base() + 'manifest.json', expect.any(AbortSignal))
    await settle()
    expect(loadPage.mock.calls.map(call => call[0])).toEqual([base() + 'page-1.webp', base() + 'page-2.webp'])
    early.resolve(a)
    await settle()
    expect(review.draw(ctx, 'wizard', idle, 50, 72)).toBe(false)
    expect(drawn).toEqual([])
    late.resolve(b)
    await settle()
    expect(review.draw(ctx, 'wizard', { ...idle, direction: 3 }, 50, 72)).toBe(false)
    for (let frame = 0; frame < 8; frame++) {
      expect(review.draw(ctx, 'wizard', { ...idle, frame, phase: (frame + .5) / 8 }, 50, 72)).toBe(true)
    }
    expect(drawImage.mock.calls).toEqual(manifest().frames.map(({ page, rect, anchor }) =>
      [page ? b : a, ...rect, 50 - anchor[0]! * .25, 76 - anchor[1]! * .25, 125, 125]))
    expect(calls).toEqual(Array(8).fill('drawImage'))
    expect(loadManifest).toHaveBeenCalledTimes(1)
    expect(loadPage).toHaveBeenCalledTimes(2)
  })

  it('preserves existing clock samples; maps alternate counts and uses the phase when frame metadata is unavailable', async () => {
    const loadManifest = vi.fn(async () => manifest('ranger'))
    const loadPage = vi.fn(async () => fakeImage())
    const review = createHeroCanvasReview({ loadManifest, loadPage })
    const { ctx } = createFakeCtx()
    const drawImage = vi.spyOn(ctx, 'drawImage')
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'ranger', { ...idle, frame: 10, count: 16 }, 0, 0)).toBe(true)
    expect(drawImage.mock.lastCall?.slice(1, 5)).toEqual([500, 0, 500, 500])
    expect(review.draw(ctx, 'ranger', { ...idle, frame: NaN, count: 0, phase: .25 }, 0, 0)).toBe(true)
    expect(drawImage.mock.lastCall?.slice(1, 5)).toEqual([0, 500, 500, 500])
    expect(review.draw(ctx, 'ranger', { ...idle, frame: NaN, count: 0, phase: NaN }, 0, 0)).toBe(false)
  })

  it('ignores stale asynchronous work after switch, unsupported hero, reduced motion or clear', async () => {
    const old = deferred<unknown>(), newPage = deferred<HTMLImageElement>()
    const begun: AbortSignal[] = []
    const loadManifest = vi.fn((url: string, signal: AbortSignal) => {
      begun.push(signal)
      return url.startsWith(base('wizard')) ? old.promise : Promise.resolve(manifest('ranger'))
    })
    const loadPage = vi.fn(() => newPage.promise)
    const review = createHeroCanvasReview({ loadManifest, loadPage })
    const { ctx, drawn } = createFakeCtx()

    expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(false)
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(false)
    expect(begun[0]?.aborted).toBe(true)
    old.resolve(manifest())
    await settle()
    expect(loadPage.mock.calls).toHaveLength(2)
    expect(review.draw(ctx, 'unsupported' as HeroId, idle, 0, 0)).toBe(false)
    expect(begun[1]?.aborted).toBe(true)
    newPage.resolve(fakeImage())
    await settle()
    expect(drawn).toEqual([])
    expect(loadManifest).toHaveBeenCalledTimes(2)
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'ranger', { ...idle, reducedMotion: true }, 0, 0)).toBe(false)
    expect(begun[2]?.aborted).toBe(true)
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(true)
    review.clear()
    expect(begun[3]?.aborted).toBe(true)
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(false)
    expect(drawn).toHaveLength(1)
  })

  it('fails exact manifests closed without opening any page or repeatedly retrying', async () => {
    const valid = manifest()
    const tests = [
      { ...valid, heroId: 'ranger' }, { ...valid, pose: 'run' }, { ...valid, direction: 7 }, { ...valid, version: 2 },
      { ...valid, status: 'APPROVED' }, { ...valid, scale: NaN }, { ...valid, scale: -1 }, { ...valid, scale: .5 },
      { ...valid, pages: [{ ...valid.pages[0], file: '../page-1.webp' }, valid.pages[1]] },
      { ...valid, pages: [{ ...valid.pages[0], file: 'https://other.invalid/page-1.webp' }, valid.pages[1]] },
      { ...valid, pages: [valid.pages[0], valid.pages[0]] },
      { ...valid, pages: [{ ...valid.pages[0], width: 1281 }, valid.pages[1]] },
      { ...valid, pages: valid.pages.map(page => ({ ...page, width: 1280, height: 1280 })) },
      { ...valid, frames: [...valid.frames.slice(0, -1)] },
      { ...valid, frames: [valid.frames[1], ...valid.frames.slice(1)] },
      { ...valid, frames: [{ ...valid.frames[0], page: 2 }, ...valid.frames.slice(1)] },
      { ...valid, frames: [{ ...valid.frames[0], rect: [0, 0, 1001, 500] }, ...valid.frames.slice(1)] },
      { ...valid, frames: [{ ...valid.frames[0], anchor: [Infinity, 10] }, ...valid.frames.slice(1)] },
      { ...valid, frames: [{ ...valid.frames[0], anchor: [10, 501] }, ...valid.frames.slice(1)] },
      { ...valid, frames: [{ ...valid.frames[0], rect: [0, 0, 0, 500] }, ...valid.frames.slice(1)] },
    ]
    const { ctx } = createFakeCtx()
    for (const invalid of tests) {
      const loadManifest = vi.fn(async () => invalid)
      const loadPage = vi.fn(async () => fakeImage())
      const review = createHeroCanvasReview({ loadManifest, loadPage })
      expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(false)
      await settle()
      expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(false)
      expect(loadManifest).toHaveBeenCalledTimes(1)
      expect(loadPage).not.toHaveBeenCalled()
    }
  })

  it('never paints if decoding rejects or the actual page dimensions differ from the manifest', async () => {
    for (const wrongSize of [false, true]) {
      const signals: AbortSignal[] = []
      const loadManifest = vi.fn(async () => manifest())
      const loadPage = vi.fn(async (url: string, signal: AbortSignal) => {
        signals.push(signal)
        if (url.endsWith('page-1.webp')) return fakeImage()
        if (wrongSize) return fakeImage(800, 1000)
        throw new Error('decode rejected')
      })
      const review = createHeroCanvasReview({ loadManifest, loadPage })
      const { ctx, drawn } = createFakeCtx()
      expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(false)
      await settle()
      expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(false)
      expect(drawn).toEqual([])
      expect(loadManifest).toHaveBeenCalledTimes(1)
      expect(loadPage).toHaveBeenCalledTimes(2)
      expect(signals.every(signal => signal.aborted)).toBe(true)
    }
  })
})

describe('separate passive costume effects', () => {
  const cosmetic = { file: 'idle-fox.webp', width: 698, height: 996, scale: .055525372, offset: [7.7354, -130.6473] }

  it('waits for the body and isolated fox, then draws one fox behind one complete Summoner frame', async () => {
    const fox = fakeImage(698, 996)
    const body = fakeImage()
    const lateFox = deferred<HTMLImageElement>()
    const io = {
      loadManifest: vi.fn(async () => ({ ...manifest('spirit-summoner'), cosmetics: [cosmetic] })),
      loadPage: vi.fn((url: string) => url.endsWith('/idle-fox.webp') ? lateFox.promise : Promise.resolve(body)),
    }
    const review = createHeroCanvasReview(io)
    const { ctx, drawn } = createFakeCtx()
    expect(review.draw(ctx, 'spirit-summoner', idle, 0, 0)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'spirit-summoner', idle, 0, 0)).toBe(false)
    expect(drawn).toEqual([])
    lateFox.resolve(fox)
    await settle()
    expect(review.draw(ctx, 'spirit-summoner', idle, 0, 0)).toBe(true)
    expect(drawn).toEqual([fox, body])
    expect(review.draw(ctx, 'spirit-summoner', { ...idle, pose: 'cast' }, 0, 0)).toBe(false)
    expect(drawn).toEqual([fox, body])
  })

  it('tracks the Wizard glint socket with the authored frame and omits it when reducing flashing', async () => {
    const glint = fakeImage(56, 54)
    const body = fakeImage()
    const effect = { file: 'idle-staff-glint.webp', width: 56, height: 54, scale: .25, opacity: .58,
      sockets: Array.from({ length: 8 }, (_, index) => [110 + index, 90]) }
    const io = {
      loadManifest: vi.fn(async () => ({ ...manifest('wizard'), cosmetics: [effect] })),
      loadPage: vi.fn(async (url: string) => url.endsWith('/' + effect.file) ? glint : body),
    }
    const review = createHeroCanvasReview(io)
    const { ctx, drawn } = createFakeCtx()
    const paint = vi.spyOn(ctx, 'drawImage')
    expect(review.draw(ctx, 'wizard', idle, 0, 0)).toBe(false)
    await settle()
    expect(review.draw(ctx, 'wizard', idle, 4, 5)).toBe(true)
    expect(drawn).toEqual([body, glint])
    expect(paint.mock.lastCall).toEqual([glint, -35.5, -92.75, 14, 13.5])
    expect(ctx.globalAlpha).toBe(1)
    expect(review.draw(ctx, 'wizard', { ...idle, frame: 2 }, 4, 5, true)).toBe(true)
    expect(drawn).toEqual([body, glint, body])
  })

  it('never requests mismatched hero or unsafe cosmetic URLs', async () => {
    for (const [heroId, file] of [['ranger', cosmetic.file], ['spirit-summoner', '../idle-fox.webp']] as const) {
      const loadPage = vi.fn(async () => fakeImage())
      const review = createHeroCanvasReview({
        loadManifest: async () => ({ ...manifest(heroId), cosmetics: [{ ...cosmetic, file }] }),
        loadPage,
      })
      const { ctx } = createFakeCtx()
      expect(review.draw(ctx, heroId, idle, 0, 0)).toBe(false)
      await settle()
      expect(loadPage).not.toHaveBeenCalled()
    }
  })
})

describe('ordinary Battle prewarm', () => {
  it.each(['knight', 'ranger'] as const)('does not request an unauthored east run from a registered %s idle', hero => {
    const loadManifest = vi.fn(async (_url: string) => manifest(hero))
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage() },
      { idle: [{ heroId: hero, direction: 0 }], run: [{ heroId: hero, direction: 2 }] })
    const { ctx } = createFakeCtx()
    expect(review.draw(ctx, hero, { ...idle, direction: 0, pose: 'run' }, 0, 0)).toBe(false)
    expect(loadManifest.mock.calls.map(([url]) => url)).not.toContain(
      `/docs/art-review/es4-hero-canvas/${hero}/run-e/manifest.json`,
    )
  })

  it('warms clips of only the selected hero and never paints another facing', async () => {
    const loadManifest = vi.fn(async (_url: string) => manifest('ranger'))
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage() })
    const { ctx, drawn } = createFakeCtx()
    review.warm('ranger')
    review.warm('ranger')
    await settle()
    expect(loadManifest.mock.calls.map(([url]) => url)).toEqual([
      base('ranger') + 'manifest.json',
      '/docs/art-review/es4-hero-canvas/ranger/hurt-s/manifest.json',
    ])
    expect(review.draw(ctx, 'ranger', { ...idle, direction: 0 }, 0, 0)).toBe(false)
    expect(drawn).toHaveLength(0)
    expect(review.draw(ctx, 'ranger', idle, 0, 0)).toBe(true)
    expect(drawn).toHaveLength(1)
  })
  it('preloads one capped Knight reaction without evicting ordinary idle, and aborts both on clear', async () => {
    const clips = new Map<string, AbortSignal>()
    const hurtManifest = { ...manifest('knight'), pose: 'hurt',
      pages: [{ file: 'page-0.webp', width: 1000, height: 1000 }],
      frames: manifest('knight').frames.slice(0, 4),
    }
    const loadManifest = vi.fn(async (url: string, signal: AbortSignal) => {
      clips.set(url, signal)
      return url.includes('/hurt-s/') ? hurtManifest : manifest('knight')
    })
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage() })
    const { ctx } = createFakeCtx()
    const paint = vi.spyOn(ctx, 'drawImage')
    const hurt: HeroAnimation = { ...idle, pose: 'hurt' }
    review.warm('knight')
    review.warm('knight')
    await settle()
    expect(loadManifest).toHaveBeenCalledTimes(2)
    expect(review.draw(ctx, 'knight', hurt, 0, 0)).toBe(false)
    expect(review.draw(ctx, 'knight', hurt, 0, 0, false, 2, 1)).toBe(false)
    // Every real octant is authored for Knight; an invalid direction cannot evict South.
    expect(review.draw(ctx, 'knight', { ...hurt, direction: 8 }, 0, 0, false, 2, .5)).toBe(false)
    expect(review.draw(ctx, 'knight', idle, 0, 0)).toBe(true)
    for (const [index, phase] of [0, .25, .5, .75].entries()) {
      expect(review.draw(ctx, 'knight', hurt, 0, 0, false, 2, phase)).toBe(true)
      expect(paint.mock.lastCall?.slice(1, 5)).toEqual(hurtManifest.frames[index]?.rect)
    }
    expect(review.draw(ctx, 'knight', idle, 0, 0)).toBe(true)
    expect(loadManifest).toHaveBeenCalledTimes(2)
    review.clear()
    expect([...clips.values()].map(signal => signal.aborted)).toEqual([true, true])
  })

})

describe('exact Crimson Paladin South run', () => {
  it('samples all ten full crops, keeps the airborne ground plane, and switches bounded sets', async () => {
    const pose: HeroAnimation = { ...idle, pose: 'run', count: 10 }
    const signals: AbortSignal[] = []
    const loadManifest = vi.fn(async (url: string, signal: AbortSignal) => {
      signals.push(signal)
      if (!url.includes('/run-s/')) return manifest('crimson-paladin')
      return {
        ...manifest('crimson-paladin'), pose: 'run',
        pages: ['page-0.webp', 'page-1.webp', 'page-2.webp'].map(file => ({ file, width: 1000, height: 1000 })),
        frames: Array.from({ length: 10 }, (_, i) => ({
          page: Math.floor(i / 4), rect: [(i % 2) * 500, (Math.floor(i / 2) % 2) * 500, 500, 500],
          anchor: [250, i === 9 ? 515 : 490],
        })),
      }
    })
    const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage() })
    const { ctx, drawn } = createFakeCtx()
    const paint = vi.spyOn(ctx, 'drawImage')
    expect(review.draw(ctx, 'shadowblade', { ...pose, direction: 1 }, 0, 0)).toBe(false)
    expect(loadManifest.mock.calls.some(([url]) => url.includes('/shadowblade/run-s/'))).toBe(false)
    expect(review.draw(ctx, 'shadowblade', pose, 0, 0)).toBe(false)
    const shadowLoad = loadManifest.mock.calls.findIndex(([url]) => url.includes('/shadowblade/run-s/'))
    expect(shadowLoad).toBeGreaterThanOrEqual(0)
    expect(review.draw(ctx, 'crimson-paladin', pose, 0, 0)).toBe(false)
    expect(signals[shadowLoad]?.aborted).toBe(true)
    await settle()
    for (let index = 0; index < 10; index++)
      expect(review.draw(ctx, 'crimson-paladin', { ...pose, frame: index }, 0, 0)).toBe(true)
    expect(drawn).toHaveLength(10)
    expect(paint.mock.lastCall?.slice(1)).toEqual([500, 0, 500, 500, -62.5, -124.75, 125, 125])
    const runLoad = loadManifest.mock.calls.findIndex(([url]) => url.includes('/crimson-paladin/run-s/'))
    expect(runLoad).toBeGreaterThanOrEqual(0)
    expect(review.draw(ctx, 'crimson-paladin', idle, 0, 0)).toBe(false)
    expect(signals[runLoad]?.aborted).toBe(true)
    await settle()
    expect(review.draw(ctx, 'crimson-paladin', idle, 0, 0)).toBe(true)
  })
})

describe('exact East Q body', () => {
  it.each(['crimson-paladin', 'wizard'] as const)('%s never switches mid-cast and uses the real Q clock', async hero => {
    const pending = deferred<HTMLImageElement>()
    const frames = Array.from({ length: 12 }, (_, index) => ({
      page: 0, rect: [index % 4 * 250, Math.floor(index / 4) * 333, 250, 333], anchor: [125, 330],
    }))
    const authored = { ...manifest(hero), pose: 'q', direction: 0,
      pages: [{ file: 'page-0.webp', width: 1000, height: 1000 }], frames }
    const review = createHeroCanvasReview({
      loadManifest: async url => url.includes('/q-e/') ? authored : null,
      loadPage: () => pending.promise,
    }, { q: [{ heroId: hero, direction: 0 }] })
    const special: HeroAnimation = { ...idle, pose: 'cast', special: true, direction: 0 }
    const { ctx } = createFakeCtx()
    const paint = vi.spyOn(ctx, 'drawImage')
    review.warm(hero)
    await settle()
    expect(review.isQReady?.(hero, 0)).toBe(false)
    expect(review.draw(ctx, hero, special, 0, 0)).toBe(false)
    pending.resolve(fakeImage())
    await settle()
    expect(review.isQReady?.(hero, 0)).toBe(true)
    expect(review.isQReady?.(hero, 1)).toBe(false)
    expect(review.draw(ctx, hero, { ...special, phase: .3 }, 0, 0)).toBe(false)
    expect(review.draw(ctx, hero, { ...special, special: false }, 0, 0)).toBe(false)
    expect(review.draw(ctx, hero, { ...special, direction: 1 }, 0, 0)).toBe(false)
    for (const [index, frame] of frames.entries()) {
      // Legacy cast samples fewer visual indices; the actual phase is authoritative.
      expect(review.draw(ctx, hero, { ...special, phase: (index + .25) / 12 }, 0, 0)).toBe(true)
      expect(paint.mock.lastCall?.slice(1, 5)).toEqual(frame.rect)
    }
    if (hero === 'wizard') {
      review.clear()
      paint.mockClear()
      expect(review.draw(ctx, hero, { ...special, special: false }, 0, 0)).toBe(false)
      await settle()
      expect(review.isQReady?.(hero, 0)).toBe(true)
      expect(paint).not.toHaveBeenCalled()
    }
  })
})

it.each(['hurt', 'dash'] as const)('does not paint Southeast Summoner %s without the ordinary familiar', async pose => {
  const loadPage = vi.fn(async () => fakeImage())
  const baseClip = manifest('spirit-summoner')
  const count = pose === 'dash' ? 6 : 4
  const clip = { ...baseClip, pose, direction: 1,
    pages: baseClip.pages.slice(0, Math.ceil(count / 4)), frames: baseClip.frames.slice(0, count),
  }
  const loadManifest = vi.fn(async () => clip)
  const review = createHeroCanvasReview({ loadManifest, loadPage })
  const { ctx } = createFakeCtx()
  const anim: HeroAnimation = { ...idle, direction: 1, pose, count }
  const dashHeading = pose === 'dash' ? 1 : undefined
  expect(review.draw(ctx, 'spirit-summoner', anim, 0, 0, false, 1, 0, dashHeading)).toBe(false)
  await settle()
  expect(loadManifest).toHaveBeenCalledExactlyOnceWith(`/docs/art-review/es4-hero-canvas/spirit-summoner/${pose}-se/manifest.json`,
    expect.any(AbortSignal))
  expect(loadPage).not.toHaveBeenCalled()
  expect(review.draw(ctx, 'spirit-summoner', { ...anim, phase: .5 }, 0, 0, false, 1, .5, dashHeading)).toBe(false)
})

it('replaces the one prewarmed hurt lane when Paladin changes to another authored facing', async () => {
  const requests = new Map<string, AbortSignal>()
  const hero = 'crimson-paladin'
  const loadedEastSouth = manifest(hero)
  const review = createHeroCanvasReview({
    loadManifest: async (url, signal) => {
      requests.set(url, signal)
      const southeast = url.endsWith('/hurt-se/manifest.json')
      if (!southeast && !url.endsWith('/hurt-s/manifest.json')) return null
      return { ...loadedEastSouth, pose: 'hurt', direction: southeast ? 1 : 2,
        pages: [loadedEastSouth.pages[0]], frames: loadedEastSouth.frames.slice(0, 4) }
    },
    loadPage: async () => fakeImage(),
  })
  const { ctx, drawn } = createFakeCtx()
  const hurt: HeroAnimation = { ...idle, pose: 'hurt' }
  review.warm(hero)
  await settle()
  const se = [...requests].find(([url]) => url.includes('/hurt-se/'))?.[1]
  expect(se?.aborted).toBe(false)
  review.primeHurt?.(hero, 2)
  await settle()
  expect(se?.aborted).toBe(true)
  const south = [...requests].find(([url]) => url.includes('/hurt-s/'))?.[1]
  expect(review.draw(ctx, hero, { ...idle, direction: 1, pose: 'attack' }, 0, 0)).toBe(false)
  expect(south?.aborted).toBe(false)
  expect(review.draw(ctx, hero, hurt, 0, 0, false, 2, 0)).toBe(true)
  expect(review.draw(ctx, hero, hurt, 0, 0, false, 2, .4)).toBe(true)
  const diagonal = { ...hurt, direction: 1 }
  expect(review.draw(ctx, hero, diagonal, 0, 0, false, 1, .4)).toBe(false)
  expect(south?.aborted).toBe(true)
  expect(drawn).toHaveLength(2)
  await settle()
  expect(review.draw(ctx, hero, diagonal, 0, 0, false, 1, .5)).toBe(false)
  expect(review.draw(ctx, hero, diagonal, 0, 0, false, 1, 0)).toBe(true)
  expect(drawn).toHaveLength(3)
})

it('keeps a cold dash on the original body, and does not switch directions during a live dash', async () => {
  const pending = deferred<HTMLImageElement>()
  const frames = Array.from({ length: 6 }, (_, i) => ({
    page: 0, rect: [i % 3 * 300, Math.floor(i / 3) * 333, 300, 333], anchor: [150, 330],
  }))
  const review = createHeroCanvasReview({
    loadManifest: async url => url.includes('/dash-s/') ? {
      ...manifest('knight'), pose: 'dash', frames,
      pages: [{ file: 'page-0.webp', width: 1000, height: 1000 }],
    } : null,
    loadPage: () => pending.promise,
  })
  const { ctx, drawn } = createFakeCtx()
  const dash: HeroAnimation = { ...idle, pose: 'dash', count: 6, direction: 0 }
  review.warm('knight')
  review.primeDash?.('knight', 2)
  await settle()
  expect(review.draw(ctx, 'knight', dash, 0, 0, false, 0, undefined, 2)).toBe(false)
  pending.resolve(fakeImage())
  await settle()
  expect(review.draw(ctx, 'knight', { ...dash, frame: 3, phase: .5 }, 0, 0, false, 0, undefined, 2)).toBe(false)
  expect(review.draw(ctx, 'knight', { ...idle, direction: 0 }, 0, 0)).toBe(false)
  expect(review.draw(ctx, 'knight', dash, 0, 0, false, 0, undefined, 2)).toBe(true)
  expect(review.draw(ctx, 'knight', { ...dash, frame: 1, phase: .2 }, 0, 0, false, 0, undefined, 1)).toBe(false)
  expect(review.draw(ctx, 'knight', { ...dash, frame: 2, phase: .4 }, 0, 0, false, 0, undefined, 2)).toBe(false)
  expect(drawn).toHaveLength(1)
})

it('replaces the selected Knight dash heading without holding two directional sets', async () => {
  const load = new Map<string, AbortSignal>()
  const frames = Array.from({ length: 6 }, (_, i) => ({
    page: 0, rect: [i % 3 * 333, Math.floor(i / 3) * 500, 333, 500], anchor: [166, 490],
  }))
  const review = createHeroCanvasReview({
    loadManifest: async (url, signal) => {
      load.set(url, signal)
      if (!url.includes('/dash-')) return null
      return { ...manifest('knight'), pose: 'dash', direction: url.includes('/dash-se/') ? 1 : 2,
        pages: [{ file: 'page-0.webp', width: 1000, height: 1000 }], frames }
    },
    loadPage: async () => fakeImage(),
  })
  const { ctx, drawn } = createFakeCtx()
  review.warm('knight')
  review.primeDash?.('knight', 2)
  await settle()
  const south = [...load].find(([url]) => url.includes('/dash-s/'))?.[1]
  expect(south?.aborted).toBe(false)
  review.primeDash?.('knight', 1)
  await settle()
  expect(south?.aborted).toBe(true)
  const diagonal = [...load].find(([url]) => url.includes('/dash-se/'))?.[1]
  expect(diagonal?.aborted).toBe(false)
  const dash: HeroAnimation = { ...idle, pose: 'dash', count: 6, direction: 0 }
  expect(review.draw(ctx, 'knight', dash, 0, 0, false, 0, undefined, 1)).toBe(true)
  expect(review.draw(ctx, 'knight', { ...dash, frame: 1, phase: .2 }, 0, 0, false, 0, undefined, 2)).toBe(false)
  await settle()
  expect(diagonal?.aborted).toBe(true)
  expect(review.draw(ctx, 'knight', { ...dash, frame: 2, phase: .4 }, 0, 0, false, 0, undefined, 2)).toBe(false)
  expect(drawn).toHaveLength(1)
})

describe('continuous horizontal run', () => {
  it('preserves the exact full-body E and W streams when reversing or briefly planting', async () => {
    const loadManifest = vi.fn(async (url: string,_signal: AbortSignal) => {
      const direction = url.includes('/run-w/') ? 4 : 0
      if (url.includes('/idle-s/')) return manifest('ranger')
      return {
        ...manifest('ranger'), pose:'run', direction,
        pages: ['page-1.webp','page-2.webp','page-3.webp'].map(file=>({file,width:512,height:512})),
        frames: Array.from({length:10},(_,i)=>({
          page:Math.floor(i/4),rect:[(i%2)*250,(Math.floor(i/2)%2)*250,250,250],anchor:[125,240],
        })),
      }
    })
    const review = createHeroCanvasReview({loadManifest,loadPage:async()=>fakeImage(512,512)}, {
      run: [{heroId:'ranger',direction:0},{heroId:'ranger',direction:4}],
      idle: [],
    })
    const {ctx}=createFakeCtx()
    const run = {...idle, pose:'run' as const, count:10, frame:4, phase:.4}
    expect(review.draw(ctx,'ranger',{...run,direction:0},0,0)).toBe(false)
    await settle()
    expect(review.draw(ctx,'ranger',{...run,direction:0},0,0)).toBe(true)
    await settle()
    expect(review.draw(ctx,'ranger',{...run,direction:4},0,0)).toBe(true)
    expect(review.lastPaintedDirection).toBe(4)
    review.draw(ctx,'ranger',idle,0,0)
    expect(review.draw(ctx,'ranger',{...run,direction:0},0,0)).toBe(true)
    expect(review.draw(ctx,'ranger',{...run,direction:4},0,0)).toBe(true)
    expect(loadManifest.mock.calls.filter(([url])=>url.includes('/run-e/'))).toHaveLength(1)
    expect(loadManifest.mock.calls.filter(([url])=>url.includes('/run-w/'))).toHaveLength(1)
    review.clear()
    expect(loadManifest.mock.calls.every(([,signal])=>signal.aborted)).toBe(true)
  })
})

it('never discards a ready lateral stride to decode an optional idle', async () => {
  const loadManifest = vi.fn(async (url: string, _signal: AbortSignal) => {
    const run = url.includes('/run-')
    return {
      ...manifest('ranger'), pose: run ? 'run' : 'idle', direction: url.includes('-w/') ? 4 : run ? 0 : 2,
      pages: [0,1].map(i=>({file:`page-${i}.webp`,width:1200,height:1200})),
      frames: Array.from({length:run?10:8},(_,i)=>({page:i%2,rect:[100*i,0,100,100],anchor:[49,99]})),
    }
  })
  const loadPage = vi.fn(async (_url: string)=>fakeImage(1200,1200))
  const review = createHeroCanvasReview({loadManifest,loadPage}, {
    idle:[{heroId:'ranger',direction:2}],
    run:[{heroId:'ranger',direction:0},{heroId:'ranger',direction:4}],
    q:[],hurt:[],dash:[],
  })
  const {ctx}=createFakeCtx()
  const run={...idle,pose:'run' as const,direction:0,count:10}
  review.draw(ctx,'ranger',run,0,0)
  await settle()
  expect(review.draw(ctx,'ranger',{...run,direction:4},0,0)).toBe(true)
  review.primeIdle?.('ranger',2)
  await settle()
  expect(review.draw(ctx,'ranger',run,0,0)).toBe(true)
  expect(loadPage.mock.calls.filter(([url])=>url.includes('/idle-s/'))).toHaveLength(0)
})

it('keeps the decoded recoil for the last real travel when a stopped Ranger still has a different aim', async () => {
  const hero = 'ranger'
  const signals = new Map<number, AbortSignal>()
  const base = manifest(hero)
  const loadManifest = vi.fn(async (url: string, signal: AbortSignal) => {
    if (url.includes('/idle-s/')) return base
    const direction = url.includes('/hurt-w/') ? 4 : url.includes('/hurt-s/') ? 2 : undefined
    if (direction === undefined) return null
    signals.set(direction, signal)
    return { ...base, pose: 'hurt', direction, pages: [base.pages[0]], frames: base.frames.slice(0, 4) }
  })
  const review = createHeroCanvasReview({ loadManifest, loadPage: async () => fakeImage() },
    { idle: [{ heroId: hero, direction: 2 }], q: [], hurt: [{ heroId: hero, direction: 2 }, { heroId: hero, direction: 4 }] })
  const { ctx, drawn } = createFakeCtx()
  review.warm(hero)
  review.primeHurt?.(hero, 4)
  await settle()
  const west = signals.get(4)
  expect(west?.aborted).toBe(false)
  // The player stopped after moving west. The last attack was still aimed south.
  expect(review.draw(ctx, hero, { ...idle, direction: 2 }, 0, 0, false, 4)).toBe(false)
  expect(west?.aborted).toBe(false)
  const impact: HeroAnimation = { ...idle, direction: 4, pose: 'hurt', count: 4 }
  expect(review.draw(ctx, hero, impact, 0, 0, false, 4, 0)).toBe(true)
  for (const phase of [.27, .52, .76])
    expect(review.draw(ctx, hero, impact, 0, 0, false, 4, phase)).toBe(true)
  expect(drawn).toHaveLength(4)
})
