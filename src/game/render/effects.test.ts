import { describe, expect, it } from 'vitest'
import { DASH_COOLDOWN, TAU } from '../constants'
import { createState, resetRun } from '../state'
import type { GameMode, Hero } from '../types'
import { createFakeCtx, fakeCanvasFactory } from './fakes'
import { buildGemSprites, createParticleSpriteCache, drawFx, drawNumbers, drawHeroStatus, drawLightning, drawShots, drawStars } from './effects'
import { loadProjectileSprites } from './projectile-art'

function scene() {
  const s = createState()
  s.W = 800
  s.H = 600
  return s
}

describe('restrained combat feedback', () => {
  it('draws connected travel history behind magic bolts and arrows', () => {
    const s = scene()
    s.shots = [
      { x: 40, y: 25, vx: 320, vy: 0, prevX: 10, prevY: 25, life: 1, d: 12, kind: 'magic', r: 8 },
      { x: 90, y: 45, vx: 520, vy: 0, prevX: 70, prevY: 45, life: 1, d: 12, kind: 'arrow', r: 5 },
    ]
    const { ctx, calls } = createFakeCtx()
    drawShots(ctx, s, 0, 0)
    expect(calls.filter((c) => c === 'moveTo').length).toBeGreaterThan(4)
  })

  it('uses one low-glow lightning stroke instead of three when motion is reduced', () => {
    const s = scene()
    s.lightningFx = [{ pts: [{ x: 0, y: 0 }, { x: 40, y: 25 }], life: 0.2, max: 0.23 }]
    const full = createFakeCtx()
    drawLightning(full.ctx, s, 0, 0)
    const reduced = createFakeCtx()
    drawLightning(reduced.ctx, s, 0, 0, true)
    expect(full.calls.filter((x) => x === 'stroke')).toHaveLength(3)
    expect(reduced.calls.filter((x) => x === 'stroke')).toHaveLength(1)
  })

  it('caps reduced-motion particle rendering and preserves a readable ice impact', () => {
    const s = scene()
    s.fx = Array.from({ length: 120 }, (_, i) => ({
      x: 100, y: 100, life: 0.2, max: 0.4,
      type: (i === 119 ? 'ice' : 'footstep') as 'ice' | 'footstep',
      color: '#ffffff', r: 3,
    }))
    const normal = createFakeCtx()
    drawFx(normal.ctx, s, 0, 0)
    const reduced = createFakeCtx()
    drawFx(reduced.ctx, s, 0, 0, true)
    expect(normal.calls.filter((x) => x === 'fill').length).toBeGreaterThan(100)
    expect(reduced.calls.filter((x) => x === 'fill')).toHaveLength(1)
  })

  it('rasterizes repeated spark glows once per color and size while drawing every visible spark', () => {
    const s = scene()
    s.fx = Array.from({ length: 90 }, (_, i) => ({
      x: 130 + i % 15 * 6, y: 140 + (i % 6) * 6,
      life: 0.5, max: 0.8, color: '#ff9966', r: 4.5, type: 'spark' as const,
    }))
    const factory = fakeCanvasFactory()
    const cache = createParticleSpriteCache(factory.make)
    const frame = createFakeCtx()
    drawFx(frame.ctx, s, 0, 0, false, cache)
    expect(factory.made).toHaveLength(1)
    expect(frame.calls.filter(name => name === 'drawImage')).toHaveLength(90)
    expect(frame.calls).not.toContain('arc')
    drawFx(frame.ctx, s, 0, 0, false, cache)
    expect(factory.made).toHaveLength(1)
  })

  it('keeps the original large-particle radius rather than shrinking it to fit a cache', () => {
    const s = scene()
    s.fx = [{ x: 100, y: 100, life: 0.4, max: 0.5,
      color: '#ffcc88', r: 24, type: 'spark' }]
    const factory = fakeCanvasFactory()
    const frame = createFakeCtx()
    const radii: number[] = []
    frame.ctx.arc = (_x, _y, radius) => { radii.push(radius) }
    drawFx(frame.ctx, s, 0, 0, false, createParticleSpriteCache(factory.make))
    expect(factory.made).toHaveLength(0)
    expect(radii).toContain(24)
  })

  it('paints a 3x cached spark with equivalent seven-pixel presentation glow', () => {
    const s = scene()
    s.fx = [{ x: 50, y: 50, life: 0.4, max: 0.5,
      color: '#ffcc88', r: 5, type: 'spark' }]
    const factory = fakeCanvasFactory()
    drawFx(createFakeCtx().ctx, s, 0, 0, false, createParticleSpriteCache(factory.make))
    expect(factory.made[0]?.fake.ctx.shadowBlur).toBe(21)
  })

  it('culls invisible sparks before allocating sprite cache entries or issuing draw calls', () => {
    const s = scene()
    s.fx = [{ x: 4000, y: 5000, life: 0.4, max: 0.4,
      color: '#00ff00', r: 5, type: 'spark' }]
    const factory = fakeCanvasFactory()
    const frame = createFakeCtx()
    drawFx(frame.ctx, s, 0, 0, false, createParticleSpriteCache(factory.make))
    expect(factory.made).toHaveLength(0)
    expect(frame.calls).not.toContain('drawImage')
  })

  it('reuses existing sprite art for meteor impacts and gravity vortex sparks', () => {
    const s = scene()
    s.fx = [
      { x: 95, y: 100, life: 0.4, max: 0.8, color: '#ffba7c', r: 18, type: 'meteor' },
      { x: 130, y: 100, life: 0.4, max: 0.8, color: '#baa1ff', r: 5, type: 'vortex' },
    ]
    const sprites = loadProjectileSprites(() =>
      ({ src: '', complete: true, naturalWidth: 192 }) as HTMLImageElement)
    const frame = createFakeCtx()
    drawFx(frame.ctx, s, 0, 0, false, undefined, sprites)
    expect(frame.drawn).toContain(sprites['enemy-ember'])
    expect(frame.drawn).toContain(sprites['gravity-core'])
  })

  it('stops star bob/rotation under reduced motion without hiding the pickup', () => {
    const s = scene()
    s.stars = [{ x: 100, y: 100, t: 1, value: 2 }]
    const { ctx, calls } = createFakeCtx()
    drawStars(ctx, s, 0, 0, true)
    expect(calls).toContain('fill')
    expect(calls).not.toContain('rotate')
  })
})

