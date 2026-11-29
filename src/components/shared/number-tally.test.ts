import { describe, expect, it } from 'vitest'
import { tallyBetween, tallyDisplayValue } from './number-tally'

describe('shared numeric tally',()=>{
  it('moves smoothly between actual values in either direction and preserves endpoints',()=>{
    expect(tallyBetween(100,50,0)).toBe(100)
    expect(tallyBetween(100,50,1)).toBe(50)
    expect(tallyBetween(0,-2.5,1,2)).toBe(-2.5)
    expect(tallyBetween(1.25,1.75,.5,2)).toBe(1.56)
    for(const [from,to,precision] of [[0,1000,0],[1000,50,0],[0,-2.5,2],[1.25,1.75,2]]){
      let last=from
      for(let i=0;i<=120;i++){
        const value=tallyBetween(from,to,i/120,precision)
        expect(value).toBeGreaterThanOrEqual(Math.min(from,to))
        expect(value).toBeLessThanOrEqual(Math.max(from,to))
        expect(to>=from?value>=last:value<=last).toBe(true)
        last=value
      }
      expect(last).toBe(to)
    }
  })
})

it('displays whole numbers during motion and the exact fractional target at rest',()=>{
  for(const [from,to] of [[4.25,8.75],[0,-2.5],[0,8.2],[9.9,4.3]]){
    for(let i=0;i<100;i++){
      const value=tallyDisplayValue(from,to,i/100)
      expect(Number.isInteger(value)).toBe(true)
      expect(Object.is(value,-0)).toBe(false)
    }
    expect(tallyDisplayValue(from,to,1)).toBe(to)
  }
})
