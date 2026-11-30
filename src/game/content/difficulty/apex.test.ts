import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../config'
import { createApexSnapshot } from './apex'
import { createMetaState } from '../meta/state'

const empty = () => ({ ranks: {}, universal: [], signature: null, resonance: null })
describe('Apex isolated standardized loadout', () => {
  it('accepts unused points and only configured budgets and heroes', () => {
    for (const budget of BALANCE.modes.apex.budgets) expect(createApexSnapshot('ranger',budget,empty())?.spent).toBe(0)
    expect(createApexSnapshot('ranger',16,empty())).toBeNull()
    expect(createApexSnapshot('unknown',15,empty())).toBeNull()
  })
  it('rejects invalid ranks and enforces budget, core and Hall prerequisites', () => {
    const invalid: Record<string,number>[] = [{power:-1},{power:1.5},{unknown:1},{power:6},{power:5,vitality:5,insight:5,scavenging:1},{insight:1},{'offense-edge':1},{'knight-discipline':1},{'ranger-mark':1}]
    for (const ranks of invalid) expect(createApexSnapshot('ranger',15,{...empty(),ranks})).toBeNull()
    expect(createApexSnapshot('ranger',15,{...empty(),ranks:{power:1,'offense-edge':1}})?.hall.ranks['offense-edge']).toBe(1)
    expect(createApexSnapshot('ranger',15,{...empty(),ranks:{'ranger-aim':2,'ranger-mark':1}})?.spent).toBe(3)
  })
  it('requires legal equipped signatures and rejects duplicate or unowned slots', () => {
    expect(createApexSnapshot('ranger',15,{...empty(),universal:['offense-war-master','offense-war-master']})).toBeNull()
    expect(createApexSnapshot('ranger',15,{...empty(),signature:'ranger-piercing-moon'})).toBeNull()
    const loadout={...empty(),ranks:{'ranger-aim':2,'ranger-mark':3,'ranger-piercing-moon':1},signature:'ranger-piercing-moon'}
    expect(createApexSnapshot('ranger',15,loadout)?.hall.ranks['ranger-piercing-moon']).toBe(1)
    expect(createApexSnapshot('ranger',15,{...loadout,signature:null})?.hall.ranks['ranger-piercing-moon']).toBeUndefined()
  })
  it('returns detached immutable snapshots without consuming account progression', () => {
    const account=createMetaState(), before=structuredClone(account)
    const ranks={power:2,'offense-edge':1}
    const result=createApexSnapshot('ranger',15,{...empty(),ranks})!
    ranks.power=5
    expect(result.research.power).toBe(2)
    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.isFrozen(result.research)).toBe(true)
    expect(Object.isFrozen(result.hall.ranks)).toBe(true)
    expect(account).toEqual(before)
  })
})
