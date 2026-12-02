import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import MobileControls from './MobileControls.vue'
import AccessibilitySettings from './AccessibilitySettings.vue'
import { DEFAULT_ACCESSIBILITY_PREFERENCES } from '../../../game/content/accessibility/preferences'

describe('isolated mobile controls', () => {
  it('releases a touch on cancel, capture loss, blur and disabled overlay, but not toolbar resize', async () => {
    const w = mount(MobileControls, { props: { active: true, blocked: false, preferences: DEFAULT_ACCESSIBILITY_PREFERENCES } })
    const pad = w.get('[data-testid="es2-stick"]')
    Object.defineProperty(pad.element, 'setPointerCapture', { value: vi.fn(), configurable: true })
    Object.defineProperty(pad.element, 'releasePointerCapture', { value: vi.fn(), configurable: true })
    Object.defineProperty(pad.element, 'getBoundingClientRect', { value: () => ({ left: 0, top: 0, width: 122, height: 122 }), configurable: true })
    const down = (id: number) => pad.trigger('pointerdown', { pointerId: id, clientX: 100, clientY: 61 })
    await down(1)
    await pad.trigger('pointermove', { pointerId: 1, clientX: 82, clientY: 61 })
    expect(w.emitted('stick')?.at(-1)?.[0]).toMatchObject({ x: expect.any(Number) })
    await pad.trigger('pointercancel', { pointerId: 1 })
    expect(w.emitted('stick')?.at(-1)).toEqual([null])
    await down(2)
    await pad.trigger('lostpointercapture', { pointerId: 2 })
    expect(w.emitted('stick')?.at(-1)).toEqual([null])
    await down(3)
    const beforeResize = w.emitted('stick')?.length
    window.dispatchEvent(new Event('resize'))
    await nextTick()
    expect(w.emitted('stick')?.length).toBe(beforeResize)
    await pad.trigger('pointerup', { pointerId: 3 })
    await down(4)
    window.dispatchEvent(new Event('blur'))
    await nextTick()
    expect(w.emitted('stick')?.at(-1)).toEqual([null])
    await down(5)
    window.dispatchEvent(new Event('orientationchange'))
    await nextTick()
    expect(w.emitted('stick')?.at(-1)).toEqual([null])
    await down(7)
    await pad.trigger('pointerup', { pointerId: 7 })
    expect(w.emitted('stick')?.at(-1)).toEqual([null])
    await down(8)
    await w.setProps({ blocked: true })
    expect(w.emitted('stick')?.at(-1)).toEqual([null])
    const count = w.emitted('stick')?.length
    await down(6)
    expect(w.emitted('stick')?.length).toBe(count)
    w.unmount()
  })

  it('honors side/scale, supports native keyboard dash and avoids duplicate pointers', async () => {
    const prefs = { ...DEFAULT_ACCESSIBILITY_PREFERENCES, joystickSide: 'right' as const, touchScale: 1.2 }
    // Native keyboard bubbling reaches window only from a connected DOM subtree.
    const w = mount(MobileControls, { attachTo: document.body, props: { active: true, preferences: prefs } })
    expect(w.attributes('data-side')).toBe('right')
    expect(w.attributes('style')).toContain('--es2-touch-scale: 1.2')
    expect(w.attributes('style')).toContain('--es2-stick-offset: 30px')
    const pad = w.get('[data-testid="es2-stick"]')
    Object.defineProperty(pad.element, 'setPointerCapture', { value: vi.fn(), configurable: true })
    await pad.trigger('pointerdown', { pointerId: 1 })
    const count = w.emitted('stick')?.length
    await pad.trigger('pointerdown', { pointerId: 2 })
    expect(w.emitted('stick')?.length).toBe(count)
    const keyboard = vi.fn()
    window.addEventListener('keydown', keyboard)
    pad.element.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp', bubbles: true }))
    expect(keyboard).toHaveBeenCalledOnce()
    window.removeEventListener('keydown', keyboard)
    await w.get('[data-testid="es2-dash"]').trigger('click')
    expect(w.emitted('dash')).toHaveLength(1)
    await w.setProps({ active: false })
    await w.get('[data-testid="es2-dash"]').trigger('click')
    expect(w.emitted('dash')).toHaveLength(1)
    expect(w.emitted('stick')?.at(-1)).toEqual([null])
    w.unmount()
  })
})

