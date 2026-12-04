import { afterEach, describe, expect, it, vi } from 'vitest'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { MODES } from '../../meta/modes'
import type { RunModeId } from '../../meta/types'
import type { AudioSystem } from '../audio/types'
import { createEngine } from '../engine'
import { difficultyIds, resolveRunConfig, type DifficultyId } from '../content/difficulty/run-config'
import { resolveBodyContact } from '../body-contact'
import { seeded, setRandom } from '../math'
import * as devUnlocked from '../content/meta/dev-unlocked'
import { HALL_GROUPS } from '../content/meta/hall-talents'
import { inventorySnapshot } from '../content/relics/runtime'
import { emptyHall } from '../content/meta/hall-state'
import { META_V3_HEAD_KEY, META_V3_SLOT_KEYS, META_V4_HEAD_KEY, META_V4_SLOT_KEYS } from '../content/meta/store'
import type { HeroId } from '../types'
import { makeFixture, type InvestmentStage } from './fixtures'
import { driveScreening, chooseScreeningUpgrade, chooseScreeningRelic, type ScreeningPolicy } from './runner'
import { rangerSurvivalUpgrade } from './ranger-build-policy'
import { evaluateHeroTrial, getHeroTrialCriteria, getHeroTrialDefinition, type HeroTrialTier } from '../content/objectives/hero-trials'

// Only replace browser I/O. Combat, progression, UI decisions and receipts are real.
function memoryStorage(entries: [string, string][] = []) {
  const bytes = new Map(entries)
  return {
    getItem: (key: string) => bytes.get(key) ?? null,
    setItem: (key: string, value: string) => { bytes.set(key, value) },
    removeItem: (key: string) => { bytes.delete(key) },
  }
}

