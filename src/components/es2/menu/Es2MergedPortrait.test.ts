import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import Es2MonsterPortrait from './Es2MonsterPortrait.vue'
import { tallyStillKey } from '../../shared/number-tally'
import { WORLD_ART } from '../../../game/render/es2/production-world'

vi.mock('../../../game/render/es2/evolved-monster-art', () => ({
  evolvedMonsterPortrait: (id: string) => Promise.resolve(`/evolved/${id}.webp`),
  evolvedMonsterActions: () => undefined,
  evolvedMonsterCue: () => undefined,
}))
vi.mock('../../../game/render/es2/faction-living-review', () => ({
  resolveFactionLivingReviewPortrait: (id: string) => Promise.resolve({ src: `/approved/${id}.webp`, columns: 4, rows: 2 }),
}))
afterEach(() => vi.unstubAllEnvs())
it('shows approved ordinary and distinct evolved portraits in release without cross-identity cache leakage', async () => {
  vi.stubEnv('DEV', false); vi.stubEnv('PROD', true); vi.stubEnv('VITE_ES5_EDITION', '1')
  const still = ref(false)
  const wrapper = mount(Es2MonsterPortrait, { props: { id: 'dark-archer', label: 'Dark Archer' }, global: { provide: { [tallyStillKey as symbol]: still } } })
  try {
    await flushPromises()
    expect((wrapper.element as HTMLElement).style.backgroundImage).toContain('/approved/dark-archer.webp')
    await wrapper.setProps({ id: 'night-sniper', label: 'Night Sniper' }); await flushPromises()
    expect(wrapper.get('img').attributes('src')).toBe('/evolved/night-sniper.webp')
    await wrapper.setProps({ id: 'fire-imp', label: 'Fire Imp' }); await flushPromises()
    expect((wrapper.element as HTMLElement).style.backgroundImage).toContain('/approved/fire-imp.webp')
    still.value = true; await flushPromises()
    expect((wrapper.element as HTMLElement).style.backgroundImage).toContain(WORLD_ART.enemies['fire-imp'].body)
  } finally { wrapper.unmount() }
})