describe('hero foot status', () => {
  function readout(patch: Partial<Hero> = {}, opts: { time?: number; mode?: GameMode; reduced?: boolean; showHp?: boolean; showXp?: boolean } = {}) {
    const s = scene()
    resetRun(s)
    s.mode = opts.mode ?? 'play'
    s.time = opts.time ?? 10
    const hero = s.hero!
    hero.dashCd = -5
    Object.assign(hero, patch)
    const fake = createFakeCtx()
    const arcs: { sweep: number; alpha: number }[] = []
    const rects: { y: number; w: number; fill: string }[] = []
    fake.ctx.ellipse = (_x: number, _y: number, _rx: number, _ry: number, _rot: number, start: number, end: number) => {
      arcs.push({ sweep: end - start, alpha: fake.ctx.globalAlpha })
    }
    fake.ctx.fillRect = (_x: number, _y: number, w: number) => {
      rects.push({ y: _y, w, fill: String(fake.ctx.fillStyle) })
    }
    drawHeroStatus(fake.ctx, s, hero, 0, 0, opts.reduced, undefined, false, opts.showHp, opts.showXp)
    return { arcs, rects, calls: fake.calls }
  }

  it('hides full HP and keeps the empty XP track visible even when dash is ready', () => {
    const { arcs, rects } = readout({ y: 100, hp: 100, max: 100, xp: 0, need: 50 })
    expect(arcs).toEqual([])
    expect(rects.some(r => r.y === 122)).toBe(false)
    expect(rects.filter(r => r.y === 129).map(r => r.w)).toEqual([56, 0])
    expect(readout({ y:100,hp:99,max:100,xp:25,need:50 }).rects.some(r=>r.y===122&&r.fill==='#d65854')).toBe(true)
    expect(readout({ dashCd: -0.1 }, { time: 0.1 }).arcs).toEqual([])
  })

  it('clamps XP and hides each foot bar independently without moving the other', () => {
    const hero = { y: 100, hp: 50, max: 100, xp: 80, need: 50 }
    const xp = readout(hero, { showHp: false }).rects
    expect(xp.map(r => [r.y, r.w])).toEqual([[129, 56], [129, 56]])
    const hp = readout(hero, { showXp: false }).rects
    expect(hp.length).toBeGreaterThan(0)
    expect(hp.every(r => r.y < 129)).toBe(true)
    expect(readout(hero, { showHp: false, showXp: false }).calls).toEqual([])
  })

  it('sweeps the dash ring with recovered cooldown', () => {
    const { arcs } = readout({ dashCd: DASH_COOLDOWN * 0.25 })
    expect(arcs.at(-1)!.sweep).toBeCloseTo(TAU * 0.75)
  })

  it('flashes a full ring only briefly after a real recovery', () => {
    expect(readout({ dashCd: -0.1 }).arcs.at(-1)!.sweep).toBeCloseTo(TAU)
    expect(readout({ dashCd: -0.4 }).arcs).toEqual([])
  })

  it('holds the recovery ring at a constant opacity under reduced motion', () => {
    const early = readout({ dashCd: -0.02 }, { reduced: true }).arcs.at(-1)!
    const late = readout({ dashCd: -0.24 }, { reduced: true }).arcs.at(-1)!
    expect(early.alpha).toBe(late.alpha)
  })

  it('scales the health bar and turns critical at exactly 25%', () => {
    const half = readout({ hp: 50, max: 100 }).rects
    expect(half[1]!.w / half[0]!.w).toBeCloseTo(0.5, 1)
    const healthy = readout({ hp: 26, max: 100 }).rects[1]!.fill
    const critical = readout({ hp: 25, max: 100 }).rects[1]!.fill
    expect(critical).not.toBe(healthy)
  })

  it('stays hidden outside a live run', () => {
    expect(readout({ hp: 10, dashCd: 1 }, { mode: 'menu' }).calls).toEqual([])
    expect(readout({ hp: 10, dashCd: 1 }, { mode: 'result' }).calls).toEqual([])
    expect(readout({ hp: 0, dashCd: 1 }).calls).toEqual([])
  })

  it('stays visible while paused so the state can be read', () => {
    expect(readout({ hp: 10, dashCd: 1 }, { mode: 'paused' }).calls).toContain('stroke')
  })
})

