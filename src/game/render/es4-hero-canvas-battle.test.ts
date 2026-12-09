import { describe, expect, it, vi } from 'vitest'
import { createHero, createState } from '../state'
import { markHeroSpecialAnimation } from './animation'
import { spawnMob } from '../spawn'
import { createFakeCtx, fakeArtwork, fakeCanvasFactory } from './fakes'
import { createRenderAssets, drawFrame } from './index'
import type { HeroCanvasReview } from './es4-hero-canvas-review'
import { createHeroTerminalPresentation } from './es4-hero-terminal-presentation'

function runningRanger() {
  const state = createState()
  state.heroId = state.choice = 'ranger'
  state.hero = createHero('ranger')
  state.hero.attack = state.hero.delay
  state.mode = 'play'
  state.W = 800
  state.H = 600
  const art = fakeArtwork(true)
  const assets = createRenderAssets(art, fakeCanvasFactory().make)
  assets.prefersReducedMotion = () => false
  const painting = document.createElement('canvas')
  const { ctx, drawn } = createFakeCtx()
  const clear = vi.fn()
  const draw = vi.fn<HeroCanvasReview['draw']>((context) => {
    context.drawImage(painting, 0, 0)
    return true
  })
  const warm = vi.fn()
  assets.canvasHeroReview = { draw, clear, warm, hasBasicClip: (hero, direction) => hero === 'knight' && (direction === undefined || direction === 2) }
  return { state, art, assets, painting, ctx, drawn, draw, clear }
}

