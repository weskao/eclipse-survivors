import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEngine } from './engine'
import { createFakeCtx } from './render/fakes'

const { createReview, createApproved, clear, approvedClear } = vi.hoisted(() => {
  const clear = vi.fn()
  const approvedClear = vi.fn()
  return {
    clear, approvedClear,
    createReview: vi.fn(() => ({ clear, draw: () => false })),
    createApproved: vi.fn<() => { clear: typeof approvedClear; draw: () => boolean } | undefined>(
      () => ({ clear: approvedClear, draw: () => false }),
    ),
  }
})
vi.mock('./render/hero-skeleton-review', () => ({ createHeroSkeletonReview: createReview }))
vi.mock('./render/hero-skeleton-approved', () => ({ createApprovedHeroSkeleton: createApproved }))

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
  createReview.mockClear()
  createApproved.mockClear()
  clear.mockClear()
  approvedClear.mockClear()
})

it.each([
  [true, '1', '?es4HeroRigQa=1', true],
  [true, '0', '?es4HeroRigQa=1', true],
  [true, '0', '?es4HeroRigQa=1&es4BossRigManualQa=1', false],
  [true, '1', '', false],
  [false, '1', '?es4HeroRigQa=1', false],
])('mounts hero rig review only for an explicit compatible DEV request (%s, %s, %s)', async (dev, migration, query, enabled) => {
  vi.stubEnv('DEV', dev)
  vi.stubEnv('VITE_HERO_DIRECTIONAL_ANIMATIONS', migration)
  history.replaceState(null, '', '/' + query)
  const unmount = createEngine().mount(document.createElement('canvas'), null)
  try {
    await vi.dynamicImportSettled()
    expect(createReview).toHaveBeenCalledTimes(enabled ? 1 : 0)
  } finally {
    unmount()
  }
  expect(clear).toHaveBeenCalledTimes(enabled ? 1 : 0)
})

it('drops a review import that resolves after the scene has unmounted', async () => {
  vi.stubEnv('DEV', true)
  vi.stubEnv('VITE_HERO_DIRECTIONAL_ANIMATIONS', '1')
  history.replaceState(null, '', '/?es4HeroRigQa=1')
  createEngine().mount(document.createElement('canvas'), null)()
  await vi.dynamicImportSettled()
  expect(createReview).not.toHaveBeenCalled()
})

it.each([
  [false, '1', '1', '', true],
  [false, '1', '1', '?es4HeroRigQa=1', true],
  [false, '0', '1', '', false],
  [false, '1', '0', '?es4HeroRigQa=1', false],
  [false, '1', undefined, '', false],
  [true, '1', '1', '', false],
] as const)('approved registry requires an explicit compatible production build (%s, %s, %s, %s)', async (dev, migration, approved, query, engaged) => {
  vi.stubEnv('DEV', dev)
  vi.stubEnv('PROD', !dev)
  vi.stubEnv('VITE_HERO_DIRECTIONAL_ANIMATIONS', migration)
  vi.stubEnv('VITE_ES4_APPROVED_NATIVE_HERO_RIGS', approved)
  history.replaceState(null, '', '/' + query)
  const unmount = createEngine().mount(document.createElement('canvas'), null)
  try {
    await vi.dynamicImportSettled()
    expect(createApproved).toHaveBeenCalledTimes(engaged ? 1 : 0)
    expect(createReview).not.toHaveBeenCalled()
  } finally {
    unmount()
  }
  expect(approvedClear).toHaveBeenCalledTimes(engaged ? 1 : 0)
})

it('does not replace the production fallback for an empty approved catalog', async () => {
  vi.stubEnv('DEV', false)
  vi.stubEnv('PROD', true)
  vi.stubEnv('VITE_ES4_APPROVED_NATIVE_HERO_RIGS', '1')
  vi.stubEnv('VITE_HERO_DIRECTIONAL_ANIMATIONS', '1')
  createApproved.mockReturnValueOnce(undefined)
  const unmount = createEngine().mount(document.createElement('canvas'), null)
  try {
    await vi.dynamicImportSettled()
    expect(createApproved).toHaveBeenCalledTimes(1)
    expect(createReview).not.toHaveBeenCalled()
  } finally {
    unmount()
  }
  expect(approvedClear).not.toHaveBeenCalled()
})

it('drops an approved import that resolves after the scene has unmounted', async () => {
  vi.stubEnv('DEV', false)
  vi.stubEnv('PROD', true)
  vi.stubEnv('VITE_ES4_APPROVED_NATIVE_HERO_RIGS', '1')
  vi.stubEnv('VITE_HERO_DIRECTIONAL_ANIMATIONS', '1')
  createEngine().mount(document.createElement('canvas'), null)()
  await vi.dynamicImportSettled()
  expect(createApproved).not.toHaveBeenCalled()
})
