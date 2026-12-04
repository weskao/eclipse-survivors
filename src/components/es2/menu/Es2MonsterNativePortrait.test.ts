import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { ART_URLS } from '../../../game/art'
import { WORLD_ART } from '../../../game/render/es2/production-world'
import { tallyStillKey } from '../../shared/number-tally'
import Es2MonsterPortrait from './Es2MonsterPortrait.vue'
import type { FactionKind } from '../../../game/content/enemies/definitions'
import type { EnemyMonsterId } from '../../../game/monster-catalog'

const review = vi.hoisted(() => ({
  faction: vi.fn<(id: FactionKind) => Promise<{src:string;columns:number;rows:number}|undefined>>(),
  golem: vi.fn<() => Promise<string|undefined>>(),
}))
vi.mock('../../../game/render/es2/faction-living-review', () => ({ resolveFactionLivingReviewPortrait: review.faction }))
vi.mock('../../../game/render/golem-native-living-review', () => ({ resolveGolemLivingReviewPortrait: review.golem }))
vi.mock('../../../game/render/bat-native-living-review', () => ({ resolveBatLivingReviewPortrait: vi.fn() }))
const at = (query = '?es4HeroRigQa=1') => window.history.replaceState(null, '', '/' + query)
const show = (id: EnemyMonsterId, still = ref(false)) => mount(Es2MonsterPortrait, {
  props: { id, label: id }, global: { provide: { [tallyStillKey as symbol]: still } },
})
afterEach(() => { at(''); vi.clearAllMocks() })

describe('automatic DEV Catalog uses decoded Battle sources', () => {
  it.each(['', '?es4HeroRigQa=0', '?es4HeroRigQa=1&es4BossRigManualQa=1'])('keeps ordinary art and makes no review request outside automatic mode: %s', async query => {
    at(query)
    const w = show('golem')
    try { await nextTick(); expect(w.get('img').attributes('src')).toBe(ART_URLS.golem); expect(review.golem).not.toHaveBeenCalled() }
    finally { w.unmount() }
  })
  it('uses native Golem, respects effective still preference in real time, and never flashes old art on reopening', async () => {
    at()
    review.golem.mockResolvedValue('/native/golem.webp')
    const still = ref(true)
    const w = show('golem', still)
    try {
      expect(w.get('img').attributes('src')).toBe(ART_URLS.golem)
      expect(review.golem).not.toHaveBeenCalled()
      still.value = false
      await vi.waitFor(() => expect(w.get('img').attributes('src')).toBe('/native/golem.webp'))
      const detail = show('golem', still)
      try { expect(detail.get('img').attributes('src')).toBe('/native/golem.webp') } finally { detail.unmount() }
      still.value = true
      await nextTick()
      expect(w.get('img').attributes('src')).toBe(ART_URLS.golem)
      expect(review.golem).toHaveBeenCalledTimes(1)
    } finally { w.unmount() }
  })
  it.each([['dark-archer',4,2],['crystal-sentinel',6,1],['fire-imp',3,3]] as const)('uses the first %s cell with its Battle grid', async (id,columns,rows) => {
    at()
    review.faction.mockResolvedValue({ src:'/native/' + id + '.webp', columns, rows })
    const w = show(id)
    try {
      const el = w.element as HTMLElement
      await vi.waitFor(() => expect(el.style.backgroundImage).toContain('/native/' + id + '.webp'))
      expect(el.style.backgroundSize).toBe(columns * 100 + '% ' + rows * 100 + '%')
      expect(el.style.backgroundPosition).toBe('left top')
      expect(el.hasAttribute('data-es2-image-state')).toBe(true)
      expect(review.faction).toHaveBeenCalledWith(id)
    } finally { w.unmount() }
  })
  it('retains the exact old faction portrait if decode fails or a stale completion arrives after switching identities', async () => {
    at()
    let finish!: (value:{src:string;columns:number;rows:number})=>void
    review.faction.mockImplementation(id => id === 'plague-carrier'
      ? new Promise(resolve => { finish = resolve })
      : Promise.resolve(undefined))
    const w = show('plague-carrier')
    try {
      await vi.waitFor(() => expect(finish).toBeTypeOf('function'))
      await w.setProps({ id: 'shield-guardian', label: 'shield-guardian' })
      await vi.waitFor(() => expect(review.faction).toHaveBeenCalledWith('shield-guardian'))
      finish({ src: '/wrong.webp', columns: 4, rows: 2 })
      await flushPromises()
      const detail = show('shield-guardian')
      try {
        await flushPromises()
        expect((detail.element as HTMLElement).style.backgroundImage).toContain(WORLD_ART.enemies['shield-guardian'].body)
        expect(review.faction.mock.calls.filter(([id]) => id === 'shield-guardian')).toHaveLength(1)
      } finally { detail.unmount() }
      expect((w.element as HTMLElement).style.backgroundImage).toContain(WORLD_ART.enemies['shield-guardian'].body)
      expect((w.element as HTMLElement).style.backgroundSize).toBe('600% 100%')
    } finally { w.unmount() }
  })
})

it('uses Bat’s exact single reviewed source rather than a six-frame atlas', async () => {
  const { resolveBatLivingReviewPortrait } = await import('../../../game/render/bat-native-living-review')
  vi.mocked(resolveBatLivingReviewPortrait).mockResolvedValue('/native/bat.webp')
  at()
  const w = show('bat')
  try {
    await vi.waitFor(() => expect(w.get('img').attributes('src')).toBe('/native/bat.webp'))
    expect(w.element.hasAttribute('data-es2-image-state')).toBe(true)
  } finally { w.unmount() }
})

it('does not decode undisplayed native atlases until an archive row approaches the viewport', async () => {
  let notify!: IntersectionObserverCallback
  const observe = vi.fn(), disconnect = vi.fn()
  class Observer {
    constructor(cb: IntersectionObserverCallback) { notify = cb }
    observe = observe
    disconnect = disconnect
  }
  vi.stubGlobal('IntersectionObserver', Observer)
  review.faction.mockResolvedValue({ src: '/native/berserker.webp', columns: 6, rows: 1 })
  at()
  const w = show('berserker')
  try {
    await flushPromises()
    expect(review.faction).not.toHaveBeenCalled()
    expect(observe).toHaveBeenCalledWith(w.element)
    notify([{ isIntersecting: true, target: w.element } as IntersectionObserverEntry], {} as IntersectionObserver)
    await vi.waitFor(() => expect((w.element as HTMLElement).style.backgroundImage).toContain('/native/berserker.webp'))
    expect(disconnect).toHaveBeenCalled()
  } finally { w.unmount(); vi.unstubAllGlobals() }
})
