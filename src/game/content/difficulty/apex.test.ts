import { describe, expect, it } from 'vitest'
import { BALANCE } from '../../config'
import { createApexHostChallenge, createApexSnapshot, createDailyApexChallenge, createHeroApexChallenge, createMythicApexChallenge, createFairApexChallenge } from './apex'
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

describe('UTC daily Apex challenge', () => {
  it('uses a stable dated ruleset and legal fixed loadout without account state', () => {
    const a=createDailyApexChallenge('2026-12-01','1.3.2')!
    expect(a).toEqual(createDailyApexChallenge('2026-12-01','1.3.2'))
    expect(a.seed).toBeGreaterThanOrEqual(0)
    expect(a.seed).toBeLessThanOrEqual(0xffffffff)
    expect(a.snapshot.spent).toBe(a.snapshot.budget)
    expect(a.recordKey).not.toBe(createDailyApexChallenge('2026-12-02','1.3.2')!.recordKey)
    expect(a.seed).not.toBe(createDailyApexChallenge('2026-12-02','1.3.2')!.seed)
    expect(Object.isFrozen(a)).toBe(true)
    expect(Object.isFrozen(a.snapshot)).toBe(true)
  })
  it('rejects invalid dates and accepts actual UTC leap days', () => {
    for (const date of ['2026-02-29','2026-13-01','2026-1-01','2026-12-01T00:00:00+08:00','']) expect(createDailyApexChallenge(date,'1.3.2')).toBeNull()
    expect(createDailyApexChallenge('2028-02-29','1.3.2')).not.toBeNull()
  })

  it('partitions records by build without changing the UTC seed or loadout', () => {
    const a=createDailyApexChallenge('2026-12-01','1.3.2')!
    const b=createDailyApexChallenge('2026-12-01','1.3.3')!
    expect(a.seed).toBe(b.seed)
    expect(a.snapshot).toEqual(b.snapshot)
    expect(a.recordKey).not.toBe(b.recordKey)
    expect(a.buildVersion).toBe('1.3.2')
    expect(JSON.parse(a.recordKey)).toEqual([a.ruleset,a.utcDate,a.snapshot.hero,'1.3.2',a.seed,15,[['insight',5],['power',5],['vitality',5]]])
  })
  it('rejects missing or blank build identities rather than sharing old records', () => {
    for(const version of [undefined,null,'','  ',' 1.3.2 ']) expect(createDailyApexChallenge('2026-12-01',version as string)).toBeNull()
  })
})

describe('AT02 fixed hero Apex challenge', () => {
  it('uses exactly the matching hero root and a detached immutable fixed build for all six heroes', () => {
    const preset=BALANCE.modes.apex.heroPreset
    for (const [hero,root] of Object.entries(preset.roots)) {
      const result=createHeroApexChallenge(hero,42,'1.3.2')!
      expect(result.snapshot.spent).toBe(preset.budget)
      expect(result.snapshot.research).toMatchObject(preset.ranks)
      expect({...result.snapshot.hall.ranks}).toEqual({[root]:preset.rootRank})
      expect(Object.isFrozen(result)).toBe(true)
      expect(Object.isFrozen(result.snapshot.hall.ranks)).toBe(true)
    }
  })
  it('partitions records by hero, seed and build while preserving the same fixed loadout', () => {
    const a=createHeroApexChallenge('ranger',42,'1.3.2')!
    expect(a).toEqual(createHeroApexChallenge('ranger',42,'1.3.2'))
    const b=createHeroApexChallenge('ranger',43,'1.3.2')!
    expect(b.snapshot).toEqual(a.snapshot)
    for (const other of [b,createHeroApexChallenge('knight',42,'1.3.2')!,createHeroApexChallenge('ranger',42,'1.3.3')!])
      expect(other.recordKey).not.toBe(a.recordKey)
    expect(a.recordKey).not.toBe(createDailyApexChallenge('2026-12-01','1.3.2')!.recordKey)
  })
  it('rejects invalid heroes, seeds and build identities', () => {
    for (const hero of ['unknown','__proto__','constructor']) expect(createHeroApexChallenge(hero,42,'1.3.2')).toBeNull()
    for (const seed of [-1,0x100000000,1.5,NaN,Infinity]) expect(createHeroApexChallenge('ranger',seed,'1.3.2')).toBeNull()
    for (const version of ['',' ',' 1.3.2 ']) expect(createHeroApexChallenge('ranger',42,version)).toBeNull()
  })
})