describe('intact Canvas Battle ownership', () => {
  it('never paints the legacy body over a successful Canvas crop, but restores it on a missing clip', () => {
    const { state, assets, art, ctx, drawn, painting, draw } = runningRanger()
    drawFrame(ctx, state, 1, assets)
    expect(draw).toHaveBeenCalledExactlyOnceWith(ctx, 'ranger', expect.objectContaining({ pose: 'idle' }), 0, 0, false, undefined, undefined, undefined, undefined)
    expect(drawn.filter(image => image === painting)).toHaveLength(1)
    expect(drawn).not.toContain(art.ranger)

    draw.mockReturnValue(false)
    drawn.length = 0
    drawFrame(ctx, state, 1, assets)
    expect(drawn).not.toContain(painting)
    expect(drawn).toContain(art.ranger)
  })

  it('acknowledges terminal presentation only after one intact result actor body is painted', () => {
    const { state, assets, art, ctx, drawn, painting, draw } = runningRanger()
    const hero = state.hero!
    const terminal = assets.canvasHeroTerminal = createHeroTerminalPresentation()
    state.mode = 'result'
    hero.hp = 0
    expect(terminal.begin(hero, 'death', 5, () => 'ready')).toBe(true)

    expect(terminal.beforePaint(1000, hero, true)).toBe(true)
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'death', direction: 5, frame: 0, authoredTerminal: true })
    expect(drawn.filter(image => image === painting)).toHaveLength(1)
    expect(drawn).not.toContain(art.ranger)

    expect(terminal.beforePaint(1100, hero, true)).toBe(true)
    draw.mockReturnValue(false)
    drawFrame(ctx, state, 1, assets)
    expect(terminal.beforePaint(1116, hero, true)).toBe(false)
    expect(state.mode).toBe('result')
    expect(hero.hp).toBe(0)
  })

  it('warms the last visible facing when a defeated boss is followed by an imminent timed clear', () => {
    const { state, assets, ctx, draw } = runningRanger()
    const review = assets.canvasHeroReview!
    const warm = review.primeTerminal = vi.fn(() => true)
    Object.defineProperty(review, 'lastPaintedDirection', { value: 6 })
    state.bossSpawned = true
    state.runMode = 'quick'
    state.time = 149
    drawFrame(ctx, state, 1, assets)
    expect(warm).not.toHaveBeenCalled()

    state.bossDefeated = true
    state.time = 144
    drawFrame(ctx, state, 1, assets)
    expect(warm).not.toHaveBeenCalled()

    state.time = 149
    drawFrame(ctx, state, 1, assets)
    expect(warm).toHaveBeenCalledExactlyOnceWith('ranger', 'victory', 6)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'idle' })
    expect(state.mode).toBe('play')
    expect(state.time).toBe(149)
  })

  it('only anticipates a wounded live boss after the timed survival objective', () => {
    const { state, assets, ctx } = runningRanger()
    const warm = assets.canvasHeroReview!.primeTerminal = vi.fn(() => true)
    state.runMode = 'quick'
    state.bossSpawned = true
    spawnMob(state, 'boss')
    const boss = state.mobs.find(mob => mob.type === 'boss')!
    boss.hp = boss.max * .08
    state.time = 148
    drawFrame(ctx, state, 1, assets)
    expect(warm).not.toHaveBeenCalled()

    state.time = 151
    boss.hp = boss.max * .30
    drawFrame(ctx, state, 1, assets)
    expect(warm).not.toHaveBeenCalled()

    boss.hp = boss.max * .08
    drawFrame(ctx, state, 1, assets)
    expect(warm).toHaveBeenCalledExactlyOnceWith('ranger', 'victory', 0)
    expect(state.bossDefeated).toBe(false)

    warm.mockClear()
    state.runMode = 'endless'
    drawFrame(ctx, state, 1, assets)
    expect(warm).not.toHaveBeenCalled()
  })

  it('still prewarms a likely defeat when no viable victory clip is available or health is critical', () => {
    const { state, assets, ctx } = runningRanger()
    const review = assets.canvasHeroReview!
    const victory = review.primeTerminal = vi.fn(() => false)
    const defeat = review.primeLikelyDeath = vi.fn()
    state.runMode = 'quick'
    state.bossSpawned = true
    state.bossDefeated = true
    state.time = 149
    const hero = state.hero!
    hero.hp = hero.max * .35
    drawFrame(ctx, state, 1, assets)
    expect(victory).toHaveBeenCalledExactlyOnceWith('ranger', 'victory', 0)
    expect(defeat).toHaveBeenCalledExactlyOnceWith('ranger', 0)

    victory.mockClear()
    defeat.mockClear()
    hero.hp = hero.max * .12
    drawFrame(ctx, state, 1, assets)
    expect(victory).not.toHaveBeenCalled()
    expect(defeat).toHaveBeenCalledExactlyOnceWith('ranger', 0)
  })

  it('uses deliberate travel for neutral idle while keeping the actual attack facing', () => {
    const { state, ctx, assets, draw } = runningRanger()
    const hero = state.hero!
    hero.moveAmount = 1
    hero.vx = 0
    hero.vy = 160
    drawFrame(ctx, state, 1, assets)
    expect(draw).toHaveBeenLastCalledWith(ctx, 'ranger', expect.objectContaining({ pose: 'run', direction: 2 }), 0, 0, false, undefined, undefined, undefined, undefined)

    hero.moveAmount = 0
    hero.vy = 0
    hero.strike = .15
    hero.aimAngle = 0
    drawFrame(ctx, state, 1, assets)
    expect(draw).toHaveBeenLastCalledWith(ctx, 'ranger', expect.objectContaining({ pose: 'attack', direction: 0 }), 0, 0, false, undefined, undefined, undefined, undefined)

    hero.strike = 0
    drawFrame(ctx, state, 1, assets)
    expect(draw).toHaveBeenLastCalledWith(ctx, 'ranger', expect.objectContaining({ pose: 'idle', direction: 0 }), 0, 0, false, 2, undefined, undefined, undefined)
  })

  it('remembers a deliberate turn hidden by a live shot without retargeting the shot', () => {
    const { state, assets, ctx, draw } = runningRanger()
    const hero = state.hero!
    hero.moveAmount = 1
    hero.vx = 155
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'run', direction: 0 })

    hero.vx = 0
    hero.vy = 155
    hero.strike = .18
    hero.aimAngle = 0
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'attack', direction: 0 })
    expect(hero.aimAngle).toBe(0)

    hero.vy = 0
    hero.moveAmount = 0
    hero.strike = 0
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'idle' })
    expect(draw.mock.lastCall?.[6]).toBe(2) // neutral faces the observed South travel, not aim
  })

  it.each(['hurt', 'dash'])('carries genuine movement during %s into neutral without rerouting the action', pose => {
    const { state, assets, ctx, draw } = runningRanger()
    const hero = state.hero!
    const primeHurt = assets.canvasHeroReview!.primeHurt = vi.fn()
    Object.assign(hero, { vx: 165, vy: 0, moveAmount: 1 })
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'run', direction: 0 })
    expect(primeHurt).toHaveBeenCalledExactlyOnceWith('ranger', 0)

    Object.assign(hero, { vx: 0, vy: 165, inv: pose === 'hurt' ? .8 : 0, dash: pose === 'dash' ? .17 : 0 })
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose, direction: 0 })
    expect(draw.mock.lastCall?.[6]).toBeUndefined()
    expect(draw.mock.lastCall?.[8]).toBe(pose === 'dash' ? 2 : undefined)
    expect(primeHurt).toHaveBeenCalledTimes(1)

    Object.assign(hero, { vx: 0, vy: 0, moveAmount: 0, inv: 0, dash: 0 })
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'idle' })
    expect(draw.mock.lastCall?.[6]).toBe(2)
  })

  it('remembers movement while the real Q body keeps its activation facing and cache', () => {
    const { state, assets, ctx, draw } = runningRanger()
    const hero = state.hero!
    const primeHurt = assets.canvasHeroReview!.primeHurt = vi.fn()
    Object.assign(hero, { aimAngle: 0, vx: 150, vy: 0, moveAmount: 1 })
    drawFrame(ctx, state, 1, assets)
    markHeroSpecialAnimation(hero, state.worldClock)
    Object.assign(hero, { vx: 0, vy: 160 })
    state.worldClock += .10
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'cast', direction: 0, special: true })
    expect(draw.mock.lastCall?.[6]).toBeUndefined()
    expect(primeHurt).toHaveBeenCalledExactlyOnceWith('ranger', 0)

    Object.assign(hero, { vx: 0, vy: 0, moveAmount: 0 })
    state.worldClock += 1
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'idle', special: false })
    expect(draw.mock.lastCall?.[6]).toBe(2)
    expect(hero.aimAngle).toBe(0)
  })

  it('passes live dash travel separately from a classic hero’s stale visual facing', () => {
    const { state, ctx, assets, draw } = runningRanger()
    state.heroId = state.choice = 'knight'
    const hero = state.hero = createHero('knight')
    hero.dash = .19
    hero.vx = 0
    hero.vy = 220
    drawFrame(ctx, state, 1, assets)
    expect(draw).toHaveBeenLastCalledWith(ctx, 'knight', expect.objectContaining({ pose: 'dash', direction: 0 }),
      0, 0, false, undefined, undefined, 2, undefined)
    hero.vy = 0
    drawFrame(ctx, state, 1, assets)
    expect(draw).toHaveBeenLastCalledWith(ctx, 'knight', expect.objectContaining({ pose: 'dash', direction: 0 }),
      0, 0, false, undefined, undefined, undefined, undefined)
  })

  it('preloads real travel recoil without changing the currently aimed attack heading', () => {
    const { state, assets, ctx, draw } = runningRanger()
    const primeHurt = vi.fn()
    assets.canvasHeroReview!.primeHurt = primeHurt
    const hero = state.hero!
    hero.vx = hero.vy = 130
    hero.moveAmount = 1
    hero.strike = .15
    hero.aimAngle = -Math.PI / 2
    drawFrame(ctx, state, 1, assets)
    expect(primeHurt).toHaveBeenCalledExactlyOnceWith('ranger', 1)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'attack', direction: 6 })
  })

  it('keeps the original ranged preparation for a real target and clears on leaving or reduced motion', () => {
    const { state, art, assets, ctx, drawn, draw, clear } = runningRanger()
    spawnMob(state)
    const target = state.mobs[0]!
    target.x = state.hero!.x
    target.y = state.hero!.y + 25
    state.hero!.attack = .025
    drawFrame(ctx, state, 1, assets)
    expect(draw).not.toHaveBeenCalled()
    expect(drawn).toContain(art.ranger)

    assets.prefersReducedMotion = () => true
    drawFrame(ctx, state, 1, assets)
    expect(draw).not.toHaveBeenCalled()
    expect(clear).toHaveBeenCalledTimes(1)

    assets.prefersReducedMotion = () => false
    state.mode = 'menu'
    drawFrame(ctx, state, 1, assets)
    expect(draw).not.toHaveBeenCalled()
    expect(clear).toHaveBeenCalledTimes(2)
  })

  it('keeps the authored run for an off-axis target but preserves a real same-facing windup', () => {
    const { state, art, assets, ctx, drawn, draw, painting } = runningRanger()
    const hero = state.hero!
    hero.moveAmount = 1
    hero.vy = 160
    hero.attack = .025
    spawnMob(state)
    const target = state.mobs[0]!
    target.x = hero.x + 125
    target.y = hero.y - 55
    const aimBefore = hero.aimAngle
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'run', direction: 2 })
    expect(drawn).not.toContain(art.ranger)
    expect(hero.aimAngle).toBe(aimBefore)
    expect(hero.attack).toBe(.025)

    target.x = hero.x + 28
    target.y = hero.y + 110
    draw.mockClear()
    drawn.length = 0
    drawFrame(ctx, state, 1, assets)
    expect(draw).not.toHaveBeenCalled()
    expect(drawn).not.toContain(painting)
    expect(hero.aimAngle).toBe(aimBefore)
    expect(hero.attack).toBe(.025)
  })

  it.each([0, 4])('keeps a whole-body lateral stride during actual windup in facing %i', direction => {
    const { state, art, assets, ctx, drawn, draw } = runningRanger()
    const hero = state.hero!
    const sign = direction === 0 ? 1 : -1
    Object.assign(hero, { moveAmount: 1, vx: 160 * sign, attack: .025, step: 2 })
    spawnMob(state)
    Object.assign(state.mobs[0]!, { x: hero.x + 90 * sign, y: hero.y - 62 })
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'run', direction, actionStage: 'hold' })
    expect(drawn).not.toContain(art.ranger)
    expect(hero.attack).toBe(.025)

    Object.assign(hero, { strike: .18, aimAngle: direction === 0 ? 0 : Math.PI })
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'attack', direction })
  })

  it.each([0, 4])('keeps lateral footwork when a moving basic has no intact action body in facing %i', direction => {
    const { state, assets, ctx, drawn, art, draw, painting } = runningRanger()
    const hero = state.hero!
    Object.assign(hero, { moveAmount: 1, vx: direction === 0 ? 150 : -150, strike: .18,
      aimAngle: direction === 0 ? Math.PI : 0, step: Math.PI })
    draw.mockImplementation((context, _id, pose) => {
      if (pose.pose !== 'run') return false
      context.drawImage(painting, 0, 0)
      return true
    })
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.calls.map(call => call[2].pose)).toEqual(['attack', 'run'])
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'run', direction, frame: 5, phase: .5 })
    expect(drawn).toContain(painting)
    expect(drawn).not.toContain(art.ranger)
    expect(hero.strike).toBe(.18)
    expect(hero.aimAngle).toBe(direction === 0 ? Math.PI : 0)

    Object.assign(hero, { moveAmount: 0, vx: 0 })
    draw.mockClear()
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.calls.map(call => call[2].pose)).toEqual(['attack'])
  })

  it('routes a planted Wizard ordinary cast by the live cooldown and aim when that exact clip exists', () => {
    const { state, assets, ctx, draw } = runningRanger()
    state.heroId = state.choice = 'wizard'
    const hero = state.hero = createHero('wizard')
    assets.canvasHeroReview!.hasBasicClip = (id, direction) => id === 'wizard' && (direction === undefined || direction === 0)
    hero.attack = .08
    spawnMob(state)
    const target = state.mobs[0]!
    target.x = hero.x + 110
    target.y = hero.y - 55
    const before = [hero.attack, hero.strike, hero.aimAngle, target.hp]
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.at(-1)).toEqual({ stage: 'prep', remaining: .08, direction: 0 })
    expect([hero.attack, hero.strike, hero.aimAngle, target.hp]).toEqual(before)

    hero.strike = .17
    hero.aimAngle = 0
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.[2]).toMatchObject({ pose: 'cast', special: false, direction: 0 })
    expect(draw.mock.lastCall?.at(-1)).toEqual({ stage: 'strike', remaining: .17, direction: 0 })

    hero.aimAngle = Math.PI / 2
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.at(-1)).toBeUndefined()
  })

  it('supplies the next true Ranger prep from the authored end of a fast recovery without changing game timers', () => {
    const { state, assets, ctx, draw } = runningRanger()
    const hero = state.hero!
    assets.canvasHeroReview!.hasBasicClip = (_hero, direction) => direction === undefined || direction === 0
    Object.assign(hero, { attack: .116, strike: .046, aimAngle: 0, vx: 0, vy: 0, moveAmount: 0 })
    spawnMob(state)
    const target = state.mobs[0]!
    Object.assign(target, { x: hero.x + 180, y: hero.y - 62 })
    const before = [hero.attack, hero.strike, hero.aimAngle, hero.x, hero.y, target.hp]
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.at(-1)).toMatchObject({
      stage: 'prep', direction: 0, remaining: .116, afterFastRecovery: true,
    })
    expect([hero.attack, hero.strike, hero.aimAngle, hero.x, hero.y, target.hp]).toEqual(before)
    Object.assign(hero, { attack: .36, strike: .29 })
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.at(-1)).toMatchObject({ stage: 'strike', direction: 0, remaining: .29 })
  })

  it('only supplies the planted Knight prep clock for a real South target without changing gameplay', () => {
    const { state, assets, ctx, draw } = runningRanger()
    state.heroId = state.choice = 'knight'
    const hero = state.hero = createHero('knight')
    const interruptBasic = vi.fn()
    assets.canvasHeroReview!.interruptBasic = interruptBasic
    hero.attack = .12
    spawnMob(state)
    const target = state.mobs[0]!
    target.x = hero.x
    target.y = hero.y + 50
    const before = [hero.attack, hero.strike, hero.aimAngle, hero.x, hero.y, target.hp]
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.at(-1)).toEqual({ stage: 'prep', remaining: .12, direction: 2 })
    expect([hero.attack, hero.strike, hero.aimAngle, hero.x, hero.y, target.hp]).toEqual(before)

    target.x = hero.x + 70
    target.y = hero.y
    draw.mockClear()
    drawFrame(ctx, state, 1, assets)
    expect(draw).not.toHaveBeenCalled()
    expect(interruptBasic).toHaveBeenCalledOnce()

    hero.strike = .29
    hero.aimAngle = Math.PI / 2
    drawFrame(ctx, state, 1, assets)
    expect(draw.mock.lastCall?.at(-1)).toEqual({ stage: 'strike', remaining: .29, direction: 2 })
  })
})
