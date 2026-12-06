import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import App from './App.vue'
import { createEngine } from './game/engine'
import { DURATION } from './game/constants'

describe('App', () => {
  it('uses the existing Hall tree to edit and reset a disposable training configuration', async () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    const engine = { ...createEngine({ buildLab: true }), mount: vi.fn(() => vi.fn()) }
    const original = structuredClone(engine.ui.metaState)
    const wrapper = mount(App, { props: { engine }, attachTo: document.body })
    try {
      await wrapper.get('.es2-hall-links button').trigger('click')
      await wrapper.get('[data-es4-entry]').trigger('click')
      await wrapper.get('[data-hall-inspect="offense-edge"]').trigger('click')
      const confirm = wrapper.get('[data-hall-purchase="offense-edge"]')
      expect((confirm.element as HTMLButtonElement).disabled).toBe(false)
      await confirm.trigger('click')
      const purchase = async (id: string, ranks: number) => {
        await wrapper.get('[data-hall-inspect="' + id + '"]').trigger('click')
        for (let i = 0; i < ranks; i++) {
          const button = wrapper.get('[data-hall-purchase="' + id + '"]')
          expect((button.element as HTMLButtonElement).disabled, id).toBe(false)
          await button.trigger('click')
        }
      }
      await purchase('offense-edge', 1)
      await purchase('offense-precision', 3)
      await purchase('offense-momentum', 3)
      await purchase('offense-execution', 3)
      await purchase('offense-fervor', 3)
      await purchase('offense-war-master', 1)
      const attune = wrapper.get('[data-es4-attune="offense-war-master"]')
      expect(attune.attributes('aria-pressed')).toBe('false')
      await attune.trigger('click')
      expect(attune.attributes('aria-pressed')).toBe('true')
      expect(engine.ui.metaState).toEqual(original)
      engine.start()
      await nextTick()
      expect(engine.state.hall?.snapshot.ranks['offense-edge']).toBe(2)
      expect(engine.state.hall?.snapshot.ranks['offense-war-master']).toBe(1)
      engine.goMenu()
      await nextTick()
      await wrapper.get('.es2-hall-links button').trigger('click')
      await wrapper.get('[data-lab-hall-reset]').trigger('click')
      engine.start()
      expect(engine.state.hall).toBeUndefined()
      expect(engine.ui.metaState).toEqual(original)
    } finally { wrapper.unmount(); vi.unstubAllEnvs() }
  })

  it('enters combat without replacing the canvas or restarting the scene fade on pause', async () => {
    const engine = { ...createEngine(), mount: vi.fn(() => vi.fn()) }
    const wrapper = mount(App, { props: { engine }, attachTo: document.body })
    try {
      const canvas = wrapper.get('#game').element
      expect(canvas.hasAttribute('data-es2-combat-scene')).toBe(false)
      engine.start()
      await nextTick()
      expect(engine.ui.mode).toBe('play')
      expect(wrapper.get('#game').element).toBe(canvas)
      expect(canvas.hasAttribute('data-es2-combat-scene')).toBe(true)
      expect(wrapper.find('.es2-menu').exists()).toBe(false)
      engine.togglePause()
      await nextTick()
      expect(canvas.hasAttribute('data-es2-combat-scene')).toBe(true)
      engine.togglePause()
      await nextTick()
      expect(canvas.hasAttribute('data-es2-combat-scene')).toBe(true)
      engine.goMenu()
      await nextTick()
      expect(canvas.hasAttribute('data-es2-combat-scene')).toBe(false)
      expect(wrapper.find('.es2-menu').exists()).toBe(true)
      expect(wrapper.get('#game').element).toBe(canvas)
    } finally { wrapper.unmount() }
  })

  it('keeps the settled result off the same Battle surface only during an intact terminal sequence', async () => {
    const engine = { ...createEngine(), mount: vi.fn(() => vi.fn()) }
    const wrapper = mount(App, { props: { engine }, attachTo: document.body })
    try {
      const canvas = wrapper.get('#game').element
      engine.selectRunMode('quick')
      engine.start()
      engine.state.time = DURATION - .01
      engine.state.mobs = []
      engine.state.bossSpawned = engine.state.bossDefeated = true
      engine.advance(.033)
      const settled = engine.ui.runResult
      expect(settled?.victory).toBe(true)
      engine.ui.resultCanvasPending = true // Exact playback receipt, not a gameplay transition.
      await nextTick()
      expect(document.querySelector('.es2-dialog-result')).toBeNull()
      expect(canvas.hasAttribute('data-es2-combat-scene')).toBe(true)
      expect(wrapper.get('#game').element).toBe(canvas)

      engine.ui.resultCanvasPending = false
      await nextTick()
      expect(document.querySelector('.es2-dialog-result')).not.toBeNull()
      expect(canvas.hasAttribute('data-es2-combat-scene')).toBe(false)
      expect(engine.ui.runResult).toBe(settled)
      expect(engine.ui.mode).toBe('result')
    } finally { wrapper.unmount() }
  })

  it('restores the selected new hero and objective mode on a fresh home screen', async () => {
    const engine = { ...createEngine(), mount: vi.fn(() => vi.fn()) }
    const first = mount(App, { props: { engine }, attachTo: document.body })
    try {
      await first.get('[data-hero-id="spirit-summoner"]').trigger('click')
      await first.get('[data-es2-expedition-navigation]').trigger('click')
      await first.get('[data-objective-mode="relic-hunt"]').trigger('click')
    } finally { first.unmount() }

    const reopened = { ...createEngine(), mount: vi.fn(() => vi.fn()) }
    const second = mount(App, { props: { engine: reopened }, attachTo: document.body })
    try {
      expect(second.get('.es2-menu').attributes('data-es2-menu-page')).toBe('heroes')
      expect(second.get('[data-es2-expedition-summary]').attributes('data-run-mode')).toBe('relic-hunt')
      expect(second.get('[data-es2-mode-summary]').text()).toBeTruthy()
      expect(second.get('[data-hero-id="spirit-summoner"]').attributes('aria-pressed')).toBe('true')
      expect(second.get('[data-objective-mode="relic-hunt"]').attributes('aria-checked')).toBe('true')
      expect(second.find('[data-es2-selected-hero]').exists()).toBe(false)
      expect(second.get('[data-es2-expedition-summary] img').attributes('src')).toContain('relic-hunt@3x.webp')
    } finally { second.unmount() }
  })

  it('mounts the engine on canvas#game and labels the menu with the CHANGELOG version', () => {
    const latest = readFileSync(resolve(process.cwd(), 'CHANGELOG.md'), 'utf8').match(/^## \[([0-9.]+)\]/m)?.[1]
    const stop = vi.fn()
    const engine = { ...createEngine(), mount: vi.fn(() => stop) }
    const w = mount(App, { props: { engine }, attachTo: document.body })

    const canvas = w.find('canvas#game')
    expect(canvas.exists()).toBe(true)
    expect(engine.mount).toHaveBeenCalledWith(canvas.element, expect.any(HTMLCanvasElement))
    expect(latest).toBeTruthy()
    expect(w.find('#gameVersion.menu-version').text()).toBe(`v${latest}`)

    w.unmount()
    expect(stop).toHaveBeenCalledOnce()
  })
  it('opens the live settings dialog from its menu action', async () => {
    const engine = { ...createEngine(), mount: vi.fn(() => vi.fn()) }
    const w = mount(App, { props: { engine }, attachTo: document.body })
    expect(engine.ui.settingsOpen).toBe(false)
    document.querySelector<HTMLButtonElement>('.es2-top-actions [data-es2-settings]')!.click()
    await nextTick()
    expect(engine.ui.settingsOpen).toBe(true)
    expect(document.querySelector('#es2-quality')).not.toBeNull()
    w.unmount()
  })

  it('uses the ES2 menu, combat HUD and mobile controls without mounting legacy copies', () => {
    const engine = { ...createEngine(), mount: vi.fn(() => vi.fn()) }
    const w = mount(App, { props: { engine }, attachTo: document.body })
    expect(w.find('.es2-menu').exists()).toBe(true)
    expect(w.find('.es2-hud').exists()).toBe(true)
    expect(w.find('.es2-mobile-controls').exists()).toBe(true)
    expect(w.find('#menu').exists()).toBe(false)
    expect(w.find('#hud').exists()).toBe(false)
    w.unmount()
  })

  it('does not persist Build Lab accessibility changes to the ordinary profile', async () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    const key = 'eclipse-survivors.accessibility.v1'
    const saved = JSON.stringify({ quality: 'high' })
    localStorage.setItem(key, saved)
    try {
      const engine = { ...createEngine({ buildLab: true }), mount: vi.fn(() => vi.fn()) }
      const wrapper = mount(App, { props: { engine }, attachTo: document.body })
      try {
        engine.openSettings()
        await nextTick()
        document.querySelector<HTMLButtonElement>('#es2-quality')!.click()
        await nextTick()
        document.querySelector<HTMLElement>('#es2-quality-listbox [data-es2-value="low"]')!.click()
        await nextTick()
        expect(document.documentElement.getAttribute('data-es2-quality')).toBe('low')
        expect(localStorage.getItem(key)).toBe(saved)
      } finally { wrapper.unmount() }
    } finally {
      localStorage.removeItem(key)
      vi.unstubAllEnvs()
    }
  })
  it('applies accessibility preferences to the live page and restores the root on unmount', async () => {
    const engine = { ...createEngine(), mount: vi.fn(() => vi.fn()) }
    const root = document.documentElement
    const originalQuality = root.getAttribute('data-es2-quality')
    const wrapper = mount(App, { props: { engine }, attachTo: document.body })
    expect(root.getAttribute('data-es2-quality')).not.toBeNull()
    engine.openSettings()
    await nextTick()
    const quality = document.querySelector<HTMLButtonElement>('#es2-quality')
    expect(quality).not.toBeNull()
    quality!.click()
    await nextTick()
    document.querySelector<HTMLElement>('#es2-quality-listbox [data-es2-value="low"]')!.click()
    await nextTick()
    expect(root.getAttribute('data-es2-quality')).toBe('low')
    wrapper.unmount()
    expect(root.getAttribute('data-es2-quality')).toBe(originalQuality)
  })


  it('pauses before asking to leave a live run, resumes on cancel and returns home only after confirmation', async () => {
    const runtime = createEngine()
    const engine = { ...runtime, mount: vi.fn(() => vi.fn()) }
    const wrapper = mount(App, { props: { engine }, attachTo: document.body })
    engine.start()
    await nextTick()
    expect(engine.ui.mode).toBe('play')
    expect(wrapper.find('[data-es2-home]').exists()).toBe(true)
    await wrapper.get('[data-es2-home]').trigger('click')
    await nextTick()
    expect(engine.ui.mode).toBe('paused')
    expect(document.querySelector('[data-es2-home-confirm]')).not.toBeNull()
    expect(document.querySelector('#paused.active')).toBeNull()
    document.querySelector<HTMLButtonElement>('[data-es2-home-cancel]')!.click()
    await nextTick()
    expect(engine.ui.mode).toBe('play')
    expect(document.querySelector('[data-es2-home-confirm]')).toBeNull()
    await wrapper.get('[data-es2-home]').trigger('click')
    document.querySelector<HTMLButtonElement>('[data-es2-home-accept]')!.click()
    await nextTick()
    expect(engine.ui.mode).toBe('menu')
    expect(wrapper.find('[data-es2-home]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('keeps the battle paused if the existing pause menu exit is cancelled', async () => {
    const runtime = createEngine()
    const engine = { ...runtime, mount: vi.fn(() => vi.fn()) }
    const wrapper = mount(App, { props: { engine }, attachTo: document.body })
    engine.start()
    engine.togglePause()
    await nextTick()
    expect(engine.ui.mode).toBe('paused')
    document.querySelector<HTMLButtonElement>('#leave')!.click()
    await nextTick()
    expect(document.querySelector('[data-es2-home-confirm]')).not.toBeNull()
    document.querySelector<HTMLButtonElement>('[data-es2-home-cancel]')!.click()
    await nextTick()
    expect(engine.ui.mode).toBe('paused')
    expect(document.querySelector('#paused.active')).not.toBeNull()
    wrapper.unmount()
  })

  it('makes continue battle the primary action and leave a secondary warning action', async () => {
    const runtime = createEngine()
    const engine = { ...runtime, mount: vi.fn(() => vi.fn()) }
    const wrapper = mount(App, { props: { engine }, attachTo: document.body })
    engine.start()
    await nextTick()
    await wrapper.get('[data-es2-home]').trigger('click')
    await nextTick()
    const resume = document.querySelector<HTMLButtonElement>('[data-es2-home-cancel]')!
    const exit = document.querySelector<HTMLButtonElement>('[data-es2-home-accept]')!
    expect(resume.classList.contains('es2-primary')).toBe(true)
    expect(exit.classList.contains('es2-secondary')).toBe(true)
    expect(exit.classList.contains('es2-danger-filled')).toBe(false)
    wrapper.unmount()
  })
  it('gives paused settings exclusive dialog focus and restores pause when settings close', async () => {
    const runtime = createEngine()
    const engine = { ...runtime, mount: vi.fn(() => vi.fn()) }
    const wrapper = mount(App, { props: { engine }, attachTo: document.body })
    engine.start()
    engine.togglePause()
    await nextTick()
    expect(document.querySelector('#paused.active')).not.toBeNull()
    engine.openSettings()
    await nextTick()
    expect(document.querySelector('#es2-quality')).not.toBeNull()
    expect(document.querySelector('#paused.active')).toBeNull()
    engine.closeSettings()
    await nextTick()
    expect(document.querySelector('#paused.active')).not.toBeNull()
    wrapper.unmount()
  })
  it('sends mobile dash to the real engine once and respects cooldown and pause', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(pointer:coarse)',
      media: query,
      addListener: vi.fn(), removeListener: vi.fn(),
      addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }))
    const engine = { ...createEngine(), mount: vi.fn(() => vi.fn()) }
    const wrapper = mount(App, { props: { engine }, attachTo: document.body })
    try {
      engine.start()
      await nextTick()
      const button = wrapper.get('[data-testid="es2-dash"]').element as HTMLButtonElement
      expect(button.disabled).toBe(false)
      const hero = engine.state.hero!
      expect(hero.dash).toBeLessThanOrEqual(0)
      button.click() // Native click is synthesized by a successful iOS touch tap.
      expect(hero.dash).toBeGreaterThan(0)
      expect(hero.inv).toBeGreaterThan(0)
      const cooldown = hero.dashCd
      button.click()
      expect(hero.dashCd).toBe(cooldown)
      engine.togglePause()
      await nextTick()
      expect(button.disabled).toBe(true)
    } finally {
      wrapper.unmount()
      vi.unstubAllGlobals()
    }
  })

  it('suppresses iPhone long-press on game surfaces without swallowing native controls or scrolling', () => {
    const engine = { ...createEngine(), mount: vi.fn(() => vi.fn()) }
    const wrapper = mount(App, { props: { engine }, attachTo: document.body })
    const touch = (target: Element, fingers = 1) => {
      const event = new Event('touchstart', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'touches', { value: Array.from({ length: fingers }, () => ({})) })
      target.dispatchEvent(event)
      return event.defaultPrevented
    }
    const button = document.createElement('button')
    const scroll = document.createElement('div')
    const child = document.createElement('span')
    scroll.style.overflowY = 'auto'
    Object.defineProperties(scroll, {
      scrollHeight: { value: 200, configurable: true },
      clientHeight: { value: 100, configurable: true },
    })
    scroll.appendChild(child)
    document.body.append(button, scroll)
    try {
      expect(touch(wrapper.get('#game').element)).toBe(true)
      expect(touch(button)).toBe(false)
      expect(touch(child)).toBe(false)
      expect(touch(wrapper.get('#game').element, 2)).toBe(false)
    } finally {
      wrapper.unmount()
      button.remove()
      scroll.remove()
    }
    // Unmount must remove the capture listener, not leave the next app instance guarded.
    expect(touch(document.body)).toBe(false)
  })

})

