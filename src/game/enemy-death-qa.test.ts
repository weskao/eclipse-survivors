import { afterEach, expect, it, vi } from 'vitest'
import { createEngine } from './engine'

const mode = (query: string, dev = true) => {
  history.replaceState(null, '', '/' + query)
  vi.stubEnv('DEV', dev)
  return createEngine()
}
afterEach(() => {
  history.replaceState(null, '', '/')
  vi.unstubAllEnvs()
})

it.each([
  ['', true],
  ['?es4HeroRigQa=1', true],
  ['?es4HeroRigQa=1&es4RigCoverageQa=1&es4BossRigManualQa=1', true],
  ['?es4HeroRigQa=1&es4RigCoverageQa=1', false],
] as const)('keeps controlled enemy defeat out of regular play (%s, DEV=%s)', (query, dev) => {
  const engine = mode(query, dev)
  engine.start()
  expect(engine.testApi.stageBattleRigCoverageQa()).toBe(false)
  expect(engine.testApi.captureEnemyRigDeathQa('slime')).toBe(false)
  expect(engine.state.kill).toBe(0)
})

it('uses one real defeat and XP drop per staged ordinary and faction target', () => {
  const engine = mode('?es4HeroRigQa=1&es4RigCoverageQa=1')
  engine.start()
  const api = engine.testApi
  expect(api.captureEnemyRigDeathQa('slime')).toBe(false)
  expect(api.stageBattleRigCoverageQa()).toBe(true)
  const stages = ['slime', 'bat', 'goblin', 'golem', 'warlock', 'shadow-assassin', 'necromancer',
    'dark-archer', 'plague-carrier', 'shield-guardian', 'phantom', 'fire-imp', 'frost-wraith', 'berserker', 'crystal-sentinel'] as const
  const before = engine.state.stars.length
  for (const kind of stages) {
    expect(api.captureEnemyRigDeathQa(kind), kind).toBe(true)
    expect(api.captureEnemyRigDeathQa(kind), kind).toBe(false)
  }
  expect(engine.state.kill).toBe(15)
  expect(engine.state.stars.length).toBe(before + 15)
  expect(engine.state.fallenMobs.map(mob => mob.type)).toEqual(stages.slice(0, 5))
  engine.start()
  expect(api.captureEnemyRigDeathQa('slime')).toBe(false)
})

it('can stage one named actor for unobstructed Battle evidence and rejects non-enemies', () => {
  const engine = mode('?es4HeroRigQa=1&es4RigCoverageQa=1')
  engine.start()
  expect(engine.testApi.stageBattleRigCoverageQa('boss')).toBe(false)
  expect(engine.testApi.stageBattleRigCoverageQa('bat')).toBe(true)
  expect(engine.state.mobs.map(actor=>actor.type)).toEqual(['bat'])
  expect(engine.testApi.captureEnemyRigDeathQa('golem')).toBe(false)
  expect(engine.testApi.captureEnemyRigDeathQa('bat')).toBe(true)
  expect(engine.testApi.stageBattleRigCoverageQa('crystal-sentinel')).toBe(true)
  expect(engine.state.mobs).toHaveLength(0)
  expect(engine.testApi.captureEnemyRigDeathQa('crystal-sentinel')).toBe(true)
})
