import { MAX_BATTLE_FRAME_STEP } from '../constants'
import { describe, expect, it, vi } from 'vitest'
import { createHero, createState } from '../state'
import type { GameState, JobId } from '../types'
import { createFakeCtx, fakeImage } from './fakes'
import { aimNativePreparation, markHeroSpecialAnimation, peekHeroSpecialVisualDirection, sampleHeroAnimation, sampleHeroAttackPrep } from './animation'
import { drawRigSprite } from './characters'
import { createRigidWeaponLayers } from './rigid-weapons'
import { fakeCanvasFactory } from './fakes'

function setup(job: JobId = 'knight'): GameState {
  const s = createState()
  s.choice = job
  s.hero = createHero(job)
  s.mode = 'play'
  s.worldClock = 1.5
  return s
}

describe('hero render animation sampling', () => {
  it.each([[.2, .08, .034], [.5, .12, .04], [.675, .162, .054]] as const)(
    'normalizes the live attack prep bounds for a %fs cooldown', (delay, windup, hold) => {
      const outer = Math.max(.08, delay * .24), inner = Math.max(MAX_BATTLE_FRAME_STEP + .001, delay * .08)
      expect(outer).toBeCloseTo(windup)
      expect(inner).toBeCloseTo(hold)
      expect(sampleHeroAttackPrep(outer + 1e-9, delay)).toEqual({ stage: 'none' })
      expect(sampleHeroAttackPrep(outer, delay)).toEqual({ stage: 'windup', phase: 0 })
      expect(sampleHeroAttackPrep((outer + inner) / 2, delay))
        .toEqual({ stage: 'windup', phase: expect.closeTo(.5, 10) })
      expect(sampleHeroAttackPrep(inner + 1e-9, delay))
        .toEqual({ stage: 'windup', phase: expect.closeTo(1, 6) })
      expect(sampleHeroAttackPrep(inner, delay)).toEqual({ stage: 'hold', phase: 0 })
      expect(sampleHeroAttackPrep(inner / 2, delay)).toEqual({ stage: 'hold', phase: .5 })
      // With no available target, a zero/overdue timer legitimately stays at the end of hold.
      expect(sampleHeroAttackPrep(0, delay)).toEqual({ stage: 'hold', phase: 1 })
      expect(sampleHeroAttackPrep(-.25, delay)).toEqual({ stage: 'hold', phase: 1 })
    },
  )

  it('does not skip the entire authored hold at any offset of a capped Battle frame', () => {
    for (const delay of [.2, .36, .50, .675, .9]) {
      for (let i = 0; i < 100; i++) {
        const observed = new Set<string>()
        for (let r = delay - i * MAX_BATTLE_FRAME_STEP / 100; r > 0; r -= MAX_BATTLE_FRAME_STEP) {
          observed.add(sampleHeroAttackPrep(r, delay).stage)
        }
        expect([...observed].filter(s => s !== 'none')).toEqual(['windup', 'hold'])
      }
    }
  })

  it('does not claim prep for corrupted nonfinite cooldown data', () => {
    for (const invalid of [NaN, Infinity, -Infinity]) {
      expect(sampleHeroAttackPrep(invalid, .5)).toEqual({ stage: 'none' })
      expect(sampleHeroAttackPrep(.03, invalid)).toEqual({ stage: 'none' })
    }
  })

  it('keeps cooldown action progress independent of idle/run phase and preserves real release', () => {
    const s = setup('ranger')
    const hero = s.hero!
    hero.delay = .5
    hero.attack = .08
    expect(sampleHeroAnimation(s, hero)).toMatchObject({ pose: 'idle', phase: 0,
      actionStage: 'windup', actionPhase: expect.closeTo(.5, 10) })
    s.worldClock += .4
    expect(sampleHeroAnimation(s, hero)).toMatchObject({ pose: 'idle', phase: expect.closeTo(.3, 10),
      actionStage: 'windup', actionPhase: expect.closeTo(.5, 10) })
    hero.moveAmount = 1
    hero.step = Math.PI / 2
    hero.attack = .02
    expect(sampleHeroAnimation(s, hero)).toMatchObject({ pose: 'run', phase: .25, frame: 2,
      actionStage: 'hold', actionPhase: .5 })
    expect(hero.attack).toBe(.02)
    expect(hero.delay).toBe(.5)

    hero.strike = .29
    const release = sampleHeroAnimation(s, hero)
    expect(release).toMatchObject({ pose: 'attack', phase: 0, actionStage: 'release' })
    expect(release).not.toHaveProperty('actionPhase')
    hero.strike = .12
    const recover = sampleHeroAnimation(s, hero)
    expect(recover).toMatchObject({ pose: 'attack', actionStage: 'recover' })
    expect(recover).not.toHaveProperty('actionPhase')
  })

  it('native preview does not feint into empty space or turn a traveling body away from its stride', () => {
    const s = setup('ranger'), hero = s.hero!
    hero.attack = .02
    const idle = sampleHeroAnimation(s, hero)
    expect(idle).toMatchObject({ pose: 'idle', direction: 0, actionStage: 'hold' })
    expect(aimNativePreparation(idle, undefined)).toMatchObject({ direction: 0, actionStage: 'none', actionPhase: undefined })
    expect(aimNativePreparation(idle, -Math.PI / 2)).toMatchObject({ direction: 6, actionStage: 'hold' })
    expect(sampleHeroAnimation(s, hero).direction).toBe(0)
    hero.moveAmount = 1; hero.vx = 10; hero.step = Math.PI
    const run = sampleHeroAnimation(s, hero)
    expect(aimNativePreparation(run, Math.PI)).toMatchObject({ pose: 'run', phase: .5, direction: 0, actionStage: 'none' })
    expect(aimNativePreparation(run, 0)).toBe(run)
  })

  it('does not publish prep phase for pause, reduced motion, injury, dash, or Q', () => {
    const s = setup('wizard')
    const hero = s.hero!
    hero.attack = .01
    for (const mode of ['paused', 'level'] as const) {
      s.mode = mode
      const paused = sampleHeroAnimation(s, hero)
      expect(paused).toMatchObject({ frame: 0, phase: 0, actionStage: 'none' })
      expect(paused).not.toHaveProperty('actionPhase')
    }
    s.mode = 'play'
    expect(sampleHeroAnimation(s, hero, true)).not.toHaveProperty('actionPhase')
    hero.inv = .7
    expect(sampleHeroAnimation(s, hero)).not.toHaveProperty('actionPhase')
    hero.dash = .15
    expect(sampleHeroAnimation(s, hero)).not.toHaveProperty('actionPhase')
    markHeroSpecialAnimation(hero, s.worldClock)
    const special = sampleHeroAnimation(s, hero)
    expect(special).toMatchObject({ pose: 'cast', special: true, actionStage: 'release' })
    expect(special).not.toHaveProperty('actionPhase')
  })

  it.each(['knight', 'ranger', 'wizard'] as const)('%s has idle, run, dash, damage, death and victory states', (job) => {
    const s = setup(job)
    const hero = s.hero!
    expect(sampleHeroAnimation(s, hero).pose).toBe('idle')
    hero.moveAmount = 0.8
    expect(sampleHeroAnimation(s, hero).pose).toBe('run')
    hero.dash = 0.2
    expect(sampleHeroAnimation(s, hero).pose).toBe('dash')
    hero.dash = 0
    hero.inv = 0.7
    expect(sampleHeroAnimation(s, hero).pose).toBe('hurt')
    hero.hp = 0
    expect(sampleHeroAnimation(s, hero).pose).toBe('death')
    hero.hp = 1
    s.mode = 'result'
    expect(sampleHeroAnimation(s, hero).pose).toBe('victory')
  })

  it.each(['shadowblade', 'spirit-summoner', 'crimson-paladin'] as const)('%s samples actual dash travel in all eight octants', id => {
    for (const reduced of [false, true]) {
      for (let direction = 0; direction < 8; direction++) {
        const s = setup(id === 'spirit-summoner' ? 'wizard' : 'knight')
        s.heroId = id
        const hero = s.hero!
        // Prime the previous direction with East before changing dash travel.
        hero.vx = 80; hero.vy = 0; hero.moveAmount = 1
        expect(sampleHeroAnimation(s, hero, reduced).direction).toBe(0)
        hero.dash = 0.2
        hero.vx = 80 * Math.cos(direction * Math.PI / 4)
        hero.vy = 80 * Math.sin(direction * Math.PI / 4)
        expect(sampleHeroAnimation(s, hero, reduced)).toMatchObject({ pose: 'dash', direction })
        hero.vx = 0; hero.vy = 0
        expect(sampleHeroAnimation(s, hero, reduced).direction).toBe(direction)
      }
    }
  })

  it('uses casting for wizard and weapon attacks for knight and ranger', () => {
    for (const job of ['knight', 'ranger', 'wizard'] as const) {
      const s = setup(job)
      s.hero!.strike = 0.2
      expect(sampleHeroAnimation(s, s.hero!).pose).toBe(job === 'wizard' ? 'cast' : 'attack')
    }
  })

  it('gives damage and dash higher priority than a simultaneous attack', () => {
    const s = setup()
    s.hero!.strike = 0.22
    s.hero!.inv = 0.79
    expect(sampleHeroAnimation(s, s.hero!).pose).toBe('hurt')
    s.hero!.dash = 0.15
    expect(sampleHeroAnimation(s, s.hero!).pose).toBe('dash')
  })

  it('advances run frames with foot distance and resets to attack phase on transition', () => {
    const s = setup()
    const hero = s.hero!
    hero.moveAmount = 0.9
    hero.step = 0
    const first = sampleHeroAnimation(s, hero)
    hero.step = Math.PI / 2
    const second = sampleHeroAnimation(s, hero)
    expect(second.pose).toBe('run')
    expect(second.frame).not.toBe(first.frame)
    hero.strike = 0.29
    expect(sampleHeroAnimation(s, hero).frame).toBe(0)
    hero.strike = 0.12
    expect(sampleHeroAnimation(s, hero).frame).toBeGreaterThan(0)
    hero.strike = 0
    hero.step = 0
    expect(sampleHeroAnimation(s, hero).frame).toBe(first.frame)
  })

  it('plays the 12-frame skill at the activation heading while ordinary auto-aim remains live', () => {
    const s = setup('wizard')
    s.heroId = 'spirit-summoner'
    const hero = s.hero!
    const hp = hero.hp
    hero.aimAngle = Math.PI / 4
    markHeroSpecialAnimation(hero, s.worldClock)
    expect(sampleHeroAnimation(s, hero)).toMatchObject({ pose: 'cast', special: true, frame: 0, count: 12, direction: 1 })
    expect(peekHeroSpecialVisualDirection(s, hero)).toBe(1)
    hero.aimAngle = Math.PI
    hero.strike = .2
    s.worldClock += 0.28
    const mid = sampleHeroAnimation(s, hero)
    expect(mid.special).toBe(true)
    expect(mid.direction).toBe(1)
    expect(mid.frame).toBeGreaterThan(0)
    expect(hero.aimAngle).toBe(Math.PI)
    expect(hero.hp).toBe(hp)
    s.worldClock += 0.4
    expect(peekHeroSpecialVisualDirection(s, hero)).toBeUndefined()
    expect(sampleHeroAnimation(s, hero)).toMatchObject({ special: false, direction: 4 })
  })

  it('freezes at a stable representative frame in reduced-motion and paused modes', () => {
    const s = setup('wizard')
    s.hero!.strike = 0.14
    expect(sampleHeroAnimation(s, s.hero!, true)).toMatchObject({ pose: 'cast', frame: 0, reducedMotion: true })
    s.hero!.strike = 0
    s.hero!.moveAmount = 1
    s.hero!.step = 4
    s.mode = 'paused'
    expect(sampleHeroAnimation(s, s.hero!).frame).toBe(0)
  })
})

