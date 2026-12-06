import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { createHeroCanvasReview } from './es4-hero-canvas-review'
import type { HeroAnimation } from './animation'
import type { HeroId } from '../types'
import { createFakeCtx } from './fakes'

const roster = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'] as const
const runners = ['knight', 'ranger', 'wizard', 'spirit-summoner', 'crimson-paladin'] as const
const paths = [...roster.map(hero => [hero, 'idle', 8] as const),
  ...runners.map(hero => [hero, 'run', 10] as const), ['knight', 'hurt', 4] as const]

function sha(file: Buffer) {
  return createHash('sha256').update(file).digest('hex')
}

describe('authored Canvas Battle source manifests', () => {
  it.each(paths)('%s %s South loads every exact crop from the committed review pack',
    async (hero: HeroId, pose, count) => {
      const root = '/docs/art-review/es4-hero-canvas/' + hero + '/' + pose + '-s/'
      const index = JSON.parse(readFileSync('.' + root + 'manifest.json', 'utf8'))
      const review = createHeroCanvasReview({
        async loadManifest(url) {
          expect(url).toBe(root + 'manifest.json')
          return index
        },
        async loadPage(url) {
          expect(url.startsWith(root)).toBe(true)
          const name = url.slice(root.length)
          const decl = [...index.pages, ...(index.cosmetics ?? [])].find(asset => asset.file === name)
          expect(decl).toBeDefined()
          expect(sha(readFileSync('.' + url))).toBe(decl.sha256)
          return {
            complete: true, naturalWidth: decl.width, naturalHeight: decl.height, src: url,
          } as HTMLImageElement
        },
      })
      expect(index.frames).toHaveLength(count)
      expect(index.decodedRGBABytes).toBeLessThanOrEqual(12 * 1024 ** 2)
      const { ctx } = createFakeCtx()
      const paint = vi.spyOn(ctx, 'drawImage')
      const motion: HeroAnimation = { pose, direction: 2, frame: 0, count, phase: 0, reducedMotion: false }
      await vi.waitFor(() => expect(review.draw(ctx, hero, motion, 0, 0, false, 2, pose === 'hurt' ? 0 : undefined)).toBe(true))
      for (let frame = 0; frame < count; frame++) {
        paint.mockClear()
        expect(review.draw(ctx, hero, { ...motion, frame }, 0, 0, false, 2, pose === 'hurt' ? (frame + .5) / count : undefined)).toBe(true)
        const base = paint.mock.calls.filter(args => args.length === 9)
        const { page, rect, anchor } = index.frames[frame], k = index.scale
        expect(base).toHaveLength(1)
        expect(base[0]?.[0]).toMatchObject({ src: root + index.pages[page].file })
        expect(base[0]?.slice(1)).toEqual([...rect, -anchor[0] * k, 4 - anchor[1] * k, rect[2] * k, rect[3] * k])
      }
      review.clear()
    })
})
