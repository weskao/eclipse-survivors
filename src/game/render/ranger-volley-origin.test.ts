import { expect, it } from 'vitest'
import type { ContentVisualFx } from '../types'
import { heroArtPose, heroMotePose, type HeroCast, type HeroPose } from './pixi-vfx/hero-choreography'
import { recordReviewVolleyOrigin, reviewVolleyOrigin } from './ranger-volley-origin'

it('latches only the first Ranger release point and never mutates effects or follows the actor', () => {
  const effect: ContentVisualFx = { id: 'combat-vfx:hero-ranger', x: 87, y: 112, max: 1.35, life: 1.3 }
  recordReviewVolleyOrigin(effect, { x: 90, y: 100 }, [32, -55])
  expect(reviewVolleyOrigin(effect)).toBeUndefined()
  effect.life -= .025
  const snapshot = { ...effect }
  recordReviewVolleyOrigin(effect, { x: 90, y: 100 }, [32, -55])
  expect(reviewVolleyOrigin(effect)).toEqual([35, -43])
  recordReviewVolleyOrigin(effect, { x: 99, y: 99 }, [56, -38])
  expect(reviewVolleyOrigin(effect)).toEqual([35, -43])
  expect(effect).toEqual(snapshot)
  const late = { ...effect, life: .8 }
  recordReviewVolleyOrigin(late, { x: 99, y: 99 }, [56, -38])
  expect(reviewVolleyOrigin(late)).toBeUndefined()
  const other: ContentVisualFx = { ...effect, id: 'combat-vfx:hero-wizard' }
  recordReviewVolleyOrigin(other, { x: 90, y: 100 }, [32, -55])
  expect(reviewVolleyOrigin(other)).toBeUndefined()
})

it('draws first arrows from the measured bow without changing the fixed impact location', () => {
  const pose: HeroPose = {x: 0, y: 0, width: 0, height: 0, rotation: 0, alpha: 0, tint: 0, texture: 'spark', additive: true}
  const cast: HeroCast = {
    kind: 'hero-ranger', elapsed: .06, life: 1, targets: [{x: 108, y: 35}],
    reduced: false, volleyOrigin: [24, -42],
  }
  expect(heroArtPose(pose, cast, 0)).toBe(true)
  expect([pose.x, pose.y]).toEqual([24, -42])
  expect(heroMotePose(pose, cast, 0)).toBe(true)
  expect([pose.x, pose.y]).toEqual([24, -42])
  cast.elapsed = .29
  expect(heroArtPose(pose, cast, 2)).toBe(true)
  expect([pose.x, pose.y]).toEqual([108, 35])
})
