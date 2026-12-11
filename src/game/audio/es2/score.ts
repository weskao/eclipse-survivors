import type { ToneFn } from '../music'

/**
 * Original, procedural dark-fantasy themes. All pitches and phrases are authored
 * here: no streamed media, downloaded samples or third-party soundtrack.
 * The host audio engine owns the AudioContext, tone generator and volume bus.
 */
export const ES2_SCENES = [
  'menu', 'exploration', 'combat', 'battle', 'elite', 'boss', 'victory', 'defeat',
  'total-eclipse', 'chapter-eclipse-devourer-1', 'chapter-eclipse-devourer-2', 'chapter-eclipse-devourer-3',
  'shattered-heaven', 'chapter-celestial-archon-1', 'chapter-celestial-archon-2', 'chapter-celestial-archon-3',
  'apex-fair', 'apex-hero', 'apex-mythic', 'apex-daily',
  'intermission', 'abyss-endless', 'chaos',
  'adventurer', 'veteran',
  'mythic-abyss-monarch-1', 'mythic-abyss-monarch-2', 'mythic-abyss-monarch-3', 'mythic-frost-sovereign-1', 'mythic-frost-sovereign-2', 'mythic-frost-sovereign-3', 'mythic-infernal-titan-1', 'mythic-infernal-titan-2', 'mythic-infernal-titan-3', 'mythic-eclipse-seraph-1', 'mythic-eclipse-seraph-2', 'mythic-eclipse-seraph-3',
  'hero-trial', 'build-lab',
] as const
export type Es2Scene = typeof ES2_SCENES[number]

interface Theme {
  readonly melody: readonly (number | null)[]
  readonly roots: readonly number[]
  readonly beat: number
  readonly wave: OscillatorType
  readonly pressure: 0 | 1 | 2 | 3
  readonly oneShot?: boolean
}

