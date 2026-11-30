import { afterEach, describe, expect, it, vi } from 'vitest'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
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
import { driveScreening, chooseScreeningUpgrade, chooseScreeningRelic, type ScreeningPolicy } from './runner'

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
      expect(Object.entries(result.build.chosen).every(([id,n])=>n>0 && n<=(result.build.offered[id]??0))).toBe(true)
      expect(result.build.permanentRanks).toEqual(engine.state.hall?.snapshot.ranks ?? {})
      expect(result.build.skills).toEqual(engine.state.hero?.skills ?? {})
      expect(result.telemetry.bodyContactDamage).toBeGreaterThanOrEqual(0)
      expect(result.telemetry.bodyContactDamage).toBeLessThanOrEqual(result.damageTaken + 1e-8)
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
        buildOffered: Object.values(result.build.offered).reduce((sum,n)=>sum+n,0),
        buildChosen: Object.values(result.build.chosen).reduce((sum,n)=>sum+n,0),
        relicStacks: result.build.relics.reduce((sum,item)=>sum+item.stacks,0),
        seconds, kills: result.kills, dps: result.damageDealt / seconds, killsPerMinute: result.kills * 60 / seconds,
        damageDealt: result.damageDealt, damageTaken: result.damageTaken, overkill: t.overkill, xp: t.xpEarned,
        bodyContactDamage: t.bodyContactDamage, bodyContactHits: t.bodyContactHits,
        bodyContactDamagePerMinute: t.bodyContactDamage * 60 / seconds,
        bodyContactDamageShare: result.damageTaken > 0 ? t.bodyContactDamage / result.damageTaken : 0,
        healing: t.healing, shieldAbsorbed: t.shieldAbsorbed, specialCasts: t.specialCasts,
        firstUpgradeAt: t.firstUpgradeAt, hp: result.hp, maxHp: result.maxHp, level: result.level,
        embers: result.embers, embersPerMinute: result.embers === null ? null : result.embers * 60 / seconds,
        peakSampledEnemies: t.samples.length ? Math.max(...t.samples.map(sample => sample.enemies)) : null,
      }
      appendFileSync(output, JSON.stringify({ ...context, outcome: result.outcome, metrics, build: result.build }) + '\n')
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

describe('adaptive offline build policy (not production auto-selection)',()=>{
  it('chooses offered healing under pressure, evolution when safe, and retains first policy',()=>{
    const hero={hp:20,max:100}
    const options=[{id:'damage',level:2},{id:'shield',level:0},{id:'blade-tempest',isEvolution:true}]
    expect(chooseScreeningUpgrade(options,hero,'first')?.id).toBe('damage')
    expect(chooseScreeningUpgrade(options,hero,'adaptive')?.id).toBe('shield')
    expect(chooseScreeningUpgrade(options,{hp:90,max:100},'adaptive')?.id).toBe('blade-tempest')
    expect(chooseScreeningUpgrade([],hero,'adaptive')).toBeUndefined()
  })
  it('prioritizes a safe defensive relic when injured, never invents choices or forces a curse',()=>{
    const items=[{id:'relics:blood-coin',cursed:true},{id:'relics:storm-crown',cursed:false},{id:'relics:tempered-plate',cursed:false}]
    expect(chooseScreeningRelic(items,{hp:20,max:100},'adaptive')?.id).toBe('relics:tempered-plate')
    expect(chooseScreeningRelic(items.slice(0,1),{hp:20,max:100},'adaptive')).toBeUndefined()
    expect(chooseScreeningRelic(items,{hp:20,max:100},'first')?.id).toBe('relics:blood-coin')
  })
  it('replays a real engine adaptive build deterministically and never claims an unoffered choice',()=>{
    const run=()=>{const result=driveScreening(startFixture('ranger','early','quick',2),45,'expert','adaptive');resetFixture();return result}
    const a=run(),b=run()
    expect(a).toEqual(b)
    expect(Object.entries(a.build.chosen).every(([id,n])=>n<=(a.build.offered[id]??0))).toBe(true)
  })
})
it.skipIf(!process.env.ES5_BUILD_PAIR_SEED)('matched adaptive build policy screening',()=>{
  const seed=Number(process.env.ES5_BUILD_PAIR_SEED)
  const output=process.env.ES5_BUILD_PAIR_OUTPUT
  if(!Number.isSafeInteger(seed)||seed<1||!output||!process.env.GITHUB_SHA)throw new Error('Missing pinned paired context')
  writeFileSync(output,'')
  const heroes=HALL_GROUPS.filter(g=>g.kind==='hero').map(g=>g.id as HeroId)
  const stages=['early','mature'] as const
  const modes=Object.keys(MODES) as RunModeId[]
  let pairs=0,firstWins=0,adaptiveWins=0
  for(const hero of heroes)for(const stage of stages)for(const mode of modes){
    const horizon=Math.min(900,MODES[mode].duration??900)
    const results=[]
    for(const choice of ['first','adaptive'] as const){
      try {
        const result=driveScreening(startFixture(hero,stage,mode,seed),horizon,'expert',choice)
        results.push({choice,outcome:result.outcome,seconds:result.seconds,kills:result.kills,hp:result.hp,level:result.level,damageDealt:result.damageDealt,damageTaken:result.damageTaken,healing:result.telemetry.healing,bodyContactDamage:result.telemetry.bodyContactDamage,firstUpgradeAt:result.telemetry.firstUpgradeAt,embers:result.embers,build:result.build})
      } finally {resetFixture()}
    }
    firstWins+=Number(results[0]?.outcome==='win');adaptiveWins+=Number(results[1]?.outcome==='win')
    appendFileSync(output,JSON.stringify({sha:process.env.GITHUB_SHA,seed,hero,stage,mode,horizon,policy:'expert',results})+'\n')
    pairs++
  }
  expect(pairs).toBe(108)
  console.log(JSON.stringify({seed,pairs,firstWins,adaptiveWins}))
},90*60*1000)
