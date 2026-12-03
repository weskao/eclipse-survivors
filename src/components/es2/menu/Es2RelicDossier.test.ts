import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { getLocale, setLocale, t } from '../../../i18n'
import { RELICS } from '../../../game/content/relics/catalog'
import { createMetaState } from '../../../game/content/meta/state'
import { emptyProfile } from '../../../meta/profile'
import Es2Archive from './Es2Archive.vue'

let wrapper: VueWrapper | undefined
const originalLocale = getLocale()
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  vi.unstubAllGlobals()
  setLocale(originalLocale)
  document.body.innerHTML = ''
})
const rarityLabel = { common: '普通', rare: '稀有', epic: '史詩', legendary: '傳說' } as const
function mountVault(ids: string[], hover: boolean) {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: hover }))
  const metaState = createMetaState()
  metaState.discoveries.relics = ids
  const board = mount(Es2Archive, { attachTo: document.body,
    props: { view: 'relics', hero: 'knight', profile: emptyProfile(), metaState, metaStatus: 'ready' } })
  wrapper = board
  return board
}

describe('shared relic archive dossiers', () => {
  it.each(['zh-TW', 'en'] as const)('shows every discovered relic’s own catalogue effect, rarity and stack limit on %s hover', async locale => {
    setLocale(locale)
    const board = mountVault(RELICS.map(relic => relic.id), true)
    expect(board.findAll('[data-relic-entry]')).toHaveLength(32)
    expect(board.get('[data-es2-archive-count]').text()).toBe('32 / 32')
    for (const relic of RELICS) {
      const card = board.get(`[data-relic-entry="${relic.id}"]`)
      await card.trigger('pointerover', { pointerType: 'mouse' })
      const tooltip = document.querySelector<HTMLElement>('[role="tooltip"]')!
      expect(tooltip, relic.id).not.toBeNull()
      expect(document.querySelectorAll('[role="tooltip"]')).toHaveLength(1)
      expect(tooltip.querySelector('h2')?.textContent).toBe(t(relic.title))
      expect(tooltip.querySelector('.es2-hover-details__header p')?.textContent).toBe(t(rarityLabel[relic.rarity]))
      expect(tooltip.textContent).toContain(t(relic.description))
      expect(tooltip.textContent).toContain(t('最大疊加層數：{count}', { count: relic.maxStacks }))
      expect(tooltip.textContent?.includes(t('⚠ 詛咒遺物：包含負面代價'))).toBe(relic.cursed)
      expect(card.attributes('aria-describedby')).toContain(tooltip.id)
    }
    const last = RELICS.at(-1)!
    const card = board.get(`[data-relic-entry="${last.id}"]`)
    const content = document.querySelector('[role="tooltip"] .es2-context-description')?.textContent
    await card.get('[data-es2-card-info]').trigger('click')
    await nextTick()
    expect(document.querySelector('[role="tooltip"]')).toBeNull()
    expect(document.querySelector('[role="dialog"] .es2-context-description')?.textContent).toBe(content)
  })

  it('opens the same description on touch without exposing locked identities or stale combat inventory', async () => {
    const known = RELICS[0]!
    const secret = RELICS[1]!
    const board = mountVault([known.id, 'relics:retired', known.id], false)
    const locked = board.get(`[data-relic-entry="${secret.id}"]`)
    await board.setProps({ relics: [{ id: secret.id, title: secret.title, owned: true, imageSrc: 'secret.webp' }] })
    expect(board.get('[data-es2-archive-count]').text()).toBe('1 / 32')
    expect(locked.classes()).toContain('es2-locked')
    expect(locked.text()).not.toContain(t(secret.title))
    expect(locked.find('img').exists()).toBe(false)
    expect(locked.find('[data-es2-card-info]').exists()).toBe(false)
    expect(locked.attributes('data-es2-context-card')).toBeUndefined()
    const card = board.get(`[data-relic-entry="${known.id}"]`)
    await card.trigger('pointerover', { pointerType: 'touch' })
    expect(document.querySelector('[role="tooltip"]')).toBeNull()
    await card.get('[data-es2-card-info]').trigger('click')
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain(t(known.description))
    await board.setProps({ metaState: createMetaState() })
    await nextTick()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(board.get('[data-es2-archive-count]').text()).toBe('0 / 32')
    expect(board.findAll('[data-relic-entry].es2-locked')).toHaveLength(32)
  })
})
