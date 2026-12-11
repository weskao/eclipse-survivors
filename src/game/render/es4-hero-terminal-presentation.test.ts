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

  it('finishes every authored cel through bounded ordinary rendering jank', () => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('wizard')
    expect(clock.begin(hero, 'death', 2, () => 'ready')).toBe(true)
    // A busy portrait canvas can temporarily render at only 7–8 FPS.
    const frames = []
    for (const elapsed of [0, 140, 280, 420, 560, 700, 840, 980]) {
      expect(clock.beforePaint(1000 + elapsed, hero, true)).toBe(true)
      const anim = clock.sample(hero)!
      frames.push(anim.frame)
      clock.painted(hero, anim)
    }
    expect(frames).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(clock.beforePaint(2120, hero, true)).toBe(false)
  })

  it('does not skip the tail cels after one foreground render hitch', () => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('wizard')
    expect(clock.begin(hero, 'death', 2, () => 'ready')).toBe(true)
    const frames = []
    // Rendering remains permitted and visible throughout; one isolated
    // 360 ms frame does not warrant cutting off a successfully started pose.
    for (const elapsed of [0, 80, 160, 240, 320, 680, 740, 800, 860]) {
      expect(clock.beforePaint(1000 + elapsed, hero, true)).toBe(true)
      const anim = clock.sample(hero)!
      frames.push(anim.frame)
      clock.painted(hero, anim)
    }
    expect([...new Set(frames)]).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(clock.beforePaint(1920, hero, true)).toBe(false)
  })

  it('lets one nearly complete visible fall paint its missing last cel on a slow phone', () => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('knight')
    clock.begin(hero, 'death', 4, () => 'ready')
    const frames: number[] = []
    for (const elapsed of [0, 65, 270, 475, 680, 885, 1090, 1295, 1500]) {
      expect(clock.beforePaint(1000+elapsed, hero, true)).toBe(true)
      const anim=clock.sample(hero)!
      frames.push(anim.frame)
      clock.painted(hero, anim)
    }
    expect(frames).toEqual([0,0,1,2,3,4,5,6,7])
    expect(clock.beforePaint(2550, hero, true)).toBe(false)
  })

  it('fails open at a hard terminal ceiling if the viewport never finishes drawing', () => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('wizard')
    clock.begin(hero, 'death', 2, () => 'ready')
    for (let t = 0; t <= 1250; t += 250) {
      expect(clock.beforePaint(1000 + t, hero, true)).toBe(true)
      clock.painted(hero, clock.sample(hero)!)
    }
    expect(clock.beforePaint(2500, hero, true)).toBe(false)
  })

  it('does not gate results without an exact pack and bounds decode wait', () => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('knight')
    expect(clock.begin(hero, 'death', 2, undefined)).toBe(false)
    expect(clock.begin(hero, 'death', 2, () => 'unavailable')).toBe(false)
    expect(clock.begin(hero, 'death', 2, () => 'loading')).toBe(true)
    expect(clock.beforePaint(100, hero, true)).toBe(true)
    expect(clock.sample(hero)).toBeUndefined()
    expect(clock.beforePaint(599, hero, true)).toBe(true)
    expect(clock.sample(hero)).toBeUndefined()
    expect(clock.beforePaint(600, hero, true)).toBe(false)
    // Existing heroes keep the ordinary victory cutoff.
    expect(clock.begin(hero, 'victory', 2, () => 'loading')).toBe(true)
    expect(clock.beforePaint(700, hero, true)).toBe(true)
    expect(clock.beforePaint(999, hero, true)).toBe(true)
    expect(clock.beforePaint(1000, hero, true)).toBe(false)
    // The opted-in exact late turning pose has its own hard deadline.
    expect(clock.begin(hero, 'victory', 2, () => 'loading', true)).toBe(true)
    expect(clock.beforePaint(2000, hero, true)).toBe(true)
    expect(clock.beforePaint(2649, hero, true)).toBe(true)
    expect(clock.beforePaint(2650, hero, true)).toBe(false)
  })

  it('plays all eight defeat cels when a real late turn needs a cold decode', () => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('wizard')
    let loaded = false
    expect(clock.begin(hero, 'death', 5, () => loaded ? 'ready' : 'loading')).toBe(true)
    expect(clock.beforePaint(1000, hero, true)).toBe(true)
    for (const elapsed of [120, 241, 316, 355]) {
      expect(clock.beforePaint(1000+elapsed, hero, true)).toBe(true)
      expect(clock.sample(hero)).toBeUndefined()
    }
    loaded = true
    const frames: number[] = []
    for (let index=0; index<8; index++) {
      expect(clock.beforePaint(1470+100*index, hero, true)).toBe(true)
      const anim=clock.sample(hero)!
      frames.push(anim.frame)
      clock.painted(hero, anim)
    }
    expect(frames).toEqual([0,1,2,3,4,5,6,7])
    expect(clock.beforePaint(2270, hero, true)).toBe(false)
  })

  it('holds a genuine late victory turn for the exact facing to finish decoding', () => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('wizard')
    let loaded = false
    expect(clock.begin(hero, 'victory', 5, () => loaded ? 'ready' : 'loading', true)).toBe(true)
    expect(clock.beforePaint(1000, hero, true)).toBe(true)
    for (const elapsed of [120, 241, 316, 421, 531]) {
      expect(clock.beforePaint(1000 + elapsed, hero, true)).toBe(true)
      expect(clock.sample(hero)).toBeUndefined()
    }
    loaded = true
    for (let index = 0; index < 8; index++) {
      expect(clock.beforePaint(1590 + 150 * index, hero, true)).toBe(true)
      const cel = clock.sample(hero)!
      expect(cel).toMatchObject({ pose: 'victory', direction: 5, frame: index, count: 8 })
      clock.painted(hero, cel)
    }
    expect(clock.beforePaint(2790, hero, true)).toBe(false)
  })

  it('starts at cel zero when a registered pack finishes loading', () => {
    const clock = createHeroTerminalPresentation()
    const hero = createHero('knight')
    let loaded = false
    clock.begin(hero, 'death', 6, () => loaded ? 'ready' : 'loading')
    expect(clock.beforePaint(100, hero, true)).toBe(true)
    loaded = true
    expect(clock.beforePaint(336, hero, true)).toBe(true)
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
    expect(clock.beforePaint(545, hero, true)).toBe(false)
    clock.begin(hero, 'death', 2, () => 'ready')
    expect(clock.beforePaint(100, createHero('knight'), true)).toBe(false)
    expect(clock.sample(hero)).toBeUndefined()
  })
})