describe('ES3 magnetized gem trail', () => {
  it('draws bounded cached energy behind a moving gem, but never for resting, reduced-motion or offscreen gems', () => {
    const s = scene()
    resetRun(s)
    s.hero!.x = 150; s.hero!.y = 100
    const factory = fakeCanvasFactory()
    const gems = buildGemSprites(factory.make)
    s.stars = [{ x: 100, y: 100, value: 3, t: 1, attractionSpeed: 600 }]
    const moving = createFakeCtx()
    drawStars(moving.ctx, s, 0, 0, false, gems)
    expect(moving.drawn.length).toBeGreaterThan(1)
    expect(moving.drawn.length).toBeLessThanOrEqual(3)
    const reduced = createFakeCtx()
    drawStars(reduced.ctx, s, 0, 0, true, gems)
    expect(reduced.drawn).toHaveLength(1)
    s.stars[0]!.attractionSpeed = undefined
    const resting = createFakeCtx()
    drawStars(resting.ctx, s, 0, 0, false, gems)
    expect(resting.drawn).toHaveLength(1)
    s.stars[0]!.x = 4000; s.stars[0]!.attractionSpeed = 600
    const offscreen = createFakeCtx()
    drawStars(offscreen.ctx, s, 0, 0, false, gems)
    expect(offscreen.drawn).toHaveLength(0)
    expect(factory.made).toHaveLength(2)
  })
})

it('paints incoming damage and critical text after ordinary labels without exceeding the visible label budget', () => {
  const s=scene(); resetRun(s)
  s.numberFx=Array.from({length:80},(_,i)=>({x:100,y:100,life:.6,value:i+1,boss:false}))
  s.numberFx.unshift({x:100,y:100,life:.6,value:999,boss:false,critical:true},{x:100,y:100,life:.6,value:888,boss:false,received:true})
  const {ctx}=createFakeCtx()
  const labels:string[]=[]
  ctx.fillText=(label)=>{labels.push(label)}
  drawNumbers(ctx,s,0,0,true)
  expect(labels.length).toBeLessThanOrEqual(49)
  expect(labels.slice(-2)).toContain('−888')
  expect(labels).toContain('999')
})

it('culls lightning wholly outside the viewport but preserves crossing bolts', () => {
  const s = scene()
  s.lightningFx = [
    { pts: [{ x: -500, y: -500 }, { x: -400, y: -400 }], life: 0.2, max: 0.23 },
    { pts: [{ x: -100, y: 300 }, { x: 900, y: 300 }], life: 0.2, max: 0.23 },
  ]
  const f = createFakeCtx(); drawLightning(f.ctx, s, 0, 0)
  expect(f.calls.filter(x => x === 'stroke')).toHaveLength(3)
})

it('distinguishes elemental, evolution, hero, heavy and actual healing labels', () => {
  const s=scene()
  s.numberFx=(['elemental','evolved','hero','heavy','heal'] as const).map((kind,i)=>({x:100+i*20,y:100,life:.6,value:25+i,boss:false,kind}))
  const {ctx}=createFakeCtx(), colors=new Map<string,string>()
  ctx.fillText=(label)=>{colors.set(label,String(ctx.fillStyle))}
  drawNumbers(ctx,s,0,0,true)
  expect(colors.has('+29')).toBe(true)
  expect(new Set(colors.values()).size).toBe(5)
})
