import { describe, expect, it } from 'vitest'
import { accountStorage } from '../cloud/account-storage'
import { createDailyApexChallenge } from '../game/content/difficulty/apex'
import { readApexPersonalBest, recordApexPersonalBest } from './apex-records'

const challenge = (date='2026-12-01', build='1.3.2') => createDailyApexChallenge(date,build)!
const score = (kills=100, seconds=180) => ({kills,seconds,level:10,victory:true})
function memory() {
  const data=new Map<string,string>()
  const storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value)},removeItem:(key:string)=>{data.delete(key)}} as Storage
  return {data,storage}
}

describe('isolated local Apex personal best',()=>{
  it('restores the strict best by kills then survival time',()=>{
    const {storage}=memory(), c=challenge()
    expect(readApexPersonalBest(storage,c)).toBeNull()
    expect(recordApexPersonalBest(storage,c,score()).status).toBe('saved')
    expect(recordApexPersonalBest(storage,c,score(99,200)).status).toBe('unchanged')
    expect(recordApexPersonalBest(storage,c,score()).status).toBe('unchanged')
    expect(recordApexPersonalBest(storage,c,score(100,181)).status).toBe('saved')
    expect(recordApexPersonalBest(storage,c,score(101,150)).status).toBe('saved')
    expect(readApexPersonalBest(storage,c)).toEqual(score(101,150))
  })
  it('separates date, build, guest and two accounts without touching normal progression',()=>{
    const {storage}=memory(), c=challenge(), a=accountStorage(storage,'a'), b=accountStorage(storage,'b')
    storage.setItem('eclipse-survivors.profile.v2','guest-profile')
    a.setItem('wallet','account-wallet')
    recordApexPersonalBest(storage,c,score(100))
    recordApexPersonalBest(a,c,score(200))
    recordApexPersonalBest(a,challenge('2026-12-01','1.3.3'),score(300))
    recordApexPersonalBest(a,challenge('2026-12-02'),score(400))
    expect(readApexPersonalBest(a,c)).toEqual(score(200))
    expect(readApexPersonalBest(storage,c)).toEqual(score(100))
    expect(readApexPersonalBest(b,c)).toBeNull()
    expect(readApexPersonalBest(a,challenge('2026-12-01','1.3.3'))).toEqual(score(300))
    expect(readApexPersonalBest(a,challenge('2026-12-02'))).toEqual(score(400))
    expect(storage.getItem('eclipse-survivors.profile.v2')).toBe('guest-profile')
    expect(a.getItem('wallet')).toBe('account-wallet')
  })
  it('rejects invalid data and persists only record fields',()=>{
    const {storage}=memory(), c=challenge()
    recordApexPersonalBest(storage,c,{...score(),wallet:999})
    for(const bad of [{...score(),kills:-1},{...score(),kills:1.5},{...score(),seconds:NaN},{...score(),level:0},{...score(),victory:'true'}])
      expect(recordApexPersonalBest(storage,c,bad).status).toBe('invalid')
    expect(readApexPersonalBest(storage,c)).toEqual(score())
  })
  it('recovers corrupted records on a valid new result',()=>{
    const {storage,data}=memory(),c=challenge()
    recordApexPersonalBest(storage,c,score())
    const key=[...data.keys()][0]!
    storage.setItem(key,'{broken')
    expect(readApexPersonalBest(storage,c)).toBeNull()
    expect(recordApexPersonalBest(storage,c,score(10)).status).toBe('saved')
    expect(readApexPersonalBest(storage,c)).toEqual(score(10))
  })
  it('reports storage failure without claiming or destroying a saved personal best',()=>{
    const {storage}=memory(),c=challenge()
    recordApexPersonalBest(storage,c,score())
    const blocked={getItem:storage.getItem,setItem(){throw new Error('quota')}}
    expect(recordApexPersonalBest(blocked,c,score(200))).toEqual({status:'unavailable',best:score()})
    expect(readApexPersonalBest(storage,c)).toEqual(score())
    const unreadable={getItem(){throw new Error('blocked')},setItem(){throw new Error('blocked')}}
    expect(readApexPersonalBest(unreadable,c)).toBeNull()
    expect(recordApexPersonalBest(unreadable,c,score())).toEqual({status:'unavailable',best:null})
  })
})
