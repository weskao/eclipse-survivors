import { describe, expect, it } from 'vitest'
import { HALL_GROUPS, hallTalent } from '../content/meta/hall-talents'
import { validateMetaState } from '../content/meta/state'
import type { HeroId } from '../types'
import { makeFixture, type InvestmentStage } from './fixtures'

const heroes = HALL_GROUPS.filter(group => group.kind === 'hero').map(group => group.id as HeroId)
const stages = ['fresh', 'legacy', 'early', 'mid', 'mature'] as const
const costs = [0, 4875, 470, 6005, 49755]
const activeRanks = [0, 0, 3, 40, 169]

describe('legal offline balance fixtures', () => {
  it('covers the six existing hero groups and five investments', () => {
    expect(heroes).toHaveLength(6)
    expect(stages).toHaveLength(5)
  })

  for (const hero of heroes) {
    for (const [i, stage] of stages.entries()) {
      it(`${hero}: ${stage} is legal, wallet-free and hero-specific`, () => {
        const fixture = makeFixture(hero, stage)
        expect(validateMetaState(fixture.meta)).toBe(true)
        expect(fixture.meta.cloudWallet).toBeFalsy()
        expect(fixture.meta.embers).toBe(0)
        expect(fixture.investedEmbers).toBe(costs[i])
        expect(Object.values(fixture.hall.ranks).reduce((sum, rank) => sum + rank, 0)).toBe(activeRanks[i])
        expect(Object.isFrozen(fixture.hall.ranks)).toBe(true)
        for (const id of Object.keys(fixture.hall.ranks)) {
          const group = hallTalent(id)?.group
          expect(!heroes.some(other => other !== hero && other === group)).toBe(true)
        }
        if (stage === 'fresh' || stage === 'legacy') {
          expect(fixture.meta.version).toBe(3)
          expect(fixture.meta.hall).toBeUndefined()
        }
      })
    }
  }

  it('creates independent states and rejects unknown inputs', () => {
    const a = makeFixture('knight', 'mature')
    a.meta.embers = 10
    expect(makeFixture('knight', 'mature').meta.embers).toBe(0)
    expect(() => makeFixture('unknown' as HeroId, 'fresh')).toThrow(RangeError)
    expect(() => makeFixture('knight', 'unknown' as InvestmentStage)).toThrow(RangeError)
  })
})