describe('accessibility settings', () => {
  it('uses labelled switches for all binary preferences and emits each change once', async () => {
    const w = mount(AccessibilitySettings, { props: { modelValue: DEFAULT_ACCESSIBILITY_PREFERENCES } })
    const switches = w.findAll('[role="switch"]')
    expect(switches).toHaveLength(8)
    const fields = ['bossSkeletalAnimation', 'reducedMotion', 'haptics', 'reducedFlashing', 'colorblindIndicators', 'showDamageNumbers', 'showFullEnemyHealthBars', 'showHeroLowHealthWarning'] as const
    for (const [index, field] of fields.entries()) {
      const toggle = switches[index]!
      expect(toggle.attributes('aria-label')).toBeTruthy()
      expect(toggle.text()).toBe('')
      const before = toggle.attributes('aria-checked') === 'true'
      await toggle.trigger('click')
      expect(w.emitted('update:modelValue')).toHaveLength(index + 1)
      const next = w.emitted('update:modelValue')?.at(-1)?.[0] as typeof DEFAULT_ACCESSIBILITY_PREFERENCES
      expect(next[field]).toBe(field === 'reducedMotion' ? (before ? 'off' : 'on') : !before)
      await w.setProps({ modelValue: next })
      expect(toggle.attributes('aria-checked')).toBe(String(!before))
    }
    await w.setProps({ disabled: true })
    expect(switches.every(toggle => toggle.attributes('disabled') !== undefined)).toBe(true)
    await switches[1]!.trigger('click')
    expect(w.emitted('update:modelValue')).toHaveLength(fields.length)
    w.unmount()
  })
  it('defaults boss rig off and resets to classic rendering', async () => {
    const w = mount(AccessibilitySettings, { props: { modelValue: DEFAULT_ACCESSIBILITY_PREFERENCES } })
    const toggle = w.get('[data-testid="es2-boss-skeletal-animation"]')
    expect(toggle.attributes('aria-checked')).toBe('false')
    await toggle.trigger('click')
    const next = w.emitted('update:modelValue')?.at(-1)?.[0] as typeof DEFAULT_ACCESSIBILITY_PREFERENCES
    expect(next.bossSkeletalAnimation).toBe(true)
    await w.setProps({ modelValue: next })
    expect(toggle.attributes('aria-checked')).toBe('true')
    await w.get('.es2-reset').trigger('click')
    expect(w.emitted('update:modelValue')?.at(-1)?.[0]).toMatchObject({ bossSkeletalAnimation: false })
    w.unmount()
  })
  it('defaults full-health enemy bars off, toggles them and resets to off', async () => {
    const w = mount(AccessibilitySettings, { props: { modelValue: DEFAULT_ACCESSIBILITY_PREFERENCES } })
    const toggle = w.get('[data-testid="es2-full-enemy-health-bars"]')
    expect(toggle.attributes('aria-checked')).toBe('false')
    await toggle.trigger('click')
    const next = w.emitted('update:modelValue')?.at(-1)?.[0] as typeof DEFAULT_ACCESSIBILITY_PREFERENCES
    expect(next.showFullEnemyHealthBars).toBe(true)
    await w.setProps({ modelValue: next })
    expect(toggle.attributes('aria-checked')).toBe('true')
    await toggle.trigger('click')
    expect(w.emitted('update:modelValue')?.at(-1)?.[0]).toMatchObject({ showFullEnemyHealthBars: false })
    await w.get('.es2-reset').trigger('click')
    expect(w.emitted('update:modelValue')?.at(-1)?.[0]).toMatchObject({ showFullEnemyHealthBars: false })
    w.unmount()
  })
  it('defaults hero low-health warnings on, toggles off and restores on reset', async () => {
    const w = mount(AccessibilitySettings, { props: { modelValue: DEFAULT_ACCESSIBILITY_PREFERENCES } })
    const toggle = w.get('[data-testid="es2-hero-low-health-warning"]')
    expect(toggle.attributes('aria-checked')).toBe('true')
    await toggle.trigger('click')
    const next = w.emitted('update:modelValue')?.at(-1)?.[0] as typeof DEFAULT_ACCESSIBILITY_PREFERENCES
    expect(next.showHeroLowHealthWarning).toBe(false)
    await w.setProps({ modelValue: next })
    expect(toggle.attributes('aria-checked')).toBe('false')
    await w.get('.es2-reset').trigger('click')
    expect(w.emitted('update:modelValue')?.at(-1)?.[0]).toMatchObject({ showHeroLowHealthWarning: true })
    w.unmount()
  })
  it('previews options immediately using accessible game controls', async () => {
    const w = mount(AccessibilitySettings, { props: { modelValue: DEFAULT_ACCESSIBILITY_PREFERENCES } })
    expect(w.get('[data-testid="es2-preview"]').attributes('aria-live')).toBe('polite')
    const q = w.get('[data-testid="es2-quality"]')
    await q.trigger('click')
    document.querySelector<HTMLElement>('[data-es2-value="low"]')!.click()
    expect(w.emitted('update:modelValue')?.at(-1)?.[0]).toMatchObject({ quality: 'low' })
    const scale = w.get('[data-testid="es2-ui-scale"]')
    await scale.setValue('1.2')
    expect(w.emitted('update:modelValue')?.at(-1)?.[0]).toMatchObject({ interfaceScale: 1.2 })
    expect(w.get('[data-testid="es2-motion"]').attributes('aria-checked')).toBe('false')
    await w.get('[data-testid="es2-motion"]').trigger('click')
    expect(w.emitted('update:modelValue')?.at(-1)?.[0]).toMatchObject({ reducedMotion: 'on' })
    w.unmount()
  })
})


