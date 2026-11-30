import { describe, expect, it } from 'vitest'
import { rangerMove } from './ranger-policy'

const hero = {x:0,y:0,range:400,speed:200}
const actor = (x:number,y:number,hp=10,type='goblin') => ({x,y,hp,type})
const free = () => true
describe('offline Ranger tactical movement', () => {
  it('retreats from close living actors rather than walking into them', () => {
    const d = rangerMove(hero,[actor(25,0)],[],free)
    expect(d.x).toBeLessThan(0)
  })
  it('keeps a distant named boss in attack range and does not chase dead actors', () => {
    expect(rangerMove(hero,[actor(500,0,10,'boss')],[],free).x).toBeGreaterThan(0)
    expect(rangerMove(hero,[actor(500,0,0,'boss')],[],free)).toEqual({x:0,y:0})
    expect(rangerMove(hero,[actor(250,0,10,'boss')],[],free)).toEqual({x:0,y:0})
  })
  it('collects nearby real XP when safe, ignores dead drops, and avoids blocked movement', () => {
    expect(rangerMove(hero,[],[{x:100,y:0,dead:false}],free).x).toBeGreaterThan(0)
    expect(rangerMove(hero,[],[{x:100,y:0,dead:true}],free)).toEqual({x:0,y:0})
    expect(rangerMove(hero,[actor(25,0)],[],()=>false)).toEqual({x:0,y:0})
    expect(rangerMove(hero,[actor(25,0)],[],p=>p.x>=0).x).toBeGreaterThanOrEqual(0)
  })
})
