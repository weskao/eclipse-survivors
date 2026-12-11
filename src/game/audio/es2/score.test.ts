import { describe, expect, it } from 'vitest'
import type { ToneFn } from '../music'
import { createEs2Score, ES2_SCENES, trialScoreScene, difficultyScoreScene, mythicScoreScene, heroTrialScoreScene } from './score'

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

  it('covers all thirty-nine moods with distinct deterministic phrases', () => {
    expect(ES2_SCENES).toEqual(['menu', 'exploration', 'combat', 'battle', 'elite', 'boss', 'victory', 'defeat', 'total-eclipse', 'chapter-eclipse-devourer-1', 'chapter-eclipse-devourer-2', 'chapter-eclipse-devourer-3', 'shattered-heaven', 'chapter-celestial-archon-1', 'chapter-celestial-archon-2', 'chapter-celestial-archon-3', 'apex-fair', 'apex-hero', 'apex-mythic', 'apex-daily', 'intermission', 'abyss-endless', 'chaos', 'adventurer', 'veteran', 'mythic-abyss-monarch-1', 'mythic-abyss-monarch-2', 'mythic-abyss-monarch-3', 'mythic-frost-sovereign-1', 'mythic-frost-sovereign-2', 'mythic-frost-sovereign-3', 'mythic-infernal-titan-1', 'mythic-infernal-titan-2', 'mythic-infernal-titan-3', 'mythic-eclipse-seraph-1', 'mythic-eclipse-seraph-2', 'mythic-eclipse-seraph-3', 'hero-trial', 'build-lab'])
    const capture = (scene: (typeof ES2_SCENES)[number]) => {
      const { notes, tone } = recording()
      const score = createEs2Score()
      score.change(scene, 0)
      // Compare full deterministic passages: a shared downbeat is not a collision.
      for (let ms = 0; ms <= 8000; ms += 50) score.schedule(ms / 1000, tone, 1)
      expect(notes.length).toBeGreaterThan(4)
      expect(notes.every(n => n.bus === 'music')).toBe(true)
      return notes.map(n => n.midi + ':' + n.at.toFixed(2)).join(',')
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


it('selects only the active trial score, preserves normal play and prioritizes a live boss', () => {
  expect(trialScoreScene("boss", "apex-mythic-v1")).toBe("boss")
  expect(trialScoreScene("combat", "apex-fair-v1")).toBe("apex-fair")
  expect(trialScoreScene("calm", "apex-hero-v1")).toBe("apex-hero")
  expect(trialScoreScene("calm", "apex-mythic-v1")).toBe("apex-mythic")
  expect(trialScoreScene("combat", "apex-daily-v1")).toBe("apex-daily")
  expect(trialScoreScene("combat", undefined)).toBe("combat")
  expect(trialScoreScene("calm", "unknown")).toBe("exploration")
})

it.each(['intermission','abyss-endless','chaos'] as const)('scores %s with bounded music-only scheduling and no duplicate beat',scene=>{
  const {notes,tone}=recording(),score=createEs2Score()
  score.change(scene,0);score.schedule(0,tone,1)
  const n=notes.length
  expect(n).toBeGreaterThan(0)
  expect(notes.every(note=>note.bus==='music'&&Number.isFinite(note.midi)&&note.gain<=.14)).toBe(true)
  score.schedule(.01,tone,1);expect(notes).toHaveLength(n)
  score.schedule(100,tone,1);expect(notes.length-n).toBeLessThanOrEqual(20)
})

it('keeps D1 and ordinary boss music unchanged, and scores explicit D0/D2 runs',()=>{
  expect(difficultyScoreScene('calm', 'd0')).toBe('adventurer')
  expect(difficultyScoreScene('combat', 'd2')).toBe('veteran')
  expect(difficultyScoreScene('boss', 'd2')).toBe('boss')
  expect(difficultyScoreScene('calm', 'd1')).toBe('exploration')
  expect(difficultyScoreScene('combat', 'd1')).toBe('combat')
  expect(difficultyScoreScene('calm', undefined)).toBe('exploration')
})

it('selects authored mythic phases only in explicitly enabled encounters',()=>{
  expect(mythicScoreScene(true, 'abyss-monarch', 1)).toBe('mythic-abyss-monarch-1')
  expect(mythicScoreScene(false, 'abyss-monarch', 1)).toBeUndefined()
  expect(mythicScoreScene(true, 'abyss-monarch', 2)).toBe('mythic-abyss-monarch-2')
  expect(mythicScoreScene(false, 'abyss-monarch', 2)).toBeUndefined()
  expect(mythicScoreScene(true, 'abyss-monarch', 3)).toBe('mythic-abyss-monarch-3')
  expect(mythicScoreScene(false, 'abyss-monarch', 3)).toBeUndefined()
  expect(mythicScoreScene(true, 'frost-sovereign', 1)).toBe('mythic-frost-sovereign-1')
  expect(mythicScoreScene(false, 'frost-sovereign', 1)).toBeUndefined()
  expect(mythicScoreScene(true, 'frost-sovereign', 2)).toBe('mythic-frost-sovereign-2')
  expect(mythicScoreScene(false, 'frost-sovereign', 2)).toBeUndefined()
  expect(mythicScoreScene(true, 'frost-sovereign', 3)).toBe('mythic-frost-sovereign-3')
  expect(mythicScoreScene(false, 'frost-sovereign', 3)).toBeUndefined()
  expect(mythicScoreScene(true, 'infernal-titan', 1)).toBe('mythic-infernal-titan-1')
  expect(mythicScoreScene(false, 'infernal-titan', 1)).toBeUndefined()
  expect(mythicScoreScene(true, 'infernal-titan', 2)).toBe('mythic-infernal-titan-2')
  expect(mythicScoreScene(false, 'infernal-titan', 2)).toBeUndefined()
  expect(mythicScoreScene(true, 'infernal-titan', 3)).toBe('mythic-infernal-titan-3')
  expect(mythicScoreScene(false, 'infernal-titan', 3)).toBeUndefined()
  expect(mythicScoreScene(true, 'eclipse-seraph', 1)).toBe('mythic-eclipse-seraph-1')
  expect(mythicScoreScene(false, 'eclipse-seraph', 1)).toBeUndefined()
  expect(mythicScoreScene(true, 'eclipse-seraph', 2)).toBe('mythic-eclipse-seraph-2')
  expect(mythicScoreScene(false, 'eclipse-seraph', 2)).toBeUndefined()
  expect(mythicScoreScene(true, 'eclipse-seraph', 3)).toBe('mythic-eclipse-seraph-3')
  expect(mythicScoreScene(false, 'eclipse-seraph', 3)).toBeUndefined()
  expect(mythicScoreScene(true,'unknown',1)).toBeUndefined()
  expect(mythicScoreScene(true,'abyss-monarch',4)).toBeUndefined()
})

it('scores only the active hero trial or isolated build lab',()=>{
  expect(heroTrialScoreScene("boss", true, true)).toBe("boss")
  expect(heroTrialScoreScene("combat", true, false)).toBe("hero-trial")
  expect(heroTrialScoreScene("calm", false, true)).toBe("build-lab")
  expect(heroTrialScoreScene("combat", false, false)).toBe("combat")
  expect(heroTrialScoreScene("calm", false, false)).toBe("exploration")
})
