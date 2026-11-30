import { describe, expect, it } from 'vitest'
import type { BossBodyMotion, BossSnapshot } from '../../content/bosses/controller'
import { selectBossRig, sampleBossRig } from './boss-rig'

const body = (pose: BossBodyMotion['pose'], progress = 0, phase: 1 | 2 | 3 = 2): BossBodyMotion => ({ pose, progress, phase, x: 0, y: 0 })
const snapshot = (id: BossSnapshot['id'] = 'abyss-monarch', phase: 1 | 2 | 3 = 2): BossSnapshot =>
  ({ id, phase, bodyMotion: body('idle', 0, phase), telegraphs: [], projectiles: [] })

describe('boss rig routing', () => {
  it('keeps legacy art unless the single switch, supported phase and motion are all valid', () => {
    expect(selectBossRig(false, false, snapshot())).toBeNull()
    expect(selectBossRig(true, true, snapshot())).toBeNull()
    expect(selectBossRig(true, false, snapshot())).toBe('abyss-monarch/phase-2')
    expect(selectBossRig(true, false, snapshot('frost-sovereign'))).toBe('frost-sovereign/phase-2')
    expect(selectBossRig(false, false, snapshot('frost-sovereign'))).toBeNull()
    expect(selectBossRig(true, true, snapshot('frost-sovereign'))).toBeNull()
    expect(selectBossRig(true, false, snapshot('frost-sovereign', 1))).toBeNull()
    expect(selectBossRig(true, false, snapshot('frost-sovereign', 3))).toBeNull()
    expect(selectBossRig(true, false, snapshot('infernal-titan'))).toBe('infernal-titan/phase-2')
    expect(selectBossRig(false, false, snapshot('infernal-titan'))).toBeNull()
    expect(selectBossRig(true, true, snapshot('infernal-titan'))).toBeNull()
    expect(selectBossRig(true, false, snapshot('infernal-titan', 1))).toBeNull()
    expect(selectBossRig(true, false, snapshot('infernal-titan', 3))).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot('infernal-titan'), bodyMotion: body('death') })).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot('infernal-titan'), bodyMotion: body('transform') })).toBeNull()
    expect(selectBossRig(true, false, snapshot('eclipse-seraph'))).toBeNull()
    expect(selectBossRig(true, false, snapshot('abyss-monarch', 1))).toBeNull()
    expect(selectBossRig(true, false, snapshot('abyss-monarch', 3))).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot(), bodyMotion: body('death') })).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot(), bodyMotion: body('transform') })).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot(), bodyMotion: body('move', NaN) })).toBeNull()
    expect(selectBossRig(true, false, { ...snapshot(), bodyMotion: body('idle', 0, 1) })).toBeNull()
  })

  it('joins windup, release and recovery at the same pose without changing gameplay timing', () => {
    expect(sampleBossRig(body('windup', 0), 0).cast).toBe(0)
    expect(sampleBossRig(body('windup', 1), 0).cast).toBe(1)
    expect(sampleBossRig(body('attack', 0), 0).cast).toBe(1)
    expect(sampleBossRig(body('attack', 1), 0).cast).toBeCloseTo(1)
    expect(sampleBossRig(body('recover', 0), 0).cast).toBe(1)
    expect(sampleBossRig(body('recover', 1), 0).cast).toBe(0)
  })

  it('alternates rigid leg swing only during movement', () => {
    expect(sampleBossRig(body('idle'), .5).stride).toBe(0)
    expect(sampleBossRig(body('attack'), .5).stride).toBe(0)
    expect(sampleBossRig(body('move'), Math.PI / 12).stride).toBeCloseTo(.12)
    expect(sampleBossRig(body('move'), Math.PI / 4).stride).toBeCloseTo(-.12)
  })

  it('uses actual facing for movement and a temporary recoil for hurt', () => {
    expect(sampleBossRig({ ...body('move'), facingX: -1 }, 0).lean).toBeLessThan(0)
    expect(sampleBossRig({ ...body('move'), facingX: 1 }, 0).lean).toBeGreaterThan(0)
    expect(sampleBossRig(body('hurt', .5), 0).lean).not.toBe(0)
    expect(sampleBossRig(body('hurt', 1), 0).lean).toBeCloseTo(0)
    expect(sampleBossRig(body('idle'), 0)).not.toEqual(sampleBossRig(body('idle'), 1))
  })
})
