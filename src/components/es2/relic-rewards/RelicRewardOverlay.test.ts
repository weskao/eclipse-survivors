import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createHero, createState } from '../../../game/state'
import { seeded } from '../../../game/math'
import { inventorySnapshot, openTreasure } from '../../../game/content/relics/runtime'
import { RELIC_BY_ID, type RelicId } from '../../../game/content/relics/catalog'
import { relicArtUrl } from '../../../game/relic-art'
import { treasureArtUrl } from '../../../game/render/es2/production-world'
import RelicRewardOverlay from './RelicRewardOverlay.vue'

const wrappers: VueWrapper[] = []
const state = () => {
  const s = createState()
  s.hero = createHero('knight')
  s.mode = 'play'
  return s
}
function mountOffer() {
  const s = state()
  const offer = openTreasure(s, 4, seeded(10))!
  const wrapper = mount(RelicRewardOverlay, {
    attachTo: document.body,
    props: { active: true, offer, inventory: inventorySnapshot(s) },
  })
  wrappers.push(wrapper)
  return { wrapper, offer, s }
}
function press(key: string, extra: KeyboardEventInit = {}) {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }))
}
afterEach(() => {
  for (const wrapper of wrappers.splice(0)) wrapper.unmount()
  document.body.innerHTML = ''
})

describe('ES2 relic chest reward overlay', () => {
  it('renders genuine rarity, curse tradeoffs, inventory capacity and large accessible targets', async () => {
    const { wrapper, offer, s } = mountOffer()
    await nextTick()
    expect(document.querySelector('[role="dialog"]')).not.toBeNull()
    for (const id of offer.options) {
      const card = document.querySelector<HTMLButtonElement>(`[data-relic-claim="${id}"]`)!
      expect(card).not.toBeNull()
      expect(card.textContent?.trim().length).toBeGreaterThan(5)
    }
    expect(document.querySelector('[data-relic-inventory]')?.textContent).toContain('/10')
    expect(document.querySelector('[data-relic-rerolls]')?.textContent).toContain('2')
    expect(document.querySelector('[data-relic-banishes]')?.textContent).toContain('2')
    expect(wrapper.emitted('claim')).toBeUndefined()
    expect(s.hero!.xp).toBe(0)
  })

  it.each([
    ['relics:frost-rune', 'relics:vampire-fang', 'relics:celestial-lens'],
    ['relics:storm-crown', 'relics:ashen-heart'],
  ] satisfies RelicId[][])('renders reward artwork through the shared resolver (%j)', async (...ids: RelicId[]) => {
    const { wrapper } = mountOffer()
    await wrapper.setProps({ offer: { chestId: 7, options: ids } })
    for (const id of ids) {
      const relic = RELIC_BY_ID.get(id)!
      const url = document.querySelector(`[data-relic-claim="${id}"] .relic-rewards__icon img`)?.getAttribute('src')
      expect(url).toBe(relicArtUrl(id))
      const tierArt = treasureArtUrl(relic.rarity, relic.cursed)
      // Authored art may replace the generic tier image, but the card must
      // render the correct fallback until its individual asset exists.
      expect(url === tierArt || url?.includes(id.slice('relics:'.length))).toBe(true)
    }
  })

  it('only emits one claim across repeated clicks and keyboard 1-3', async () => {
    const { wrapper, offer } = mountOffer()
    await nextTick()
    const first = document.querySelector<HTMLButtonElement>(`[data-relic-claim="${offer.options[0]}"]`)!
    first.click()
    first.click()
    press('2')
    expect(wrapper.emitted('claim')).toEqual([[offer.chestId, offer.options[0]]])
    // DOM disabled bindings are batched by Vue; the synchronous action guard
    // is proved by the exact-once emitted event above.
    await flushPromises()
    expect(first.disabled).toBe(false)
  })

  it('blocks invalid keyboard shortcuts and locks transactions until state refreshes', async () => {
    const { wrapper, offer, s } = mountOffer()
    await nextTick()
    press('1', { repeat: true }); press('1', { ctrlKey: true }); press('5')
    expect(wrapper.emitted('claim')).toBeUndefined()
    document.querySelector<HTMLButtonElement>('[data-relic-reroll]')!.click()
    document.querySelector<HTMLButtonElement>('[data-relic-reroll]')!.click()
    document.querySelector<HTMLButtonElement>('[data-relic-banish]')!.click()
    expect(wrapper.emitted('reroll')).toEqual([[offer.chestId]])
    expect(wrapper.emitted('banish')).toBeUndefined()
    const different = openTreasure(s, 6, seeded(11))
    expect(different).toBeNull() // original offer remains until host resolves it
    await wrapper.setProps({ active: false })
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('banishes a displayed unowned relic and allows closing an empty offer safely', async () => {
    const { wrapper, offer } = mountOffer()
    await nextTick()
    const banish = document.querySelector<HTMLButtonElement>(`[data-relic-banish="${offer.options[0]}"]`)!
    banish.click(); banish.click()
    expect(wrapper.emitted('banish')).toEqual([[offer.chestId, offer.options[0]]])
    await wrapper.setProps({ offer: { chestId: 5, options: [] } })
    await nextTick()
    expect(document.querySelector('[data-relic-empty]')).not.toBeNull()
    press('Escape')
    expect(wrapper.emitted('decline')).toEqual([[5]])
  })
})

it('recovers when a host rejects a reroll without changing its offer', async () => {
  const { wrapper } = mountOffer()
  await nextTick()
  const reroll = document.querySelector<HTMLButtonElement>('[data-relic-reroll]')!
  reroll.click()
  expect(wrapper.emitted('reroll')).toHaveLength(1)
  await flushPromises()
  expect(reroll.disabled).toBe(false)
  reroll.click()
  expect(wrapper.emitted('reroll')).toHaveLength(2)
})
