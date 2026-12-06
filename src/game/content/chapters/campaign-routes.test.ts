import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BALANCE } from '../../config'
import { createEngine } from '../../engine'
import { CAMPAIGN_ROUTES, openLocalCampaign } from './campaign-routes'
import { openIntegratedCampaign, openIntegratedPlaytest, readIntegratedCampaign } from '../../../components/es5/integrated-playtest'
import { accountStorage } from '../../../cloud/account-storage'
import { META_V4_HEAD_KEY } from '../meta/store'
import type { RunStats } from '../../../meta/types'

const read = async () => (await openLocalCampaign().run(store => store.get()))
const standard = BALANCE.modes.classic.standard
const stats = (id: string, overrides: Partial<RunStats> = {}): RunStats => ({
  id, mode: 'standard', hero: 'knight', victory: true, seconds: standard.duration, kills: 1,
  level: 1, damageDealt: 9000, damageTaken: 30, remainingHp: 60, bossDefeated: true, enemies: {}, abilities: [], ...overrides,
})
const policyStorage = () => accountStorage(localStorage, 'guest', 'es5.campaign')
const admission = (chapterId: string, runId: string) => ({ chapterId, runId, mode: 'standard', difficulty: 'd1', kind: 'campaign' as const })
const nativeLocks = Object.getOwnPropertyDescriptor(navigator, 'locks')

beforeEach(() => {
  localStorage.clear()
  vi.stubEnv('DEV', true)
  vi.stubEnv('VITE_ES5_INTEGRATED', '1')
  vi.stubEnv('VITE_ES2_UNLOCKED', '1')
  vi.stubEnv('VITE_ES4_HALL', '1')
  vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
  let tail: Promise<unknown> = Promise.resolve()
  Object.defineProperty(navigator, 'locks', { configurable: true, value: {
    request(_name: string, _options: unknown, run: (lock: object) => unknown) {
      const pending = tail.then(() => run({}))
      tail = pending.catch(() => {})
      return pending
    },
  } })
})
afterEach(() => {
  vi.unstubAllEnvs()
  if (nativeLocks) Object.defineProperty(navigator, 'locks', nativeLocks)
  else Reflect.deleteProperty(navigator, 'locks')
  localStorage.clear()
})

describe('local campaign uses actual chapter receipts', () => {
  it('keeps advanced/ordinary and sandbox runs separate; locks new chapters initially', async () => {
    expect(await readIntegratedCampaign()).toEqual(['seraph-standard'])
    expect(await openIntegratedCampaign('shattered-heaven')).toBeNull()
    expect(await openIntegratedCampaign('total-eclipse')).toBeNull()
    expect(openIntegratedPlaytest('chapter-iii')?.chapterSandbox).toBe(true)
    expect(openIntegratedPlaytest('expedition')?.campaignChapter).toBeUndefined()
    expect(policyStorage().getItem(META_V4_HEAD_KEY)).toBeNull()
  })

  it('spawns the designated Seraph and unlocks Chapter III after an actual Standard victory', async () => {
    const game = (await openIntegratedCampaign('seraph-standard'))!
    game.state.W = 1280
    game.state.H = 720
    game.selectRunMode('quick')
    expect(game.ui.runMode).toBe('standard')
    game.start()
    await vi.waitFor(() => expect(game.ui.mode).toBe('play'))
    expect(game.state.difficulty?.difficulty).toBe('d1')
    game.state.time = standard.bossAt + 0.015
    game.advance(1 / 60)
    const boss = game.state.mobs.find(actor => actor.type === 'boss')!
    expect(boss.bossArtId).toBe('eclipse-seraph')
    // Stage the last phase, then let the engine's normal combat hit own
    // the kill event and let the Standard victory rule settle the receipt.
    boss.hp = 1
    boss.bossPhase = 3
    game.state.mobs = [boss]
    const hero = game.state.hero!
    boss.x = hero.x + 35
    boss.y = hero.y
    hero.damage = 1e5
    hero.attack = 0
    hero.need = 999999
    game.state.time = standard.duration
    for (let i = 0; i < 480 && game.ui.mode === 'play' && !game.ui.runResult; i++) game.advance(1 / 60)
    expect({ bossDefeated:game.state.bossDefeated, bossHp:boss.hp, heroHp:hero.hp, mode:game.ui.mode, result:!!game.ui.runResult })
      .toMatchObject({bossDefeated:true,bossHp:0,result:true})
    await vi.waitFor(() => expect(game.ui.mode).toBe('result'))
    expect(game.ui.runResult).toMatchObject({ victory: true, bossDefeated: true, mode: 'standard' })
    expect(await readIntegratedCampaign()).toEqual(['seraph-standard','shattered-heaven'])
    expect((await openIntegratedCampaign('shattered-heaven'))?.campaignChapter).toBe('shattered-heaven')
    expect(await openIntegratedCampaign('total-eclipse')).toBeNull()
  })

  it('persists in order, rejecting fake boss and premature receipts', async () => {
    const owner = openLocalCampaign()
    const trial = await owner.run(store => {
      const flow = store.campaign!
      const ticket = flow.begin(admission('seraph-standard','route-ii'))!
      expect(flow.encounterFor(ticket)?.boss).toBe(CAMPAIGN_ROUTES[0].boss)
      expect(flow.settle(ticket, { stats: stats('route-ii') }, 'abyss-monarch').ok).toBe(false)
      expect(flow.settle(ticket, { stats: stats('route-ii',{seconds:standard.duration-1}) }, 'eclipse-seraph').ok).toBe(false)
      expect(flow.unlocked()).toEqual(['seraph-standard'])
      return flow.settle(ticket, { stats: stats('route-ii') }, 'eclipse-seraph')
    })
    expect(trial).toMatchObject({ok:true,value:{ok:true}})
    const third = await openLocalCampaign().run(store => {
      const flow = store.campaign!
      const ticket = flow.begin(admission('shattered-heaven','route-iii'))!
      expect(flow.encounterFor(ticket)?.boss).toBe('celestial-archon')
      return flow.settle(ticket,{stats:stats('route-iii')},'celestial-archon')
    })
    expect(third).toMatchObject({ok:true,value:{ok:true}})
    expect(await readIntegratedCampaign()).toEqual(CAMPAIGN_ROUTES.map(route=>route.id))
    expect((await read())).toMatchObject({ok:true,value:{state:{runs:2,wins:2,bossWins:2}}})
  })

  it('fails closed if locks or DEV are unavailable and refuses review URLs', async () => {
    Object.defineProperty(navigator,'locks',{ configurable:true,value:undefined })
    expect(await readIntegratedCampaign()).toBeNull()
    expect(await openIntegratedCampaign('seraph-standard')).toBeNull()
    window.history.replaceState({}, '', '/?es5ChapterBossQa=1')
    try { expect(() => createEngine({ campaignChapter:'seraph-standard' })).toThrow('ordinary local ES5 entry') }
    finally { window.history.replaceState({}, '', '/') }
    vi.stubEnv('DEV',false)
    expect(await openIntegratedCampaign('seraph-standard')).toBeNull()
  })
})
