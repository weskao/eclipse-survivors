import { ES5_UI_CUES, es5UiEnabled, renderEs5UiFoley, type Es5UiCue } from './es5-interface'
import { HERO_BASIC_CUES } from './hero-basic-sample'
import { random } from '../math'
import type { GameMode, SfxCue } from '../types'
import { createBattleScore, createMenuScore } from './music'
import { createBossScore } from './boss-score'
import { createCinematicMusic } from './cinematic'
import { createResultAudioDiagnostics } from './result-diagnostics'
import { createEs2Score } from './es2/score'
import type { BossId } from '../content/bosses/definitions'
import { ATTACK_PRESENTATION } from '../content/bosses/attack-presentation'
import { CHAPTER_ATTACK_AUDIO, isChapterBossAttack } from '../content/chapters/attack-audio'
import { createBossAttackAudio } from './boss-attacks'
import { variantTones } from './es5-variant-sfx'
import { ES5_GATE_FALLBACK, ES5_GATE_SCENE, renderEs5GateFoley } from './es5-gate-foley'
import { ES5_VARIANT_FOLEY_COUNT, ES5_VARIANT_FOLEY_STAGES, isEs5VariantFoleyIndex, renderEs5VariantFoley, type Es5VariantFoleyStage } from './es5-variant-foley'
import { renderLowHealthSample } from './low-health-sample'
import { NOISE_CUES, SFX_COOLDOWN, SFX_CUES, milestoneTones, treasureTones, treasureClaimTones } from './sfx'
import { isHurtCue, renderHurtSample, type HurtCue } from './hurt-samples'
import { hallCueKey, renderHallCue, type HallCue } from './hall-upgrade-sample'
import { renderHeroSelectSample } from './hero-select-sample'
import { isLegendaryCue, renderLegendaryCue, type LegendaryCue } from './legendary-sample'
import { BOSS_PHASE_PALETTE, renderBossPhaseSample } from './boss-phase-sample'
import { renderBossDeathSample } from './boss-death-sample'
import { isBattleMusicMode, type AudioSystem, type BattleMood, type BgmElement, type CombatIntensity, type SettingsStorage } from './types'

// Minimal structural slice of the Web Audio API actually used, so a fake can stand in for it.
export interface AudioParamLike {
  value: number
  setValueAtTime(value: number, time: number): unknown
  exponentialRampToValueAtTime(value: number, time: number): unknown
  setTargetAtTime(value: number, time: number, timeConstant: number): unknown
}
export interface AudioNodeLike { connect(destination: object): unknown; disconnect?(): void }
interface FiniteAudioNode extends AudioNodeLike { onended?: ((event: Event) => void) | null }
export interface GainLike extends AudioNodeLike { gain: AudioParamLike }
export interface OscillatorLike extends FiniteAudioNode {
  type: OscillatorType
  frequency: { value: number }
  start(when: number): void
  stop(when: number): void
}
export interface BufferLike { getChannelData(channel: number): Float32Array; readonly duration?: number }
export interface BufferSourceLike extends FiniteAudioNode {
  buffer: BufferLike | null
  loop?: boolean
  start(when: number, offset?: number): void
  stop(when: number): void
}
export interface FilterLike extends AudioNodeLike {
  type: BiquadFilterType
  frequency: { value: number }
}
export interface AudioContextLike {
  readonly currentTime: number
  readonly state: AudioContextState
  readonly sampleRate: number
  readonly destination: object
  resume(): Promise<void>
  suspend(): Promise<void>
  close(): Promise<void>
  createOscillator(): OscillatorLike
  createGain(): GainLike
  createBuffer(channels: number, length: number, sampleRate: number): BufferLike
  createBufferSource(): BufferSourceLike
  decodeAudioData?(data: ArrayBuffer): Promise<BufferLike>
  createBiquadFilter(): FilterLike
  createAnalyser?(): Pick<AnalyserNode, 'fftSize' | 'getFloatTimeDomainData'>
}

export interface AudioSystemOptions {
  bgm: BgmElement
  /** Pre-rendered title music; when omitted, retain the legacy synth for tests/fallback. */
  menuBgm?: BgmElement
  bossTracks?: Partial<Record<BossId, readonly [string, string, string]>>
  battleTracks?: Partial<Record<BattleMood, string>>
  warningTrack?: string
  /** Pre-rendered, non-looping victory theme (falls back to ES2 synthesis on load error). */
  victoryTrack?: string
  /** Pre-rendered, non-looping defeat lament (falls back to ES2 synthesis on load error). */
  defeatTrack?: string
  loadMusic?: (url: string, ctx: AudioContextLike) => Promise<BufferLike | null>
  /** Testable loader for the short, pre-rendered hero cast and attack samples. */
  loadHeroSfx?: (url: string, ctx: AudioContextLike) => Promise<BufferLike | null>
  loadBossSfx?: (url: string, ctx: AudioContextLike) => Promise<BufferLike | null>
  /** Omit for `localStorage`; `null` disables persistence. */
  storage?: SettingsStorage | null
  /** Omit for `window.AudioContext ?? webkitAudioContext`. */
  createContext?: () => AudioContextLike | null
}

type SafariWindow = Window & { webkitAudioContext?: new () => AudioContextLike }

const defaultCreateContext = (): AudioContextLike | null => {
  if (typeof window === 'undefined') return null
  const w: SafariWindow = window
  const Ctor = window.AudioContext ?? w.webkitAudioContext
  return Ctor ? new Ctor() : null
}

function releaseWhenEnded(source: FiniteAudioNode, ...privateNodes: AudioNodeLike[]): void {
  source.onended = () => {
    source.onended = null
    source.disconnect?.()
    for (const node of privateNodes) node.disconnect?.()
  }
}

