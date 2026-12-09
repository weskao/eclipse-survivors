import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { CHAPTER_BOSS_PATTERNS } from '../content/chapters/encounter'
import { CHAPTER_ATTACK_AUDIO } from '../content/chapters/attack-audio'
import { RELEASE_DURATION, RELEASE_OFFSET } from '../content/bosses/attack-presentation'
import { createAudioSystem } from './engine'
import { FakeAudioContext } from './fakeAudio'

const bgm = { paused: true, currentTime: 0, volume: 0, play() {}, pause() {} }

describe('ES5 chapter boss Foley', () => {
  it('covers every authored attack with distinct, bounded local PCM matched to the actual tell', () => {
    const hashes = new Set<string>()
    const mapped = new Set<string>()
    for (const phases of Object.values(CHAPTER_BOSS_PATTERNS)) {
      const unique = new Map(Object.values(phases).flat().map(attack => [attack.id, attack]))
      for (const [id, attack] of unique) {
        const { boss, windup, offset } = CHAPTER_ATTACK_AUDIO[id]
        mapped.add(id)
        expect(windup).toBe(attack.warning)
        expect(CHAPTER_BOSS_PATTERNS[boss][3].some(a => a.id === id)).toBe(true)
        const wav = readFileSync('public/audio/boss/attacks/' + boss + '.wav')
        expect(wav.toString('ascii', 0, 4)).toBe('RIFF')
        const rate = wav.readUInt32LE(24)
        expect(rate).toBe(24000)
        for (const [startAt, duration, target] of [[offset,windup,.24],[offset+RELEASE_OFFSET,RELEASE_DURATION,.52]]) {
          const start = 44 + Math.round(startAt!*rate)*2, end = start + Math.round(duration!*rate)*2
          expect(end).toBeLessThanOrEqual(wav.length)
          const pcm = wav.subarray(start, end)
          let peak=0, onset=0
          for (let i=0;i<pcm.length;i+=2) {
            const sample=Math.abs(pcm.readInt16LE(i))/32767
            peak=Math.max(peak,sample)
            if(i<rate*.12*2) onset=Math.max(onset,sample)
          }
          expect(peak).toBeCloseTo(target!, 3)
          expect(onset).toBeGreaterThan(.025)
          expect(pcm.readInt16LE(0)).toBe(0)
          expect(pcm.readInt16LE(pcm.length-2)).toBe(0)
          hashes.add(createHash('sha256').update(pcm).digest('hex'))
        }
      }
    }
    expect([...mapped].sort()).toEqual(Object.keys(CHAPTER_ATTACK_AUDIO).sort())
    expect(hashes.size).toBe(mapped.size*2)
  })

  it('loads only the active bank and plays one correct slice with no parallel fallback', async () => {
    const ctx = new FakeAudioContext()
    const load = vi.fn(async () => ctx.createBuffer(1, 48000*10, 48000))
    const audio = createAudioSystem({ bgm, createContext: () => ctx, storage: null, loadBossSfx: load })
    audio.wake(); audio.onScreen('play')
    audio.prepareBossAttackAudio?.('celestial-archon')
    audio.prepareBossAttackAudio?.('celestial-archon')
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1))
    expect(load.mock.calls).toHaveLength(1)
    await Promise.resolve(); await Promise.resolve()
    audio.playBossAttack?.('broken-seal','warning')
    expect(ctx.sources).toHaveLength(1)
    expect(ctx.sources[0]!.offset).toBe(6.5)
    expect(ctx.sources[0]!.loop).toBe(false)
    expect(ctx.sources[0]!.stoppedAt).toBe(1.15)
    expect(ctx.oscillators).toHaveLength(0)
    ctx.currentTime=.35
    audio.cancelBossAttackAudio?.()
    expect(ctx.sources[0]!.stoppedAt).toBe(.35)
    ctx.currentTime=1.5
    audio.playBossAttack?.('dark-verdict','release')
    expect(ctx.sources[1]!.offset).toBe(5.25)
    audio.onScreen('paused')
    expect(ctx.sources[1]!.stoppedAt).toBe(1.5)
    audio.playBossAttack?.('dark-verdict','release')
    audio.onScreen('play')
    audio.setSfxVolume(0)
    audio.playBossAttack?.('dark-verdict','release')
    expect(ctx.sources).toHaveLength(2)
    audio.dispose()
  })

  it('uses an immediate fallback without replaying a warning when its bank finally loads', async () => {
    const ctx = new FakeAudioContext()
    let finishLoad!: () => void
    const load = vi.fn(() => new Promise<ReturnType<typeof ctx.createBuffer>>(resolve => {
      finishLoad = () => resolve(ctx.createBuffer(1, 48000*10, 48000))
    }))
    const audio = createAudioSystem({ bgm, createContext: () => ctx, storage: null, loadBossSfx: load })
    audio.wake(); audio.onScreen('play')
    audio.playBossAttack?.('devour','warning')
    expect(ctx.oscillators).toHaveLength(1)
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(1))
    finishLoad()
    await Promise.resolve(); await Promise.resolve()
    expect(ctx.sources).toHaveLength(0)
    ctx.currentTime=1.05
    audio.playBossAttack?.('devour','release')
    expect(ctx.sources).toHaveLength(1)
    expect(ctx.sources[0]!.offset).toBe(5.25)
    expect(ctx.oscillators).toHaveLength(1)
    audio.dispose()
  })
})
