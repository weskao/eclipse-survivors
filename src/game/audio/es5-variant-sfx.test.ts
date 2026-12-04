import { describe, expect, it } from 'vitest'
import { variantCueIndex, variantTones } from './es5-variant-sfx'
const ids = ["phantom-hunter","abyss-priest","night-sniper","corruption-apostle","spellguard","void-walker","molten-bomber","frost-weaver","ragebreaker","astral-artillery"]
describe('original ES5 variant audio', () => {
  it('provides 30 distinguishable bounded phrases and no unknown cue', () => {
    const phrases=ids.flatMap(id=>(['warning','release','death'] as const).map(stage=>variantTones(stage,variantCueIndex(id))))
    expect(new Set(phrases.map(p=>JSON.stringify(p))).size).toBe(30)
    for(const phrase of phrases) {
      expect(phrase).toHaveLength(3)
      for(const [pitch,delay,duration,gain] of phrase) {
        expect([pitch,delay,duration,gain].every(Number.isFinite)).toBe(true)
        expect(delay+duration).toBeLessThanOrEqual(.4)
        expect(gain).toBeLessThanOrEqual(.06)
      }
    }
    expect(variantTones('warning',variantCueIndex('unknown'))).toEqual([])
    expect(variantTones('release',-1)).toEqual([])
    expect(variantTones('death',-1)).toEqual([])
  })
})