const defaultStorage = (): SettingsStorage | null => {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

const MUSIC_GAIN = 0.65
const SFX_GAIN = 0.52
// Keep the established SFX headroom; raise only the expedition music further.
const BATTLE_GAIN = 1.25
const BATTLE_MUSIC_GAIN = 1.7
const BATTLE_MEDIA_MUSIC_GAIN = 17 / 15
const clampVolume = (value: number, fallback: number): number =>
  Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : fallback
const HERO_CAST_CUES = ['knight-special', 'ranger-special', 'wizard-special', 'shadowblade-special', 'spirit-summoner-special', 'crimson-paladin-special', 'crimson-paladin-retribution'] as const
const MAX_SFX_PER_100MS = 8
const ESSENTIAL_SFX: ReadonlySet<SfxCue> = new Set(['low-health', 'start', 'pause', 'resume', 'upgrade', 'reward-choice', 'level', 'hurt', 'hurt-heavy', 'hurt-critical', 'hurt-extreme', 'boss', 'bossStagger', 'bossDefeat', 'boss-phase-2', 'boss-phase-3', 'victory', 'defeat', 'killStreak', 'evolution', 'legendaryReveal', 'legendaryClaim',
  ...HERO_CAST_CUES])

export function createAudioSystem(opts: AudioSystemOptions): AudioSystem {
  const { bgm, menuBgm } = opts
  const storage = opts.storage === undefined ? defaultStorage() : opts.storage
  const createContext = opts.createContext ?? defaultCreateContext
  let ac: AudioContextLike | null = null
  let resumePending: { fromGesture: boolean } | null = null
  // Keep only a bounded set of cues from the current trusted resume attempt.
  const pendingSfx = new Map<SfxCue, number | undefined>()
  let pendingResultCue: 'victory' | 'defeat' | null = null
  let contextWasRunning = false
  let recoveryAttempted = false
  let master: GainLike | null = null
  let musicBus: GainLike | null = null
  let musicOn = true
  let sfxOn = true
  let musicVolume = 100
  let sfxVolume = 100
  let interrupted = false
  let externalScoreActive = false
  let mode: GameMode = 'menu'
  let intensity: CombatIntensity = 'calm'
  let warningMix = false
  let noiseBuffer: BufferLike | null = null
  const foleyBuffers = new Map<HurtCue | LegendaryCue | 'hero-select' | 'low-health', BufferLike>()
  const hallBuffers = new Map<HallCue, BufferLike>()
  const phaseBuffers = new Map<string, BufferLike>()
  const deathBuffers = new Map<string, BufferLike>()
  const pendingDeathBuffers = new Set<string>()
  let hallReward: { source: BufferSourceLike; gain: GainLike; endsAt: number } | null = null
  const heroVoiceBuffers = new Map<SfxCue, BufferLike>()
  let gateBuffer: BufferLike | undefined
  let gateTimer: ReturnType<typeof setTimeout> | undefined
  const resetGateBuffer = (): void => {
    if (gateTimer !== undefined) clearTimeout(gateTimer)
    gateTimer = undefined
    gateBuffer = undefined
  }
  const warmGateBuffer = (): void => {
    const ctx = ac
    if (!ctx || gateBuffer || gateTimer !== undefined) return
    gateTimer = setTimeout(() => {
      gateTimer = undefined
      if (ac !== ctx) return
      try {
        const pcm = renderEs5GateFoley(ctx.sampleRate)
        const buffer = ctx.createBuffer(1, pcm.length, ctx.sampleRate)
        buffer.getChannelData(0).set(pcm)
        gateBuffer = buffer
      } catch { /* retain immediate fallback */ }
    }, 0)
  }
  const ES5_UI_FALLBACK: Record<Es5UiCue, SfxCue> = {
    tap: 'ui', tab: 'select', inspect: 'select', back: 'ui',
    change: 'ui', confirm: 'select', deny: 'deny', glint: 'hover',
  }
  const interfaceBuffers = new Map<Es5UiCue, BufferLike>()
  let interfaceTimer: ReturnType<typeof setTimeout> | undefined
  function resetInterfaceBank(): void {
    if (interfaceTimer !== undefined) clearTimeout(interfaceTimer)
    interfaceTimer = undefined
    interfaceBuffers.clear()
  }
  function warmInterfaceBank(ctx: AudioContextLike): void {
    let index = 0
    const prepare = () => {
      interfaceTimer = undefined
      if (ac !== ctx) return
      const cue = ES5_UI_CUES[index++]!
      try {
        const pcm = renderEs5UiFoley(cue, ctx.sampleRate)
        const buffer = ctx.createBuffer(1, pcm.length, ctx.sampleRate)
        buffer.getChannelData(0).set(pcm)
        interfaceBuffers.set(cue, buffer)
      } catch { /* Immediate fallback; never schedule a replay. */ }
      if (index < ES5_UI_CUES.length) interfaceTimer = setTimeout(prepare, 6)
    }
    interfaceTimer = setTimeout(prepare, 0)
  }
  const variantBuffers = new Map<string, BufferLike>()
  let variantBankRequested = false
  let variantBankStarted = false
  let variantTimer: ReturnType<typeof setTimeout> | undefined
  const resetVariantBank = (): void => {
    if (variantTimer !== undefined) clearTimeout(variantTimer)
    variantTimer = undefined
    variantBuffers.clear()
    variantBankStarted = false
  }
  const warmVariantBank = (preferredStage?: Es5VariantFoleyStage, preferredIndex?: number): void => {
    variantBankRequested = true
    const ctx = ac
    if (!ctx || variantBankStarted) return
    variantBankStarted = true
    const first = preferredStage && preferredIndex !== undefined ? { stage: preferredStage, index: preferredIndex } : undefined
    const queue = ES5_VARIANT_FOLEY_STAGES.flatMap(stage =>
      Array.from({ length: ES5_VARIANT_FOLEY_COUNT }, (_, index) => ({ stage, index })).filter(
        item => item.stage !== first?.stage || item.index !== first.index))
    if (first) queue.unshift(first)
    let next = 0
    const prepareOne = (): void => {
      variantTimer = undefined
      if (ac !== ctx) return
      const item = queue[next++]
      if (!item) return
      const { stage, index } = item
      try {
        const pcm = renderEs5VariantFoley(stage, index, ctx.sampleRate)
        if (pcm) {
          const buffer = ctx.createBuffer(1, pcm.length, ctx.sampleRate)
          buffer.getChannelData(0).set(pcm)
          variantBuffers.set(stage + ':' + index, buffer)
        }
      } catch { /* the retained finite synth never waits or replays */ }
      if (next < queue.length) variantTimer = setTimeout(prepareOne, 8)
    }
    variantTimer = setTimeout(prepareOne, 0)
  }

  // A cast belongs to the expedition, not the transient gameplay screen. Track both
  // decoded one-shots and finite synth fallback notes so Home can cancel either path.
  const heroCastVoices: { source: Pick<BufferSourceLike, 'stop'>; endsAt: number }[] = []
  const pruneHeroCasts = (now: number): void => {
    for (let i = heroCastVoices.length - 1; i >= 0; i--) {
      if (heroCastVoices[i]!.endsAt <= now) heroCastVoices.splice(i, 1)
    }
  }
  const stopHeroCast = (): void => {
    if (ac) {
      pruneHeroCasts(ac.currentTime)
      for (const { source } of heroCastVoices) {
        try { source.stop(ac.currentTime) } catch { /* already ended */ }
      }
    }
    heroCastVoices.length = 0
  }
  const preloadHeroVoices = (ctx: AudioContextLike): void => {
    heroVoiceBuffers.clear()
    if (!opts.loadHeroSfx && (!ctx.decodeAudioData || typeof fetch !== 'function')) return
    for (const cue of [...HERO_CAST_CUES, ...HERO_BASIC_CUES, 'dash' as const]) {
      const url = import.meta.env.BASE_URL + 'audio/heroes/' + cue + '.wav'
      void Promise.resolve().then(() => opts.loadHeroSfx
        ? opts.loadHeroSfx(url, ctx)
        : fetch(url).then(res => {
          if (!res.ok) throw new Error('Hero sample unavailable')
          return res.arrayBuffer()
        }).then(data => ctx.decodeAudioData!(data)))
        .then(buffer => {
          if (buffer && ac === ctx) heroVoiceBuffers.set(cue, buffer)
        }).catch(() => { /* retain immediate fallback, never replay a missed cue */ })
    }
  }
  const recentSfx: number[] = []
  const menu = createMenuScore()
  const battle = createBattleScore()
  const bossScore = createBossScore()
  let fallbackBossId: BossId | null = null
  const cinematic = createCinematicMusic(opts, () => ac, () => musicBus,
    () => (isBattleMusicMode(mode) || mode === 'result') && !interrupted && musicOn && musicVolume > 0,
    () => diagnostics?.markMusic())
  let resultScore = createEs2Score()
  let resultScene: 'victory' | 'defeat' | null = null
  const sfxLast = new Map<string, number>()
  const diagnostics: ReturnType<typeof createResultAudioDiagnostics> | undefined =
    import.meta.env.DEV && typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('audioDiagnostics') === '1'
      ? createResultAudioDiagnostics(() => ({
        audioContext: ac?.state ?? 'unavailable',
        interrupted, resumePending: resumePending !== null, externalScoreActive,
        bgmEnabled: musicOn, bgmVolume: musicVolume,
        bgmSource: resultScene && !cinematic.resultFallback
          ? (resultScene === 'victory' ? opts.victoryTrack : opts.defeatTrack) ?? 'synth' : 'synth',
        sfxEnabled: sfxOn, sfxVolume, sfxPending: pendingResultCue !== null,
      }), () => ({ context: ac, music: musicBus, sfx: master }))
      : undefined

  bgm.volume = 0.38
  try {
    musicOn = storage?.getItem('starMusic') !== 'off'
    sfxOn = storage?.getItem('starSfx') !== 'off'
    const storedMusic = storage?.getItem('eclipseMusicVolume')
    const storedSfx = storage?.getItem('eclipseSfxVolume')
    if (storedMusic !== null && storedMusic !== undefined) musicVolume = clampVolume(Number(storedMusic), 100)
    if (storedSfx !== null && storedSfx !== undefined) sfxVolume = clampVolume(Number(storedSfx), 100)
  } catch {
    /* storage blocked: keep defaults */
  }

  let previousMusicVolume = musicVolume || 100
  let previousSfxVolume = sfxVolume || 100

  const save = (key: string, on: boolean): void => {
    try {
      storage?.setItem(key, on ? 'on' : 'off')
    } catch {
      /* storage blocked */
    }
  }

  const mixGain = (): number => isBattleMusicMode(mode) ? BATTLE_GAIN : 1
  const musicLevel = (): number => musicOn ? MUSIC_GAIN * (isBattleMusicMode(mode) ? BATTLE_MUSIC_GAIN : 1) * musicVolume / 100 : 0
  const sfxLevel = (): number => sfxOn ? SFX_GAIN * mixGain() * sfxVolume / 100 : 0
  const setMode = (next: GameMode): void => {
    const previousGain = mixGain()
    mode = next
    if (previousGain === mixGain() || !ac) return
    musicBus?.gain.setTargetAtTime(musicLevel(), ac.currentTime, 0.06)
    master?.gain.setTargetAtTime(sfxLevel(), ac.currentTime, 0.06)
  }

  const menuLevel = (): number => 0.78 * musicVolume / 100

  const mp3Level = (): number =>
    (isBattleMusicMode(mode)
      ? (intensity === 'boss' ? 0 : warningMix ? 0.12 : intensity === 'combat' ? 0.56 : 0.60) * BATTLE_GAIN * BATTLE_MEDIA_MUSIC_GAIN
      : 0.38) * musicVolume / 100

  bgm.volume = mp3Level()
  if (menuBgm) menuBgm.volume = menuLevel()

  const activeTrack = (): BgmElement | undefined =>
    externalScoreActive ? undefined : mode === 'menu' ? menuBgm : isBattleMusicMode(mode) && (!opts.battleTracks || !ac) ? bgm : undefined

  const playScore = (): void => {
    const track = activeTrack()
    if (!track || !musicOn || !musicVolume || interrupted || !track.paused) return
    // Media playback must start from a trusted input gesture on iOS and Android.
    try {
      Promise.resolve(track.play()).then(() => {
        if (activeTrack() !== track || !musicOn || !musicVolume || interrupted) track.pause()
      }).catch(() => { /* Browser may require another gesture; keep user's preference. */ })
    } catch { /* A restricted audio element must not break game input. */ }
  }

  const tone = (midi: number, at: number, dur: number, vol = 0.035, wave: OscillatorType = 'triangle', bus: 'sfx' | 'music' = 'sfx'): OscillatorLike | undefined => {
    if (!ac || !master) return
    const o = ac.createOscillator()
    const v = ac.createGain()
    o.type = wave
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12)
    v.gain.setValueAtTime(0.0001, at)
    v.gain.exponentialRampToValueAtTime(Math.max(vol, 0.001), at + Math.min(0.02, dur * 0.25))
    v.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(v)
    v.connect(bus === 'music' && musicBus ? musicBus : master)
    releaseWhenEnded(o, v)
    o.start(at)
    o.stop(at + dur + 0.03)
    return o
  }

  const bossAttacks = createBossAttackAudio(() => ac, () => master,
    () => !interrupted && sfxOn && sfxVolume > 0 && mode === 'play',
    (id, stage) => {
      const p = isChapterBossAttack(id) ? CHAPTER_ATTACK_AUDIO[id] : ATTACK_PRESENTATION[id]
      const midi = 69 + 12 * Math.log2(p.pitch / 440)
      return tone(midi + (stage === 'warning' ? 5 : 0), ac!.currentTime,
        stage === 'warning' ? 0.35 : 0.5, stage === 'warning' ? 0.035 : 0.075,
        p.boss === 'infernal-titan' ? 'triangle' : 'sine')
    }, opts.loadBossSfx)

  // When the MP3 is playing, keep only subtle rhythmic accents from the synth.
  const combatPercussion = (midi: number, at: number, dur: number, vol: number, wave: OscillatorType, bus: 'sfx' | 'music'): void => {
    if (midi === 36) tone(midi, at, dur, vol, wave, bus)
  }

  const noiseBurst = (now: number): void => {
    if (!ac || !master) return
    const duration = 0.065
    const length = Math.ceil(ac.sampleRate * duration)
    if (!noiseBuffer) {
      noiseBuffer = ac.createBuffer(1, length, ac.sampleRate)
      const samples = noiseBuffer.getChannelData(0)
      for (let i = 0; i < length; i++) samples[i] = (random() * 2 - 1) * (1 - i / length)
    }
    const source = ac.createBufferSource()
    const filter = ac.createBiquadFilter()
    const volume = ac.createGain()
    source.buffer = noiseBuffer
    filter.type = 'highpass'
    filter.frequency.value = 500
    volume.gain.setValueAtTime(0.016, now)
    volume.gain.exponentialRampToValueAtTime(0.001, now + duration)
    source.connect(filter)
    filter.connect(volume)
    volume.connect(master)
    releaseWhenEnded(source, filter, volume)
    source.start(now)
    source.stop(now + duration)
  }

  const wake = (fromGesture = true): void => {
    const wasInterrupted = interrupted
    const recovering = wasInterrupted || (ac !== null && ac.state !== 'running' && ac.state !== 'closed')
    // In every scene a suspended SFX context alone is not a media interruption.
    // Only explicit lifecycle interruption or WebKit's actual interrupted state
    // can justify restarting an unpaused track, once per pending resume.
    const restartMedia = interrupted || (!resumePending && contextWasRunning &&
      String(ac?.state) === 'interrupted')
    interrupted = false
    try {
      const track = activeTrack()
      if (restartMedia && musicOn && musicVolume > 0 && track && !track.paused) track.pause()
      if (!ac || ac.state === 'closed') {
        const created = createContext()
        if (!created) { playScore(); return }
        ac = created
        contextWasRunning = false
        recoveryAttempted = false
        resumePending = null
        pendingSfx.clear()
        sfxLast.clear()
        recentSfx.length = 0
        noiseBuffer = null
        foleyBuffers.clear(); phaseBuffers.clear(); deathBuffers.clear(); pendingDeathBuffers.clear(); hallBuffers.clear(); hallReward = null
        master = ac.createGain()
        master.gain.value = sfxLevel()
        master.connect(ac.destination)
        musicBus = ac.createGain()
        musicBus.gain.value = musicLevel()
        musicBus.connect(ac.destination)
        preloadHeroVoices(ac)
        resetInterfaceBank()
        if (es5UiEnabled()) warmInterfaceBank(ac)
        resetGateBuffer()
        if (import.meta.env.VITE_ES5_EDITION === '1' || (import.meta.env.DEV && import.meta.env.VITE_ES5_INTEGRATED === '1')) warmGateBuffer()
        resetVariantBank()
        if (variantBankRequested) warmVariantBank()
        const cueContext = ac
        setTimeout(() => {
          if (ac !== cueContext || foleyBuffers.has('low-health')) return
          try {
            const pcm = renderLowHealthSample(cueContext.sampleRate)
            const buffer = cueContext.createBuffer(1, pcm.length, cueContext.sampleRate)
            buffer.getChannelData(0).set(pcm)
            foleyBuffers.set('low-health', buffer)
          } catch { /* finite fallback remains available */ }
        }, 0)
      }
      // A foreground event can arrive before the previous suspend is reflected
      // in state. Queue the resume after it, even if state still says running.
      if ((ac.state !== 'running' || (wasInterrupted && contextWasRunning)) &&
          (!resumePending || (fromGesture && !resumePending.fromGesture))) {
        const ctx = ac
        const attempt = { fromGesture }
        resumePending = attempt
        void ctx.resume().then(() => {
          if (resumePending !== attempt || ac !== ctx) {
            if (ac === ctx && interrupted && ctx.state === 'running') void ctx.suspend().catch(() => {})
            return
          }
          resumePending = null
          const cues = [...pendingSfx]
          pendingSfx.clear()
          if (interrupted || ctx.state !== 'running') return
          contextWasRunning = true
          cinematic.sync()
          for (const [cue, milestone] of cues) system.playSfx(cue, milestone)
          if (mode === 'result') system.tick('result')
        }, error => {
          if (resumePending !== attempt) return
          diagnostics?.markResumeError(error)
          resumePending = null
          pendingSfx.clear()
        })
      }
      if (opts.battleTracks && isBattleMusicMode(mode) && ac && !bgm.paused) bgm.pause()
      playScore()
      cinematic.sync()
      if (recovering && ac && resultScene) resultScore.resume(ac.currentTime)
      if (ac.state === 'running') {
        contextWasRunning = true
        if (recovering && mode === 'result') system.tick('result')
      }
    } catch (error) {
      diagnostics?.markResumeError(error)
      ac = null
      resumePending = null
      pendingSfx.clear()
      master = null
      musicBus = null
    }
  }

  const interrupt = (): void => {
    if (interrupted) return
    interrupted = true
    recoveryAttempted = false
    resumePending = null
    pendingSfx.clear()
    bgm.pause()
    menuBgm?.pause()
    cinematic.stop(true)
    stopHeroCast()
    bossAttacks.cancel()
    resultScore.interrupt()
    if (ac && ac.state === 'running') {
      void ac.suspend().catch(() => { /* Visibility can change during suspension. */ })
    }
  }

  const running = (): AudioContextLike | null =>
    (!interrupted && ac && ac.state === 'running' ? ac : null)

  const recover = (foreground = false): void => {
    if (!contextWasRunning || !ac || ac.state === 'closed') return
    if (interrupted) {
      if (foreground) {
        recoveryAttempted = true
        wake(false)
      }
      return
    }
    if (ac.state === 'running') {
      if (!resumePending) recoveryAttempted = false
    } else if (!resumePending && !recoveryAttempted) {
      recoveryAttempted = true
      wake(false)
    }
  }

  const system: AudioSystem = {
    get unlocked() { return ac !== null },
    createEs2Port() {
      return {
        now: () => ac?.currentTime ?? 0,
        isRunning: () => running() !== null,
        tone: (midi: number, at: number, dur: number, vol: number, wave: OscillatorType, bus: 'sfx' | 'music') => {
          if (running()) tone(midi, at, dur, vol, wave, bus)
        },
      }
    },
    setExternalScoreActive(active: boolean) {
      externalScoreActive = active
      if (active) { bgm.pause(); menuBgm?.pause() }
      else playScore()
    },
    ...(opts.battleTracks ? { setBattleMood(mood: BattleMood) { cinematic.battle(mood) } } : {}),
    get musicOn() { return musicOn },
    get sfxOn() { return sfxOn },
    get musicVolume() { return musicVolume },
    get sfxVolume() { return sfxVolume },
    setMusicVolume(value: number) {
      musicVolume = clampVolume(value, musicVolume)
      if (musicVolume > 0) previousMusicVolume = musicVolume
      try { storage?.setItem('eclipseMusicVolume', String(musicVolume)) } catch { /* unavailable */ }
      bgm.volume = mp3Level()
      if (menuBgm) menuBgm.volume = menuLevel()
      if (ac && musicBus) musicBus.gain.setTargetAtTime(musicLevel(), ac.currentTime, 0.06)
      if (!musicVolume) { bgm.pause(); menuBgm?.pause(); cinematic.stop(true) }
      else if (musicOn) { playScore(); cinematic.sync() }
    },
    setSfxVolume(value: number) {
      sfxVolume = clampVolume(value, sfxVolume)
      if (sfxVolume > 0) previousSfxVolume = sfxVolume
      else { pendingSfx.clear(); pendingResultCue = null; stopHeroCast(); bossAttacks.cancel() }
      try { storage?.setItem('eclipseSfxVolume', String(sfxVolume)) } catch { /* unavailable */ }
      if (ac && master) master.gain.setTargetAtTime(sfxLevel(), ac.currentTime, 0.06)
    },
    wake,
    recover,
    interrupt,
    setResultTheme(next) {
      pendingResultCue = null
      resultScene = next
      resultScore.dispose()
      resultScore = createEs2Score()
      if (next) {
        resultScore.change(next, ac ? ac.currentTime + 0.02 : 0)
        diagnostics?.start(next)
      } else diagnostics?.stop()
      cinematic.result(next)
    },
    setCombatIntensity(next) {
      if (intensity === next) return
      intensity = next
      battle.setIntensity(next)
      if (next === 'boss') {
        battle.setClock(ac ? ac.currentTime + 0.04 : 0)
        // Silence exploration media on the actual boss beat, even if the next frame opens a picker.
        if (isBattleMusicMode(mode)) bgm.volume = mp3Level()
      }
    },
    setBossTheme(id: BossId | null, phase = 1) {
      // The ID comes from the actual living actor, never a predicted timer.
      bossScore.select(id, phase, ac ? ac.currentTime : 0)
      fallbackBossId = id
      if (id) warningMix = false
      cinematic.boss(id, phase)
    },
    setBossWarning(seconds) {
      warningMix = seconds !== null && seconds > 0 && seconds <= 15
      cinematic.warning(seconds)
    },
    prepareBossAttackAudio(id) {
      bossAttacks.prepare(id)
      const ctx = ac
      if (!ctx || !id || id === 'celestial-archon' || id === 'eclipse-devourer' || deathBuffers.has(id) || pendingDeathBuffers.has(id)) return
      pendingDeathBuffers.add(id)
      // Prepare ahead of the fatal hit, never render the PCM on the combat frame.
      setTimeout(() => {
        if (ac !== ctx) return
        pendingDeathBuffers.delete(id)
        try {
          const pcm = renderBossDeathSample(id, ctx.sampleRate)
          const buffer = ctx.createBuffer(1, pcm.length, ctx.sampleRate)
          buffer.getChannelData(0).set(pcm)
          deathBuffers.set(id, buffer)
        } catch { /* immediate finite fallback on defeat */ }
      }, 0)
    },
    playBossAttack(id, stage, mythic) { bossAttacks.play(id, stage, mythic) },
    cancelBossAttackAudio() { bossAttacks.cancel() },
    prepareEs5VariantAudio() { warmVariantBank() },
    playSfx(cue, milestone) {
      const ctx = running()
      if (!sfxOn || !sfxVolume) return
      if (!ctx) {
        // Unlike transient combat/UI cues, an unheard terminal cue belongs to
        // the current result even when suspension preceded the resume gesture.
        if (mode === 'result' && cue === resultScene && (cue === 'victory' || cue === 'defeat')) {
          pendingResultCue = cue
          return
        }
        // resume() is asynchronous in real Chromium/WebKit. Never drop the
        // first intentional UI action or the terminal fanfare during this gap.
        if (resumePending?.fromGesture && !interrupted && (mode === 'menu' || mode === 'result' || cue === 'es5-ui' || ESSENTIAL_SFX.has(cue)) &&
            (pendingSfx.has(cue) || pendingSfx.size < MAX_SFX_PER_100MS)) pendingSfx.set(cue, milestone)
        return
      }
      const interfaceCue = cue === 'es5-ui' ? ES5_UI_CUES[milestone ?? -1] : undefined
      if (cue === 'es5-ui' && (!interfaceCue || !es5UiEnabled())) return
      const variantStage = cue === 'es5-variant-warning' ? 'warning'
        : cue === 'es5-variant-release' ? 'release' : cue === 'es5-variant-death' ? 'death' : undefined
      const variantIndex = milestone ?? -1
      if (variantStage && !isEs5VariantFoleyIndex(variantIndex)) return
      const now = ctx.currentTime
      const cooldownKey = interfaceCue ? 'es5-ui:' + (interfaceCue === 'glint' ? 'hover' : 'activation') : cue === 'bossDefeat' && milestone !== undefined ? `${cue}:${milestone}` : cue
      if (now - (sfxLast.get(cooldownKey) ?? -100) < (interfaceCue === 'glint' ? .15 : SFX_COOLDOWN[cue])) return
      while (recentSfx.length && now - recentSfx[0]! >= 0.1) recentSfx.shift()
      if (recentSfx.length >= MAX_SFX_PER_100MS && !ESSENTIAL_SFX.has(cue)) return
      recentSfx.push(now)
      sfxLast.set(cooldownKey, now)
      if (cue === 'bossDefeat' && milestone !== undefined && master) {
        const id = BOSS_PHASE_PALETTE[milestone]
        const buffer = id && deathBuffers.get(id)
        if (buffer) {
          try {
            const source = ctx.createBufferSource()
            source.buffer = buffer; source.loop = false
            source.connect(master); source.start(now)
            return
          } catch { /* immediate finite fallback */ }
        }
        // Identity-specific fallback when the prewarm has not completed.
        const roots = [36, 55, 31, 50]
        const root = roots[milestone] ?? 52
        tone(root, now, .43, .075, 'triangle')
        tone(root + 12, now + .13, .54, .045, 'sine')
        tone(root + (milestone === 1 ? 31 : 19), now + .27, .64, .027, 'sine')
        return
      }
      if ((cue === 'boss-phase-2' || cue === 'boss-phase-3') && master) {
        try {
          const boss = BOSS_PHASE_PALETTE[milestone ?? 0] ?? BOSS_PHASE_PALETTE[0]
          const phase = cue === 'boss-phase-2' ? 2 : 3
          const key = boss + ':' + phase
          let buffer = phaseBuffers.get(key)
          if (!buffer) {
            const pcm = renderBossPhaseSample(boss, phase, ctx.sampleRate)
            buffer = ctx.createBuffer(1, pcm.length, ctx.sampleRate)
            buffer.getChannelData(0).set(pcm)
            phaseBuffers.set(key, buffer)
          }
          const source = ctx.createBufferSource()
          source.buffer = buffer; source.loop = false
          source.connect(master); releaseWhenEnded(source); source.start(now)
          return
        } catch { /* finite layered fallback below */ }
      }
      if (cue === 'low-health' && master) {
        const buffer = foleyBuffers.get(cue)
        if (buffer) {
          try {
            const source = ctx.createBufferSource()
            source.buffer = buffer; source.loop = false
            source.connect(master); source.start(now)
            return
          } catch { /* immediate finite fallback */ }
        }
      }
      if ((cue === 'hero-select' || isHurtCue(cue) || isLegendaryCue(cue)) && master) {
        try {
          let buffer = foleyBuffers.get(cue)
          if (!buffer) {
            const pcm = cue === 'hero-select' ? renderHeroSelectSample(ctx.sampleRate)
              : isLegendaryCue(cue) ? renderLegendaryCue(ctx.sampleRate, cue) : renderHurtSample(cue, ctx.sampleRate)
            buffer = ctx.createBuffer(1, pcm.length, ctx.sampleRate)
            buffer.getChannelData(0).set(pcm)
            foleyBuffers.set(cue, buffer)
          }
          const source = ctx.createBufferSource()
          source.buffer = buffer
          source.loop = false
          source.connect(master)
          releaseWhenEnded(source)
          source.start(now)
          return // Never layer generic tones/noise on authored Foley.
        } catch { /* use finite synth fallback only if PCM rendering/playback fails */ }
      }
      // Scoped Hall palette: one sample, never layer the generic synth on top.
      const hall = hallCueKey(cue, milestone)
      if (hall && master) {
        try {
          let buffer = hallBuffers.get(hall)
          if (!buffer) {
            const pcm = renderHallCue(ctx.sampleRate, hall)
            buffer = ctx.createBuffer(1, pcm.length, ctx.sampleRate)
            buffer.getChannelData(0).set(pcm)
            hallBuffers.set(hall, buffer)
          }
          const source = ctx.createBufferSource()
          source.buffer = buffer
          source.loop = false
          if (cue === 'upgrade') {
            // Rapid purchases keep the latest celebration audible, with a short crossfade.
            if (hallReward && hallReward.endsAt > now) {
              try {
                hallReward.gain.gain.setTargetAtTime(0, now, .008)
                hallReward.source.stop(now + .035)
              } catch { /* already ended */ }
            }
            const gain = ctx.createGain()
            gain.gain.value = 1
            gain.connect(master)
            source.connect(gain)
            releaseWhenEnded(source, gain)
            hallReward = { source, gain, endsAt: now + (buffer.duration ?? buffer.getChannelData(0).length / ctx.sampleRate) }
          } else { source.connect(master); releaseWhenEnded(source) }
          source.start(now)
          return
        } catch { /* Preserve the finite generic fallback if PCM is unavailable. */ }
      }
      const heroCast = HERO_CAST_CUES.some(special => special === cue)
      if (heroCast) pruneHeroCasts(now)
      const heroSample = heroVoiceBuffers.get(cue)
      if (heroSample && master) {
        try {
          const source = ctx.createBufferSource()
          source.buffer = heroSample
          source.loop = false
          source.connect(master)
          releaseWhenEnded(source)
          source.start(now)
          if (heroCast) heroCastVoices.push({ source, endsAt: now + (heroSample.duration ?? heroSample.getChannelData(0).length / ctx.sampleRate) })
          return
        } catch { /* fall back to the bounded original cue */ }
      }
      if (master && interfaceCue) {
        const buffer = interfaceBuffers.get(interfaceCue)
        if (buffer) {
          try {
            const source = ctx.createBufferSource()
            source.buffer = buffer
            source.loop = false
            source.connect(master)
            releaseWhenEnded(source)
            source.start(now)
            return
          } catch { /* Bounded one-shot fallback only. */ }
        }
      }
      const es5Gate = cue === 'scene' && milestone === ES5_GATE_SCENE
      if (master && (es5Gate || variantStage)) {
        if (es5Gate) warmGateBuffer()
        else warmVariantBank(variantStage, variantIndex)
        const buffer = es5Gate ? gateBuffer : variantBuffers.get(variantStage + ':' + variantIndex)
        if (buffer) {
          try {
            const source = ctx.createBufferSource()
            source.buffer = buffer; source.loop = false
            source.connect(master)
            releaseWhenEnded(source)
            source.start(now)
            return
          } catch { /* immediate original fallback; never wait or play both */ }
        }
      }
      const tones = interfaceCue ? (interfaceCue === 'glint' ? [] : SFX_CUES[ES5_UI_FALLBACK[interfaceCue]])
        : es5Gate ? ES5_GATE_FALLBACK
        : variantStage ? variantTones(variantStage, variantIndex)
        : milestone === undefined ? SFX_CUES[cue]
        : cue === 'killStreak' ? milestoneTones(milestone)
        : cue === 'treasureReveal' ? treasureTones(milestone)
        : cue === 'treasureClaim' ? treasureClaimTones(milestone) : SFX_CUES[cue]
      for (const [pitch, delay, duration, gain, wave] of tones) {
        const source = tone(pitch, now + delay, duration, gain, wave)
        if (heroCast && source) heroCastVoices.push({ source, endsAt: now + delay + duration + 0.03 })
        if (source && mode === 'result' && cue === resultScene) diagnostics?.markSfx()
      }
      if (NOISE_CUES.has(cue)) noiseBurst(now)
    },
    tick(mode) {
      if (externalScoreActive) return
      if (isBattleMusicMode(mode) || (mode === 'result' && resultScene)) recover()
      const ctx = running()
      if (ctx && mode === 'result' && pendingResultCue) {
        const cue = pendingResultCue
        pendingResultCue = null
        system.playSfx(cue)
      }
      if (!musicOn || !musicVolume || !ctx) return
      if (mode === 'menu') { if (!menuBgm) menu.schedule(ctx.currentTime, tone); return }
      if (mode === 'result') {
        // A sampled outcome track owns the result; the synth only covers a missing file.
        cinematic.sync()
        if (!cinematic.resultFallback) return
        if (resultScene) resultScore.schedule(ctx.currentTime, diagnostics
          ? (...args) => { if (tone(...args)) diagnostics.markMusic() }
          : tone, 0.88)
        return
      }
      if (!isBattleMusicMode(mode)) return
      cinematic.sync()
      if (opts.battleTracks && (cinematic.playingExpedition || cinematic.playingBoss)) return
      if (intensity === 'boss' && !cinematic.playingBoss) {
        if (fallbackBossId) bossScore.schedule(ctx.currentTime, tone)
        else battle.schedule(ctx.currentTime, tone)
      }
      else if (bgm.paused) battle.schedule(ctx.currentTime, tone)
      else if (intensity === 'combat') battle.schedule(ctx.currentTime, combatPercussion)
      if (!bgm.paused) {
        const target = mp3Level()
        const delta = target - bgm.volume
        if (Math.abs(delta) > 0.001) bgm.volume += Math.sign(delta) * Math.min(Math.abs(delta), 0.02)
      }
    },
    onScreen(nextMode: GameMode) {
      const previous = mode
      if (previous !== nextMode && !(isBattleMusicMode(previous) && isBattleMusicMode(nextMode))) pendingSfx.clear()
      setMode(nextMode)
      if (opts.battleTracks) {
        if (mode === 'menu' || mode === 'result') cinematic.battle(null)
        else if (isBattleMusicMode(mode) && previous === 'menu') cinematic.battle('exploration')
      }
      // Level-up, treasure, pause/settings and result overlays must never truncate a cast.
      // Only leaving the expedition for Home cancels it (explicit mute/OS teardown are separate).
      if (mode === 'menu') { stopHeroCast(); bossAttacks.prepare(null) }
      else if (mode !== 'play') bossAttacks.cancel()
      // A picker freezes gameplay, not music. Do not restart, remix or resync the
      // active media/cinematic score on play ↔ level (including chained rewards).
      if (isBattleMusicMode(previous) && isBattleMusicMode(mode)) return
      if (mode !== 'result') {
        diagnostics?.stop()
        pendingResultCue = null
        resultScene = null
        resultScore.dispose()
        resultScore = createEs2Score()
        cinematic.result(null)
      }
      if (mode !== 'menu') menuBgm?.pause()
      if (!isBattleMusicMode(mode) && mode !== 'result') cinematic.stop(mode === 'paused')
      if (mode === 'menu' || mode === 'paused' || mode === 'result') bgm.pause()
      if (mode === 'menu') {
        intensity = 'calm'
        battle.setIntensity('calm')
        bossScore.select(null, 1, ac ? ac.currentTime : 0)
        fallbackBossId = null
        warningMix = false
        cinematic.boss(null)
        cinematic.warning(null)
        bgm.currentTime = 0
        if (previous !== 'menu' && menuBgm) menuBgm.currentTime = 0
        menu.setClock(ac ? ac.currentTime + 0.06 : 0)
        menu.resetStep()
      }
      bgm.volume = mp3Level()
      if (menuBgm) menuBgm.volume = menuLevel()
      if (isBattleMusicMode(mode) || mode === 'menu') playScore()
      if (isBattleMusicMode(mode) || mode === 'result') cinematic.sync()
    },
    resetBattleClock(delay) {
      battle.setClock(ac ? ac.currentTime + delay : 0)
    },
    toggleMusic(screen) {
      setMode(screen)
      bgm.volume = mp3Level()
      if (musicVolume === 0) {
        musicVolume = previousMusicVolume
        try { storage?.setItem('eclipseMusicVolume', String(musicVolume)) } catch { /* unavailable */ }
        bgm.volume = mp3Level()
        if (menuBgm) menuBgm.volume = menuLevel()
        if (musicOn) {
          if (ac && musicBus) musicBus.gain.setTargetAtTime(musicLevel(), ac.currentTime, 0.06)
          wake()
          cinematic.sync()
          return true
        }
      }
      musicOn = !musicOn
      save('starMusic', musicOn)
      if (ac && musicBus) musicBus.gain.setTargetAtTime(musicLevel(), ac.currentTime, 0.06)
      if (musicOn) {
        wake()
        if (isBattleMusicMode(screen)) { playScore(); cinematic.sync() }
        const t = ac ? ac.currentTime + 0.04 : 0
        menu.setClock(t)
        battle.setClock(t)
      } else {
        bgm.pause()
        menuBgm?.pause()
        cinematic.stop(true)
      }
      return musicOn
    },
    toggleSfx() {
      if (sfxVolume === 0) {
        sfxVolume = previousSfxVolume
        try { storage?.setItem('eclipseSfxVolume', String(sfxVolume)) } catch { /* unavailable */ }
        if (sfxOn) {
          if (ac && master) master.gain.setTargetAtTime(sfxLevel(), ac.currentTime, 0.06)
          wake()
          return true
        }
      }
      sfxOn = !sfxOn
      save('starSfx', sfxOn)
      if (ac && master) master.gain.setTargetAtTime(sfxLevel(), ac.currentTime, 0.06)
      if (sfxOn) wake()
      else { pendingSfx.clear(); pendingResultCue = null; stopHeroCast(); bossAttacks.cancel() }
      return sfxOn
    },
    dispose() {
      diagnostics?.stop()
      interrupted = true
      resumePending = null
      pendingSfx.clear()
      pendingResultCue = null
      contextWasRunning = false
      recoveryAttempted = false
      bgm.pause()
      menuBgm?.pause()
      cinematic.dispose()
      stopHeroCast()
      bossAttacks.prepare(null)
      heroVoiceBuffers.clear()
      variantBankRequested = false
      resetGateBuffer()
      resetInterfaceBank()
      resetVariantBank()
      foleyBuffers.clear(); phaseBuffers.clear(); deathBuffers.clear(); pendingDeathBuffers.clear(); hallBuffers.clear(); hallReward = null
      ac?.close().catch(() => {})
      ac = null
      master = null
      musicBus = null
      noiseBuffer = null
      bossScore.select(null, 1, 0)
      resultScore.dispose()
      resultScene = null
      sfxLast.clear()
      recentSfx.length = 0
    },
  }
  return system
}
