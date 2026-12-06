import { describe, expect, it } from 'vitest'
import { createHero } from '../state'
import { createHeroTerminalPresentation } from './es4-hero-terminal-presentation'

describe('terminal Battle Canvas presentation', () => {
  it.each([['death', 800], ['victory', 1200]] as const)('plays eight distinct %s cels and releases results on time', (pose, duration) => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('knight')
    expect(clock.begin(hero, pose, 5, () => 'ready')).toBe(true)
    const frames = new Set<number>()
    for (let elapsed = 0; elapsed < duration; elapsed += 16) {
      expect(clock.beforePaint(1000 + elapsed, hero, true)).toBe(true)
      const anim = clock.sample(hero)!
      expect(anim).toMatchObject({ pose, direction: 5, count: 8 })
      frames.add(anim.frame)
      clock.painted(hero, anim)
    }
    expect([...frames]).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(clock.beforePaint(1000 + duration, hero, true)).toBe(false)
    expect(clock.sample(hero)).toBeUndefined()
  })

  it('does not gate results without an exact pack and bounds decode wait', () => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('knight')
    expect(clock.begin(hero, 'death', 2, undefined)).toBe(false)
    expect(clock.begin(hero, 'death', 2, () => 'unavailable')).toBe(false)
    expect(clock.begin(hero, 'death', 2, () => 'loading')).toBe(true)
    expect(clock.beforePaint(100, hero, true)).toBe(true)
    expect(clock.sample(hero)).toBeUndefined()
    expect(clock.beforePaint(280, hero, true)).toBe(false)
  })

  it('starts at cel zero when a registered pack finishes loading', () => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('knight')
    let loaded = false
    clock.begin(hero, 'death', 6, () => loaded ? 'ready' : 'loading')
    expect(clock.beforePaint(100, hero, true)).toBe(true)
    loaded = true
    expect(clock.beforePaint(225, hero, true)).toBe(true)
    expect(clock.sample(hero)).toMatchObject({ frame: 0, phase: 0 })
  })

  it('fails open for blocked presentation, missing draws, stalls, and replacement heroes', () => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('knight')
    clock.begin(hero, 'death', 2, () => 'ready')
    expect(clock.beforePaint(100, hero, false)).toBe(false)
    clock.begin(hero, 'death', 2, () => 'ready')
    clock.beforePaint(100, hero, true)
    expect(clock.beforePaint(116, hero, true)).toBe(false)
    clock.begin(hero, 'victory', 2, () => 'ready')
    clock.beforePaint(100, hero, true)
    clock.painted(hero, clock.sample(hero)!)
    expect(clock.beforePaint(500, hero, true)).toBe(false)
    clock.begin(hero, 'death', 2, () => 'ready')
    expect(clock.beforePaint(100, createHero('knight'), true)).toBe(false)
    expect(clock.sample(hero)).toBeUndefined()
  })
})
