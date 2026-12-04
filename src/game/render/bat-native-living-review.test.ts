import { afterEach, describe, expect, it, vi } from 'vitest'
import { createState } from '../state'
import type { Mob } from '../types'
import { drawCharacter } from './characters'
import { createEnemyRigReview } from './enemy-skeleton-review'
import { createFakeCtx, fakeArtwork } from './fakes'
import * as native from './bat-native-living-review'

afterEach(() => vi.restoreAllMocks())
const image = (w = native.BAT_WIDTH, h = native.BAT_HEIGHT) => ({ naturalWidth: w, naturalHeight: h, complete: true } as HTMLImageElement)
describe('native Bat in real Battle drawCharacter', () => {
  function paint({ ready = true, hp = 5, reduced = false, withRig = true, refuse = false, kind = 'bat' }:
    { ready?: boolean; hp?: number; reduced?: boolean; withRig?: boolean; refuse?: boolean; kind?: 'bat' | 'goblin' } = {}) {
    const candidate = image(), get = vi.spyOn(native, 'batLivingReviewImage').mockReturnValue(ready ? candidate : undefined)
    const rig = createEnemyRigReview(), draw = vi.spyOn(rig, 'draw')
    if (refuse) draw.mockReturnValue(false)
    const art = fakeArtwork(true), old = art[kind]
    Object.defineProperty(old, 'naturalHeight', { value: 280 })
    const mob: Mob = { type: kind, x: 100, y: 200, hp, max: 5, r: 20, speed: 1, dmg: 1, phase: 0,
      hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0, deathVisual: hp <= 0 ? .15 : undefined }
    const s = createState(); s.W = 800; s.H = 600
    const { ctx, drawn } = createFakeCtx(); Object.assign(ctx, { transform: vi.fn() })
    drawCharacter(ctx, s, art, {}, mob, 0, 0, reduced, undefined, undefined, undefined, undefined,
      undefined, false, false, undefined, undefined, undefined, withRig ? rig : undefined)
    return { draw, drawn, candidate, old, get }
  }
  it('uses one native body and keeps the hovering face aligned to the canonical flight pivot', () => {
    const { draw, drawn, candidate } = paint()
    const args = draw.mock.calls[0]!
    expect(drawn.length).toBeGreaterThan(0); expect(drawn.every(i => i === candidate)).toBe(true)
    expect(args.slice(4, 8)).toEqual([0, 0, native.BAT_WIDTH, native.BAT_HEIGHT])
    const [dx, dy, w, h] = args.slice(8) as number[]
    expect(dx! + w! * native.BAT_EYE_U).toBeCloseTo(-114 / 2 + 114 * 210 / 340, 8)
    expect(dy! + h! * native.BAT_EYE_V).toBeCloseTo(-92 + 4 + 92 * 178 / 280, 8)
  })
  it.each([{ ready: false }, { reduced: true }, { withRig: false }, { hp: 0 }, { kind: 'goblin' as const }, { refuse: true }])(
    'uses only the original body on fallback %j', options => {
      const { drawn, old, get } = paint(options)
      expect(drawn.length).toBeGreaterThan(0); expect(drawn.every(i => i === old)).toBe(true)
      if ('reduced' in options || 'withRig' in options || 'hp' in options || 'kind' in options) expect(get).not.toHaveBeenCalled()
    })
})
describe('native Bat loading', () => {
  it.each(['ok', 'wrong-size', 'decode-failure'])('accepts only the exact decoded source once: %s', async mode => {
    const source = image(native.BAT_WIDTH, mode === 'wrong-size' ? 1200 : native.BAT_HEIGHT)
    const load = vi.fn(async () => { if (mode === 'decode-failure') throw Error('broken'); return source })
    const read = native.createBatLivingReviewImage(load)
    expect(read()).toBeUndefined(); expect(read()).toBeUndefined()
    // The Catalog may request the identical decoded image while Battle is waiting.
    const catalog = read.resolve(); expect(read.resolve()).toBe(catalog)
    expect(await catalog).toBe(mode === 'ok' ? source : undefined)
    expect(read()).toBe(mode === 'ok' ? source : undefined)
    expect(load).toHaveBeenCalledTimes(1)
  })
})