describe('AT03 fixed mythic Apex challenge', () => {
  const bosses=['abyss-monarch','frost-sovereign','infernal-titan','eclipse-seraph']
  it('requires a named boss and the fixed immutable hero preset for each encounter', () => {
    for (const boss of bosses) {
      const a=createMythicApexChallenge(boss,'ranger',42,'1.3.2')!
      expect(a.bossId).toBe(boss)
      expect(a.ruleset).toBe('apex-mythic-v1')
      expect(a.snapshot).toEqual(createHeroApexChallenge('ranger',42,'1.3.2')!.snapshot)
      expect(a.snapshot.spent).toBe(15)
      expect(Object.isFrozen(a)).toBe(true)
      expect(Object.isFrozen(a.snapshot.hall.ranks)).toBe(true)
    }
  })
  it('partitions records by boss, hero, seed and build, separately from AT02 and AT04', () => {
    const a=createMythicApexChallenge(bosses[0]!,'ranger',42,'1.3.2')!
    expect(a).toEqual(createMythicApexChallenge(bosses[0]!,'ranger',42,'1.3.2'))
    const keys=[...bosses.map(b=>createMythicApexChallenge(b,'ranger',42,'1.3.2')!.recordKey),
      createMythicApexChallenge(bosses[0]!,'knight',42,'1.3.2')!.recordKey,
      createMythicApexChallenge(bosses[0]!,'ranger',43,'1.3.2')!.recordKey,
      createMythicApexChallenge(bosses[0]!,'ranger',42,'1.3.3')!.recordKey,
      createHeroApexChallenge('ranger',42,'1.3.2')!.recordKey,
      createDailyApexChallenge('2026-12-01','1.3.2')!.recordKey]
    expect(new Set(keys).size).toBe(9)
  })
  it('rejects foreign boss identities and invalid heroes, seeds and versions', () => {
    for (const boss of ['unknown','__proto__','constructor',null]) expect(createMythicApexChallenge(boss as string,'ranger',42,'1.3.2')).toBeNull()
    expect(createMythicApexChallenge(bosses[0]!,'unknown',42,'1.3.2')).toBeNull()
    expect(createMythicApexChallenge(bosses[0]!,'ranger',-1,'1.3.2')).toBeNull()
    expect(createMythicApexChallenge(bosses[0]!,'ranger',42,' ')).toBeNull()
  })
})

describe('AT01 fair Apex challenge identity', () => {
  it('canonicalizes rank order and valid zero entries', () => {
    const a=createFairApexChallenge('ranger',15,42,'1.3.2',{...empty(),ranks:{power:2,vitality:1}})!
    const b=createFairApexChallenge('ranger',15,42,'1.3.2',{...empty(),ranks:{vitality:1,insight:0,power:2}})!
    expect(a.recordKey).toBe(b.recordKey)
    expect(JSON.parse(a.recordKey)).toEqual(['apex-fair-v1','ranger','1.3.2',42,15,[['power',2],['vitality',1]],[],null,null])
  })
  it('partitions hero, budget, seed, build, ranks and attuned signature, without changing account state', () => {
    const ranks={power:2}, account=createMetaState(), before=structuredClone(account)
    const a=createFairApexChallenge('ranger',15,42,'1.3.2',{...empty(),ranks})!
    ranks.power=3
    expect(a.snapshot.research.power).toBe(2)
    expect(Object.isFrozen(a)).toBe(true)
    const others=[
      createFairApexChallenge('knight',15,42,'1.3.2',{...empty(),ranks:{power:2}})!,
      createFairApexChallenge('ranger',30,42,'1.3.2',{...empty(),ranks:{power:2}})!,
      createFairApexChallenge('ranger',15,43,'1.3.2',{...empty(),ranks:{power:2}})!,
      createFairApexChallenge('ranger',15,42,'1.3.3',{...empty(),ranks:{power:2}})!,
      createFairApexChallenge('ranger',15,42,'1.3.2',{...empty(),ranks})!,
    ]
    expect(new Set([a,...others].map(v=>v.recordKey)).size).toBe(6)
    const legal={...empty(),ranks:{'ranger-aim':2,'ranger-mark':3,'ranger-piercing-moon':1}}
    const equipped=createFairApexChallenge('ranger',15,42,'1.3.2',{...legal,signature:'ranger-piercing-moon'})!
    const unequipped=createFairApexChallenge('ranger',15,42,'1.3.2',legal)!
    expect(equipped.recordKey).not.toBe(unequipped.recordKey)
    expect(equipped.snapshot.hall.ranks['ranger-piercing-moon']).toBe(1)
    expect(unequipped.snapshot.hall.ranks['ranger-piercing-moon']).toBeUndefined()
    expect(account).toEqual(before)
  })
  it('rejects invalid seed, build, budget, hero and loadout through the actual snapshot owner', () => {
    for (const seed of [-1,1.5,Infinity,0x100000000]) expect(createFairApexChallenge('ranger',15,seed,'1.3.2',empty())).toBeNull()
    expect(createFairApexChallenge('ranger',15,42,' ',empty())).toBeNull()
    expect(createFairApexChallenge('unknown',15,42,'1.3.2',empty())).toBeNull()
    expect(createFairApexChallenge('ranger',16,42,'1.3.2',empty())).toBeNull()
    expect(createFairApexChallenge('ranger',15,42,'1.3.2',{...empty(),ranks:{power:-1}})).toBeNull()
    expect(createFairApexChallenge('ranger',15,42,'1.3.2',{...empty(),ranks:{'knight-discipline':1}})).toBeNull()
  })
})


describe('isolated playable Apex host category dispatch', () => {
  it('uses the canonical fixed hero and UTC daily rules instead of a caller-supplied loadout', () => {
    const version = 'test-build'
    expect(createApexHostChallenge({ kind: 'hero', hero: 'ranger', seed: 42, buildVersion: version })).toEqual(createHeroApexChallenge('ranger', 42, version))
    expect(createApexHostChallenge({ kind: 'daily', utcDate: '2026-12-02', buildVersion: version })).toEqual(createDailyApexChallenge('2026-12-02', version))
    expect(createApexHostChallenge({ hero: 'ranger', budget: 15, seed: 42, buildVersion: version, loadout: empty() })).toEqual(createFairApexChallenge('ranger', 15, 42, version, empty()))
    expect(createApexHostChallenge({ kind: 'mythic', bossId: 'infernal-titan', hero: 'ranger', seed: 42, buildVersion: version })).toEqual(createMythicApexChallenge('infernal-titan','ranger',42,version))
    expect(createApexHostChallenge({ kind: 'mythic', bossId: 'constructor', hero: 'ranger', seed: 42, buildVersion: version })).toBeNull()
  })
})
