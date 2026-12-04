import { describe, expect, it } from 'vitest'
import { createDailyApexChallenge, createHeroApexChallenge, createMythicApexChallenge, createFairApexChallenge } from '../game/content/difficulty/apex'
import { readApexPersonalBest, recordApexPersonalBest } from './apex-records'

describe('isolated Apex local records across trial categories', () => {
  it('stores and compares only within an exact challenge identity and storage scope', () => {
    const memory=()=>{const values=new Map<string,string>();return {getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value)}}}
    const storage=memory(), other=memory()
    const loadout={ranks:{power:2},universal:[],signature:null,resonance:null}
    const fair=createFairApexChallenge('ranger',15,42,'1.3.2',loadout)!
    const hero=createHeroApexChallenge('ranger',42,'1.3.2')!
    const mythic=createMythicApexChallenge('abyss-monarch','ranger',42,'1.3.2')!
    const daily=createDailyApexChallenge('2026-12-01','1.3.2')!
    const challenges=[fair,hero,mythic,daily]
    const run={seconds:100,kills:100,level:5,victory:false}
    for(const [i,challenge] of challenges.entries()) {
      const result={...run,kills:i+10}
      expect(readApexPersonalBest(storage,challenge)).toBeNull()
      expect(recordApexPersonalBest(storage,challenge,result)).toEqual({status:'saved',best:result})
      expect(recordApexPersonalBest(storage,challenge,{...result,kills:i+9})).toEqual({status:'unchanged',best:result})
      expect(readApexPersonalBest(other,challenge)).toBeNull()
    }
    for(const [i,challenge] of challenges.entries()) expect(readApexPersonalBest(storage,challenge)?.kills).toBe(i+10)
    expect(readApexPersonalBest(storage,createFairApexChallenge('ranger',15,43,'1.3.2',loadout)!)).toBeNull()
    expect(readApexPersonalBest(storage,createMythicApexChallenge('frost-sovereign','ranger',42,'1.3.2')!)).toBeNull()
  })
})

it('requires exact persisted bytes before acknowledging a local personal best',()=>{
  const challenge=createDailyApexChallenge('2026-12-01','1.3.2')!
  const old={seconds:12,kills:3,level:1,victory:false},next={seconds:24,kills:4,level:2,victory:false}
  for(const kind of ['noop','corrupt','throw','normal'] as const){
    let raw=JSON.stringify(old),written=false
    const storage={getItem:(_key:string)=>{if(written&&kind==='throw')throw Error('read failure');return raw},setItem:(_key:string,value:string)=>{written=true;if(kind==='normal'||kind==='throw')raw=value;if(kind==='corrupt')raw='{'}}
    expect(recordApexPersonalBest(storage,challenge,next)).toEqual(kind==='normal'?{status:'saved',best:next}:{status:'unavailable',best:old})
    if(kind==='normal')expect(readApexPersonalBest(storage,challenge)).toEqual(next)
  }
})


describe('AT03 actual duel personal best ordering',()=>{
  const win={kills:1,seconds:100,level:1,victory:true}
  const loss={kills:2,seconds:300,level:1,victory:false}
  const memory=()=>{const data=new Map<string,string>();return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)}}}
  it('keeps a victory above any failed attempt, and the fastest win above slower clears',()=>{
    const storage=memory(),challenge=createMythicApexChallenge('abyss-monarch','ranger',42,'test')!
    expect(recordApexPersonalBest(storage,challenge,loss).status).toBe('saved')
    expect(recordApexPersonalBest(storage,challenge,win)).toEqual({status:'saved',best:win})
    expect(recordApexPersonalBest(storage,challenge,loss)).toEqual({status:'unchanged',best:win})
    const fast={...win,seconds:80}
    expect(recordApexPersonalBest(storage,challenge,fast)).toEqual({status:'saved',best:fast})
    expect(recordApexPersonalBest(storage,challenge,{...win,kills:10,seconds:200})).toEqual({status:'unchanged',best:fast})
    expect(readApexPersonalBest(storage,challenge)).toEqual(fast)
  })
  it('keeps other modes on the original kills-first comparator',()=>{
    const storage=memory(),challenge=createHeroApexChallenge('ranger',42,'test')!
    recordApexPersonalBest(storage,challenge,win)
    expect(recordApexPersonalBest(storage,challenge,loss)).toEqual({status:'saved',best:loss})
  })
})