it('updates live Canvas and root presentation when system motion changes, then releases the listener', async () => {
  const key = 'eclipse-survivors.accessibility.v1'
  const saved = localStorage.getItem(key)
  localStorage.setItem(key, JSON.stringify({ reducedMotion: 'system' }))
  const motion = Object.assign(new EventTarget(), { matches: false, media: '(prefers-reduced-motion: reduce)' })
  vi.stubGlobal('matchMedia', (query: string) => query === motion.media ? motion :
    Object.assign(new EventTarget(), { matches: false, media: query }))
  const engine = { ...createEngine(), mount: vi.fn(() => vi.fn()) }
  const policy = vi.spyOn(engine, 'setVisualPresentationPolicy')
  let wrapper: ReturnType<typeof mount> | undefined
  try {
    wrapper = mount(App, { props: { engine }, attachTo: document.body })
    engine.start()
    await nextTick()
    expect(document.documentElement.dataset.es2ReduceMotion).toBe('false')
    motion.matches = true
    motion.dispatchEvent(Object.assign(new Event('change'), { matches: true }))
    await nextTick()
    expect(document.documentElement.dataset.es2ReduceMotion).toBe('true')
    expect(policy).toHaveBeenLastCalledWith(expect.objectContaining({ reduceMotion: true }))
    motion.matches = false
    motion.dispatchEvent(Object.assign(new Event('change'), { matches: false }))
    await nextTick()
    expect(document.documentElement.dataset.es2ReduceMotion).toBe('false')
    expect(policy).toHaveBeenLastCalledWith(expect.objectContaining({ reduceMotion: false }))
    wrapper.unmount(); wrapper = undefined
    const calls = policy.mock.calls.length
    motion.dispatchEvent(new Event('change'))
    expect(policy.mock.calls).toHaveLength(calls)
  } finally {
    wrapper?.unmount()
    vi.unstubAllGlobals()
    if (saved === null) localStorage.removeItem(key)
    else localStorage.setItem(key, saved)
  }
})
