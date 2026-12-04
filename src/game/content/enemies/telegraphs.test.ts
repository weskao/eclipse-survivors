import { describe, expect, it, vi } from 'vitest'
import { createFactionRuntime, spawnFactionEnemy } from './runtime'
import { drawFactionTelegraphs } from './telegraphs'

function mockCanvas() {
  const ctx = {
    save: vi.fn(), restore: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(),
    lineTo: vi.fn(), arc: vi.fn(), stroke: vi.fn(), fill: vi.fn(), closePath: vi.fn(),
    lineWidth: 0, strokeStyle: '', fillStyle: '', globalAlpha: 1,
  }
  return ctx
}

describe('faction Canvas 2D telegraph adapter', () => {
  it('draws a locked sentinel warning line without changing game state', () => {
    const runtime = createFactionRuntime()
    const sentinel = spawnFactionEnemy(runtime, 'crystal-sentinel', 80, 40)!
    sentinel.state = 'windup'; sentinel.facingX = 1; sentinel.facingY = 0
    const before = JSON.stringify(runtime)
    const canvas = mockCanvas()
    drawFactionTelegraphs(canvas as unknown as CanvasRenderingContext2D, runtime, 0, 0)
    expect(canvas.moveTo).toHaveBeenCalledWith(80, 40)
    expect(canvas.lineTo).toHaveBeenCalledWith(480, 40)
    expect(canvas.stroke).toHaveBeenCalled()
    expect(canvas.save).toHaveBeenCalledTimes(1)
    expect(canvas.restore).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(runtime)).toBe(before)
  })

  it('shows delayed hazard circles and all other enemy windups with no gradients', () => {
    const runtime = createFactionRuntime()
    for (const kind of ['shadow-assassin', 'plague-carrier', 'fire-imp', 'shield-guardian'] as const) {
      const enemy = spawnFactionEnemy(runtime, kind, 20, 10)!
      enemy.state = 'windup'; enemy.aimX = 40; enemy.aimY = 35
    }
    runtime.zones.push({ x: 42, y: 28, radius: 75, damage: 9, life: 1,
      delay: 0.3, interval: 0.65, tick: 0, status: 'poison', sourceId: 1, kind: 'plague-carrier' })
    const canvas = mockCanvas()
    drawFactionTelegraphs(canvas as unknown as CanvasRenderingContext2D, runtime, 10, 5)
    expect(canvas.arc).toHaveBeenCalled()
    expect(canvas.stroke.mock.calls.length).toBeGreaterThanOrEqual(5)
    expect(canvas.fill).toHaveBeenCalled()
    expect(canvas.save.mock.calls.length).toBe(canvas.restore.mock.calls.length)
    const reduced = mockCanvas()
    drawFactionTelegraphs(reduced as unknown as CanvasRenderingContext2D, runtime, 10, 5, true)
    expect(reduced.fill).not.toHaveBeenCalled()
    expect(reduced.arc).toHaveBeenCalled()
  })
})


it.each([[4, 100, 1, false, true], [4, 100, -1, true, true], [3.99, 100, 1, false, false], [4, 1000, 1, false, false]] as const)('draws only an active visible frontal Spellguard arc: %s/%s/%s/%s', (phase, x, facingX, reduced, visible) => {
  const runtime = createFactionRuntime()
  const guard = spawnFactionEnemy(runtime, 'shield-guardian', x, 100, { variant: 'spellguard' })!
  guard.ironwallPhase = phase; guard.facingX = facingX; guard.facingY = 0
  const before = JSON.stringify(runtime)
  const canvas = mockCanvas()
  drawFactionTelegraphs(canvas as unknown as CanvasRenderingContext2D, runtime, 0, 0, reduced, 300, 300)
  expect(canvas.arc).toHaveBeenCalledTimes(visible ? 1 : 0)
  if (visible) {
    const facing = Math.atan2(0, facingX)
    const half = Math.acos(.35)
    expect(canvas.arc).toHaveBeenCalledWith(x, 100, 36, facing - half, facing + half)
  }
  expect(JSON.stringify(runtime)).toBe(before)
  expect(canvas.save).toHaveBeenCalledTimes(1)
  expect(canvas.restore).toHaveBeenCalledTimes(1)
})


