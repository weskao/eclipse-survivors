import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import Es2MonsterPortrait from './Es2MonsterPortrait.vue'
import Es2Archive from './Es2Archive.vue'
import { ES5_VARIANT_IDS } from '../../../game/monster-catalog'
import { emptyProfile } from '../../../meta/profile'
import { ART_URLS } from '../../../game/art'

vi.mock('../../../game/render/es2/evolved-monster-art', () => ({
  evolvedMonsterPortrait: (id: string) => Promise.resolve(`/es5/${id}-portrait.webp`),
  evolvedMonsterCue: (id: string) => Promise.resolve(`/es5/${id}-ability.webp`),
  evolvedMonsterActions: () => undefined,
}))
afterEach(() => { vi.unstubAllEnvs() })

it('never retains an evolved identity when a reused portrait switches to an original monster', async () => {
  const wrapper = mount(Es2MonsterPortrait, { props: { id: 'frost-weaver', label: 'Frost Weaver' } })
  try {
    await flushPromises()
    expect(wrapper.get('img').attributes('src')).toBe('/es5/frost-weaver-portrait.webp')
    await wrapper.setProps({ id: 'slime', label: 'Slime' })
    expect(wrapper.get('img').attributes('src')).toBe(ART_URLS.slime)
    await wrapper.setProps({ id: 'void-walker', label: 'Void Walker' })
    await flushPromises()
    expect(wrapper.get('img').attributes('src')).toBe('/es5/void-walker-portrait.webp')
  } finally { wrapper.unmount() }
})

it.each(['edition', 'integrated-dev'])('puts ten distinct ES5 variants in their own first collection in %s without revealing unearned discoveries', async mode => {
  vi.stubEnv('VITE_ES5_EDITION', mode === 'edition' ? '1' : '0')
  vi.stubEnv('VITE_ES5_INTEGRATED', mode === 'integrated-dev' ? '1' : '0')
  const profile = emptyProfile()
  profile.discoveredMonsters = Object.fromEntries(ES5_VARIANT_IDS.map(id => [id, 1]))
  const wrapper = mount(Es2Archive, { props: { view: 'monsters', hero: 'knight', profile } })
  try {
    const tab = wrapper.get('[data-monster-category="evolved"]')
    expect(tab.attributes('aria-pressed')).toBe('true')
    const collection = wrapper.get('[data-monster-collection="evolved"]')
    expect(collection.findAll('[data-monster-entry]').map(x=>x.attributes('data-monster-entry'))).toEqual(ES5_VARIANT_IDS)
    await flushPromises()
    for (const id of ES5_VARIANT_IDS) expect(collection.get(`[data-monster-entry="${id}"] img`).attributes('src')).toBe(`/es5/${id}-portrait.webp`)
    expect(wrapper.get('[data-monster-collection="enemies"]').findAll('[data-monster-entry]')).toHaveLength(15)
    expect(wrapper.get('[data-monster-entry="slime"]').classes()).toContain('es2-locked')
    expect(profile.discoveredMonsters).not.toHaveProperty('slime')
  } finally { wrapper.unmount() }
})
