import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive } from 'vue'
import { getLocale, LOCALE_STORAGE_KEY, setLocale } from '../../i18n'
import ApexPlaytest from './ApexPlaytest.vue'
import * as game from '../../game/engine'

describe('Apex isolated launcher', () => {
  it('offers all four trial categories and selects the canonical mythic boss', async () => {
    const wrapper = mount(ApexPlaytest)
    try {
      expect(wrapper.findAll('[data-apex-kind]').map(w => w.attributes('data-apex-kind'))).toEqual(['fair','hero','mythic','daily'])
      expect(wrapper.findAll('[data-apex-budget]').map(w => w.text())).toEqual(['15','30','50'])
      expect(wrapper.get('[data-apex-rank="power"]').text()).toBe('0')
      await wrapper.get('[data-apex-add="power"]').trigger('click')
      expect(wrapper.get('[data-apex-rank="power"]').text()).toBe('1')
      await wrapper.get('[data-apex-kind="hero"]').trigger('click')
      expect(wrapper.find('[data-apex-rank="power"]').exists()).toBe(false)
      await wrapper.get('[data-apex-kind="mythic"]').trigger('click')
      expect(wrapper.findAll('[data-apex-boss]')).toHaveLength(4)
      await wrapper.get('[data-apex-boss="infernal-titan"]').trigger('click')
      expect(wrapper.get('[data-apex-boss="infernal-titan"]').attributes('aria-pressed')).toBe('true')
      expect(wrapper.get('[data-apex-rules]').text()).toContain('apex-mythic-v1')
      expect(wrapper.find('[data-apex-rank="power"]').exists()).toBe(false)
      expect(wrapper.get('[data-apex-launch]').attributes('disabled')).toBeUndefined()
      await wrapper.get('[data-apex-kind="daily"]').trigger('click')
      expect(wrapper.find('[data-apex-hero]').exists()).toBe(false)
      expect(wrapper.get('[data-apex-rules]').text()).toContain('apex-daily-v1')
      expect(wrapper.get('[data-apex-launch]').attributes('disabled')).toBeUndefined()
    } finally { wrapper.unmount() }
  })

  it('localizes the guarded loadout and exposes named actions without resetting it', async () => {
    const previousLocale = getLocale()
    const previousPreference = localStorage.getItem(LOCALE_STORAGE_KEY)
    setLocale('zh-TW')
    document.documentElement.lang = 'zh-Hant' // The static index predates the browser's locale preference.
    const wrapper = mount(ApexPlaytest, { attachTo: document.body })
    try {
      const language = wrapper.get('#es5-apex-language')
      const add = wrapper.get('[data-apex-add="power"]')
      expect(document.documentElement.lang).toBe('zh-TW')
      expect(language.attributes('role')).toBe('combobox')
      expect(language.attributes('aria-label')).toBe('介面語言: 繁體中文')
      expect(add.attributes('aria-label')).toBe('提升攻擊研究等級')
      expect(wrapper.get('[role="group"][aria-label="選擇英雄"]').findAll('button')).toHaveLength(6)
      expect(wrapper.get('[role="group"][aria-label="虛擬配裝預算"]').findAll('button')).toHaveLength(3)
      expect(wrapper.get('[data-apex-rules]').text()).toContain('種子 42')
      await add.trigger('click')
      await language.trigger('keydown', { key: 'ArrowDown' })
      await language.trigger('keydown', { key: 'ArrowDown' })
      await language.trigger('keydown', { key: 'Enter' })
      await nextTick()
      expect(language.attributes('aria-label')).toBe('Display Language: English')
      expect(wrapper.get('[data-apex-kind="fair"]').text()).toBe('Fair Expedition')
      expect(add.attributes('aria-label')).toBe('Increase Offense Research rank')
      expect(document.querySelector('[aria-label="Decrease Offense Research rank"]')).not.toBeNull()
      expect(wrapper.get('[data-apex-rank="power"]').text()).toBe('1')
      expect(wrapper.get('[data-apex-rules]').text()).toContain('Seed 42')
      expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en')
      const warfare = wrapper.get('[role="group"][aria-label="Talent Category"]')
        .findAll('button').find(button => button.text() === 'Warfare')!
      await warfare.trigger('click')
      const attune = wrapper.get('[aria-label="Attune Warlord Seal"]')
      expect(attune.text()).toBe('Attune')
      expect(attune.attributes('aria-pressed')).toBe('false')
      expect(attune.attributes('disabled')).toBeDefined()
    } finally {
      wrapper.unmount()
      setLocale(previousLocale)
      if (previousPreference === null) localStorage.removeItem(LOCALE_STORAGE_KEY)
      else localStorage.setItem(LOCALE_STORAGE_KEY, previousPreference)
    }
  })

  it.each(['play', 'result'] as const)('returns focus to the launch control from %s', async (exitFrom) => {
    const ui = reactive<{ mode: 'menu' | 'play' | 'result' }>({ mode: 'menu' })
    const engine = { ui, start: () => { ui.mode = 'play' } }
    const create = vi.spyOn(game, 'createEngine').mockReturnValue(engine as ReturnType<typeof game.createEngine>)
    const App = defineComponent({
      name: 'App',
      setup: () => () => h('button', { 'data-apex-test-exit': '', onClick: () => { ui.mode = 'menu' } }, 'Return'),
    })
    const wrapper = mount(ApexPlaytest, { attachTo: document.body, global: { stubs: { App } } })
    try {
      const launch = () => wrapper.get<HTMLButtonElement>('[data-apex-launch]')
      await wrapper.get('[data-apex-add="power"]').trigger('click')
      launch().element.focus()
      await launch().trigger('click')
      await flushPromises()
      expect(ui.mode).toBe('play')
      if (exitFrom === 'result') {
        ui.mode = 'result'
        await nextTick()
      }
      const exit = wrapper.get<HTMLButtonElement>('[data-apex-test-exit]')
      exit.element.focus()
      await exit.trigger('click')
      await flushPromises()
      expect(document.activeElement).toBe(launch().element)
      expect(wrapper.get('[data-apex-rank="power"]').text()).toBe('1')
    } finally {
      wrapper.unmount()
      create.mockRestore()
    }
  })

  it('announces a new UTC daily trial before starting the changed build', async () => {
    const before = getLocale()
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY)
    const ui = reactive<{ mode: 'menu' | 'play' }>({ mode: 'menu' })
    const engine = { ui, start: () => { ui.mode = 'play' } }
    const create = vi.spyOn(game, 'createEngine').mockReturnValue(engine as ReturnType<typeof game.createEngine>)
    setLocale('en')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-03T23:59:50Z'))
    const wrapper = mount(ApexPlaytest, { attachTo: document.body, global: { stubs: { App: true } } })
    try {
      await wrapper.get('[data-apex-kind="daily"]').trigger('click')
      expect(wrapper.get('[data-apex-rules]').text()).toContain('2026-12-03 UTC')
      const launch = wrapper.get<HTMLButtonElement>('[data-apex-launch]')
      launch.element.focus()
      vi.setSystemTime(new Date('2026-12-04T00:00:05Z'))
      await launch.trigger('click')
      expect(create).not.toHaveBeenCalled()
      expect(wrapper.get('[data-apex-rules]').text()).toContain('2026-12-04 UTC')
      expect(document.activeElement).toBe(launch.element)
      expect(wrapper.get('[role="status"]').text()).toContain('The daily trial has changed')
      await wrapper.get('[data-apex-kind="hero"]').trigger('click')
      await wrapper.get('[data-apex-kind="daily"]').trigger('click')
      expect(wrapper.get('[role="status"]').text()).toBe('')
      expect(create).not.toHaveBeenCalled()
      await launch.trigger('click')
      await flushPromises()
      expect(create).toHaveBeenCalledExactlyOnceWith({ apex: {
        kind: 'daily', utcDate: '2026-12-04', buildVersion: expect.any(String), recordStorage: expect.any(Object),
      } })
      expect(ui.mode).toBe('play')
    } finally {
      wrapper.unmount()
      vi.useRealTimers()
      create.mockRestore()
      setLocale(before)
      if (stored === null) localStorage.removeItem(LOCALE_STORAGE_KEY)
      else localStorage.setItem(LOCALE_STORAGE_KEY, stored)
    }
  })

})