it('draws the sniper locked aim and infection radius without additional warning strokes', () => {
  const runtime = createFactionRuntime()
  const sniper = spawnFactionEnemy(runtime,'dark-archer',250,100,{variant:'night-sniper'})!
  const apostle = spawnFactionEnemy(runtime,'plague-carrier',100,100,{variant:'corruption-apostle'})!
  for (const e of [sniper,apostle]) { e.state='windup'; e.aimX=50; e.aimY=60 }
  const canvas=mockCanvas()
  drawFactionTelegraphs(canvas as unknown as CanvasRenderingContext2D,runtime,0,0,true,500,500)
  expect(canvas.moveTo).toHaveBeenCalledWith(250,100)
  expect(canvas.lineTo).toHaveBeenCalledWith(50,60)
  expect(canvas.arc).toHaveBeenCalledWith(50,60,75,0,Math.PI*2)
  expect(canvas.stroke).toHaveBeenCalledTimes(2)
})


it('draws a priest shield only for a living visible protected ally', () => {
  const r=createFactionRuntime()
  const p=spawnFactionEnemy(r,'necromancer',50,50,{variant:'abyss-priest'})!
  const target=spawnFactionEnemy(r,'dark-archer',100,100)!
  r.priestLinks=[{source:p,target,hp:5.9,remaining:3}]
  const ctx=mockCanvas()
  drawFactionTelegraphs(ctx as unknown as CanvasRenderingContext2D,r,0,0,true,300,300)
  expect(ctx.arc).toHaveBeenCalledWith(100,100,27,0,Math.PI*2)
  expect(ctx.stroke).toHaveBeenCalledTimes(1)
  p.hp=0
  const dead=mockCanvas()
  drawFactionTelegraphs(dead as unknown as CanvasRenderingContext2D,r,0,0,true,300,300)
  expect(dead.stroke).not.toHaveBeenCalled()
})


it('shows only the authoritative Phantom Hunter dash endpoint', () => {
  const r=createFactionRuntime(),e=spawnFactionEnemy(r,'shadow-assassin',100,100,{variant:'phantom-hunter'})!
  e.state='windup';e.aimX=202;e.aimY=100
  const ctx=mockCanvas()
  drawFactionTelegraphs(ctx as unknown as CanvasRenderingContext2D,r,0,0,true,300,300)
  expect(ctx.moveTo).toHaveBeenCalledWith(100,100)
  expect(ctx.lineTo).toHaveBeenCalledWith(202,100)
  expect(ctx.stroke).toHaveBeenCalledTimes(1)
})

it('draws the same 90px quake warning radius even with reduced motion',()=>{
  const runtime=createFactionRuntime()
  const e=spawnFactionEnemy(runtime,'berserker',100,80,{affix:'quake'})!
  e.state='windup';e.timer=1
  const before=JSON.stringify(runtime),canvas=mockCanvas()
  drawFactionTelegraphs(canvas as unknown as CanvasRenderingContext2D,runtime,0,0,true)
  expect(canvas.arc).toHaveBeenCalledWith(100,80,90,0,Math.PI*2)
  expect(JSON.stringify(runtime)).toBe(before)
})


it('draws artillery with the actual beam width and restores the following warning width', () => {
  const r=createFactionRuntime()
  const e=spawnFactionEnemy(r,'crystal-sentinel',100,100,{variant:'astral-artillery'})!
  e.state='windup'; e.facingX=1; e.facingY=0
  const archer=spawnFactionEnemy(r,'dark-archer',80,80)!
  archer.state='windup'; archer.aimX=100; archer.aimY=120
  const ctx=mockCanvas(), widths:number[]=[]
  ctx.stroke.mockImplementation(()=>{widths.push(ctx.lineWidth)})
  drawFactionTelegraphs(ctx as unknown as CanvasRenderingContext2D,r,0,0,true,600,600)
  expect(widths).toEqual([68,3])
  expect(ctx.lineTo).toHaveBeenCalledWith(500,100)
})


it('renders a visible icy path using one locked capsule stroke in reduced motion',()=>{
  const r=createFactionRuntime()
  r.zones.push({x:20,y:50,endX:280,endY:50,radius:24,damage:12,life:1,delay:1,interval:.65,tick:0,sourceId:99,kind:'frost-wraith',status:'frost-slow',singleBurst:true})
  const ctx=mockCanvas(),widths:number[]=[]
  ctx.stroke.mockImplementation(()=>{widths.push(ctx.lineWidth)})
  drawFactionTelegraphs(ctx as unknown as CanvasRenderingContext2D,r,0,0,true,300,300)
  expect(ctx.moveTo).toHaveBeenCalledWith(20,50)
  expect(ctx.lineTo).toHaveBeenCalledWith(280,50)
  expect(widths).toEqual([48])
  expect(ctx.lineWidth).toBe(3)
})