// Distinct motifs: ceremonial menu, wandering exploration, ascending tension,
// rapid battle, dissonant elite warning, abyssal boss, resolution and lament.
const THEMES: Record<Es2Scene, Theme> = {
  menu: {
    melody: [69, 72, 76, 74, 72, 69, 67, 64, 69, 72, 77, 76, 74, 72, 69, null],
    roots: [45, 41, 43, 40], beat: 0.34, wave: 'triangle', pressure: 0,
  },
  exploration: {
    // Sparse D-minor processional: low string-like bed and a soft, resting motif.
    melody: [62, null, 65, null, 63, null, null, 67, 65, null, 62, null, 61, null, null, null,
      69, null, 65, null, 60, null, null, 65, 67, null, 62, null, 61, null, 64, null],
    roots: [38, 39, 34, 45, 38, 41, 43, 45], beat: 0.48, wave: 'sine', pressure: 0,
  },
  combat: {
    // Answer the exploration theme with quicker, martial phrases and a dominant cadence.
    melody: [62, 69, 65, 69, 63, 70, 67, 70, 65, 70, 74, 70, 69, 73, 76, 73,
      74, 77, 81, 77, 72, 69, 77, 72, 70, 74, 79, 74, 73, 76, 69, null],
    roots: [38, 39, 34, 45, 38, 41, 43, 45], beat: 0.28, wave: 'triangle', pressure: 1,
  },
  battle: {
    melody: [72, 76, 79, 76, 74, 72, 69, null, 72, 77, 81, 79, 77, 74, 72, 69],
    roots: [48, 46, 43, 45], beat: 0.225, wave: 'sawtooth', pressure: 2,
  },
  elite: {
    melody: [70, 73, 77, 76, 73, 70, 68, null, 70, 75, 78, 77, 73, 70, 65, null],
    roots: [46, 42, 44, 41], beat: 0.27, wave: 'triangle', pressure: 2,
  },
  boss: {
    melody: [60, 63, 67, 66, 63, 60, 58, 54, 60, 65, 68, 67, 65, 63, 58, null],
    roots: [36, 39, 34, 38], beat: 0.205, wave: 'sawtooth', pressure: 3,
  },
  'total-eclipse': {
    melody: [59,62,66,69,67,66,62,null,57,61,64,67,66,64,61,null],
    roots: [35,39,33,37], beat: 0.43, wave: 'triangle', pressure: 1,
  },
  'chapter-eclipse-devourer-1': {
    melody: [53,56,60,65,63,60,56,53,55,59,62,67,65,62,57,null],
    roots: [29,32,34,27], beat: 0.32, wave: 'triangle', pressure: 2,
  },
  'chapter-eclipse-devourer-2': {
    melody: [55,58,62,67,65,62,58,55,57,61,64,69,67,64,59,null],
    roots: [31,34,36,29], beat: 0.282, wave: 'sawtooth', pressure: 3,
  },
  'chapter-eclipse-devourer-3': {
    melody: [58,61,65,70,68,65,61,58,60,64,67,72,70,67,62,null],
    roots: [34,37,39,32], beat: 0.243, wave: 'sawtooth', pressure: 3,
  },
  'shattered-heaven': {
    melody: [66,69,72,76,74,72,69,null,67,71,74,77,76,74,71,null],
    roots: [41,45,43,40], beat: 0.48, wave: 'sine', pressure: 0,
  },
  'chapter-celestial-archon-1': {
    melody: [74,78,81,85,83,81,78,74,76,79,83,86,83,79,76,null],
    roots: [46,42,44,47], beat: 0.38, wave: 'triangle', pressure: 2,
  },
  'chapter-celestial-archon-2': {
    melody: [76,80,83,87,85,83,80,76,78,81,85,88,85,81,78,null],
    roots: [48,44,46,49], beat: 0.334, wave: 'sawtooth', pressure: 3,
  },
  'chapter-celestial-archon-3': {
    melody: [79,83,86,90,88,86,83,79,81,84,88,91,88,84,81,null],
    roots: [51,47,49,52], beat: 0.289, wave: 'sawtooth', pressure: 3,
  },
  'apex-fair': {
    melody: [64,67,71,74,71,67,64,62,65,69,72,76,72,69,65,null],
    roots: [41,45,41,43], beat: 0.32, wave: 'triangle', pressure: 1,
  },
  'apex-hero': {
    melody: [69,72,76,79,76,74,72,69,67,71,74,77,76,72,69,null],
    roots: [45,43,40,48], beat: 0.28, wave: 'triangle', pressure: 2,
  },
  'apex-mythic': {
    melody: [54,57,61,66,64,61,57,54,55,59,62,67,65,62,59,null],
    roots: [30,35,33,37], beat: 0.39, wave: 'sawtooth', pressure: 2,
  },
  'apex-daily': {
    melody: [71,74,77,74,72,69,67,null,70,73,76,79,76,73,70,null],
    roots: [47,42,45,40], beat: 0.26, wave: 'triangle', pressure: 2,
  },
  intermission: {
    melody: [62, 65, 69, null, 72, 69, 65, 62, 64, 67, 71, null, 69, 65, 62, null],
    roots: [38, 41, 43, 36], beat: 0.54, wave: 'sine', pressure: 0,
  },
  'abyss-endless': {
    melody: [62, 58, 65, 62, 57, 60, 65, null, 58, 63, 67, 65, 62, 58, 55, null],
    roots: [34, 39, 41, 33], beat: 0.31, wave: 'triangle', pressure: 2,
  },
  chaos: {
    melody: [68, 71, 75, 78, 74, 71, 67, null, 68, 73, 77, 75, 70, 67, 63, null],
    roots: [44, 37, 42, 39], beat: 0.23, wave: 'sawtooth', pressure: 2,
  },
  'adventurer': { melody: [65,69,72,74,72,69,67,null,65,67,71,74,72,69,65,null], roots: [37,41,43,40], beat: 0.52, wave: 'sine', pressure: 0 },
  'veteran': { melody: [63,67,70,74,72,70,67,65,63,68,72,75,72,68,65,null], roots: [39,42,45,36], beat: 0.29, wave: 'triangle', pressure: 2 },
  'mythic-abyss-monarch-1': {
    melody: [57,60,64,63,60,57,55,51,57,62,65,64,62,60,55,null],
    roots: [33,36,31,35], beat: 0.34, wave: 'triangle', pressure: 2,
  },
  'mythic-abyss-monarch-2': {
    melody: [59,62,66,65,62,59,57,53,59,64,67,66,64,62,57,null],
    roots: [35,38,33,37], beat: 0.299, wave: 'triangle', pressure: 3,
  },
  'mythic-abyss-monarch-3': {
    melody: [62,65,69,68,65,62,60,56,62,67,70,69,67,65,60,null],
    roots: [38,41,36,40], beat: 0.258, wave: 'triangle', pressure: 3,
  },
  'mythic-frost-sovereign-1': {
    melody: [73,76,79,83,81,79,76,72,74,77,81,84,81,77,74,null],
    roots: [49,41,43,47], beat: 0.39, wave: 'sine', pressure: 2,
  },
  'mythic-frost-sovereign-2': {
    melody: [75,78,81,85,83,81,78,74,76,79,83,86,83,79,76,null],
    roots: [51,43,45,49], beat: 0.343, wave: 'sine', pressure: 3,
  },
  'mythic-frost-sovereign-3': {
    melody: [78,81,84,88,86,84,81,77,79,82,86,89,86,82,79,null],
    roots: [54,46,48,52], beat: 0.296, wave: 'sine', pressure: 3,
  },
  'mythic-infernal-titan-1': {
    melody: [48,51,55,58,57,55,51,48,50,53,57,60,58,55,50,null],
    roots: [28,31,33,30], beat: 0.32, wave: 'sawtooth', pressure: 2,
  },
  'mythic-infernal-titan-2': {
    melody: [50,53,57,60,59,57,53,50,52,55,59,62,60,57,52,null],
    roots: [30,33,35,32], beat: 0.282, wave: 'sawtooth', pressure: 3,
  },
  'mythic-infernal-titan-3': {
    melody: [53,56,60,63,62,60,56,53,55,58,62,65,63,60,55,null],
    roots: [33,36,38,35], beat: 0.243, wave: 'sawtooth', pressure: 3,
  },
  'mythic-eclipse-seraph-1': {
    melody: [62,66,69,73,72,69,66,62,64,67,71,74,73,71,67,null],
    roots: [39,42,45,37], beat: 0.37, wave: 'triangle', pressure: 2,
  },
  'mythic-eclipse-seraph-2': {
    melody: [64,68,71,75,74,71,68,64,66,69,73,76,75,73,69,null],
    roots: [41,44,47,39], beat: 0.326, wave: 'triangle', pressure: 3,
  },
  'mythic-eclipse-seraph-3': {
    melody: [67,71,74,78,77,74,71,67,69,72,76,79,78,76,72,null],
    roots: [44,47,50,42], beat: 0.281, wave: 'triangle', pressure: 3,
  },
  'hero-trial': {
    melody: [67,70,74,70,65,69,72,69,67,72,76,74,70,67,65,null],
    roots: [43,46,48,41], beat: 0.3, wave: 'triangle', pressure: 2,
  },
  'build-lab': {
    melody: [60,64,67,null,62,65,69,null,64,67,71,null,62,64,60,null],
    roots: [36,43,41,38], beat: 0.56, wave: 'sine', pressure: 0,
  },
  victory: {
    melody: [72, 76, 79, 84, 83, 79, 76, 72, 74, 77, 81, 84, 88, 84, 79, 72],
    roots: [48, 53, 55, 48], beat: 0.29, wave: 'triangle', pressure: 0, oneShot: true,
  },
  defeat: {
    melody: [55, 52, 48, 47, 43, null, 40, null, 52, 48, 45, 43, 40, 36, null, null],
    roots: [40, 36, 38, 33], beat: 0.44, wave: 'sine', pressure: 0, oneShot: true,
  },
}

