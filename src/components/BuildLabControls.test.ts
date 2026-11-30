import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createEngine } from '../game/engine'
import BuildLabControls from './BuildLabControls.vue'

afterEach(() => vi.unstubAllEnvs())
describe('DEV training controls', () => {
  it('routes actual training targets and reset through the real engine', async () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    const engine = createEngine({ buildLab: true })
    engine.state.W = 1280; engine.state.H = 720
    engine.start()
    engine.togglePause()
    const wrapper = mount(BuildLabControls, { props: { engine } })
    try {
      expect(wrapper.findAll('[data-lab-target]')).toHaveLength(19)
      await wrapper.get('[data-lab-target="abyss-monarch"]').trigger('click')
      expect(engine.ui.mode).toBe('play')
      expect(engine.state.mobs.some(mob => mob.bossArtId === 'abyss-monarch')).toBe(true)
      engine.togglePause()
      await wrapper.get('[data-lab-reset]').trigger('click')
      expect(engine.state.mobs).toHaveLength(0)
      expect(engine.ui.runResult).toBeNull()
      engine.togglePause()
      await wrapper.get('[data-lab-finish]').trigger('click')
      expect(engine.ui.mode).toBe('result')
      expect(engine.ui.rewards?.embers).toBe(0)
    } finally { wrapper.unmount() }
  })
})
