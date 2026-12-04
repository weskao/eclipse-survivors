import { describe, expect, it, vi } from 'vitest'
import { BALANCE } from '../../config'
import { createHero, createState, resetRun } from '../../state'
import type { GameHooks } from '../../types'
import { resolveMasteryRunConfig, resolveRunConfig } from './run-config'
import { tickOathWorld, oathHazardContains } from './oath-world'

const setup = (id: 'soul-sanctum' | 'eclipse-corruption') => {
  const s = createState()
  s.mode = 'play'; s.hero = createHero('knight'); s.runMode = 'standard'
  s.difficulty = resolveMasteryRunConfig('standard', 'd3', ['d3'], [id])
  const hooks: GameHooks = { sfx: vi.fn(), message: vi.fn(), offerUpgrades: vi.fn(), end: vi.fn() }
  return { s, hooks, rule: BALANCE.difficulties.environmentOathCandidates[id] }
}

describe('isolated A07 / A10 environment oaths', () => {
  it('keeps legacy and ordinary difficulty paths free of new world state', () => {
    const { s, hooks } = setup('soul-sanctum')
    s.difficulty = resolveRunConfig('standard', 'd1', true, ['d1'])
    s.time = 100
    tickOathWorld(s, hooks, 17)
    expect(s.oathWorld).toBeUndefined()
    expect(hooks.sfx).not.toHaveBeenCalled()
  })
  it('alternates a fully warned safe pocket and a circle, with fixed geometry and exactly one damage', () => {
    const { s, hooks, rule } = setup('soul-sanctum')
    tickOathWorld(s, hooks, 17)
    s.time = rule.firstWarningAt
    tickOathWorld(s, hooks, 17)
    const ring = s.oathWorld!.hazard!
    expect(ring.innerRadius).toBe(rule.innerRadius)
    expect(oathHazardContains(ring, ring.x, ring.y, 17)).toBe(false)
    expect(oathHazardContains(ring, ring.x + (ring.radius + ring.innerRadius) / 2, ring.y, 17)).toBe(true)
    s.time = ring.releaseAt
    tickOathWorld(s, hooks, 17)
    expect(s.damageTaken).toBe(0)
    s.time = s.oathWorld!.nextAt
    tickOathWorld(s, hooks, 17)
    const circle = s.oathWorld!.hazard!
    expect(circle.innerRadius).toBe(0)
    expect(circle.releaseAt - s.time).toBeCloseTo(rule.warningSeconds)
    expect(rule.radius + 17).toBeLessThan(172 * rule.warningSeconds)
    s.time = circle.releaseAt
    tickOathWorld(s, hooks, 17)
    expect(s.damageTaken).toBeCloseTo(rule.damage * s.difficulty!.modifiers.enemyDamage)
    s.hero!.inv = 0
    tickOathWorld(s, hooks, 17)
    expect(s.damageTaken).toBeCloseTo(rule.damage * s.difficulty!.modifiers.enemyDamage)
  })
  it('uses the same corruption ring for warning and hit, rejects expired hits and never overlaps boss combat', () => {
    const { s, hooks, rule } = setup('eclipse-corruption')
    tickOathWorld(s, hooks, 17)
    s.time = rule.firstWarningAt
    tickOathWorld(s, hooks, 17)
    const h = s.oathWorld!.hazard!
    s.hero!.x = h.x + (h.innerRadius + h.radius) / 2
    s.mode = 'paused'; s.time = h.releaseAt
    tickOathWorld(s, hooks, 17)
    expect(h.released).toBe(false)
    s.mode = 'play'; s.time = h.clearAt
    tickOathWorld(s, hooks, 17)
    expect(s.damageTaken).toBe(0)
    expect(s.oathWorld!.hazard).toBeUndefined()
    s.time = s.oathWorld!.nextAt
    tickOathWorld(s, hooks, 17)
    expect(s.oathWorld!.hazard).toBeDefined()
    s.bossSpawned = true
    tickOathWorld(s, hooks, 17)
    expect(s.oathWorld!.hazard).toBeUndefined()
    s.time += 100
    tickOathWorld(s, hooks, 17)
    expect(s.oathWorld!.hazard).toBeUndefined()
  })
  it('clears the active warning on scene transition and on reset', () => {
    const { s, hooks, rule } = setup('eclipse-corruption')
    tickOathWorld(s, hooks, 17)
    s.time = rule.firstWarningAt
    tickOathWorld(s, hooks, 17)
    expect(s.oathWorld!.hazard).toBeDefined()
    s.currentScene++
    tickOathWorld(s, hooks, 17)
    expect(s.oathWorld!.hazard).toBeUndefined()
    expect(s.oathWorld!.nextAt).toBe(s.time + rule.firstWarningAt)
    resetRun(s)
    expect(s.oathWorld).toBeUndefined()
  })
  it('keeps a safe central pocket if a full-circle warning cannot be escaped at current movement speed', () => {
    const { s, hooks, rule } = setup('soul-sanctum')
    tickOathWorld(s, hooks, 17)
    s.time = rule.firstWarningAt
    tickOathWorld(s, hooks, 17)
    s.hero!.speed = 1
    s.time = s.oathWorld!.nextAt
    tickOathWorld(s, hooks, 17)
    const h = s.oathWorld!.hazard!
    expect(h.innerRadius).toBe(rule.innerRadius)
    s.time = h.releaseAt
    tickOathWorld(s, hooks, 17)
    expect(s.damageTaken).toBe(0)
  })
})
