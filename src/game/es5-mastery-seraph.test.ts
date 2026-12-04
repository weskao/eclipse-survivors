import { afterEach, describe, expect, it, vi } from 'vitest'
import { createEngine } from './engine'
import type { AudioSystem } from './audio/types'
import * as encounter from './content/bosses/controller'
import type { BossSnapshot, BossTelegraph } from './content/bosses/controller'
import * as factionIntegration from './content/enemies/integration'
import * as devStorage from './content/meta/dev-unlocked'
import { hit } from './combat'
import { seeded, setRandom } from './math'
import { MODES } from '../meta/modes'
import { pointIsClear } from './world'

const dt = 1 / 60
const awakened = ['awakened-kings']
const terminal = [...awakened, 'final-trial']
const silence: AudioSystem = {
  unlocked: false, musicOn: false, sfxOn: false, musicVolume: 0, sfxVolume: 0,
  wake() {}, interrupt() {}, setCombatIntensity() {}, playSfx() {}, tick() {}, onScreen() {},
  resetBattleClock() {}, toggleMusic: () => false, toggleSfx: () => false,
  setMusicVolume() {}, setSfxVolume() {}, dispose() {},
}
const hits = { sfx() {}, message() {}, end() {}, offerUpgrades() {} }
function until(tick: () => void, fact: () => boolean, label: string) {
  for (let i = 0; i < 600 && !fact(); i++) tick()
  expect(fact(), label).toBe(true)
}
function start(oaths: readonly string[]) {
  vi.stubEnv('DEV', true)
  vi.stubEnv('VITE_ES2_UNLOCKED', '1')
  vi.stubEnv('VITE_ES4_HALL', '1')
  vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
  setRandom(seeded(71))
  // Observe the game-owned controller used by the selected run and renderer;
  // keep the real engine, clock, hit predicate, release and save store.
  const realController = encounter.createBossEncounterController
  const controllers: ReturnType<typeof realController>[] = []
  vi.spyOn(encounter, 'createBossEncounterController').mockImplementation((...args) => {
    const controller = realController(...args)
    controllers.push(controller)
    return controller
  })
  const realFactionBridge = factionIntegration.createFactionBridge
  const bridges: ReturnType<typeof realFactionBridge>[] = []
  vi.spyOn(factionIntegration, 'createFactionBridge').mockImplementation((...args) => {
    const bridge = realFactionBridge(...args)
    bridges.push(bridge)
    return bridge
  })
  const realStorage = devStorage.createUnlockedPlaytestMetaStorage
  const writes = vi.fn()
  vi.spyOn(devStorage, 'createUnlockedPlaytestMetaStorage').mockImplementation((...args) => {
    const isolated = realStorage(...args)
    return { ...isolated, setItem(key, value) {
      writes(key, value)
      isolated.setItem(key, value)
    } }
  })
  const engine = createEngine({ audio: silence, masteryScreening: { difficulty: 'd5', bossId: 'eclipse-seraph', oaths } })
  expect(controllers).toHaveLength(1)
  const controller = controllers[0]!
  expect(engine.cloudWallet).toBeUndefined()
  engine.state.W = 1280; engine.state.H = 720
  engine.selectHero('knight')
  engine.start()
  const s = engine.state
  const before = JSON.stringify(engine.ui.metaState)
  expect(s.difficulty?.difficulty).toBe('d5')
  expect(s.runMode).toBe('standard')
  s.time = MODES.standard.bossAt - .01
  s.spawnT = 9000
  s.nextEventAt = Infinity
  s.mobs = []
  // Opening faction actors, their shots and zones have a separate pool.
  // Remove that opening wave only to attribute damage in this fixture to Seraph.
  expect(bridges).toHaveLength(1)
  bridges[0]!.reset(s.difficulty!.unscaledModifiers)
  const hero = s.hero!
  hero.attack = 9000
  const tick = () => engine.advance(dt)
  const snapshot = (): BossSnapshot => controller.snapshot(s)
  until(tick, () => snapshot().phase === 1, 'real scheduled boss')
  expect(snapshot().id).toBe('eclipse-seraph')
  const boss = s.mobs.find(x => x.bossArtId === 'eclipse-seraph')!
  const phases = [boss.bossPhase]
  // Exercise nonlethal real HP thresholds in order. Maintain separation so a
  // hero-centered warning cannot accidentally pass as a boss-centered one.
  boss.x = hero.x + 650; boss.y = hero.y
  hit(s, boss, boss.hp - boss.max * .57, hits, null)
  until(tick, () => snapshot().phase === 2, 'phase two')
  phases.push(boss.bossPhase)
  hit(s, boss, boss.hp - boss.max * .28, hits, null)
  until(tick, () => snapshot().phase === 3, 'phase three')
  phases.push(boss.bossPhase)
  expect(phases).toEqual([1, 2, 3])
  const warning = () => snapshot().telegraphs.find(t => t.stage === 'warning')
  const readWarning = () => {
    until(tick, () => !!warning(), 'next phase-three warning')
    return warning()!
  }
  const release = (warn: BossTelegraph) => {
    let lastDamage = s.damageTaken
    until(() => { lastDamage = s.damageTaken; tick() }, () => !warning(), 'release current warning')
    const impact = snapshot().impacts?.find(t => t.attackId === warn.attackId)
    expect(impact).toMatchObject({ x: warn.x, y: warn.y, radius: warn.radius, innerRadius: warn.innerRadius, shape: warn.shape })
    return s.damageTaken - lastDamage
  }
  const expectNoPermanentRewards = () => {
    hit(s, boss, boss.hp * 2, hits, null)
    until(tick, () => s.bossDefeated, 'real boss finish')
    s.time = MODES.standard.duration! - .01
    until(tick, () => s.mode === 'result', 'actual Standard result')
    expect(engine.ui.runResult?.victory).toBe(true)
    expect(engine.ui.rewards).toEqual({ embers: 0, newAchievements: [], newCosmetics: [] })
    expect(JSON.stringify(engine.ui.metaState)).toBe(before)
    expect(writes).not.toHaveBeenCalled()
  }
  return { hero, boss, s, readWarning, release, expectNoPermanentRewards }
}