interface Layer { scene: Es2Scene; nextAt: number; step: number }

const CROSSFADE_SECONDS = 1.2
const LOOKAHEAD_SECONDS = 0.12
const MAX_BEATS_PER_TICK = 3
const clamp = (value: number): number => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0

export interface Es2Score {
  readonly currentScene: Es2Scene
  readonly fadingFrom: Es2Scene | null
  change(scene: Es2Scene, now: number): void
  schedule(now: number, tone: ToneFn, level: number): void
  interrupt(): void
  resume(now: number): void
  dispose(): void
}

/** Pure scheduler: never creates or retains an AudioContext, node, or timer. */
export function createEs2Score(): Es2Score {
  let current: Layer = { scene: 'menu', nextAt: 0, step: 0 }
  let previous: Layer | null = null
  let fadeStartedAt = 0
  let initialized = false
  let interrupted = false
  let disposed = false

  const emit = (layer: Layer, now: number, tone: ToneFn, gainAt: (at: number) => number): void => {
    const theme = THEMES[layer.scene]
    const expedition = layer.scene !== 'menu' && layer.scene !== 'victory' && layer.scene !== 'defeat'
    const quietOpening = layer.scene === 'exploration'
    const mainBattle = layer.scene === 'combat'
    if (theme.oneShot && layer.step >= theme.melody.length) return
    // Mobile backgrounding and jank must not cause thousands of catch-up notes.
    if (layer.nextAt < now - 0.3) layer.nextAt = now + 0.02
    let queued = 0
    while (layer.nextAt < now + LOOKAHEAD_SECONDS && queued++ < MAX_BEATS_PER_TICK) {
      if (theme.oneShot && layer.step >= theme.melody.length) break
      const step = layer.step
      const at = layer.nextAt
      const root = theme.roots[Math.floor(step / 4) % theme.roots.length]!
      const melody = theme.melody[step % theme.melody.length]
      const sound = (pitch: number, delay: number, duration: number, volume: number, wave: OscillatorType): void => {
        const level = gainAt(at) * volume
        if (level > 0.0002) tone(pitch, at + delay, duration, Math.min(level, 0.14), wave, 'music')
      }
      if (quietOpening) {
        if (step % 4 === 0) {
          sound(root, 0, theme.beat * 3.5, .043, 'sine')
          sound(root + 12, .035, theme.beat * 3, .022, 'triangle')
          sound(root + 19, .075, theme.beat * 2.45, .018, 'sine')
        }
        if (melody !== null) sound(melody, .012, theme.beat * 1.24, .067, theme.wave)
        if (step % 8 === 4) sound(root - 12, .035, .19, .016, 'sine')
        layer.nextAt += theme.beat
        layer.step++
        continue
      }
      if (step % 4 === 0) {
        sound(root, 0, theme.beat * 3.3, expedition ? 0.060 : 0.044, 'sine')
        sound(root + 12, 0.025, theme.beat * 2, expedition ? 0.035 : 0.025, 'triangle')
        // Fifth and low bowed-string-like partial give the main motif depth.
        if (mainBattle) {
          sound(root + 19, 0.035, theme.beat * 2.8, 0.035, 'sine')
          sound(root + 12, 0.012, theme.beat * 0.54, 0.026, 'sawtooth')
        }
      }
      if (melody !== null) {
        sound(melody, 0, theme.beat * 0.86, expedition ? 0.112 : 0.082, theme.wave)
        // A soft octave doubling suggests horns beneath the lead without
        // adding high-frequency energy that competes with attack transients.
        if (mainBattle && step % 4 === 0) sound(melody - 12, 0.018, theme.beat * 0.95, 0.035, 'triangle')
      }
      if (step % 2 === 0) sound(root - 12, 0, 0.12, 0.028 + theme.pressure * 0.009, 'triangle')
      if (theme.pressure >= 1 && step % 2 === 1) sound(root + 19, 0.01, 0.09, 0.012, 'sine')
      // Short low strings and restrained war-drum accents drive the expedition.
      if (mainBattle && step % 2 === 1) sound(root + (step % 4 === 1 ? 12 : 19), 0.02, theme.beat * 0.48, 0.034, 'triangle')
      if (mainBattle && (step % 4 === 0 || (theme.pressure && step % 4 === 2))) {
        sound(43, 0.015, 0.16, 0.037, 'triangle')
      }
      if (theme.pressure >= 2 && step % 2 === 0) sound(36, 0.015, 0.09, 0.013 + theme.pressure * 0.006, 'sawtooth')
      if (theme.pressure >= 3 && step % 4 === 2) sound(root + 31, 0.04, 0.15, 0.019, 'sawtooth')
      layer.nextAt += theme.beat
      layer.step++
    }
  }

  return {
    get currentScene() { return current.scene },
    get fadingFrom() { return previous?.scene ?? null },
    change(scene, now) {
      if (disposed || !Number.isFinite(now) || (initialized && current.scene === scene)) return
      if (!initialized) {
        current = { scene, nextAt: now, step: 0 }
        initialized = true
        return
      }
      previous = current
      current = { scene, nextAt: now + 0.02, step: 0 }
      fadeStartedAt = now
    },
    schedule(now, tone, level) {
      if (disposed || interrupted || !Number.isFinite(now)) return
      const volume = clamp(level)
      if (volume <= 0) return
      if (!initialized) initialized = true
      if (!previous) {
        emit(current, now, tone, () => volume)
        return
      }
      // Evaluate the fade at each actual note time, not at the RAF time:
      // otherwise the incoming theme loses its first downbeat at gain = 0.
      const fadeInAt = (at: number): number => clamp((at - fadeStartedAt) / CROSSFADE_SECONDS)
      emit(previous, now, tone, at => volume * (1 - fadeInAt(at)))
      emit(current, now, tone, at => volume * fadeInAt(at))
      if (now - fadeStartedAt >= CROSSFADE_SECONDS) previous = null
    },
    interrupt() {
      interrupted = true
      previous = null
    },
    resume(now) {
      if (disposed || !Number.isFinite(now)) return
      interrupted = false
      // Resume from the current phrase without resurrecting previously queued beats.
      current.nextAt = now + 0.02
    },
    dispose() {
      disposed = true
      previous = null
    },
  }
}


