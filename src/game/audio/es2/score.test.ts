import { describe, expect, it } from 'vitest'
import type { ToneFn } from '../music'
import { createEs2Score, ES2_SCENES, trialScoreScene } from './score'

type Note = { midi: number; at: number; duration: number; gain: number; bus: string }
const recording = () => {
  const notes: Note[] = []
  const tone: ToneFn = (midi, at, duration, gain, _wave, bus) => {
    notes.push({ midi, at, duration, gain, bus })
  }
  return { notes, tone }
}

describe('original adaptive score', () => {

  it.each(['exploration', 'combat', 'battle', 'elite', 'boss'] as const)('keeps the %s lead audible with bounded note gain', scene => {
    const { notes, tone } = recording()
    const score = createEs2Score()
    score.change(scene, 0)
    score.schedule(0, tone, 1)
    expect(notes.some(n => n.gain >= 0.10)).toBe(true)
    expect(notes.every(n => n.gain <= 0.14 && n.bus === 'music')).toBe(true)
  })

  it.each(['exploration', 'combat'] as const)('arranges %s as a layered 32-step dark-fantasy phrase', scene => {
    const { notes, tone } = recording()
    const score = createEs2Score()
    score.change(scene, 0)
    score.schedule(0, tone, 1)
    expect(notes.length).toBeGreaterThanOrEqual(6)
    const opening = notes.filter(n => n.gain >= 0.10).map(n => n.midi)
    const beat = scene === 'exploration' ? 0.40 : 0.28
    for (let i = 1; i <= 16; i++) score.schedule(i * beat, tone, 1)
    const secondHalf = notes.filter(n => Math.abs(n.at - 16 * beat) < 0.01 && n.gain >= 0.10).map(n => n.midi)
    expect(secondHalf).not.toEqual(opening)
    expect(notes.every(n => n.bus === 'music' && n.gain <= 0.14)).toBe(true)
  })

  it('covers all 12 moods with distinct deterministic phrases', () => {
    expect(ES2_SCENES).toEqual(['menu', 'exploration', 'combat', 'battle', 'elite', 'boss', 'victory', 'defeat', 'apex-fair', 'apex-hero', 'apex-mythic', 'apex-daily'])
    const openings = ES2_SCENES.map(scene => {
      const { notes, tone } = recording()
      const score = createEs2Score()
      score.change(scene, 0)
      score.schedule(0, tone, 1)
      expect(notes.length).toBeGreaterThan(0)
      expect(notes.every(n => n.bus === 'music')).toBe(true)
      return notes.map(n => n.midi).join(',')
    })
    expect(new Set(openings).size).toBe(ES2_SCENES.length)
  })

  it('crossfades old and new themes without an abrupt gain jump', () => {
    const { notes, tone } = recording()
    const score = createEs2Score()
    score.change('exploration', 0)
    score.schedule(0, tone, 1)
    score.change('boss', 1)
    score.schedule(1, tone, 1)
    const during = notes.filter(n => n.at >= 1)
    expect(during.length).toBeGreaterThan(0)
    expect(during.every(n => n.gain > 0 && n.gain <= 0.14)).toBe(true)
    expect(during.some(n => n.gain < 0.04)).toBe(true)
    // The first boss downbeat must be scheduled during the fade, not silently skipped.
    expect(during.some(n => n.midi === 60)).toBe(true)
    score.schedule(2.5, tone, 1)
    expect(score.currentScene).toBe('boss')
    expect(score.fadingFrom).toBe(null)
  })

  it('never schedules the same beat twice and bounds work after large clock jumps', () => {
    const { notes, tone } = recording()
    const score = createEs2Score()
    score.change('battle', 0)
    score.schedule(0, tone, 1)
    const first = notes.length
    score.schedule(0.01, tone, 1)
    expect(notes).toHaveLength(first)
    score.schedule(7000, tone, 1)
    expect(notes.length - first).toBeLessThanOrEqual(20)
    expect(notes.every(n => Number.isFinite(n.at) && Number.isFinite(n.gain))).toBe(true)
  })

  it('resets scheduling after interruption and only resumes when explicitly called', () => {
    const { notes, tone } = recording()
    const score = createEs2Score()
    score.change('menu', 0)
    score.schedule(0, tone, 1)
    score.interrupt()
    const count = notes.length
    score.schedule(20, tone, 1)
    expect(notes).toHaveLength(count)
    score.resume(20)
    score.schedule(20, tone, 1)
    expect(notes.length).toBeGreaterThan(count)
    score.dispose()
    const disposedCount = notes.length
    score.schedule(21, tone, 1)
    expect(notes).toHaveLength(disposedCount)
  })

  it('respects independent music level and produces no zero-volume notes', () => {
    const { notes, tone } = recording()
    const score = createEs2Score()
    score.change('elite', 0)
    score.schedule(0, tone, 0)
    expect(notes).toHaveLength(0)
    score.schedule(0.5, tone, 0.4)
    expect(notes.every(n => n.gain <= 0.14 * 0.4)).toBe(true)
  })
})


it('selects only the active trial score, preserves normal play and prioritizes a live boss', () => {
  expect(trialScoreScene("boss", "apex-mythic-v1")).toBe("boss")
  expect(trialScoreScene("combat", "apex-fair-v1")).toBe("apex-fair")
  expect(trialScoreScene("calm", "apex-hero-v1")).toBe("apex-hero")
  expect(trialScoreScene("calm", "apex-mythic-v1")).toBe("apex-mythic")
  expect(trialScoreScene("combat", "apex-daily-v1")).toBe("apex-daily")
  expect(trialScoreScene("combat", undefined)).toBe("combat")
  expect(trialScoreScene("calm", "unknown")).toBe("exploration")
})