afterEach(() => {
  setRandom()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('D5 Seraph Final Trial live Standard expedition', () => {
  it('rejects Final Trial alone without silently starting an ordinary run', () => {
    vi.stubEnv('DEV', true); vi.stubEnv('VITE_ES2_UNLOCKED', '1'); vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    expect(() => createEngine({ audio: silence, masteryScreening: {
      difficulty: 'd5', bossId: 'eclipse-seraph', oaths: ['final-trial'],
    } })).toThrow('Invalid mastery screening')
  })

  it.each([['no oath', []], ['Awakened Kings', awakened]] as const)('%s starts phase three at the boss', (_name, oaths) => {
    const r = start(oaths)
    const w = r.readWarning()
    expect(Math.hypot(r.boss.x - r.hero.x, r.boss.y - r.hero.y)).toBeGreaterThan(400)
    expect(w).toMatchObject({ attackId: 'seraph-finale', shape: 'ring', radius: 290, innerRadius: 170, x: r.boss.x, y: r.boss.y })
    r.release(w)
    if (oaths.length) expect(r.readWarning().attackId).toBe('eclipse-wedge')
    r.expectNoPermanentRewards()
  })

  it.each(['center', 'annulus'] as const)('matches warning and damage in the %s, then resumes the oath order', spot => {
    const r = start(terminal)
    const w = r.readWarning()
    expect(Math.hypot(r.boss.x - r.hero.x, r.boss.y - r.hero.y)).toBeGreaterThan(400)
    expect(w).toMatchObject({ attackId: 'seraph-finale', shape: 'ring', radius: 290, innerRadius: 170, x: r.hero.x, y: r.hero.y })
    if (spot === 'annulus') {
      const points = Array.from({ length: 16 }, (_, i) => {
        const angle = i * Math.PI / 8
        return { x: w.x + Math.cos(angle) * 230, y: w.y + Math.sin(angle) * 230 }
      })
      const target = points.find(p => Math.hypot(p.x - r.boss.x, p.y - r.boss.y) > 330 && pointIsClear(r.s.currentScene, p, 30))
      expect(target, 'clear damaging ring position outside the boss-centered ring').toBeDefined()
      r.hero.x = target!.x; r.hero.y = target!.y
    }
    r.hero.inv = 0
    const damageBeforeRelease = r.s.damageTaken
    const releasedDamage = r.release(w)
    expect(r.s.damageTaken - damageBeforeRelease).toBeCloseTo(releasedDamage)
    if (spot === 'center') expect(releasedDamage).toBe(0)
    else expect(releasedDamage).toBeGreaterThan(0)
    const next = r.readWarning()
    expect(next).toMatchObject({ attackId: 'seraph-finale', x: r.boss.x, y: r.boss.y })
    r.release(next)
    expect(r.readWarning().attackId).toBe('eclipse-wedge')
    r.expectNoPermanentRewards()
  })
})
