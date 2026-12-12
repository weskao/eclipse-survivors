import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { emptyProfile } from '../../../meta/profile'
import { RELICS } from '../../../game/content/relics/catalog'
import { createMetaState } from '../../../game/content/meta/state'
import { ACTIVE_HERO_IDS } from '../hero-roster/active-presentation'
import { getHeroActiveDefinition } from '../../../game/content/heroes/classic-active'
import { resolveHeroActiveArt } from '../../../game/ui-art'
import Es2Archive from './Es2Archive.vue'

let board: VueWrapper | undefined
afterEach(() => { board?.unmount(); board = undefined; vi.unstubAllGlobals(); document.body.innerHTML = '' })

function setup(view: 'relics' | 'skills' | 'achievements' | 'monsters') {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: true }))
  const profile = emptyProfile()
  profile.discoveredAbilities = ['damage']
  profile.achievements = ['boss-slayer']
  const metaState = createMetaState()
  metaState.discoveries.relics = [RELICS[0]!.id]
  board = mount(Es2Archive, { attachTo: document.body, props: {
    view, hero: 'knight', profile, metaState, metaStatus: 'ready', still: true,
  } })
  return board
}
const dialog = () => document.querySelector('[role="dialog"]')
const preview = () => dialog()?.querySelector<HTMLImageElement>('[data-archive-dossier-art] img')

describe('shared illustrated archive dossiers', () => {
  it.each([
    ['relics', 'relic:' + RELICS[0]!.id],
    ['skills', 'skill:damage'],
    ['achievements', 'achievement:boss-slayer'],
    ['achievements', 'achievement:first-blood'],
  ] as const)('reuses the card artwork in the %s dialog for %s', async (view, id) => {
    const wrapper = setup(view)
    const card = wrapper.get(`[data-es2-context-card="${id}"]`)
    const src = card.get('.es2-archive-art img').attributes('src')
    await card.trigger('pointerover', { pointerType: 'mouse' })
    expect(document.querySelector('[role="tooltip"] [data-archive-dossier-art]')).toBeNull()
    await card.trigger('click')
    await nextTick()
    expect(document.querySelector('[role="tooltip"]')).toBeNull()
    expect(preview()?.getAttribute('src')).toBe(src)
    expect(preview()?.getAttribute('data-es2-image-state')).toBe('loading')
    expect(preview()?.closest('.es2-monster-dossier-intro')).not.toBeNull()
    await wrapper.setProps({ view: view === 'skills' ? 'achievements' : 'skills' })
    await nextTick()
    expect(dialog()).toBeNull()
  })

  it('opens the same illustration using keyboard and information button', async () => {
    const wrapper = setup('achievements')
    const card = wrapper.get('[data-es2-context-card="achievement:boss-slayer"]')
    await card.trigger('keydown', { key: 'Enter' })
    expect(preview()?.getAttribute('src')).toBe(card.get('img').attributes('src'))
    ;(dialog()!.querySelector('.es2-close') as HTMLButtonElement).click()
    await nextTick()
    expect(dialog()).toBeNull()
    await card.get('[data-es2-card-info]').trigger('click')
    expect(preview()?.getAttribute('src')).toBe(card.get('img').attributes('src'))
  })

  it.each(ACTIVE_HERO_IDS)('opens the canonical active skill illustration for %s', async id => {
    const wrapper = setup('skills')
    await wrapper.get(`[data-es2-context-card="active-skill:${id}"]`).trigger('click')
    expect(preview()?.getAttribute('src')).toBe(resolveHeroActiveArt(id, getHeroActiveDefinition(id).specialIconSrc).reducedMotionSrc)
  })

  it('uses the same concealed art and name for every undiscovered skill as for an unknown monster', async () => {
    const wrapper = setup('skills')
    const abilities = wrapper.findAll('.es2-archive-grid .es2-locked')
    expect(abilities.length).toBeGreaterThan(1)
    for (const card of abilities) {
      const glyph = card.get('.es2-archive-art > .es2-archive-glyph')
      expect(glyph.text()).toBe('?')
      expect(glyph.attributes('aria-hidden')).toBe('true')
      expect(card.get('strong').text()).toBe('???')
      expect(card.get('p').text()).toBe('尚未覺醒')
      expect(card.find('img, [data-es2-card-info]').exists()).toBe(false)
      expect(card.attributes('tabindex')).toBeUndefined()
      expect(card.attributes('data-es2-context-card')).toBeUndefined()
      await card.trigger('keydown', { key: 'Enter' })
      await card.trigger('click')
      expect(dialog()).toBeNull()
    }
    expect(wrapper.get('[data-es2-context-card="skill:damage"] img').attributes('src')).toBeTruthy()
    await wrapper.setProps({ view: 'monsters' })
    const monster = wrapper.get('[data-monster-entry="slime"]')
    expect(monster.get('.es2-archive-art > .es2-archive-glyph').text()).toBe('?')
    expect(monster.get('.es2-archive-glyph').attributes('aria-hidden')).toBe('true')
    expect(monster.get('strong').text()).toBe('???')
    expect(monster.get('p').text()).toBe('尚未遭遇')
  })

  it('does not expose unknown relics or undiscovered abilities', async () => {
    const wrapper = setup('relics')
    const locked = wrapper.get(`[data-relic-entry="${RELICS[1]!.id}"]`)
    expect(locked.find('img').exists()).toBe(false)
    await locked.trigger('click')
    expect(dialog()).toBeNull()
    await wrapper.setProps({ view: 'skills' })
    const ability = wrapper.get('.es2-archive-grid .es2-locked')
    expect(ability.find('img').exists()).toBe(false)
    await ability.trigger('click')
    expect(dialog()).toBeNull()
  })
})
