import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createEngine } from '../game/engine'
import { hit } from '../game/combat'
import HeroTrialPanel from './HeroTrialPanel.vue'

afterEach(() => vi.unstubAllEnvs())
describe('trial panel actual progress', () => {
  it('shows live role/time evidence, expiry, actual result and same-tier retry', async () => {
    vi.stubEnv('DEV', true); vi.stubEnv('VITE_ES4_HALL', '1'); vi.stubEnv('VITE_ES2_UNLOCKED', '1'); vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    const engine = createEngine()
    engine.state.W = 1280; engine.state.H = 720
    engine.selectHero('ranger')
    const wrapper = mount(HeroTrialPanel, { props: { engine, variant: 'menu' } })
    try {
      await wrapper.get('[data-hero-trial-start]').trigger('click')
      expect(engine.ui.mode).toBe('play')
      await wrapper.setProps({ variant: 'hud' })
      const bar = () => wrapper.get('[data-trial-role-progress]').element as HTMLProgressElement
      expect(bar().value).toBe(0)
      expect(bar().max).toBe(15)
      expect(wrapper.get('[data-trial-time-left]').attributes('data-time-available')).toBe('true')
      engine.state.time = 181
      engine.state.spawnT = 100
      engine.state.mobs = []
      engine.advance(.016)
      const boss = engine.state.mobs.find(m => m.bossArtId === 'frost-sovereign')!
      expect(boss).toBeDefined()
      hit(engine.state, boss, 1e9, { sfx: vi.fn(), message: vi.fn(), offerUpgrades: vi.fn(), end: vi.fn() })
      engine.advance(.016)
      await nextTick()
      expect(engine.ui.mode).toBe('result')
      await wrapper.setProps({ variant: 'result' })
      expect(wrapper.get('[data-trial-elapsed]').text()).toContain('182')
      expect(wrapper.findAll('[data-trial-earned]').map(el=>el.attributes('data-trial-earned'))).toEqual(['true','false','false'])
      expect(wrapper.text()).toContain('1/15')
      expect(wrapper.get('.trial-total').text()).toContain('1/3')
      await wrapper.setProps({ variant: 'menu' })
      await wrapper.get('[data-trial-tier="3"]').trigger('click')
      expect(wrapper.get('strong').text()).toContain('III')
      expect(wrapper.text()).toContain('510')
      expect(wrapper.get('[data-trial-tier="3"] [data-trial-tier-stars]').text()).toContain('0/3')
      expect(wrapper.get('[data-trial-tier="3"]').attributes('aria-pressed')).toBe('true')
      expect(wrapper.findAll('[data-trial-tier-stars]')).toHaveLength(3)
      engine.start()
      await wrapper.setProps({ variant: 'hud' })
      expect(bar().value).toBe(0)
      expect(wrapper.get('[data-trial-time-left]').attributes('data-time-available')).toBe('true')
    } finally { wrapper.unmount() }
  })
})
