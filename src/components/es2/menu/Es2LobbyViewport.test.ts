import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { readFileSync } from 'node:fs'
import Es2MainMenu from './Es2MainMenu.vue'

const css = readFileSync('src/styles/es2/menu.css', 'utf8')

describe('mobile lobby viewport and compact landscape dock', () => {
  it('tracks the visible viewport through browser chrome changes and releases its listener on unmount', async () => {
    const original = Object.getOwnPropertyDescriptor(window, 'visualViewport')
    const viewport = Object.assign(new EventTarget(), { height: 760, offsetTop: 0, scale: 1 })
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport })
    const wrapper = mount(Es2MainMenu, { props: { choice: 'knight', runMode: 'quick', version: '1.3.2' } })
    let mounted = true
    try {
      await nextTick()
      const lobby = wrapper.get('.es2-menu').element as HTMLElement
      const height = () => lobby.style.getPropertyValue('--es2-lobby-viewport-height')
      const top = () => lobby.style.getPropertyValue('--es2-lobby-viewport-top')
      expect(height()).toBe('760px')
      expect(top()).toBe('0px')
      // A browser accessory toolbar can change the visual area without a layout resize.
      viewport.height = 690
      viewport.dispatchEvent(new Event('resize'))
      expect(height()).toBe('690px')
      viewport.offsetTop = 24
      viewport.dispatchEvent(new Event('scroll'))
      expect(top()).toBe('24px')
      expect(height()).toBe('690px')
      viewport.offsetTop = 0
      viewport.height = 874
      window.dispatchEvent(new Event('resize'))
      expect(top()).toBe('0px')
      expect(height()).toBe('874px')
      viewport.height = 0
      window.dispatchEvent(new Event('pageshow'))
      expect(height()).toBe('')
      expect(top()).toBe('')
      viewport.height = 825.8
      viewport.dispatchEvent(new Event('resize'))
      expect(height()).toBe('825px')
      viewport.height = 390
      viewport.dispatchEvent(new Event('resize'))
      expect(height()).toBe('390px')
      viewport.scale = 2
      viewport.dispatchEvent(new Event('resize'))
      expect(height()).toBe('')
      viewport.scale = 1
      viewport.dispatchEvent(new Event('resize'))
      expect(height()).toBe('390px')
      wrapper.unmount()
      mounted = false
      viewport.height = 500
      viewport.dispatchEvent(new Event('resize'))
      expect(height()).toBe('390px')
      viewport.offsetTop = 50
      viewport.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('resize'))
      window.dispatchEvent(new Event('pageshow'))
      expect(top()).toBe('0px')
      expect(height()).toBe('390px')
    } finally {
      if (mounted) wrapper.unmount()
      if (original) Object.defineProperty(window, 'visualViewport', original)
      else Reflect.deleteProperty(window, 'visualViewport')
    }
  })

  it('uses the visible viewport height without giving up the native CSS fallback', () => {
    expect(css).toMatch(/\.es2-menu\s*\{[^}]*height:100dvh;[^}]*height:var\(--es2-lobby-viewport-height,100dvh\)/)
    expect(css).toContain('var(--es2-lobby-viewport-height,100dvh) - var(--es2-action-bar-height')
    expect(css).toContain('top:var(--es2-lobby-viewport-top,0px)')
    expect(css).toContain('max(6px,var(--es2-lobby-safe-bottom,env(safe-area-inset-bottom)))')
    expect(css).toContain('max(2px,var(--es2-lobby-safe-bottom,env(safe-area-inset-bottom)))')
    expect(css).not.toContain('safe-area-max-inset-bottom')
  })

  it('reduces landscape dock padding and decoration without sacrificing the 44px touch target', () => {
    expect(css).toMatch(/@media\(orientation:landscape\) and \(max-height:520px\)\{[^@]*\.es2-menu \.es2-portal-start\{[^}]*min-height:44px[^}]*padding-block:3px/)
    expect(css).toMatch(/@media\(orientation:landscape\) and \(max-height:520px\)\{[^@]*\.es2-menu \.es2-expedition-brief\{[^}]*min-height:44px[^}]*padding-block:3px/)
    expect(css).toMatch(/@media\(orientation:landscape\) and \(max-height:520px\)\{[^@]*\.es2-menu \.es2-portal-decoration\{[^}]*height:28px/)
  })
})
