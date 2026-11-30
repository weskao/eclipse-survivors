import { describe, expect, it } from 'vitest'
import { createFactionRuntime, spawnFactionEnemy } from '../enemies/runtime'
import { ENEMY_DEFINITIONS } from '../enemies/definitions'
import { resolveRunConfig } from './run-config'

describe('difficulty faction spawn authority', () => {
  it.each(['d0', 'd1', 'd2'] as const)('%s applies candidate coefficients once to normal, elite and summoned actors', difficulty => {
    const config = resolveRunConfig('quick', difficulty, true, ['d0', 'd1', 'd2'])
    const runtime = createFactionRuntime(config.unscaledModifiers)
    const base = ENEMY_DEFINITIONS.berserker
    const expected = difficulty === 'd0' ? [.85, .8, .95] : difficulty === 'd2' ? [1.15, 1.1, 1] : [1, 1, 1]
    for (const options of [{}, { affix: 'armored' as const }, { summonedBy: 7 }]) {
      const actor = spawnFactionEnemy(runtime, 'berserker', 0, 0, options)!
      expect(actor.hp).toBe(Math.round(base.hp * ('affix' in options ? 1.7 : 1) * expected[0]!))
      expect(actor.damage).toBe(Math.round(base.damage * ('affix' in options ? 1.2 : 1) * expected[1]!))
      expect(actor.speed).toBeCloseTo(base.speed * expected[2]!)
    }
  })
})
