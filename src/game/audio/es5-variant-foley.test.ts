import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { createAudioSystem } from './engine'
import { FakeAudioContext } from './fakeAudio'
import { renderEs5VariantFoley, ES5_VARIANT_FOLEY_STAGES } from './es5-variant-foley'

import { renderEs5GateFoley } from './es5-gate-foley'
import { resolveRunConfig } from '../content/difficulty/run-config'
import { createFactionBridge } from '../content/enemies/integration'
import { createHero, createState } from '../state'
import type { GameHooks } from '../types'

const rms = (samples: Float32Array): number => Math.sqrt(samples.reduce((energy, value) => energy + value * value, 0) / samples.length)
const hash = (samples: Float32Array): string => createHash('sha256').update(new Uint8Array(samples.buffer)).digest('hex')

describe('identity-specific ES5 variant foley', () => {
  it.each([44100, 48000])('authors all 30 finite distinctive cues at %d Hz', rate => {
    const digests = new Set<string>()
    for (let variant = 0; variant < 10; variant++) {
      for (const stage of ES5_VARIANT_FOLEY_STAGES) {
        const sound = renderEs5VariantFoley(stage, variant, rate)!
        expect(sound.length / rate).toBeLessThanOrEqual(.48)
        expect(sound.length / rate).toBeGreaterThanOrEqual(.3)
        expect(sound.every(Number.isFinite)).toBe(true)
        expect(sound.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0)).toBeLessThanOrEqual(.85)
        expect(rms(sound)).toBeGreaterThan(.012)
        expect(rms(sound.subarray(Math.round(rate * .12), Math.round(rate * .22)))).toBeGreaterThan(.004)
        expect(sound[0]).toBe(0)
        expect(sound.at(-1)).toBe(0)
        expect(hash(sound)).toBe(hash(renderEs5VariantFoley(stage, variant, rate)!))
        digests.add(hash(sound))
      }
    }
    expect(digests.size).toBe(30)
    expect(renderEs5VariantFoley('warning', -1, rate)).toBeUndefined()
    expect(renderEs5VariantFoley('release', 10, rate)).toBeUndefined()
    expect(renderEs5VariantFoley('death', 1.2, rate)).toBeUndefined()
  })

  it('prepares off the playback path and plays exactly one finite source, respecting cooldown and mute', () => {
    vi.useFakeTimers()
    const ctx = new FakeAudioContext()
    const bgm = { volume: 0, currentTime: 0, paused: true, play: async () => {}, pause: () => {} }
    const audio = createAudioSystem({ bgm, createContext: () => ctx, storage: null })
    try {
      audio.prepareEs5VariantAudio?.()
      expect(ctx.buffers).toHaveLength(0)
      audio.wake()
      expect(ctx.buffers).toHaveLength(0)
      vi.runAllTimers()
      expect(ctx.sources).toHaveLength(0)
      const buffers = ctx.buffers.length, oscillators = ctx.oscillators.length
      expect(buffers).toBeGreaterThanOrEqual(30)
      audio.playSfx('es5-variant-release', 4)
      audio.playSfx('es5-variant-release', 5)
      expect(ctx.sources).toHaveLength(1)
      expect(ctx.sources[0]?.loop).toBe(false)
      expect(ctx.sources[0]?.buffer?.data).toEqual(renderEs5VariantFoley('release', 4, 48000))
      expect(ctx.oscillators).toHaveLength(oscillators)
      expect(ctx.buffers).toHaveLength(buffers)
      audio.toggleSfx()
      audio.playSfx('es5-variant-death', 4)
      expect(ctx.sources).toHaveLength(1)
    } finally {
      audio.dispose()
      vi.useRealTimers()
    }
  })

  it('routes an actual D2 Night Sniper windup, release and kill to exactly its three authored buffers', () => {
    vi.useFakeTimers()
    const ctx = new FakeAudioContext()
    const bgm = { volume: 0, currentTime: 0, paused: true, play: async () => {}, pause: () => {} }
    const audio = createAudioSystem({ bgm, createContext: () => ctx, storage: null })
    const hooks: GameHooks = { sfx: audio.playSfx, message() {}, offerUpgrades() {}, end() {} }
    try {
      audio.prepareEs5VariantAudio?.()
      audio.wake()
      vi.runAllTimers()
      const state = createState()
      state.mode = 'play'
      state.hero = createHero('knight')
      state.W = 960; state.H = 640
      state.difficulty = resolveRunConfig('standard', 'd2', true, ['d2'])
      const factions = createFactionBridge({ random: () => .4, lineOfSight: () => true })
      const actor = factions.spawn(state, 'dark-archer', state.hero.x + 200, state.hero.y, { variant: 'night-sniper' })!
      actor.speed = 0
      factions.tick(state, .01, hooks)
      ctx.currentTime = 1
      factions.tick(state, 2, hooks)
      ctx.currentTime = 2
      factions.hitFaction(state, actor, 10000, state.hero.x, state.hero.y, hooks)
      factions.hitFaction(state, actor, 10000, state.hero.x, state.hero.y, hooks)
      expect(state.kill).toBe(1)
      const expected = ES5_VARIANT_FOLEY_STAGES.map(stage => renderEs5VariantFoley(stage, 2, 48000)!)
      const lengths = new Set(expected.map(pcm => pcm.length))
      // Ordinary contact feedback can coexist with the enemy's fatal one-shot.
      const variantSources = ctx.sources.filter(source => source.buffer && lengths.has(source.buffer.data.length))
      expect(variantSources.map(source => hash(source.buffer!.data))).toEqual(expected.map(hash))
    } finally {
      audio.dispose()
      vi.useRealTimers()
    }
  })

  it('falls back immediately for a cold cue, never replaying it when preparation finishes', () => {
    vi.useFakeTimers()
    const ctx = new FakeAudioContext()
    const bgm = { volume: 0, currentTime: 0, paused: true, play: async () => {}, pause: () => {} }
    const audio = createAudioSystem({ bgm, createContext: () => ctx, storage: null })
    try {
      audio.wake()
      audio.playSfx('es5-variant-warning', 1)
      expect(ctx.oscillators).toHaveLength(3)
      expect(ctx.sources).toHaveLength(0)
      vi.runAllTimers()
      expect(ctx.sources).toHaveLength(0)
      ctx.currentTime = 1
      audio.playSfx('es5-variant-warning', 1)
      expect(ctx.sources).toHaveLength(1)
      expect(ctx.oscillators).toHaveLength(3)
    } finally {
      audio.dispose()
      vi.useRealTimers()
    }
  })
})

