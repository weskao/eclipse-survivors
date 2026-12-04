import { expect, it } from 'vitest'
import { BOSS_DEFINITIONS } from '../content/bosses/definitions'
import { BOSS_DEATH_PROFILES, renderBossDeathSample } from './boss-death-sample'

it('covers every registered boss with a different bounded deterministic one-shot', () => {
  const ids = Object.keys(BOSS_DEFINITIONS) as (keyof typeof BOSS_DEFINITIONS)[]
  expect(Object.keys(BOSS_DEATH_PROFILES).sort()).toEqual([...ids].sort())
  const signatures = new Set<string>()
  for (const id of ids) {
    for (const rate of [44100, 48000]) {
      const pcm = renderBossDeathSample(id, rate)
      expect(pcm.length).toBe(Math.ceil(rate * BOSS_DEATH_PROFILES[id].seconds))
      expect(pcm[0]).toBe(0)
      expect(Math.abs(pcm.at(-1)!)).toBe(0)
      let peak = 0
      for (const v of pcm) {
        if (!Number.isFinite(v)) throw new Error('Non-finite PCM')
        peak = Math.max(peak, Math.abs(v))
      }
      expect(peak).toBeCloseTo(.72)
      expect(pcm).toEqual(renderBossDeathSample(id, rate))
      signatures.add(Array.from(pcm.slice(1000, 1020)).join(','))
    }
  }
  expect(signatures.size).toBe(ids.length * 2)
})
