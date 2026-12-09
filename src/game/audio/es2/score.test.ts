import { describe, expect, it } from 'vitest'
import type { ToneFn } from '../music'
import { createEs2Score, ES2_SCENES } from './score'

type Note = { midi: number; at: number; duration: number; gain: number; bus: string }
const recording = () => {
  const notes: Note[] = []
  const tone: ToneFn = (midi, at, duration, gain, _wave, bus) => {
    notes.push({ midi, at, duration, gain, bus })
  }
  return { notes, tone }
}

describe('original adaptive score', () => {

  it.each(['combat', 'battle', 'elite', 'boss'] as const)('keeps the %s lead audible with bounded note gain', scene => {
    const { notes, tone } = recording()
    const score = createEs2Score()
    score.change(scene, 0)
    score.schedule(0, tone, 1)
    expect(notes.some(n => n.gain >= 0.10)).toBe(true)
    expect(notes.every(n => n.gain <= 0.14 && n.bus === 'music')).toBe(true)
  })

  it('keeps the opening theme distinct, sparse and softer than combat without silencing the lead', () => {
    const capture = (scene: 'exploration' | 'combat') => {
      const { notes, tone } = recording()
      const score = createEs2Score()
      score.change(scene, 0)
      for (let i = 0; i < 160; i++) score.schedule(i / 20, tone, 1)
      return notes
    }
    const opening = capture('exploration'), combat = capture('combat')
    expect(opening.map(n => n.midi)).toContain(62)
    expect(opening.map(n => n.midi)).toContain(69)
    expect(Math.max(...opening.map(n => n.gain))).toBeCloseTo(.067)
    expect(opening.length).toBeLessThan(combat.length * .6)
    expect(opening.every(n => n.bus === 'music')).toBe(true)
    expect(combat.some(n => n.gain >= .10)).toBe(true)
  })

  it('covers all eight moods with distinct deterministic phrases', () => {
    expect(ES2_SCENES).toEqual(['menu', 'exploration', 'combat', 'battle', 'elite', 'boss', 'victory', 'defeat'])
    const capture = (scene: (typeof ES2_SCENES)[number]) => {
      const { notes, tone } = recording()
      const score = createEs2Score()
      score.change(scene, 0)
      const groups: string[] = []
      // Exploration and combat share a downbeat. Compare a short phrase,
      // using a fine-grained fake clock so authored timing stays untouched.
      for (let ms = 0; ms <= 4000 && groups.length < 4; ms += 50) {
        const before = notes.length
        score.schedule(ms / 1000, tone, 1)
        if (notes.length > before) groups.push(notes.slice(before).map(n => n.midi).join(','))
      }
      expect(groups).toHaveLength(4)
      expect(notes.every(n => n.bus === 'music')).toBe(true)
      return groups.join('|')
    }
    const phrases = ES2_SCENES.map(capture)
    expect(new Set(phrases).size).toBe(ES2_SCENES.length)
    expect(ES2_SCENES.map(capture)).toEqual(phrases)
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