describe('ES5 expedition portal audio', () => {
  it('keeps a short authored opening cue on the shared SFX bus without restarting music', () => {
    vi.useFakeTimers()
    const ctx = new FakeAudioContext()
    const bgm = { volume: 0, currentTime: 13, paused: false, play: vi.fn(async () => {}), pause: vi.fn() }
    const audio = createAudioSystem({ bgm, createContext: () => ctx, storage: null })
    try {
      // A first cold click gets a bounded unique fallback, never a late duplicate.
      audio.wake()
      audio.playSfx('scene', 5)
      expect(ctx.oscillators).toHaveLength(3)
      vi.runAllTimers()
      expect(ctx.sources).toHaveLength(0)
      bgm.play.mockClear(); bgm.pause.mockClear()
      ctx.currentTime = 1
      audio.playSfx('scene', 5)
      expect(ctx.sources).toHaveLength(1)
      expect(ctx.sources[0]?.buffer?.data).toEqual(renderEs5GateFoley(48000))
      expect(ctx.oscillators).toHaveLength(3)
      expect(bgm.play).not.toHaveBeenCalled()
      expect(bgm.pause).not.toHaveBeenCalled()
      expect(bgm.currentTime).toBe(13)
      ctx.currentTime = 2
      audio.playSfx('scene')
      expect(ctx.sources).toHaveLength(1)
      expect(ctx.oscillators.length).toBeGreaterThan(3)
    } finally {
      audio.dispose()
      vi.useRealTimers()
    }
  })
})