describe('battlefield multitouch ownership', () => {
  it('retains the movement finger through a reward and ignores another finger cancellation', async () => {
    const w = mount(MobileControls, { attachTo: document.body, props: { active: true, preferences: DEFAULT_ACCESSIBILITY_PREFERENCES } })
    const pad = w.get('[data-testid="es2-stick"]')
    Object.defineProperty(pad.element, 'getBoundingClientRect', { value: () => ({ left: 0, top: 0, width: 122, height: 122 }), configurable: true })
    try {
      await pad.trigger('pointerdown', { pointerId: 11, pointerType: 'touch', clientX: 110, clientY: 61 })
      const count = w.emitted('stick')!.length
      await w.setProps({ blocked: true, retain: true })
      window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 12, pointerType: 'touch' }))
      expect(w.emitted('stick')).toHaveLength(count)
      await w.setProps({ blocked: false, retain: false })
      expect(w.emitted('stick')!.at(-1)![0]).toMatchObject({ x: 1 })
      await w.setProps({ blocked: true, retain: true })
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11, pointerType: 'touch' }))
      expect(w.emitted('stick')!.at(-1)).toEqual([null])
    } finally { w.unmount() }
  })
  it('starts movement on the battle canvas, not on unrelated interface buttons', async () => {
    const w = mount(MobileControls, { attachTo: document.body, props: { active: true, preferences: DEFAULT_ACCESSIBILITY_PREFERENCES } })
    const canvas = document.createElement('canvas')
    canvas.id = 'game'
    const button = document.createElement('button')
    document.body.append(canvas, button)
    Object.defineProperty(canvas, 'getBoundingClientRect', { value: () => ({ left: 0, top: 0, width: 400, height: 800 }) })
    Object.defineProperty(w.get('[data-testid="es2-stick"]').element, 'getBoundingClientRect', { value: () => ({ left: 0, top: 0, width: 122, height: 122 }) })
    try {
      button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 5, pointerType: 'touch', clientX: 300, clientY: 400 }))
      expect(w.emitted('stick')).toBeUndefined()
      canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 6, pointerType: 'touch', clientX: 350, clientY: 424 }))
      expect(w.emitted('stick')?.at(-1)?.[0]).toMatchObject({ x: 1, y: 0 })
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 6, pointerType: 'touch' }))
      expect(w.emitted('stick')?.at(-1)).toEqual([null])
    } finally { w.unmount(); canvas.remove(); button.remove() }
  })
})

it('switches handedness using the existing stored joystick side and previews all three controls', async () => {
  const w = mount(AccessibilitySettings, { props: { modelValue: DEFAULT_ACCESSIBILITY_PREFERENCES } })
  try {
    expect(w.get('.es2-mobile-preview').attributes('data-side')).toBe('left')
    expect(w.findAll('.es2-mini-stick, .es2-mini-special, .es2-mini-dash')).toHaveLength(3)
    await w.get('#es2-side').trigger('click')
    document.querySelector<HTMLElement>('#es2-side-listbox [data-es2-value="right"]')!.click()
    const next = w.emitted('update:modelValue')?.at(-1)?.[0] as typeof DEFAULT_ACCESSIBILITY_PREFERENCES
    expect(next.joystickSide).toBe('right')
    await w.setProps({ modelValue: next })
    expect(w.get('.es2-mobile-preview').attributes('data-side')).toBe('right')
  } finally { w.unmount() }
})
