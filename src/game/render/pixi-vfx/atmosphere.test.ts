import { describe, expect, it, vi } from 'vitest'
import { ATMOSPHERE_SLOTS, atmosphereCount, atmospherePose, atmosphereRequested, fitsAtmosphereSurface, paintBattleWeather } from './atmosphere'

describe('DEV Battle atmosphere', () => {
  it('is explicitly opt-in and only uses the GPU within a bounded surface', () => {
    expect(atmosphereRequested(false, '?es4PixiSceneQa=1')).toBe(false)
    expect(atmosphereRequested(true, '?es4HeroRigQa=1')).toBe(false)
    expect(atmosphereRequested(true, '?es4PixiSceneQa=0')).toBe(false)
    expect(atmosphereRequested(true, '?es4PixiSceneQa=1')).toBe(true)
    expect(fitsAtmosphereSurface(390, 844, 3)).toBe(true)
    expect(fitsAtmosphereSurface(1920, 1080, 2)).toBe(false)
    expect(fitsAtmosphereSurface(4097, 30, 1)).toBe(false)
    expect(fitsAtmosphereSurface(390, 844, NaN)).toBe(false)
  })

  it('plans deterministic, bounded weather with distinct palettes and readable center lighting', () => {
    const weather = ['sunshower', 'storm', 'snow', 'embers']
    for (const w of weather) {
      const count = atmosphereCount(w)
      expect(count).toBeLessThanOrEqual(ATMOSPHERE_SLOTS)
      expect(count).toBeGreaterThan(15)
      for (const clock of [0, 34.5, 1e6]) {
        const frame = { width: 390, height: 844, clock, weather: w }
        for (let i = 0; i < count; i++) {
          const pose = atmospherePose(frame, i)
          expect(pose).toEqual(atmospherePose(frame, i))
          expect(pose.alpha).toBeGreaterThan(0)
          expect(pose.alpha).toBeLessThan(.66)
          expect(pose.x).toBeGreaterThanOrEqual(-70)
          expect(pose.x).toBeLessThanOrEqual(460)
          expect(pose.y).toBeGreaterThanOrEqual(-70)
          expect(pose.y).toBeLessThanOrEqual(914)
        }
      }
    }
    const frames = weather.map(weather => atmospherePose({ width: 390, height: 844, clock: 0, weather }, 0))
    expect(new Set(frames.map(p => p.tint)).size).toBe(4)
    expect(frames.every(p => p.y < 844 * .4 && p.alpha < .18)).toBe(true)
    expect(atmospherePose({ width: 390, height: 844, clock: 0, weather: 'storm' }, 4).height)
      .toBeGreaterThan(atmospherePose({ width: 390, height: 844, clock: 0, weather: 'snow' }, 4).height)
  })

  it('submits one owner; loading, context loss or render errors use Canvas', () => {
    const canvas = vi.fn()
    paintBattleWeather(() => true, canvas)
    expect(canvas).not.toHaveBeenCalled()
    paintBattleWeather(undefined, canvas)
    paintBattleWeather(() => false, canvas)
    paintBattleWeather(() => { throw new Error('context lost') }, canvas)
    expect(canvas).toHaveBeenCalledTimes(3)
  })
})
