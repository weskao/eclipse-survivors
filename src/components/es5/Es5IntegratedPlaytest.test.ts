import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import Es5IntegratedPlaytest from './Es5IntegratedPlaytest.vue'

vi.mock(import('../../game/engine'), async (importOriginal) => {
  const game = await importOriginal()
  return {
    ...game,
    createEngine: (...args: Parameters<typeof game.createEngine>) =>
      Object.assign(game.createEngine(...args), { mount: () => () => {} }),
  }
})

it('opens on hero selection and keeps ES5 modes behind one lobby action', async () => {
  vi.stubEnv('DEV', true)
  vi.stubEnv('VITE_ES5_INTEGRATED', '1')
  vi.stubEnv('VITE_ES2_UNLOCKED', '1')
  vi.stubEnv('VITE_ES4_HALL', '1')
  vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
  const savedHero = localStorage.getItem('eclipseSelectedHero')
  const wrapper = mount(Es5IntegratedPlaytest, { attachTo: document.body })
  try {
    expect(wrapper.get('#es2HeroPage').isVisible()).toBe(true)
    expect(wrapper.findAll('#es2HeroPage :is([data-hero], [data-hero-id])')).toHaveLength(6)
    expect(document.querySelector('[data-es5-integrated-mode]')).toBeNull()

    await wrapper.get('[data-hero="ranger"]').trigger('click')
    const open = wrapper.get('[data-es5-open-modes]')
    await open.trigger('click')
    await flushPromises()
    expect(document.querySelectorAll('[role="dialog"] [data-es5-campaign-chapter]')).toHaveLength(3)
    expect(document.querySelectorAll('[role="dialog"] [data-es5-integrated-mode]')).toHaveLength(9)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(document.querySelector('[data-es5-integrated-mode]')).toBeNull()
    expect(document.activeElement).toBe(open.element)

    await open.trigger('click')
    const lab = document.querySelector<HTMLButtonElement>('[data-es5-integrated-mode="build-lab"]')!
    lab.click()
    await flushPromises()
    expect(wrapper.get('[data-hero="ranger"]').attributes('aria-pressed')).toBe('true')
    await wrapper.get('[data-es5-integrated-return]').trigger('click')
    await flushPromises()
    expect(wrapper.get('#es2HeroPage').isVisible()).toBe(true)
    expect(document.activeElement).toBe(wrapper.get('[data-es5-open-modes]').element)
  } finally {
    wrapper.unmount()
    if (savedHero === null) localStorage.removeItem('eclipseSelectedHero')
    else localStorage.setItem('eclipseSelectedHero', savedHero)
    vi.unstubAllEnvs()
  }
})