describe('render contract', () => {
  it('uses multiple coherent source strips while running rather than scaling a whole-body image', () => {
    const s = setup('ranger')
    s.hero!.moveAmount = 1
    s.hero!.step = 2
    const { ctx } = createFakeCtx()
    const spy = vi.spyOn(ctx, 'drawImage')
    const source = document.createElement('canvas')
    source.width = 340
    source.height = 390
    const layers = createRigidWeaponLayers(source, 'ranger', fakeCanvasFactory().make)!
    drawRigSprite(ctx, source, 111, 144, s.hero!, sampleHeroAnimation(s, s.hero!), 'ranger', layers)
    expect(spy.mock.calls.filter(args => args[0] === layers.body && (args as unknown[]).length === 9).length).toBeGreaterThan(8)
    expect(spy.mock.calls.filter(args => args[0] === layers.weapon && (args as unknown[]).length === 5)).toHaveLength(1)
  })

  it('draws one intact original sprite when reduced motion is enabled', () => {
    const s = setup()
    s.hero!.moveAmount = 1
    const { ctx } = createFakeCtx()
    const spy = vi.spyOn(ctx, 'drawImage')
    drawRigSprite(ctx, fakeImage(true), 108, 134, s.hero!, sampleHeroAnimation(s, s.hero!, true))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0]).toHaveLength(5)
  })
})
