import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Es5IntegratedPlaytest from './Es5IntegratedPlaytest.vue'

vi.mock(import('../../game/engine'), async (importOriginal) => {
  const game = await importOriginal()
  return { ...game, createEngine: (...args: Parameters<typeof game.createEngine>) =>
    Object.assign(game.createEngine(...args), { mount: () => () => {} }) }
})
beforeEach(() => {
  vi.stubEnv('DEV', true)
  vi.stubEnv('VITE_ES5_EDITION', '1')
  vi.stubEnv('VITE_ES5_INTEGRATED', '0')
  vi.stubEnv('VITE_ES2_UNLOCKED', '0')
  vi.stubEnv('VITE_ES4_HALL', '1')
  vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
})
afterEach(() => vi.unstubAllEnvs())
describe('formal ES5 home navigation', () => {
  it('filters routes without leaving hidden cards in the keyboard sequence', async () => {
    const shell = mount(Es5IntegratedPlaytest, { attachTo: document.body })
    try {
      await shell.get('[data-es5-open-modes]').trigger('click'); await flushPromises()
      expect(document.querySelectorAll('[data-es5-integrated-mode]')).toHaveLength(9)
      document.querySelector<HTMLButtonElement>('[data-es5-mode-filter="practice"]')!.click()
      await flushPromises()
      expect(document.querySelectorAll('[data-es5-integrated-mode]')).toHaveLength(3)
      expect(document.querySelector('[data-es5-campaign]')).toBeNull()
      expect(document.querySelector('[data-es5-mode-filter="practice"]')?.getAttribute('aria-pressed')).toBe('true')
      document.querySelector<HTMLButtonElement>('[data-es5-mode-filter="all"]')!.click()
      await flushPromises()
      expect(document.querySelectorAll('[data-es5-integrated-mode]')).toHaveLength(9)
    } finally { shell.unmount() }
  })
  it('names the selected route and returns directly to the same mode while retaining the selected hero', async () => {
    const savedHero = localStorage.getItem('eclipseSelectedHero')
    const shell = mount(Es5IntegratedPlaytest, { attachTo: document.body })
    try {
      await shell.get('[data-es5-open-modes]').trigger('click'); await flushPromises()
      document.querySelector<HTMLButtonElement>('[data-es5-integrated-mode="build-lab"]')!.click()
      await flushPromises()
      expect(shell.get('[data-es5-current-route]').text()).toMatch(/配裝訓練場|Build Lab/)
      expect(shell.get('[data-es5-route-hint]').text()).toMatch(/目前遠征|Current Expedition/)
      await shell.get('[data-hero="ranger"]').trigger('click')
      await shell.get('[data-es5-change-mode]').trigger('click'); await flushPromises()
      expect(document.activeElement?.getAttribute('data-es5-integrated-mode')).toBe('build-lab')
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await flushPromises()
      expect(shell.get('[data-hero="ranger"]').attributes('aria-pressed')).toBe('true')
      expect(document.activeElement).toBe(shell.get('[data-es5-open-modes]').element)
    } finally {
      shell.unmount()
      if (savedHero === null) localStorage.removeItem('eclipseSelectedHero')
      else localStorage.setItem('eclipseSelectedHero', savedHero)
    }
  })
})
