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


it('allows a projected DEV staff offset within 116px without widening arrows or physical travel', () => {
  const actor = createHero('wizard')
  actor.x = 120; actor.y = 130
  const base: Shot = { x:120, y:130, vx:0, vy:-540, life:1.2, d:22, r:5, kind:'magic' }
  const bow: Shot = { ...base, kind: 'arrow' }
  for (const shot of [base, bow]) noteBasicRigRelease(shot, actor, 2)
  const original = { ...base }
  expect(heroRigShotOffset(base, actor, 2, [0, -114])).toEqual({ x:0, y:-114 })
  expect(heroRigShotOffset(bow, actor, 2, [0, -114])).toEqual({ x:0, y:0 })
  expect(heroRigShotOffset({ ...base }, actor, 2, [0, -114])).toEqual({ x:0, y:0 })
  const broken = { ...base }
  noteBasicRigRelease(broken, actor, 2)
  expect(heroRigShotOffset(broken, actor, 2, [0, -117])).toEqual({ x:0, y:0 })
  expect(heroRigShotOffset(base, actor, 2.073, [0, -114])).toEqual({ x:0, y:0 })
  expect(base).toEqual(original)
})
