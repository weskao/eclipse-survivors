import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createEngine } from '../game/engine'
import { damageHero, hit } from '../game/combat'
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
      const metric = (id: string) => Number(wrapper.get('[data-lab-metric="'+id+'"]').attributes('data-value'))
      expect(metric('damage')).toBe(0)
      expect(metric('dps')).toBe(0)
      expect(metric('body-contact-per-minute')).toBe(0)
      expect(metric('other-incoming-per-minute')).toBe(0)
      await wrapper.get('[data-lab-target="abyss-monarch"]').trigger('click')
      expect(engine.ui.mode).toBe('play')
      expect(engine.state.mobs.some(mob => mob.bossArtId === 'abyss-monarch')).toBe(true)
      // Use the existing hit owner and simulated clock, not fabricated telemetry.
      engine.advance(.1)
      const boss = engine.state.mobs.find(mob => mob.bossArtId === 'abyss-monarch')!
      const hooks = {sfx:vi.fn(),message:vi.fn(),offerUpgrades:vi.fn(),end:vi.fn()}
      hit(engine.state,boss,1e9,hooks)
      const hero = engine.state.hero!
      const initialHp = hero.hp
      hero.inv = 0
      damageHero(engine.state,12,hooks,undefined,{rank:'ordinary',contact:true,bodyContact:true})
      const afterContact = hero.hp
      hero.inv = 0
      damageHero(engine.state,9,hooks,undefined,{rank:'ordinary'})
      expect(initialHp - afterContact).toBeGreaterThan(0)
      expect(afterContact - hero.hp).toBeGreaterThan(0)
      engine.togglePause()
      await wrapper.vm.$nextTick()
      expect(metric('damage')).toBe(engine.state.damageDealt)
      expect(metric('overkill')).toBeGreaterThan(0)
      expect(metric('dps')).toBeCloseTo(engine.state.damageDealt/engine.state.time)
      expect(metric('kills')).toBeGreaterThan(0)
      expect(metric('body-contact')).toBeCloseTo(initialHp-afterContact)
      expect(metric('other-incoming')).toBeCloseTo(afterContact-hero.hp)
      expect(metric('taken')).toBeCloseTo(metric('body-contact')+metric('other-incoming'))
      const before = metric('time')
      expect(before).toBeGreaterThan(0)
      expect(metric('body-contact-per-minute')).toBeCloseTo(metric('body-contact') * 60 / before)
      expect(metric('other-incoming-per-minute')).toBeCloseTo(metric('other-incoming') * 60 / before)
      engine.advance(1)
      expect(metric('time')).toBe(before)
      await wrapper.get('[data-lab-reset]').trigger('click')
      expect(engine.state.mobs).toHaveLength(0)
      expect(engine.ui.runResult).toBeNull()
      engine.togglePause()
      await wrapper.vm.$nextTick()
      for (const id of ['time','damage','dps','kills','taken','body-contact','other-incoming','body-contact-per-minute','other-incoming-per-minute','healing','shield','overkill','casts']) expect(metric(id),id).toBe(0)
      await wrapper.get('[data-lab-finish]').trigger('click')
      expect(engine.ui.mode).toBe('result')
      expect(engine.ui.rewards?.embers).toBe(0)
    } finally { wrapper.unmount() }
  })
})
