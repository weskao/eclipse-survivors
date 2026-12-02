import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEngine } from './engine'
import { createFakeCtx } from './render/fakes'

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
    engine.start()
    expect(api.stageBossRigQa('not-a-boss' as never, 1)).toBe(false)
    expect(api.stageBossRigQa('eclipse-seraph', 0 as never)).toBe(false)
    expect(api.stageBossRigCandidateQa('eclipse-seraph', 2 as never)).toBe(false)
    if (available) {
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
