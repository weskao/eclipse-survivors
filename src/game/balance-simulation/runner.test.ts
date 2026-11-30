import { afterEach, describe, expect, it, vi } from 'vitest'
import { MODES } from '../../meta/modes'
import type { RunModeId } from '../../meta/types'
import type { AudioSystem } from '../audio/types'
import { createEngine } from '../engine'
import { seeded, setRandom } from '../math'
import * as devUnlocked from '../content/meta/dev-unlocked'
import { HALL_GROUPS } from '../content/meta/hall-talents'
import { META_V3_HEAD_KEY, META_V3_SLOT_KEYS, META_V4_HEAD_KEY, META_V4_SLOT_KEYS } from '../content/meta/store'
import type { HeroId } from '../types'
import { makeFixture, type InvestmentStage } from './fixtures'
import { driveScreening, type ScreeningPolicy } from './runner'

// Only replace browser I/O. Combat, progression, UI decisions and receipts are real.
function memoryStorage(entries: [string, string][] = []) {
  const bytes = new Map(entries)
  return {
    getItem: (key: string) => bytes.get(key) ?? null,
    setItem: (key: string, value: string) => { bytes.set(key, value) },
    removeItem: (key: string) => { bytes.delete(key) },
  }
}

function startFixture(hero: HeroId, stage: InvestmentStage, mode: RunModeId, seed: number) {
  const fixture = makeFixture(hero, stage)
  const version = fixture.meta.version
  const head = version === 4 ? META_V4_HEAD_KEY : META_V3_HEAD_KEY
  const slot = version === 4 ? META_V4_SLOT_KEYS.a : META_V3_SLOT_KEYS.a
  const storage = memoryStorage([
    [head, JSON.stringify({ version, slot: 'a', revision: 1 })],
    [slot, JSON.stringify({
      schema: 'eclipse-survivors.meta.v' + version, revision: 1, state: fixture.meta,
      legacyProfile: null, ...(version === 4 ? { legacyAnchor: JSON.stringify([null, null]) } : {}),
    })],
  ])
  vi.stubGlobal('localStorage', memoryStorage())
  vi.stubEnv('DEV', true)
  vi.stubEnv('VITE_ES2_UNLOCKED', '1')
  vi.stubEnv('VITE_ES4_HALL', version === 4 ? '1' : '0')
  vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
  vi.spyOn(devUnlocked, 'createUnlockedPlaytestMetaStorage').mockReturnValue(storage)
  const audio: AudioSystem = {
    unlocked: false, musicOn: false, sfxOn: false, musicVolume: 0, sfxVolume: 0,
    wake() {}, interrupt() {}, setCombatIntensity() {}, playSfx() {}, tick() {}, onScreen() {},
    resetBattleClock() {}, toggleMusic: () => false, toggleSfx: () => false,
    setMusicVolume() {}, setSfxVolume() {}, dispose() {},
  }
  setRandom(seeded(seed))
  const engine = createEngine({ audio })
  expect(engine.cloudWallet).toBeUndefined()
  expect(engine.ui.metaStatus).toBe('ready')
  expect(engine.ui.metaState).toEqual(fixture.meta)
  engine.state.W = 1280
  engine.state.H = 720
  engine.selectHero(hero)
  engine.selectRunMode(mode)
  engine.start()
  expect(engine.state.heroId).toBe(hero)
  expect(engine.state.runMode).toBe(mode)
  expect(engine.state.hall?.snapshot.ranks ?? {}).toEqual(fixture.hall.ranks)
  return engine
}

afterEach(() => {
  setRandom()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('real engine offline screening smoke', () => {
  const heroes = HALL_GROUPS.filter(group => group.kind === 'hero').map(group => group.id as HeroId)
  const stages = ['fresh', 'legacy', 'early', 'mid', 'mature'] as const
  const modes = Object.keys(MODES) as RunModeId[]
  const policies: ScreeningPolicy[] = ['casual', 'experienced', 'expert']
  const cases = heroes.flatMap(hero => stages.map(stage => ({ hero, stage })))
  it.each(cases.map((c, i) => ({ ...c, mode: modes[i % modes.length]!, policy: policies[i % policies.length]! })))(
    '$hero/$stage/$mode/$policy drives real gameplay without mounting a renderer',
    ({ hero, stage, mode, policy }) => {
      const engine = startFixture(hero, stage, mode, 20261130)
      const result = driveScreening(engine, 10, policy)
      expect(result.steps).toBeGreaterThan(0)
      expect(result.steps).toBeLessThanOrEqual(600)
      expect(result.seconds).toBeGreaterThan(0)
      expect(Number.isFinite(result.damageDealt)).toBe(true)
      expect(Number.isFinite(result.damageTaken)).toBe(true)
      expect(result.telemetry.samples.length).toBeLessThanOrEqual(1)
      if (result.outcome === 'censored') {
        expect(result.embers).toBeNull()
        expect(engine.ui.runResult).toBeNull()
        expect(result.steps).toBe(600)
      } else {
        expect(engine.ui.runResult?.victory).toBe(result.outcome === 'win')
      }
    },
  )

  it('same seed, configuration and policy reproduce identical gameplay measurements', () => {
    const run = () => driveScreening(startFixture('knight', 'early', 'quick', 9127), 10, 'experienced')
    expect(run()).toEqual(run())
  })
})
