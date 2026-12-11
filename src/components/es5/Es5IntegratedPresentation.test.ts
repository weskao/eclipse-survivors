import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { getLocale, LOCALE_STORAGE_KEY, setLocale } from '../../i18n'
import Es5IntegratedPlaytest from './Es5IntegratedPlaytest.vue'

vi.mock(import('../../game/engine'), async (importOriginal) => {
  const game = await importOriginal()
  return { ...game, createEngine: (...args: Parameters<typeof game.createEngine>) =>
    Object.assign(game.createEngine(...args), { mount: () => () => {} }) }
})

it('presents stable mode routes with localized descriptions, existing sigils and distinct practice framing', async () => {
  vi.stubEnv('DEV', true)
  vi.stubEnv('VITE_ES5_INTEGRATED', '1')
  vi.stubEnv('VITE_ES2_UNLOCKED', '1')
  vi.stubEnv('VITE_ES4_HALL', '1')
  vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
  const locale = getLocale()
  const storedLocale = localStorage.getItem(LOCALE_STORAGE_KEY)
  setLocale('en')
  const shell = mount(Es5IntegratedPlaytest, { attachTo: document.body })
  try {
    await shell.get('[data-es5-open-modes]').trigger('click')
    await flushPromises()
    const dialog = document.querySelector('[data-es5-integrated-menu]')!
    expect(dialog.querySelector('[data-es5-mode-group="challenges"]')?.textContent).toContain('Expedition Challenges')
    expect(dialog.querySelector('[data-es5-mode-group="practice"]')?.textContent).toContain('Training & Rehearsal')
    expect(dialog.querySelectorAll('[data-es5-integrated-mode]')).toHaveLength(9)
    const evolved = dialog.querySelector('[data-es5-integrated-mode="evolved-enemies"]')
    expect(evolved?.querySelector('[data-es2-mode-icon="chaos-arena"]')).not.toBeNull()
    expect(evolved?.textContent).toContain('D2')
    expect(dialog.querySelector('[data-es5-integrated-mode="build-lab"]')?.textContent).toContain('Build Lab')
    expect(dialog.textContent).not.toMatch(/Playtest modes/)
    expect(dialog.querySelectorAll('[data-es5-campaign-chapter] [data-es2-mode-icon]')).toHaveLength(3)
    setLocale('zh-TW')
    await flushPromises()
    expect(evolved?.textContent).toContain('進化魔物')
    expect(evolved?.textContent).not.toContain('試玩')
    expect(dialog.querySelector('[data-es5-mode-group="practice"]')?.textContent).toContain('訓練與演習')
  } finally {
    shell.unmount()
    setLocale(locale)
    if (storedLocale === null) localStorage.removeItem(LOCALE_STORAGE_KEY)
    else localStorage.setItem(LOCALE_STORAGE_KEY, storedLocale)
    vi.unstubAllEnvs()
  }
})
