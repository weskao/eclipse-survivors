import { Texture } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import type { BossBodyMotion } from '../../content/bosses/controller'
import { createBossRig } from './boss-rig-pixi'
import { ABYSS_CLOTH_PARTS, ABYSS_RIG_PARTS, FROST_RIG_PARTS, type BossRigPart } from './boss-rig'

const motion = (pose: BossBodyMotion['pose'], progress = 0): BossBodyMotion =>
  ({ pose, progress, phase: 2, x: 0, y: 0 })

function arms(parts: readonly BossRigPart[], id: Parameters<typeof createBossRig>[0]) {
  const rig = createBossRig(id, Object.fromEntries(parts.map(key => [key, Texture.EMPTY])))
  const body = rig.root.children[0]
  const [left, right] = body.children.slice(-2)
  return { rig, body, left, right, elbow: left.children[0] }
}

describe('Abyss Phase 2 original-material shoulder seating', () => {
  it('seats the screen-left arm in the torso during casting without drifting the elbow or other arm', () => {
    const { rig, left, right, elbow } = arms([...ABYSS_RIG_PARTS, ...ABYSS_CLOTH_PARTS], 'abyss-monarch/phase-2')
    const at = (pose: BossBodyMotion['pose'], progress: number, clock: number) => {
      rig.pose(motion(pose, progress), clock, 200, 300, 280)
      return { x: left.x, y: left.y, rotation: left.rotation }
    }
    const rest = at('move', 0, 0)
    expect(rest).toEqual({ x: -.19, y: -.66, rotation: 0 })
    const windup = at('windup', 1, 1)
    expect(windup.x).toBeGreaterThan(rest.x + .07)
    expect(windup.y).toBeGreaterThan(rest.y + .015)
    expect(windup.rotation).toBeCloseTo(1.05)
    expect(at('attack', 0, 1.016)).toEqual(windup)
    const impact = at('attack', .5, 1.16)
    expect(impact.x).toBeGreaterThan(windup.x)
    expect(impact.rotation).toBeGreaterThan(windup.rotation)
    expect(at('recover', 0, 2).x).toBeCloseTo(windup.x)
    expect(at('recover', .5, 2.1).x).toBeCloseTo((windup.x + rest.x) / 2)
    expect(at('recover', 1, 2.2)).toEqual(rest)
    expect([elbow.x, elbow.y, elbow.parent]).toEqual([-.07, .17, left])
    expect([right.x, right.y]).toEqual([.19, -.66])
    expect([rig.root.x, rig.root.y]).toEqual([200, 300])
  })

  it('keeps both arms attached to the narrower fallback cloak without changing cast rotation', () => {
    const { rig, left, right, elbow } = arms(ABYSS_RIG_PARTS, 'abyss-monarch/phase-2')
    rig.pose(motion('move'), 0, 0, 0, 280)
    expect(left.x).toBeCloseTo(-.155)
    expect(right.x).toBeCloseTo(.14)
    rig.pose(motion('windup', 1), 1, 0, 0, 280)
    expect(left.x).toBeCloseTo(-.08)
    expect(right.x).toBeCloseTo(.10)
    expect([left.rotation, right.rotation]).toEqual([1.05, -1.05])
    expect([elbow.x, elbow.y]).toEqual([-.07, .17])
    rig.pose(motion('recover', 1), 2, 0, 0, 280)
    expect([left.x, right.x]).toEqual([-.155, .14])
  })

  it('leaves the Frost animation on its current shoulder seats', () => {
    const { rig, left, right } = arms(FROST_RIG_PARTS, 'frost-sovereign/phase-2')
    rig.pose(motion('attack', .5), 1, 0, 0, 280)
    expect([left.x, left.y, right.x, right.y]).toEqual([-.19, -.66, .19, -.66])
    expect(left.rotation).toBeGreaterThan(1)
  })
})
