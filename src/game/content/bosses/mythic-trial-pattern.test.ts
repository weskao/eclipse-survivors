import { describe, expect, it } from 'vitest'
import { trialGeometry } from './mythic-trial-pattern'
import { intersectsTelegraph, type BossTelegraph } from './controller'

const base: BossTelegraph = {attackId:'darkness-field',shape:'circle',x:100,y:0,radius:108,innerRadius:0,width:0,length:0,angle:0,safeAngle:0,damage:12,color:'#abc',harmless:false}
const hero={x:100,y:0},boss={x:0,y:0}
describe('AT03 unique trial geometry',()=>{
  it('warns two offset zones and leaves an escape lane',()=>{
    const t=trialGeometry([base],{pattern:'cluster',offset:145},0,hero,boss)
    expect(t.map(v=>[v.x,v.y])).toEqual([[100,-145],[100,145]])
    expect(t.every(v=>!intersectsTelegraph(v,100,0,15))).toBe(true)
    expect(t.every(v=>v.damage===12)).toBe(true)
    expect(base.y).toBe(0)
  })
  it('alternates the safe sector without changing locked hit geometry',()=>{
    const b={...base,shape:'arena' as const,x:0,radius:245}
    const a=trialGeometry([b],{pattern:'sector',offset:Math.PI/4},0,hero,boss)[0]!
    const c=trialGeometry([b],{pattern:'sector',offset:Math.PI/4},1,hero,boss)[0]!
    expect(a.safeAngle).toBe(Math.PI/4);expect(c.safeAngle).toBe(-Math.PI/4)
    expect(intersectsTelegraph(a,70,70)).toBe(false);expect(intersectsTelegraph(c,70,70)).toBe(true)
  })
  it('targets alternate body and hero centers for independently warned slams',()=>{
    expect(trialGeometry([base],{pattern:'double-slam',offset:0},0,hero,boss)[0]?.x).toBe(0)
    expect(trialGeometry([base],{pattern:'double-slam',offset:0},1,hero,boss)[0]?.x).toBe(100)
  })
  it('alternates outer ring and center blast with matching actual collision',()=>{
    const b={...base,shape:'ring' as const,radius:200,innerRadius:115}
    const a=trialGeometry([b],{pattern:'alternating-ring',offset:0},0,hero,boss)[0]!
    const c=trialGeometry([b],{pattern:'alternating-ring',offset:0},1,hero,boss)[0]!
    expect(intersectsTelegraph(a,100,0)).toBe(false);expect(intersectsTelegraph(c,100,0)).toBe(true)
    expect(c.shape).toBe('circle');expect(c.radius).toBe(115)
  })
})

it('creates split beams and a terminal ring with matching collision and a safe center',()=>{
  const beam={...base,shape:'beam' as const,x:0,y:0,angle:0,width:30,length:500}
  const split=trialGeometry([beam],{pattern:'split-beam',offset:Math.PI/6},0,hero,boss)
  expect(split.map(v=>v.angle)).toEqual([-Math.PI/6,Math.PI/6])
  expect(split.every(v=>!intersectsTelegraph(v,200,0,15))).toBe(true)
  const terminal=trialGeometry([base],{pattern:'terminal-ring',offset:70},0,hero,boss)[0]!
  expect(terminal.shape).toBe('ring')
  expect(intersectsTelegraph(terminal,hero.x,hero.y,15)).toBe(false)
  expect(intersectsTelegraph(terminal,hero.x+80,hero.y,15)).toBe(true)
})
