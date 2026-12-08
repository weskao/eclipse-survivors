import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEngine } from './engine'
import { createFakeCtx } from './render/fakes'
import { DEFAULT_ACCESSIBILITY_PREFERENCES } from './content/accessibility/preferences'
import { resolvePresentationPolicy } from './content/accessibility/presentation'
import * as factionArt from './render/es2/production-factions'

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    (() => createFakeCtx().ctx) as unknown as HTMLCanvasElement['getContext'],
  )
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1))
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
})

afterEach(() => {
  history.replaceState(null, '', '/')
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it.each([
  [true, '?es4HeroRigQa=1', true],
  [true, '?es4HeroRigQa=0', false],
  [true, '?showcase=1', false],
  [false, '?es4HeroRigQa=1', false],
])('stages Boss QA only at the explicit DEV entry (%s, %s)', (dev, query, available) => {
  vi.stubEnv('DEV', dev)
  history.replaceState(null, '', '/' + query)
  const engine = createEngine()
  const unmount = engine.mount(document.createElement('canvas'), null)
  try {
    const api = window.__test!
    expect(api.stageBossRigQa('abyss-monarch', 1)).toBe(false)
    expect(api.stageBossRigCandidateQa('eclipse-seraph', 1)).toBe(false)
    expect(api.stageBossRigCandidateQa('infernal-titan', 2)).toBe(false)
    engine.start()
    expect(api.stageBossRigQa('not-a-boss' as never, 1)).toBe(false)
    expect(api.stageBossRigQa('eclipse-seraph', 0 as never)).toBe(false)
    expect(api.stageBossRigCandidateQa('not-a-boss' as never, 2)).toBe(false)
    expect(api.stageBossRigCandidateQa('eclipse-seraph', 0 as never)).toBe(false)
    if (available) {
      for (const id of ['abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph'] as const) {
        expect(api.stageBossRigCandidateQa(id, 2)).toBe(true)
        expect(api.bossPreview).toEqual({ id, phase: 2 })
      }
      expect(api.stageBossRigCandidateQa('eclipse-seraph', 1)).toBe(true)
      expect(api.stageBossRigCandidateQa('eclipse-seraph', 3)).toBe(true)
      expect(api.stageBossRigCandidateQa('abyss-monarch', 1)).toBe(true)
      expect(api.stageBossRigCandidateQa('abyss-monarch', 3)).toBe(true)
      expect(api.stageBossRigCandidateQa('infernal-titan', 1)).toBe(true)
      expect(api.stageBossRigCandidateQa('infernal-titan', 3)).toBe(true)
      expect(api.stageBossRigCandidateQa('frost-sovereign', 1)).toBe(true)
      expect(api.stageBossRigCandidateQa('frost-sovereign', 3)).toBe(true)
      for (const id of ['abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph'] as const) {
        for (const phase of [1, 2, 3] as const) {
          expect(api.stageBossRigQa(id, phase)).toBe(true)
          expect(api.bossPreview).toEqual({ id, phase })
        }
      }
    } else {
      expect(api.stageBossRigQa('eclipse-seraph', 1)).toBe(false)
      expect(api.stageBossRigCandidateQa('eclipse-seraph', 2)).toBe(false)
      expect(api.stageBossRigCandidateQa('infernal-titan', 2)).toBe(false)
      expect(api.stageBossRigCandidateQa('eclipse-seraph', 1)).toBe(false)
      expect(api.stageBossRigCandidateQa('abyss-monarch', 1)).toBe(false)
      expect(api.stageBossRigCandidateQa('frost-sovereign', 1)).toBe(false)
    }
    // Staging alone cannot claim a painted render frame.
    expect(api.bossRigQa).toBeNull()
  } finally {
    unmount()
  }
  expect(window.__test).toBeUndefined()
})

it.each([
  [true, '?es4HeroRigQa=1&es4BossDeathQa=1', true],
  [true, '?es4HeroRigQa=1', false],
  [true, '?es4BossDeathQa=1', false],
  [false, '?es4HeroRigQa=1&es4BossDeathQa=1', false],
])('isolates real combat defeat to the staged DEV actor (%s, %s)', (dev, query, available) => {
  vi.stubEnv('DEV', dev)
  history.replaceState(null, '', '/' + query)
  const engine = createEngine()
  const unmount = engine.mount(document.createElement('canvas'), null)
  try {
    const api = window.__test!
    engine.start()
    expect(api.bossRigDeathQa).toBeNull()
    expect(api.captureBossRigDeathQa('abyss-monarch', 3)).toBe(false)
    api.stageBossRigQa('abyss-monarch', 3)
    expect(api.captureBossRigDeathQa('abyss-monarch', 1)).toBe(false)
    expect(api.captureBossRigDeathQa('frost-sovereign', 3)).toBe(false)
    expect(api.captureBossRigDeathQa('abyss-monarch', 3)).toBe(available)
    expect(api.captureBossRigDeathQa('abyss-monarch', 3)).toBe(false)
    if (available) {
      expect(api.bossRigDeathQa).toMatchObject({
        id: 'abyss-monarch', phase: 3, defeated: true, visualActive: true, telegraphs: 0, projectiles: 0,
      })
      expect(api.bossRigQa).toBeNull() // Defeat is not a claim of an actual body draw.
    } else expect(api.bossRigDeathQa).toBeNull()
  } finally { unmount() }
})

it.each([
  [true, '?es4HeroRigQa=1', true],
  [true, '?es3FactionDeathQa=1', true],
  [true, '?es4HeroRigQa=1&es4BossRigManualQa=1', false],
  [true, '?es4HeroRigQa=0', false],
  [true, '', false],
  [false, '?es4HeroRigQa=1&es3FactionDeathQa=1', false],
] as const)('loads the faction death atlases through the single Battle rig entry (%s, %s)', (dev, query, expected) => {
  vi.stubEnv('DEV', dev)
  history.replaceState(null, '', '/' + query)
  const load = vi.spyOn(factionArt, 'loadFactionDeathReviewArt').mockResolvedValue(undefined)
  const engine = createEngine()
  const unmount = engine.mount(document.createElement('canvas'), null)
  try {
    expect(load).not.toHaveBeenCalled()
    engine.start()
    expect(load).toHaveBeenCalledTimes(expected ? 1 : 0)
  } finally { unmount() }
})

it.each(['system', 'stored'] as const)('defers automatic defeat loading under %s Reduced Motion, then warms once', source => {
  vi.stubEnv('DEV', true)
  history.replaceState(null, '', '/?es4HeroRigQa=1')
  const motion = { matches: source === 'system' }
  vi.stubGlobal('matchMedia', () => motion)
  const request = vi.mocked(requestAnimationFrame)
  const load = vi.spyOn(factionArt, 'loadFactionDeathReviewArt').mockResolvedValue(undefined)
  const engine = createEngine()
  const setReducedMotion = (reduce: boolean) => {
    if (source === 'system') motion.matches = reduce
    else engine.setVisualPresentationPolicy(resolvePresentationPolicy({
      ...DEFAULT_ACCESSIBILITY_PREFERENCES, reducedMotion: reduce ? 'on' : 'off',
    }))
  }
  setReducedMotion(true)
  const unmount = engine.mount(document.createElement('canvas'), null)
  const frame = (t: number) => request.mock.lastCall?.[0](t)
  try {
    expect(load).not.toHaveBeenCalled()
    engine.start()
    frame(16)
    expect(load).not.toHaveBeenCalled()
    setReducedMotion(false)
    frame(32)
    expect(load).toHaveBeenCalledTimes(1)
    setReducedMotion(true)
    frame(48)
    setReducedMotion(false)
    frame(64)
    expect(load).toHaveBeenCalledTimes(1)
  } finally { unmount() }
})

it('keeps the explicit faction-defeat diagnostic warm-up independent of motion', () => {
  vi.stubEnv('DEV', true)
  history.replaceState(null, '', '/?es3FactionDeathQa=1')
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const load = vi.spyOn(factionArt, 'loadFactionDeathReviewArt').mockResolvedValue(undefined)
  const engine = createEngine()
  const unmount = engine.mount(document.createElement('canvas'), null)
  try {
    expect(load).not.toHaveBeenCalled()
    engine.start()
    expect(load).toHaveBeenCalledTimes(1)
  } finally { unmount() }
})