function startFixture(hero: HeroId, stage: InvestmentStage, mode: RunModeId, seed: number, host: DifficultyId | boolean = false, tier: HeroTrialTier = 1, diagnosticDamageSources = true) {
  const actualTrial = host === true
  const screeningDifficulty = typeof host === 'string' ? host : undefined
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
  vi.stubEnv('VITE_ES4_HALL', version === 4 || actualTrial ? '1' : '0')
  vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
  vi.spyOn(devUnlocked, 'createUnlockedPlaytestMetaStorage').mockReturnValue(storage)
  const audio: AudioSystem = {
    unlocked: false, musicOn: false, sfxOn: false, musicVolume: 0, sfxVolume: 0,
    wake() {}, interrupt() {}, setCombatIntensity() {}, playSfx() {}, tick() {}, onScreen() {},
    resetBattleClock() {}, toggleMusic: () => false, toggleSfx: () => false,
    setMusicVolume() {}, setSfxVolume() {}, dispose() {},
  }
  setRandom(seeded(seed))
  const engine = createEngine({ audio, screeningDifficulty, diagnosticDamageSources })
  expect(engine.cloudWallet).toBeUndefined()
  expect(engine.ui.metaStatus).toBe('ready')
  expect(engine.ui.metaState).toEqual(actualTrial && version === 3 ? { ...fixture.meta, version: 4, hall: emptyHall() } : fixture.meta)
  engine.state.W = 1280
  engine.state.H = 720
  engine.selectHero(hero)
  engine.selectRunMode(mode)
  if (actualTrial) expect(engine.startHeroTrial?.(tier)).toBe(true)
  else engine.start()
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
      expect(Number.isSafeInteger(result.telemetry.roleEvents)).toBe(true)
      expect(result.telemetry.roleEvents).toBeGreaterThanOrEqual(0)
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

  it('records the actual offered upgrade, accepted selection and detached final build', () => {
    const engine = startFixture('ranger', 'early', 'quick', 9127, true)
    const advance = engine.advance.bind(engine)
    let offered: string[] = []
    let queued = false
    vi.spyOn(engine, 'advance').mockImplementation(dt => {
      advance(dt)
      if (!queued && engine.state.mode === 'play') {
        queued = true
        engine.testApi.level()
      }
      if (!offered.length && engine.state.mode === 'level') offered = engine.ui.upgrades.map(option => option.id)
    })
    const result = driveScreening(engine, 6, 'casual')
    expect(offered.length).toBeGreaterThan(0)
    expect(result.choiceTrace[0]).toMatchObject({kind:'upgrade',offered,selected:offered[0],accepted:true})
    expect(result.build.skills).toEqual(engine.state.hero!.skills)
    expect(result.build.evolutions).toEqual(engine.state.hero!.evolutions)
    expect(result.build.contentLevels).toEqual(engine.state.content.levels)
    expect(result.build.relics).toEqual(inventorySnapshot(engine.state).items)
    expect(result.build.skills).not.toBe(engine.state.hero!.skills)
    expect(result.build.contentLevels).not.toBe(engine.state.content.levels)
  })
  it('attributes the original active to its own diagnostic lane without changing ordinary damage', () => {
    const run = (diagnostic: boolean) => {
      const engine = startFixture('knight', 'fresh', 'quick', 9127, true, 1, diagnostic)
      const { state } = engine, hero = state.hero!
      const target = { x: hero.x+20, y: hero.y, type: 'slime' as const, hp: 1000, max: 1000, r: 15,
        speed: 0, dmg: 0, phase: 0, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0 }
      state.mobs.push(target)
      expect(engine.activateHeroSpecial()).toBe(true)
      return { hp: target.hp, dealt: state.damageDealt, telemetry: state.combatTelemetry.damageBySource, casts: state.combatTelemetry.specialCasts }
    }
    const normal = run(false)
    resetFixture()
    const measured = run(true)
    expect(measured.dealt).toBeGreaterThan(0)
    expect([measured.hp, measured.dealt, measured.casts]).toEqual([normal.hp, normal.dealt, normal.casts])
    expect(normal.telemetry.unclassified.effective).toBe(normal.dealt)
    expect(measured.telemetry.hero.effective).toBe(measured.dealt)
    expect(measured.telemetry.unclassified.effective).toBe(0)
  })
  it('attributes real basic and content hits in a no-Hall trial without changing its outcome', () => {
    const run = (diagnostic: boolean) => driveScreening(startFixture('ranger','fresh','quick',1,true,1,diagnostic), 36, 'casual')
    const normal = run(false)
    resetFixture()
    const measured = run(true)
    const { damageBySource, ...telemetry } = measured.telemetry
    const { damageBySource:normalSources, ...normalTelemetry } = normal.telemetry
    expect({ ...measured,telemetry }).toEqual({ ...normal,telemetry:normalTelemetry })
    expect(normalSources.unclassified.effective).toBeCloseTo(measured.damageDealt)
    expect(damageBySource.basic.effective).toBeGreaterThan(0)
    expect(damageBySource.weapon.effective + damageBySource.persistent.effective + damageBySource.summon.effective).toBeGreaterThan(0)
    expect(Object.values(damageBySource).reduce((n,v)=>n+v.effective,0)).toBeCloseTo(measured.damageDealt)
    expect(Object.values(damageBySource).reduce((n,v)=>n+v.overkill,0)).toBeCloseTo(measured.telemetry.overkill)
  })
  it('exports body-overlap HP loss separately in actual trial diagnostics', () => {
    const engine = startFixture('ranger', 'early', 'quick', 9127, true)
    const { state } = engine
    state.mobs.push({ x: state.hero!.x, y: state.hero!.y, type: 'slime', hp: 100, max: 100, r: 18,
      speed: 0, dmg: 11, phase: 0, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0 })
    const hooks = { sfx() {}, message() {}, offerUpgrades() {}, end() {} }
    resolveBodyContact(state, hooks)
    const bodyLoss = state.damageTaken
    expect(bodyLoss).toBeGreaterThan(0)
    const result = driveScreening(engine, .05, 'casual')
    expect(trialDiagnostics(result)).toMatchObject({
      bodyContactDamage: bodyLoss, bodyContactHits: 1, otherDamageTaken: 0,
    })
  })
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
        healing: t.healing, shieldAbsorbed: t.shieldAbsorbed, specialCasts: t.specialCasts, roleEvents: t.roleEvents,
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

/** Offline-only evidence from the actual engine, not new combat counters or a payout. */
function trialDiagnostics(result: ReturnType<typeof driveScreening>) {
  return {
    build: result.build, choiceTrace: result.choiceTrace,
    hp: result.hp, maxHp: result.maxHp, level: result.level, kills: result.kills,
    damageDealt: result.damageDealt, damageTaken: result.damageTaken,
    bodyContactDamage: result.telemetry.bodyContactDamage, bodyContactHits: result.telemetry.bodyContactHits,
    // This remainder includes non-body attacks, hazards, and the Paladin's own HP cost.
    otherDamageTaken: result.damageTaken - result.telemetry.bodyContactDamage,
    healing: result.telemetry.healing, shieldAbsorbed: result.telemetry.shieldAbsorbed,
    outgoingDamageBySource: result.telemetry.damageBySource, bossTimings: result.telemetry.bossTimings,
  }
}

// Stage 06 evidence: exercise the actual isolated Tier I entry and settlement
// using the existing quick encounter and candidate time-star observation window.
it.skipIf(!process.env.ES5_ROLE_SCREENING_HERO)('role evidence screening', () => {
  const heroId = process.env.ES5_ROLE_SCREENING_HERO as HeroId
  const output = process.env.ES5_ROLE_SCREENING_OUTPUT
  const codeSha = process.env.GITHUB_SHA
  const configSha = process.env.ES5_CONFIG_SHA
  if (!HALL_GROUPS.some(group => group.kind === 'hero' && group.id === heroId) || !output || !codeSha || !configSha)
    throw new Error('Missing pinned role screening context')
  const stages = ['fresh', 'legacy', 'early', 'mid', 'mature'] as const
  const policies = ['casual', 'experienced', 'expert'] as const
  const seeds = [1, 2, 3]
  const mode = 'quick'
  const criteria = getHeroTrialCriteria(`hero-trial:${heroId}:1`)!
  const horizonSeconds = criteria.timeTargetSeconds
  writeFileSync(output, '')
  let measured = 0
  for (const stage of stages) for (const policy of policies) {
    const counts: number[] = []
    for (const seed of seeds) {
      const context = { heroId, stage, policy, seed, mode, horizonSeconds, codeSha, configSha, criteria, trialPath: 'isolated-tier1-authored-v1' }
      try {
        const engine = startFixture(heroId, stage, mode, seed, true)
        const before = structuredClone(engine.ui.metaState)!
        const encounter = engine.state.heroTrialEncounter!
        expect(encounter).toBeDefined()
        const result = driveScreening(engine, horizonSeconds, policy)
        const roleEvents = result.telemetry.roleEvents
        expect(Number.isSafeInteger(roleEvents) && roleEvents >= 0).toBe(true)
        const stars = evaluateHeroTrial(`hero-trial:${heroId}:1`, criteria, engine.ui.runResult, roleEvents, result.seconds)
        if (engine.ui.runResult) {
          expect(stars).not.toBeNull()
          expect(engine.ui.heroTrialResult).toEqual({ evaluation: stars, saved: true })
          expect(engine.ui.metaState?.heroTrialRecords?.[`hero-trial:${heroId}:1`]).toEqual({ clear: stars!.clear, role: stars!.role, time: stars!.time })
          expect(engine.ui.rewards?.embers).toBe(0)
          expect(engine.ui.metaState?.runIds).toEqual([...before.runIds, engine.ui.runResult.id])
          expect(engine.ui.metaState?.embers).toBe(before.embers)
          expect(engine.ui.metaState?.mastery).toEqual(before.mastery)
          expect(engine.ui.metaState?.discoveries).toEqual(before.discoveries)
          expect(engine.ui.metaState?.modeRecords).toEqual(before.modeRecords)
          expect(engine.ui.metaState?.runs).toBe(before.runs)
        } else {
          expect(stars).toBeNull()
          expect(engine.ui.heroTrialResult).toBeNull()
          expect(engine.ui.metaState).toEqual(before)
        }
        counts.push(roleEvents)
        appendFileSync(output, JSON.stringify({ ...context, encounter, outcome: result.outcome, seconds: result.seconds, stars, saved: engine.ui.heroTrialResult?.saved ?? false,
          roleEvents, specialCasts: result.telemetry.specialCasts, kills: result.kills,
          damageDealt: result.damageDealt, damageTaken: result.damageTaken, shieldAbsorbed: result.telemetry.shieldAbsorbed, diagnostics: trialDiagnostics(result) }) + '\n')
        measured++
      } catch (error) {
        appendFileSync(output, JSON.stringify({ ...context, outcome: 'error', error: String(error) }) + '\n')
        throw error
      } finally { resetFixture() }
    }
    const sorted = [...counts].sort((a, b) => a - b)
    console.log('Role screening ' + JSON.stringify({ heroId, stage, policy, seeds, counts,
      min: sorted[0], median: sorted[1], max: sorted[2], codeSha, configSha }))
  }
  expect(measured).toBe(stages.length * policies.length * seeds.length)
}, 25 * 60 * 1000)

// Same expert policy, legal fixtures and seeds; vary only the timing of Knight's
// actual guard and avoid dashing while immune. Do not overwrite the 270 baseline.
it.skipIf(process.env.ES5_ROLE_SCREENING_HERO !== 'knight')('role evidence screening paired Knight guard', () => {
  const output = process.env.ES5_ROLE_SCREENING_OUTPUT! + '.guard-policy.jsonl'
  const codeSha = process.env.GITHUB_SHA, configSha = process.env.ES5_CONFIG_SHA
  if (!codeSha || !configSha) throw new Error('Missing pinned guard screening context')
  const criteria = getHeroTrialCriteria('hero-trial:knight:1')!
  writeFileSync(output, '')
  for (const stage of ['fresh', 'legacy', 'early', 'mid', 'mature'] as const) for (const seed of [1, 2, 3]) {
    const pair = []
    for (const timedKnightGuard of [false, true]) {
      try {
        const engine = startFixture('knight', stage, 'quick', seed, true)
        const result = driveScreening(engine, criteria.timeTargetSeconds, 'expert', timedKnightGuard)
        const evaluation = evaluateHeroTrial('hero-trial:knight:1', criteria, engine.ui.runResult, result.telemetry.roleEvents, result.seconds)
        expect(engine.ui.heroTrialResult?.evaluation ?? null).toEqual(evaluation)
        const row = { stage, seed, codeSha, configSha, timedKnightGuard, outcome: result.outcome, seconds: result.seconds,
          roleEvents: result.telemetry.roleEvents, specialCasts: result.telemetry.specialCasts, damageTaken: result.damageTaken, stars: evaluation, diagnostics: trialDiagnostics(result) }
        pair.push(row)
        appendFileSync(output, JSON.stringify(row) + '\n')
      } finally { resetFixture() }
    }
    console.log('Knight guard pair ' + JSON.stringify(pair))
  }
}, 25 * 60 * 1000)

// Matched Ranger Tier I comparison: only movement changes; same Q/dash,
 // legal builds, seeds, actual encounter and receipt owner.
it.skipIf(process.env.ES5_ROLE_SCREENING_HERO !== 'ranger')('role evidence screening paired Ranger movement', () => {
  const output = process.env.ES5_ROLE_SCREENING_OUTPUT! + '.ranger-policy.jsonl'
  const codeSha = process.env.GITHUB_SHA, configSha = process.env.ES5_CONFIG_SHA
  if (!codeSha || !configSha) throw new Error('Missing pinned Ranger screening context')
  const id = 'hero-trial:ranger:1', criteria = getHeroTrialCriteria(id)!
  writeFileSync(output, '')
  for (const stage of ['fresh','legacy','early','mid','mature'] as const) for (const seed of [1,2,3]) {
    for (const tacticalRanger of [false,true]) {
      try {
        const engine = startFixture('ranger',stage,'quick',seed,true)
        const result = driveScreening(engine,criteria.timeTargetSeconds,'expert',false,tacticalRanger)
        const stars = evaluateHeroTrial(id,criteria,engine.ui.runResult,result.telemetry.roleEvents,result.seconds)
        expect(engine.ui.heroTrialResult?.evaluation ?? null).toEqual(stars)
        if (stars) expect(engine.ui.heroTrialResult?.saved).toBe(true)
        appendFileSync(output,JSON.stringify({stage,seed,codeSha,configSha,tacticalRanger,outcome:result.outcome,
          seconds:result.seconds,roleEvents:result.telemetry.roleEvents,kills:result.kills,level:result.level,damageDealt:result.damageDealt,damageTaken:result.damageTaken,stars,diagnostics:trialDiagnostics(result)})+'\n')
      } finally { resetFixture() }
    }
  }
}, 25 * 60 * 1000)

describe('Ranger survival build screening policy',()=>{
  it('chooses only actual offers, prioritizing max HP, shield and regeneration',()=>{
    const options=[{id:'damage'},{id:'heal'},{id:'shield'}]
    expect(rangerSurvivalUpgrade(options)).toBe(options[2])
    expect(rangerSurvivalUpgrade([{id:'shield'},{id:'maxhp'}])?.id).toBe('maxhp')
    expect(rangerSurvivalUpgrade([{id:'damage'},{id:'heal'}])?.id).toBe('heal')
    expect(rangerSurvivalUpgrade(options.slice(0,1))).toBe(options[0])
    expect(rangerSurvivalUpgrade([])).toBeUndefined()
  })
  it('uses only the actual engine offers and keeps ordinary first-offer decisions for non-Ranger runs',()=>{
    for (const hero of ['ranger','knight'] as const) {
      const engine=startFixture(hero,'early','quick',9127,true)
      const advance=engine.advance.bind(engine)
      let offered:string[]=[]
      let queued=false
      vi.spyOn(engine,'advance').mockImplementation(dt=>{
        advance(dt)
        if(!queued && engine.state.mode==='play'){
          queued=true
          engine.testApi.level()
        }
        if(!offered.length && engine.state.mode==='level') offered=engine.ui.upgrades.map(option=>option.id)
      })
      const result=driveScreening(engine,6,'casual',false,false,true)
      expect(offered.length).toBeGreaterThan(0)
      const expected=hero==='ranger'?['maxhp','shield','heal'].find(id=>offered.includes(id))??offered[0]:offered[0]
      expect(result.choiceTrace[0]).toMatchObject({kind:'upgrade',offered,selected:expected,accepted:true})
      resetFixture()
    }
  })
})

// Matched survival-build cases reuse both fixed and tactical movement controls.
it.skipIf(process.env.ES5_ROLE_SCREENING_HERO!=='ranger')('role evidence screening Ranger survival build',()=>{
  const output=process.env.ES5_ROLE_SCREENING_OUTPUT!+'.ranger-build.jsonl'
  const codeSha=process.env.GITHUB_SHA, configSha=process.env.ES5_CONFIG_SHA
  if(!codeSha||!configSha)throw new Error('Missing pinned Ranger build screening context')
  const id='hero-trial:ranger:1',criteria=getHeroTrialCriteria(id)!
  writeFileSync(output,'')
  for(const stage of ['fresh','legacy','early','mid','mature'] as const) for(const seed of [1,2,3]) for(const combined of [false,true]){
    try{
      const engine=startFixture('ranger',stage,'quick',seed,true)
      const result=driveScreening(engine,criteria.timeTargetSeconds,'expert',false,combined,true)
      const stars=evaluateHeroTrial(id,criteria,engine.ui.runResult,result.telemetry.roleEvents,result.seconds)
      expect(engine.ui.heroTrialResult?.evaluation??null).toEqual(stars)
      if(stars)expect(engine.ui.heroTrialResult?.saved).toBe(true)
      appendFileSync(output,JSON.stringify({heroId:'ranger',stage,seed,policy:'expert',codeSha,configSha,survivalRanger:true,...(combined?{tacticalRanger:true}:{}),outcome:result.outcome,
        seconds:result.seconds,roleEvents:result.telemetry.roleEvents,stars,diagnostics:trialDiagnostics(result)})+'\n')
    }finally{resetFixture()}
  }
},25*60*1000)

// Independent candidate-tier coverage: 2 tiers x 2 legal builds x 3 paired
// seeds per hero. Same actual entry/receipt path, no unlocked fictitious ranks.
it.skipIf(!process.env.ES5_ROLE_SCREENING_HERO)('role evidence screening later tiers', () => {
  const heroId = process.env.ES5_ROLE_SCREENING_HERO as HeroId
  const output = process.env.ES5_ROLE_SCREENING_OUTPUT! + '.later-tiers.jsonl'
  const codeSha = process.env.GITHUB_SHA, configSha = process.env.ES5_CONFIG_SHA
  if (!codeSha || !configSha) throw new Error('Missing pinned later tier context')
  writeFileSync(output, '')
  for (const tier of [2,3] as const) for (const stage of ['early','mature'] as const) for (const seed of [1,2,3]) {
    const id = `hero-trial:${heroId}:${tier}` as const
    const definition = getHeroTrialDefinition(id)!, criteria = getHeroTrialCriteria(id)!
    const context = { heroId, tier, stage, seed, codeSha, configSha, definition, criteria, policy: 'expert' }
    try {
      const engine = startFixture(heroId, stage, definition.mode, seed, true, tier)
      const before = structuredClone(engine.ui.metaState)!
      const result = driveScreening(engine, criteria.timeTargetSeconds, 'expert')
      const stars = evaluateHeroTrial(id, criteria, engine.ui.runResult, result.telemetry.roleEvents, result.seconds)
      expect(engine.ui.heroTrialResult?.evaluation ?? null).toEqual(stars)
      if (stars) {
        expect(engine.ui.heroTrialResult?.saved).toBe(true)
        expect(engine.ui.metaState?.heroTrialRecords?.[id]).toEqual({clear:stars.clear,role:stars.role,time:stars.time})
        expect(engine.ui.rewards?.embers).toBe(0)
        expect(engine.ui.metaState?.runs).toBe(before.runs)
        expect(engine.ui.metaState?.embers).toBe(before.embers)
        expect(engine.ui.metaState?.runIds).toEqual([...before.runIds,stars.runId])
      } else expect(engine.ui.metaState).toEqual(before)
      const row = {...context,outcome:result.outcome,seconds:result.seconds,roleEvents:result.telemetry.roleEvents,stars,diagnostics:trialDiagnostics(result)}
      appendFileSync(output, JSON.stringify(row) + '\n')
      console.log('Later trial '+JSON.stringify(row))
    } catch (error) {
      appendFileSync(output, JSON.stringify({...context,outcome:'error',error:String(error)})+'\n')
      throw error
    } finally { resetFixture() }
  }
}, 25 * 60 * 1000)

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