export function trialScoreScene(phase: 'boss' | 'combat' | 'calm', ruleset?: string): Es2Scene {
  if (phase === 'boss') return 'boss'
  switch (ruleset) {
    case 'apex-fair-v1': return 'apex-fair'
    case 'apex-hero-v1': return 'apex-hero'
    case 'apex-mythic-v1': return 'apex-mythic'
    case 'apex-daily-v1': return 'apex-daily'
    default: return phase === 'combat' ? 'combat' : 'exploration'
  }
}

export function difficultyScoreScene(phase: 'calm' | 'combat' | 'boss', difficulty?: string): Es2Scene {
  if (phase === 'boss') return 'boss'
  if (difficulty === 'd0') return 'adventurer'
  if (difficulty === 'd2') return 'veteran'
  return phase === 'combat' ? 'combat' : 'exploration'
}

export function mythicScoreScene(enabled: boolean, boss: string | undefined, phase: number): Es2Scene | undefined {
  if (!enabled || !boss || !Number.isInteger(phase) || phase < 1 || phase > 3) return undefined
  const scene = `mythic-${boss}-${phase}`
  return ES2_SCENES.includes(scene as Es2Scene) ? scene as Es2Scene : undefined
}

export function heroTrialScoreScene(phase: 'boss' | 'combat' | 'calm', trial: boolean, lab: boolean): Es2Scene {
  if (phase === 'boss') return 'boss'
  return lab ? 'build-lab' : trial ? 'hero-trial' : phase === 'combat' ? 'combat' : 'exploration'
}
