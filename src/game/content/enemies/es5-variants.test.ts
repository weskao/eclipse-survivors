import { describe, expect, it } from 'vitest'
import { resolveVariant } from './runtime'
const identities = [["shadow-assassin","phantom-hunter"],["necromancer","abyss-priest"],["dark-archer","night-sniper"],["plague-carrier","corruption-apostle"],["shield-guardian","spellguard"],["phantom","void-walker"],["fire-imp","molten-bomber"],["frost-wraith","frost-weaver"],["berserker","ragebreaker"],["crystal-sentinel","astral-artillery"]] as const
describe('ES5 E01–E10 candidate selection', () => {
  it.each(identities)('resolves %s only at a nonzero explicit share', (base, variant) => {
    expect(resolveVariant(base,42,0)).toBeUndefined()
    expect(resolveVariant(base,42,1)).toBe(variant)
    const first=Array.from({length:1000},(_,seed)=>resolveVariant(base,seed,.25))
    expect(first).toEqual(Array.from({length:1000},(_,seed)=>resolveVariant(base,seed,.25)))
    expect(first.filter(x=>x===variant).length).toBeGreaterThan(180)
    expect(first.filter(x=>x===variant).length).toBeLessThan(320)
    expect(resolveVariant(base,NaN,1)).toBeUndefined()
    expect(resolveVariant(base,42,1.1)).toBeUndefined()
  })
})
