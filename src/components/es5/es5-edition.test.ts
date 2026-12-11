import { afterEach, describe, expect, it, vi } from 'vitest'
import { cloudRuntime } from '../../cloud/cloud-runtime'
import { accountStorage } from '../../cloud/account-storage'
import { META_V4_HEAD_KEY } from '../../game/content/meta/store'
import { V4_LOCAL_SAVE_LOCK } from '../../game/content/meta/persistent-v4'
import { SAVE_KEY, emptyProfile } from '../../meta/profile'
import { encyclopedia } from '../../meta/compendium'
import { openEs5EditionArchive, ES5_ARCHIVE_SAVE_LOCK } from '../../game/content/chapters/edition-archive'
import { DURATION } from '../../game/constants'
import { createEngine } from '../../game/engine'
import { INTEGRATED_PLAYTESTS, isIntegratedPlaytestEnabled, openIntegratedCampaign, openIntegratedPlaytest } from './integrated-playtest'

function edition() {
  vi.stubEnv('DEV', false)
  vi.stubEnv('PROD', true)
  vi.stubEnv('VITE_ES5_EDITION', '1')
  vi.stubEnv('VITE_ES5_INTEGRATED', '0')
  vi.stubEnv('VITE_ES2_UNLOCKED', '0')
  vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
}
afterEach(() => {
  vi.unstubAllEnvs()
  localStorage.clear()
  sessionStorage.clear()
})

