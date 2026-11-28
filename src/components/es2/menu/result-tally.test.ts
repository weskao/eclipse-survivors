import { describe, expect, it } from 'vitest'
import { resultTallyValue as count } from './result-tally'

describe('smooth shared result tally',()=>{
  it('maintains substantial movement during the final tenth of the count',()=>{
    expect(count(1000000,.9,0,1)).toBeLessThan(960000)
    expect(count(1000000,.1,0,1)).toBeLessThan(170000)
  })
  it('is monotonic and exact for regular and irregular frame timing',()=>{
    for(const v of [0,1,19,960,1834502,8.2]){
      for(const [delay,end] of [[0,.49],[.06,.92],[.1,.75]]){
        for(const samples of [
          Array.from({length:61},(_,i)=>i/60),
          Array.from({length:121},(_,i)=>i/120),
          [0,.033,.05,.12,.27,.49,.50,.65,.8,.92,1],
        ]){
          let last=-1
          for(const p of samples){
            const n=count(v,p,delay,end)
            if(p<end)expect(Number.isInteger(n)).toBe(true)
            expect(n).toBeGreaterThanOrEqual(last)
            expect(n).toBeLessThanOrEqual(v)
            if(p<end && v>0)expect(n).toBeLessThan(v)
            last=n
          }
          expect(last).toBe(v)
        }
      }
    }
  })
})
