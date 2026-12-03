import { expect, it } from 'vitest'
import { createHero } from './state'
import { heroRigShotOffset, noteBasicRigRelease } from './hero-rig-release'
import type { Shot } from './types'

it('joins only the new actual shot to a visual socket and reaches the real path in 72ms', () => {
  const h = createHero('ranger')
  h.x = 10; h.y = 20
  const shot: Shot = { x:42, y:-42, vx:540, vy:0, life:1.2, d:22, r:5, kind:'arrow' }
  const raw = { ...shot }
  expect(heroRigShotOffset(shot, h, 1, [-35,-61])).toEqual({ x:0, y:0 })
  noteBasicRigRelease(shot, h, 1)
  expect(heroRigShotOffset(shot, h, 1, [-35,-61])).toEqual({ x:-67, y:1 })
  expect(heroRigShotOffset(shot, h, 1.036, [-20,-20]).x).toBeCloseTo(-33.5)
  expect(heroRigShotOffset(shot, h, 1.073, [-20,-20])).toEqual({ x:0, y:0 })
  expect(heroRigShotOffset(shot, createHero('ranger'), 1.01, [-35,-61])).toEqual({ x:0, y:0 })
  expect(shot).toEqual(raw)
})
