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
