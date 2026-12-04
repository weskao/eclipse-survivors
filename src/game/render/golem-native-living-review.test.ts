import { afterEach, describe, expect, it, vi } from 'vitest'
import { createState } from '../state'
import type { Mob } from '../types'
import { drawCharacter } from './characters'
import { createEnemyRigReview } from './enemy-skeleton-review'
import { createFakeCtx, fakeArtwork } from './fakes'
import * as native from './golem-native-living-review'

afterEach(() => vi.restoreAllMocks())
const image = (w = 1278, h = 1230) => ({ naturalWidth: w, naturalHeight: h, complete: true } as HTMLImageElement)
describe('native Golem in real Battle drawCharacter', () => {
  function paint({ ready = true, hp = 5, reduced = false, withRig = true, refuse = false, kind = 'golem' }:
    { ready?: boolean; hp?: number; reduced?: boolean; withRig?: boolean; refuse?: boolean; kind?: 'golem' | 'goblin' } = {}) {
    const candidate = image(), get = vi.spyOn(native, 'golemLivingReviewImage').mockReturnValue(ready ? candidate : undefined)
    const rig = createEnemyRigReview(), draw = vi.spyOn(rig, 'draw')
    if (refuse) draw.mockReturnValue(false)
    const art = fakeArtwork(true), old = art[kind]
    Object.defineProperty(old, 'naturalHeight', { value: 315 })
    const mob: Mob = { type: kind, x: 100, y: 200, hp, max: 5, r: 20, speed: 1, dmg: 1, phase: 0,
      hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0, deathVisual: hp <= 0 ? .15 : undefined }
    const s = createState(); s.W = 800; s.H = 600
    const { ctx, drawn } = createFakeCtx(); Object.assign(ctx, { transform: vi.fn() })
    drawCharacter(ctx, s, art, {}, mob, 0, 0, reduced, undefined, undefined, undefined, undefined,
      undefined, false, false, undefined, undefined, undefined, withRig ? rig : undefined)
    return { draw, drawn, candidate, old, get }
  }
  it('uses one native body and maps its front foot onto the canonical ground contact', () => {
    const { draw, drawn, candidate } = paint()
    const args = draw.mock.calls[0]!
    expect(drawn.length).toBeGreaterThan(0); expect(drawn.every(i => i === candidate)).toBe(true)
    expect(args.slice(4, 8)).toEqual([0, 0, 1278, 1230])
    const [dx, dy, w, h] = args.slice(8) as number[]
    expect(dx! + w! * 455 / 1278).toBeCloseTo(-139 / 2 + 139 * 110 / 340, 8)
    expect(dy! + h! * 1214 / 1230).toBeCloseTo(-134 + 4 + 134 * 313 / 315, 8)
  })
  it.each([{ ready: false }, { reduced: true }, { withRig: false }, { hp: 0 }, { kind: 'goblin' as const }, { refuse: true }])(
    'uses only the original body on fallback %j', options => {
      const { drawn, old, get } = paint(options)
      expect(drawn.length).toBeGreaterThan(0); expect(drawn.every(i => i === old)).toBe(true)
      if ('reduced' in options || 'withRig' in options || 'hp' in options || 'kind' in options) expect(get).not.toHaveBeenCalled()
    })
})
describe('native Golem loading', () => {
  it.each(['ok', 'wrong-size', 'decode-failure'])('accepts only the exact decoded source once: %s', async mode => {
    const source = image(1278, mode === 'wrong-size' ? 1200 : 1230)
    const load = vi.fn(async () => { if (mode === 'decode-failure') throw Error('broken'); return source })
    const read = native.createGolemLivingReviewImage(load)
    expect(read()).toBeUndefined(); expect(read()).toBeUndefined()
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(read()).toBe(mode === 'ok' ? source : undefined)
    expect(load).toHaveBeenCalledTimes(1)
  })
})
