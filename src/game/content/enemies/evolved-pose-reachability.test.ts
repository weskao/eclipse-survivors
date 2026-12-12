import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../config'
import {
  FACTION_VARIANT_RULES, createFactionRuntime, damageFactionEnemy, factionPoseFrame, isIronwallActive,
  spawnFactionEnemy, tickFactionEnemies, type FactionEnemy, type FactionVariant,
} from './runtime'

const variants = Object.keys(FACTION_VARIANT_RULES) as FactionVariant[]

describe('ES5 special artwork is reachable from real attack dispatch', () => {
  it.each(variants)('%s reaches its attack, special and recovery cells without entering phase', variant => {
    const runtime = createFactionRuntime()
    const enemy = spawnFactionEnemy(runtime, FACTION_VARIANT_RULES[variant].base, 100, 0, { variant })!
    if (variant === 'ragebreaker') damageFactionEnemy(runtime, enemy, enemy.max * .55, -100, 0)
    let releases = 0
    const arena = { runtime, hero: { x: 0, y: 0 }, width: 960, height: 640,
      onHeroDamage: () => true, onAttackRelease: () => { releases++ } }
    const cells = new Set<number>()
    for (let i = 0; i < 600; i++) {
      tickFactionEnemies(arena, 1 / 60)
      const before = JSON.stringify(runtime)
      const frame = factionPoseFrame(enemy, i / 60)
      expect(JSON.stringify(runtime)).toBe(before) // Selection cannot mutate gameplay.
      expect(enemy.state).not.toBe('phase')
      cells.add(frame)
      if (frame === 5) {
        if (variant === 'spellguard') expect(isIronwallActive(enemy)).toBe(true)
        if (variant === 'ragebreaker') { expect(enemy.rageArmed).toBe(true); expect(enemy.hp).toBeLessThanOrEqual(enemy.max * .5) }
        expect(releases).toBeGreaterThan(0)
        expect(['attack', 'recover']).toContain(enemy.state)
        expect(factionPoseFrame(enemy, i / 60, false)).not.toBe(5)
      }
    }
    expect(releases).toBeGreaterThan(0)
    expect([...cells]).toEqual(expect.arrayContaining([2, 3, 4, 5]))
  })

  it('does not consume warning cells or change original forms', () => {
    for (const variant of variants) {
      const runtime = createFactionRuntime()
      const enemy = spawnFactionEnemy(runtime, FACTION_VARIANT_RULES[variant].base, 100, 0, { variant })!
      const warning: FactionEnemy = { ...enemy, state: 'windup', releaseFx: .12 }
      expect(factionPoseFrame(warning, 0)).toBe(2)
      const base: FactionEnemy = { ...enemy, variant: undefined, state: 'recover', releaseFx: .12 }
      expect(factionPoseFrame(base, 0)).toBe(4)
      expect(factionPoseFrame({ ...base, state: 'phase' }, 0)).toBe(5)
    }
  })

  it('keeps the initial impact visible, then settles after the existing release/dash windows', () => {
    const runtime = createFactionRuntime()
    const enemy = spawnFactionEnemy(runtime, 'fire-imp', 100, 0, { variant: 'molten-bomber' })!
    expect(factionPoseFrame({ ...enemy, state: 'recover', releaseFx: .32 }, 0)).toBe(3)
    expect(factionPoseFrame({ ...enemy, state: 'recover', releaseFx: .16 }, 0)).toBe(5)
    expect(factionPoseFrame({ ...enemy, state: 'recover', releaseFx: 0 }, 0)).toBe(4)
    const hunter = spawnFactionEnemy(runtime, 'shadow-assassin', 100, 0, { variant: 'phantom-hunter' })!
    const duration = BALANCE.enemies.phantomHunterCandidate.dashSeconds
    expect(factionPoseFrame({ ...hunter, state: 'attack', timer: duration }, 0)).toBe(3)
    expect(factionPoseFrame({ ...hunter, state: 'attack', timer: duration / 2 }, 0)).toBe(5)
    expect(factionPoseFrame({ ...hunter, state: 'attack', timer: duration / 2 }, 0, false)).toBe(3)
  })
})


it('never paints a false armor or rage buff during ordinary recovery', () => {
  const runtime = createFactionRuntime()
  const guard = spawnFactionEnemy(runtime, 'shield-guardian', 100, 0, { variant: 'spellguard' })!
  expect(factionPoseFrame({ ...guard, state: 'recover', releaseFx: .12, ironwallPhase: 0 }, 0)).toBe(4)
  expect(factionPoseFrame({ ...guard, state: 'recover', releaseFx: .12, ironwallPhase: 5 }, 0)).toBe(5)
  const rage = spawnFactionEnemy(runtime, 'berserker', 100, 0, { variant: 'ragebreaker' })!
  expect(factionPoseFrame({ ...rage, state: 'recover', releaseFx: .12, hp: rage.max * .4 }, 0)).toBe(4)
  expect(factionPoseFrame({ ...rage, state: 'recover', releaseFx: .12, hp: rage.max * .4, rageArmed: true }, 0)).toBe(5)
})
