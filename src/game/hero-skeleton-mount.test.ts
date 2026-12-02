import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEngine } from './engine'
import { createFakeCtx } from './render/fakes'

const { createReview, clear } = vi.hoisted(() => {
  const clear = vi.fn()
  return { clear, createReview: vi.fn(() => ({ clear, draw: () => false })) }
})
vi.mock('./render/hero-skeleton-review', () => ({ createHeroSkeletonReview: createReview }))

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
  clear.mockClear()
})

it.each([
  [true, '1', '?es4HeroRigQa=1', true],
  [true, '0', '?es4HeroRigQa=1', false],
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
