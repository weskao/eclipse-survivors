import type { AudioContextLike, BufferLike, BufferSourceLike, GainLike, OscillatorLike } from './engine'
import type { BossAttackId, BossId } from '../content/bosses/definitions'
import { ATTACK_PRESENTATION, RELEASE_DURATION, RELEASE_OFFSET, type BossAttackStage } from '../content/bosses/attack-presentation'

import type { ChapterBossAttack, ChapterBossId } from '../content/chapters/encounter'
import { CHAPTER_ATTACK_AUDIO, isChapterBossAttack } from '../content/chapters/attack-audio'

import { renderMythicAttack } from './mythic-attack-sample'

export type AudibleBossId = BossId | ChapterBossId
export type AudibleBossAttack = BossAttackId | ChapterBossAttack
type Voice = { source: Pick<BufferSourceLike | OscillatorLike, 'stop'>; end: number; stage: BossAttackStage }
type Load = (url: string, ctx: AudioContextLike) => Promise<BufferLike | null>
/** One active bank, one warning and at most two release tails. No render-frame work. */
export function createBossAttackAudio(
  context: () => AudioContextLike | null, destination: () => GainLike | null,
  enabled: () => boolean, fallback: (id: AudibleBossAttack, stage: BossAttackStage) => OscillatorLike | undefined,
  load?: Load,
) {
  let selected: AudibleBossId | null = null
  let loadedContext: AudioContextLike | null = null
  let bank: BufferLike | null = null
  let version = 0
  const mythicSamples = new Map<string, BufferLike>()
  const voices: Voice[] = []
  function cancel(stage?: BossAttackStage): void {
    const now = context()?.currentTime ?? 0
    for (let i = voices.length - 1; i >= 0; i--) {
      const voice = voices[i]!
      if (voice.end <= now || !stage || voice.stage === stage) {
        if (voice.end > now) try { voice.source.stop(now) } catch { /* already stopped */ }
        voices.splice(i, 1)
      }
    }
  }
  function prepare(id: AudibleBossId | null): void {
    const ctx = context()
    if (id === selected && ctx === loadedContext) return
    cancel()
    selected = id; loadedContext = ctx; bank = null; mythicSamples.clear()
    const token = ++version
    if (!id || !ctx || (!load && (!ctx.decodeAudioData || typeof fetch !== 'function'))) return
    const url = import.meta.env.BASE_URL + 'audio/boss/attacks/' + id + '.wav'
    void Promise.resolve().then(() => load ? load(url, ctx) : fetch(url).then(res => {
      if (!res.ok) throw new Error('Boss attack bank unavailable')
      return res.arrayBuffer()
    }).then(data => ctx.decodeAudioData!(data))).then(buffer => {
      if (version === token && context() === ctx) bank = buffer
    }).catch(() => { /* immediate fallback; no delayed playback */ })
  }
  function play(id: AudibleBossAttack, stage: BossAttackStage, mythic?: { phase: 1 | 2 | 3; warningSeconds: number }): void {
    const ctx = context(), bus = destination()
    if (!ctx || ctx.state !== 'running' || !bus || !enabled()) return
    const profile = isChapterBossAttack(id) ? CHAPTER_ATTACK_AUDIO[id] : ATTACK_PRESENTATION[id]
    prepare(profile.boss)
    cancel('warning')
    const now = ctx.currentTime
    // At most two concurrent release tails; never steal an unrelated hero voice.
    if (stage === 'release' && voices.length >= 2) {
      const old = voices.shift()!
      try { old.source.stop(now) } catch { /* already ended */ }
    }
    if (mythic && profile.boss !== 'celestial-archon' && profile.boss !== 'eclipse-devourer') {
      const duration = stage === 'release' ? RELEASE_DURATION : mythic.warningSeconds
      if (Number.isFinite(duration) && duration > 0 && duration <= 2) {
        try {
          const key = mythic.phase + ':' + stage + ':' + duration
          let buffer = mythicSamples.get(key)
          if (!buffer) {
            const pcm = renderMythicAttack(profile.boss, mythic.phase, stage, ctx.sampleRate, duration)
            buffer = ctx.createBuffer(1, pcm.length, ctx.sampleRate)
            buffer.getChannelData(0).set(pcm)
            mythicSamples.set(key, buffer)
          }
          const source = ctx.createBufferSource()
          source.buffer = buffer; source.loop = false; source.connect(bus)
          source.start(now); source.stop(now + duration)
          voices.push({ source, end: now + duration, stage })
          return
        } catch { /* retain ordinary attack bank or finite fallback */ }
      }
    }
    const offset = profile.offset + (stage === 'release' ? RELEASE_OFFSET : 0)
    const duration = stage === 'release' ? RELEASE_DURATION : profile.windup
    if (bank && (bank.duration === undefined || bank.duration >= offset + duration - 0.002)) {
      try {
        const source = ctx.createBufferSource()
        source.buffer = bank; source.loop = false
        source.connect(bus); source.start(now, offset); source.stop(now + duration)
        voices.push({ source, end: now + duration, stage })
        return
      } catch { /* asset/playback failure only */ }
    }
    const source = fallback(id, stage)
    if (source) voices.push({ source, end: now + Math.min(duration, 0.55), stage })
  }
  return { prepare, play, cancel }
}
