import { afterEach, describe, expect, it, vi } from 'vitest'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { MODES } from '../../meta/modes'
import type { RunModeId } from '../../meta/types'
import type { AudioSystem } from '../audio/types'
import { createEngine } from '../engine'
import { difficultyIds, resolveRunConfig, type DifficultyId } from '../content/difficulty/run-config'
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

function startFixture(hero: HeroId, stage: InvestmentStage, mode: RunModeId, seed: number, screeningDifficulty?: DifficultyId) {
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
  const engine = createEngine({ audio, screeningDifficulty })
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

function resetFixture() {
  setRandom()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
}
afterEach(resetFixture)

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

interface Scenario {
  heroId: HeroId; stage: InvestmentStage; mode: RunModeId; policy: ScreeningPolicy; seed: number; horizonSeconds: number
}

// Opt-in offline job: do not burden normal CI or any production bundle.
it.skipIf(!process.env.ES5_SCREENING_INPUT)('full-horizon screening shard', () => {
  const input = process.env.ES5_SCREENING_INPUT!
  const output = process.env.ES5_SCREENING_OUTPUT!
  const codeSha = process.env.GITHUB_SHA
  const configSha = process.env.ES5_CONFIG_SHA
  if (!output || !codeSha || !configSha) throw new Error('Missing pinned screening context')
  const scenarios = JSON.parse(readFileSync(input, 'utf8')) as Scenario[]
  if (scenarios.length !== 810) throw new Error('Expected exactly 810 scenarios in one seed shard')
  writeFileSync(output, '')
  let errors = 0
  for (const [index, scenario] of scenarios.entries()) {
    const context = { ...scenario, codeSha, configSha }
    try {
      const engine = startFixture(scenario.heroId, scenario.stage, scenario.mode, scenario.seed)
      const result = driveScreening(engine, scenario.horizonSeconds, scenario.policy)
      const t = result.telemetry
      const seconds = result.seconds
      if (!Number.isFinite(seconds) || seconds <= 0 || !Number.isFinite(result.damageDealt) || !Number.isFinite(result.damageTaken))
        throw new Error('Invalid measured combat result')
      const bossMetrics: Record<string, number | null> = {}
      for (const [id, boss] of Object.entries(t.bossTimings)) {
        if (!boss) continue
        bossMetrics[id + '.spawned'] = boss.spawned
        bossMetrics[id + '.killed'] = boss.killed
        bossMetrics[id + '.unfinished'] = boss.unfinished
        bossMetrics[id + '.meanTtk'] = boss.killed ? boss.killSeconds / boss.killed : null
        boss.phaseSeconds.forEach((seconds, i) => { bossMetrics[id + '.phase' + (i + 1) + 'Seconds'] = seconds })
      }
      const metrics = {
        ...bossMetrics,
        seconds, kills: result.kills, dps: result.damageDealt / seconds, killsPerMinute: result.kills * 60 / seconds,
        damageDealt: result.damageDealt, damageTaken: result.damageTaken, overkill: t.overkill, xp: t.xpEarned,
        healing: t.healing, shieldAbsorbed: t.shieldAbsorbed, specialCasts: t.specialCasts,
        firstUpgradeAt: t.firstUpgradeAt, hp: result.hp, maxHp: result.maxHp, level: result.level,
        embers: result.embers, embersPerMinute: result.embers === null ? null : result.embers * 60 / seconds,
        peakSampledEnemies: t.samples.length ? Math.max(...t.samples.map(sample => sample.enemies)) : null,
      }
      appendFileSync(output, JSON.stringify({ ...context, outcome: result.outcome, metrics }) + '\n')
    } catch (error) {
      errors++
      const diagnostic = error instanceof Error ? error.stack ?? error.message : String(error)
      console.error('Screening scenario error ' + JSON.stringify(scenario) + '\n' + diagnostic)
      appendFileSync(output, JSON.stringify({ ...context, outcome: 'error', metrics: {}, error: diagnostic }) + '\n')
    } finally { resetFixture() }
    if ((index + 1) % 90 === 0) console.log('Screening seed ' + scenario.seed + ': ' + (index + 1) + '/810, errors=' + errors)
  }
  expect(errors).toBe(0)
}, 90 * 60 * 1000)

// Actual crash cases from baseline 46357657312 seeds 1–4, not invented fixtures.
const crashCases = [
  ["crimson-paladin", "early", "boss-rush", "expert", 4, 480],
  ["knight", "early", "endless", "expert", 4, 900],
  ["shadowblade", "early", "quick", "expert", 4, 150],
  ["shadowblade", "mature", "boss-rush", "experienced", 4, 480],
  ["spirit-summoner", "mature", "endless", "experienced", 4, 900],
  ["wizard", "legacy", "standard", "expert", 4, 480],
  ["wizard", "mature", "boss-rush", "expert", 4, 480],
  ["crimson-paladin", "fresh", "endless", "experienced", 1, 900],
  ["knight", "legacy", "boss-rush", "experienced", 1, 480],
  ["knight", "mid", "endless", "expert", 1, 900],
  ["shadowblade", "mature", "boss-rush", "expert", 1, 480],
  ["spirit-summoner", "mature", "cursed-expedition", "expert", 1, 420],
  ["crimson-paladin", "mature", "challenge", "experienced", 2, 210],
  ["crimson-paladin", "mature", "endless", "expert", 2, 900],
  ["knight", "mature", "cursed-expedition", "expert", 2, 420],
  ["knight", "mature", "standard", "experienced", 2, 480],
  ["ranger", "mid", "boss-rush", "expert", 2, 480],
  ["ranger", "mature", "boss-rush", "expert", 2, 480],
  ["crimson-paladin", "legacy", "cursed-expedition", "expert", 3, 420],
  ["crimson-paladin", "mature", "endless", "expert", 3, 900],
  ["ranger", "legacy", "boss-rush", "expert", 3, 480],
  ["shadowblade", "mid", "boss-rush", "expert", 3, 480],
  ["spirit-summoner", "early", "standard", "experienced", 3, 480],
  ["spirit-summoner", "mid", "boss-rush", "expert", 3, 480],
  ["wizard", "mature", "boss-rush", "experienced", 3, 480],
  ["wizard", "mature", "quick", "experienced", 3, 150],
] as const
describe.skipIf(!process.env.ES5_CRASH_REPLAY)('screening crash replay', () => {
  it.each(crashCases)('%s/%s/%s/%s seed %i', (hero, stage, mode, policy, seed, horizon) => {
    const result = driveScreening(startFixture(hero, stage, mode, seed), horizon, policy)
    expect(['win', 'loss', 'censored']).toContain(result.outcome)
    expect(Number.isFinite(result.damageDealt)).toBe(true)
  }, 120_000)
})

// Candidate-only: same real engine and seed, disposable V4 storage, no renderer or wallet.
describe('isolated difficulty engine screening', () => {
  it('refuses an explicit candidate without isolated Hall DEV', () => {
    vi.stubEnv('DEV', false)
    expect(() => createEngine({ screeningDifficulty: 'd2' })).toThrow('isolated DEV Hall storage')
  })
  it('D1 opening actors and gameplay retain legacy parity', () => {
    const baseline = startFixture('knight', 'early', 'quick', 29)
    const snapshot = baseline.state.mobs.map(m => ({ type: m.type, hp: m.hp, damage: m.dmg, speed: m.speed, x: m.x, y: m.y }))
    const result = driveScreening(baseline, 10, 'experienced')
    resetFixture()
    const candidate = startFixture('knight', 'early', 'quick', 29, 'd1')
    expect(candidate.state.mobs.map(m => ({ type: m.type, hp: m.hp, damage: m.dmg, speed: m.speed, x: m.x, y: m.y }))).toEqual(snapshot)
    expect(driveScreening(candidate, 10, 'experienced')).toEqual(result)
  })
  it('D0 and D2 alter actual opening HP and attack only once', () => {
    const baseline = startFixture('knight', 'early', 'quick', 37)
    const actors = baseline.state.mobs.map(m => ({ type: m.type, hp: m.hp, damage: m.dmg, speed: m.speed }))
    expect(actors.length).toBeGreaterThan(0)
    for (const tier of ['d0', 'd2'] as const) {
      resetFixture()
      const engine = startFixture('knight', 'early', 'quick', 37, tier)
      expect(engine.cloudWallet).toBeUndefined()
      expect(engine.state.difficulty?.difficulty).toBe(tier)
      expect(Object.isFrozen(engine.state.difficulty?.modifiers)).toBe(true)
      expect(engine.state.mobs.map(m => m.type)).toEqual(actors.map(m => m.type))
      engine.state.mobs.forEach((m, i) => {
        expect(m.hp).toBe(Math.round(actors[i]!.hp * (tier === 'd0' ? .85 : 1.15)))
        expect(m.dmg).toBe(Math.round(actors[i]!.damage * (tier === 'd0' ? .8 : 1.1)))
        expect(m.speed).toBeCloseTo(actors[i]!.speed * (tier === 'd0' ? .95 : 1))
      })
    }
  })
})


it('plans exact matched D0/D1/D2 screening across legal Hall builds and all compatible modes', () => {
  const rows = difficultyScreeningCases(1)
  expect(rows).toHaveLength(264)
  expect(new Set(rows.map(row => JSON.stringify(row))).size).toBe(264)
  expect(rows.filter(row => row.difficulty==='d0')).toHaveLength(48)
  expect(rows.filter(row => row.difficulty==='d1')).toHaveLength(108)
  expect(rows.filter(row => row.difficulty==='d2')).toHaveLength(108)
  for (const row of rows) {
    expect(row.horizonSeconds).toBe(MODES[row.mode].duration ?? 900)
    expect(() => resolveRunConfig(row.mode,row.difficulty,true,difficultyIds)).not.toThrow()
  }
  expect(() => difficultyScreeningCases(0)).toThrow(RangeError)
})

/** Offline candidate evidence only. Reuse the actual compatibility resolver and legal V4 fixtures. */
function difficultyScreeningCases(seed: number) {
  if (![1,2,3].includes(seed)) throw new RangeError('Expected difficulty screening seed 1–3')
  const heroes = HALL_GROUPS.filter(group=>group.kind==='hero').map(group=>group.id as HeroId)
  const modes = Object.keys(MODES) as RunModeId[]
  return heroes.flatMap(heroId => (['early','mature'] as const).flatMap(stage => modes.flatMap(mode =>
    difficultyIds.flatMap(difficulty => {
      try { resolveRunConfig(mode,difficulty,true,difficultyIds) }
      catch (error) {
        if (difficulty==='d0' && error instanceof RangeError && error.message==='Difficulty incompatible with mode') return []
        throw error
      }
      return [{heroId,stage,mode,difficulty,seed,policy:'expert' as const,horizonSeconds:MODES[mode].duration??900}]
    }))))
}

it.skipIf(!process.env.ES5_DIFFICULTY_SEED)('paired difficulty screening shard', () => {
  const seed=Number(process.env.ES5_DIFFICULTY_SEED)
  const output=process.env.ES5_DIFFICULTY_OUTPUT
  const codeSha=process.env.GITHUB_SHA,configSha=process.env.ES5_CONFIG_SHA
  if (!output||!codeSha||!configSha) throw new Error('Missing pinned difficulty evidence context')
  const scenarios=difficultyScreeningCases(seed)
  writeFileSync(output,'')
  let measured=0
  for (const scenario of scenarios) {
    const context={...scenario,codeSha,configSha,policyVersion:'v1',fixtureVersion:'v1',stepSeconds:1/60}
    try {
      const engine=startFixture(scenario.heroId,scenario.stage,scenario.mode,scenario.seed,scenario.difficulty)
      expect(engine.state.difficulty?.difficulty).toBe(scenario.difficulty)
      const result=driveScreening(engine,scenario.horizonSeconds,scenario.policy)
      const metrics={seconds:result.seconds,kills:result.kills,damageDealt:result.damageDealt,damageTaken:result.damageTaken,
        hp:result.hp,maxHp:result.maxHp,level:result.level,healing:result.telemetry.healing,shieldAbsorbed:result.telemetry.shieldAbsorbed}
      expect(Number.isFinite(result.seconds)&&result.seconds>0).toBe(true)
      expect(Number.isFinite(result.damageTaken)&&result.damageTaken>=0).toBe(true)
      expect(['win','loss','censored']).toContain(result.outcome)
      appendFileSync(output,JSON.stringify({...context,outcome:result.outcome,metrics})+'\n')
      measured++
    } catch(error) {
      appendFileSync(output,JSON.stringify({...context,outcome:'error',metrics:{},error:String(error)})+'\n')
      throw error
    } finally { resetFixture() }
  }
  expect(measured).toBe(264)
  console.log('Measured '+measured+' exact difficulty identities for seed '+seed)
},45*60*1000)
