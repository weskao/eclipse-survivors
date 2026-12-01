import {describe,it,expect,vi} from 'vitest'
import {commitRushReward} from './mythic-rush-reward'
describe('mythic rush committed intermission effects',()=>{
  it('restores only 20 percent missing HP through the writer',()=>{
    const hero={hp:30,max:100}
    const heal=vi.fn((n:number)=>{hero.hp+=n;return n})
    expect(commitRushReward('heal',.2,hero,heal,()=>false,()=>false)).toBe(true)
    expect(hero.hp).toBe(44);expect(heal).toHaveBeenCalledOnce()
  })
  it('rejects full health, failed writer and dead hero',()=>{
    const heal=vi.fn(()=>0), other=vi.fn(()=>true)
    expect(commitRushReward('heal',.2,{hp:100,max:100},heal,other,other)).toBe(false)
    expect(heal).not.toHaveBeenCalled()
    expect(commitRushReward('heal',.2,{hp:10,max:100},heal,other,other)).toBe(false)
    expect(commitRushReward('relic',0,{hp:0,max:100},heal,other,other)).toBe(false)
    expect(other).not.toHaveBeenCalled()
  })
  it('commits only the selected legal reward writer',()=>{
    const hero={hp:30,max:100},heal=vi.fn(()=>1),upgrade=vi.fn(()=>true),relic=vi.fn(()=>true)
    expect(commitRushReward('upgrade',0,hero,heal,upgrade,relic)).toBe(true)
    expect(commitRushReward('relic',0,hero,heal,upgrade,relic)).toBe(true)
    expect(upgrade).toHaveBeenCalledOnce();expect(relic).toHaveBeenCalledOnce();expect(heal).not.toHaveBeenCalled()
  })
})