describe('local ES5 edition builds', () => {
  it('opens the complete playable mode menu without a development unlock', () => {
    edition()
    expect(isIntegratedPlaytestEnabled()).toBe(true)
    for (const { id } of INTEGRATED_PLAYTESTS) {
      if (id === 'apex') continue // Apex's actual ruleset is selected by its launcher.
      const engine = openIntegratedPlaytest(id)
      expect(engine, id).not.toBeNull()
      expect(engine?.cloudWallet, id).toBeUndefined()
    }
    const apex = createEngine({ apex: { kind: 'daily', utcDate: '2026-12-11', buildVersion: '1.3.2' } })
    expect(apex.apexChallenge).toBeDefined()
    expect(apex.cloudWallet).toBeUndefined()
  })

  it('neither imports legacy guest progress, seeds test funds, nor exposes a wallet', () => {
    edition()
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...emptyProfile(), embers: 900 }))
    localStorage.setItem('eclipseSelectedHero', 'ranger')
    const engine = openIntegratedPlaytest('expedition')!
    expect(engine.ui.heroId).toBe('knight')
    expect(engine.ui.profile.embers).toBe(0)
    expect(engine.ui.metaState?.version).toBe(4)
    expect(cloudRuntime()).toEqual({ mode: 'unavailable' })
    engine.selectHero('wizard')
    expect(openIntegratedPlaytest('expedition')!.ui.heroId).toBe('wizard')
    expect(localStorage.getItem('eclipseSelectedHero')).toBe('ranger')
    expect(JSON.parse(localStorage.getItem(SAVE_KEY)!).embers).toBe(900)
    expect(encyclopedia(engine.ui.profile).monsters).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'frost-weaver', count: 0 }),
      expect.objectContaining({ id: 'eclipse-devourer', count: 0 }),
    ]))
  })

  it('coordinates durable V4 writes and keeps legacy keys untouched', async () => {
    edition()
    const descriptor = Object.getOwnPropertyDescriptor(navigator, 'locks')
    let queue: Promise<unknown> = Promise.resolve()
    const request = vi.fn((_: string, __: { mode: 'exclusive' }, write: (lock: object) => unknown) => {
      const task = queue.then(() => write({}))
      queue = task.catch(() => {})
      return task
    })
    Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true })
    try {
      const left = openIntegratedPlaytest('expedition')!
      const right = openIntegratedPlaytest('hero-trials')!
      left.resetProgress()
      right.resetProgress()
      const ownStorage = accountStorage(localStorage, 'guest', 'es5.edition.progress')
      await vi.waitFor(() => expect(JSON.parse(ownStorage.getItem(META_V4_HEAD_KEY) ?? '{}').revision).toBe(2))
      expect(request.mock.calls.map(([key]) => key)).toEqual([V4_LOCAL_SAVE_LOCK, V4_LOCAL_SAVE_LOCK])
      expect(localStorage.getItem(META_V4_HEAD_KEY)).toBeNull()
    } finally {
      if (descriptor) Object.defineProperty(navigator, 'locks', descriptor)
      else Reflect.deleteProperty(navigator, 'locks')
    }
  })

  it('stops combat while a genuine edition run is awaiting its save transaction', async () => {
    edition()
    const descriptor = Object.getOwnPropertyDescriptor(navigator, 'locks')
    let release: (() => void) | undefined
    const request = vi.fn((_: string, __: { mode: 'exclusive' }, write: (lock: object) => unknown) =>
      new Promise(resolve => { release = () => resolve(write({})) }))
    Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true })
    try {
      const engine = openIntegratedPlaytest('expedition')!
      engine.selectRunMode('quick')
      engine.start()
      const { state } = engine
      state.mobs = []; state.spawnT = 100; state.nextEventAt = Infinity
      state.time = DURATION - .01; state.bossSpawned = true; state.bossDefeated = true
      engine.advance(.033)
      expect(request).toHaveBeenCalledWith(V4_LOCAL_SAVE_LOCK, { mode: 'exclusive' }, expect.any(Function))
      expect(engine.ui.runResult?.victory).toBe(true)
      const elapsed = state.time
      engine.advance(.1)
      expect(state.time).toBe(elapsed)
      release!()
      await vi.waitFor(() => expect(engine.ui.mode).toBe('result'))
    } finally {
      if (descriptor) Object.defineProperty(navigator, 'locks', descriptor)
      else Reflect.deleteProperty(navigator, 'locks')
    }
  })

  it('serializes archive-only writes across tabs and retains exact ES5 counts on reopening', async () => {
    edition()
    const descriptor = Object.getOwnPropertyDescriptor(navigator, 'locks')
    let queue: Promise<unknown> = Promise.resolve()
    const request = vi.fn((_: string, __: { mode: 'exclusive' }, write: (lock: object) => unknown) => {
      const task = queue.then(() => write({}))
      queue = task.catch(() => {})
      return task
    })
    Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true })
    try {
      const left = openEs5EditionArchive()
      const right = openEs5EditionArchive()
      expect(left.read()).toEqual({})
      expect(await Promise.all([
        left.record({ 'night-sniper': 2, slime: 99 }),
        right.record({ 'night-sniper': 1, 'celestial-archon': 1 }),
      ])).toEqual([true, true])
      expect(openEs5EditionArchive().read()).toEqual({ 'night-sniper': 3, 'celestial-archon': 1 })
      const lobby = openIntegratedPlaytest('expedition')!
      expect(lobby.ui.profile.discoveredMonsters).toEqual({ 'night-sniper': 3, 'celestial-archon': 1 })
      expect(lobby.ui.profile.embers).toBe(0)
      expect(request.mock.calls.map(([key]) => key)).toEqual([ES5_ARCHIVE_SAVE_LOCK, ES5_ARCHIVE_SAVE_LOCK])
      expect(localStorage.getItem(SAVE_KEY)).toBeNull()
      expect(accountStorage(localStorage, 'guest', 'es5.edition.progress').getItem(META_V4_HEAD_KEY)).toBeNull()
      expect(sessionStorage.length).toBe(0)
    } finally {
      if (descriptor) Object.defineProperty(navigator, 'locks', descriptor)
      else Reflect.deleteProperty(navigator, 'locks')
    }
  })

  it('falls back to tab-only archive storage without Web Locks', async () => {
    edition()
    expect(await openEs5EditionArchive().record({ 'frost-weaver': 1 })).toBe(true)
    expect(openEs5EditionArchive().read()).toEqual({ 'frost-weaver': 1 })
    expect(localStorage.length).toBe(0)
  })

  it('opens the campaign without Web Locks using isolated tab storage', async () => {
    edition()
    const campaign = await openIntegratedCampaign('seraph-standard')
    expect(campaign?.campaignChapter).toBe('seraph-standard')
    expect(campaign?.cloudWallet).toBeUndefined()
    expect(await openIntegratedCampaign('total-eclipse')).toBeNull() // campaign progression is preserved
  })

  it('keeps the default production build closed', async () => {
    edition()
    vi.stubEnv('VITE_ES5_EDITION', '0')
    expect(openIntegratedPlaytest('expedition')).toBeNull()
    expect(await openIntegratedCampaign('seraph-standard')).toBeNull()
    expect(encyclopedia(emptyProfile()).monsters.some(entry => entry.id === 'frost-weaver')).toBe(false)
  })
})
