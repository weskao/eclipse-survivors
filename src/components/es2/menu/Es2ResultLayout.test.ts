import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { setLocale } from '../../../i18n'
import type { RunStats } from '../../../meta/types'
import Es2Result from './Es2Result.vue'

const css = readFileSync(resolve(process.cwd(), 'src/styles/es2/menu.css'), 'utf8')
const run = {
  id: 'run_test_001', mode: 'quick', hero: 'knight', victory: true, seconds: 90, kills: 3, level: 2,
  remainingHp: 10, damageDealt: 100, damageTaken: 20,
} as unknown as RunStats

const storage = { getItem: () => null, setItem: () => {} }
afterEach(() => { setLocale('zh-TW', storage); document.body.innerHTML = '' })

describe('expedition result screen fits with overflow fallback', () => {
  it('splits the result into a hero banner and a run report inside a result-variant dialog', () => {
    const wrapper = mount(Es2Result, {
      props: { active: true, ending: '勝利', summary: '', result: run,
        rewards: { embers: 20, newAchievements: ['first-blood'], newCosmetics: [] } },
      slots: { cloud: '<div class="es2-result-cloud">cloud</div>' },
      attachTo: document.body,
    })
    const dialog = document.body.querySelector('.es2-dialog')!
    expect(dialog.classList).toContain('es2-dialog-result')
    const banner = dialog.querySelector('.es2-result > .es2-result-banner')!
    const report = dialog.querySelector('.es2-result > .es2-result-report')!
    expect(banner.querySelector('.es2-result-hero img')).not.toBeNull()
    expect(banner.querySelector('.es2-result-status')).toBeNull()
    expect(banner.textContent?.trim()).toBe('♛')
    expect(banner.querySelector('p')).toBeNull()
    expect(dialog.querySelector('.es2-dialog-header .es2-result-mode .es2-mode-sigil img')?.getAttribute('src')).toContain('quick@3x.webp')
    expect(report.querySelector('.es2-result-stats')?.children).toHaveLength(6)
    expect(report.querySelector('.es2-reward-strip')).not.toBeNull()
    expect(report.querySelector('.es2-result-cloud')).toBeNull()
    expect(dialog.querySelector(':scope > .es2-result-account-dock .es2-result-cloud')).not.toBeNull()
    expect(dialog.querySelector('.es2-dialog-body .es2-result-cloud')).toBeNull()
    wrapper.unmount()
  })

  it('presents the mode as a prominent borderless header identity with responsive sizing', () => {
    expect(css).toMatch(/\.es2-dialog-result \.es2-dialog-header \.es2-result-mode\{[^}]*padding:0;[^}]*border:0;[^}]*background:none;[^}]*font-size:clamp\(/)
    expect(css).toMatch(/\.es2-dialog-result \.es2-result-mode-sigil\{[^}]*width:clamp\(44px,/)
    expect(css).toMatch(/\.es2-dialog-result \.es2-result-skip\{[^}]*width:44px;min-width:44px;height:44px/)
  })

  it('keeps the mode at the right edge of the header actions before and after the reveal', async () => {
    const result = { ...run, mode: 'boss-rush' } as RunStats
    const wrapper = mount(Es2Result, {
      props: { active: true, still: false, ending: '勝利', summary: '', result },
      attachTo: document.body,
    })
    try {
      const actions = document.body.querySelector('.es2-dialog-result .es2-dialog-header-actions')!
      expect(actions.lastElementChild?.classList).toContain('es2-result-mode')
      const skip = actions.querySelector<HTMLButtonElement>('.es2-result-skip')!
      const badge = actions.lastElementChild
      expect(skip.style.visibility).toBe('visible')
      expect(skip.nextElementSibling).toBe(badge)
      await wrapper.setProps({ still: true })
      expect(skip.style.visibility).toBe('hidden')
      expect(actions.lastElementChild).toBe(badge)
      expect(css).toMatch(/\.es2-dialog-result \.es2-dialog-header-actions\{[^}]*margin-inline-start:auto;[^}]*padding-inline-end:8px;[^}]*justify-content:flex-end/)
      const narrow = css.match(/@media \(max-width:380px\)\{([\s\S]+?)(?=\n\})/)?.[1]
      expect(narrow).toContain('.es2-dialog-result .es2-dialog-header-actions{max-width:100%;gap:4px}')
      expect(narrow).not.toMatch(/justify-content:(?:flex-start|space-between)|text-align:left/)
    } finally { wrapper.unmount() }
  })

  it('shows the actual mode art on both victory and defeat, including a mode switch', async () => {
    const wrapper = mount(Es2Result, { props: { active: true, still: true, ending: '勝利', summary: '', result: run }, attachTo: document.body })
    const image = () => document.body.querySelector('.es2-result-mode .es2-mode-sigil img')
    expect(image()?.getAttribute('src')).toContain('quick@3x.webp')
    await wrapper.setProps({ result: { ...run, mode: 'boss-rush', victory: false } })
    expect(image()?.getAttribute('src')).toContain('boss-rush@3x.webp')
    wrapper.unmount()
  })

  it('labels each reward kind once and lists its unlocks as compact chips', () => {
    const wrapper = mount(Es2Result, {
      props: { active: true, ending: '勝利', summary: '', result: run,
        rewards: { embers: 20, newAchievements: ['first-blood', 'first-victory'], newCosmetics: ['knight-gilded'] } },
      attachTo: document.body,
    })
    const groups = [...document.body.querySelectorAll('.es2-reward-strip .es2-reward-group')]
    expect(groups.map(group => group.querySelector('small')?.textContent)).toEqual(['新成就：', '新造型：'])
    expect(groups.map(group => group.querySelectorAll('span').length)).toEqual([2, 1])
    expect(document.body.querySelector('.es2-reward-strip')?.textContent?.match(/新成就：/g)).toHaveLength(1)
    wrapper.unmount()
  })


  it.each([true, false])('uses the result-only fullscreen backdrop for either outcome (%s)', victory => {
    const wrapper = mount(Es2Result, {
      props: { active: true, ending: victory ? '勝利' : '戰敗', summary: '', result: { ...run, victory }, still: true },
      attachTo: document.body,
    })
    try {
      const panel = document.body.querySelector('.es2-backdrop-result > .es2-dialog-result')
      expect(panel?.getAttribute('aria-modal')).toBe('true')
      expect(panel?.querySelector('.es2-dialog-body .es2-result-stats')).not.toBeNull()
      expect(panel?.querySelectorAll('.es2-dialog-actions button')).toHaveLength(2)
      expect(panel?.querySelector('.es2-dialog-body .es2-dialog-actions')).toBeNull()
    } finally { wrapper.unmount() }
  })

  it('uses the whole mobile viewport with safe-area padding, legible values and fixed actions outside the scrollport', () => {
    expect(css).toMatch(/\.es2-backdrop-result\{[^}]*padding:0;[^}]*backdrop-filter:none/)
    expect(css).toMatch(/\.es2-backdrop-result \.es2-dialog-result\{[^}]*width:100%;height:100dvh;max-height:none;[^}]*env\(safe-area-inset-top\)[^}]*env\(safe-area-inset-right\)[^}]*env\(safe-area-inset-bottom\)[^}]*env\(safe-area-inset-left\)/)
    expect(css).toMatch(/\.es2-backdrop-result \.es2-dialog-result \.es2-result-stats b\{[^}]*font-size:max\(18px,/)
    expect(css).toMatch(/\.es2-backdrop-result \.es2-dialog-result \.es2-dialog-actions button\{[^}]*min-height:44px/)
    expect(css).toMatch(/\.es2-backdrop-result \.es2-dialog-result \.es2-result-stats\{[^}]*grid-template-columns:repeat\(auto-fit,minmax/)
  })

  it('keeps the portrait and account dock separate from scrollable wide reports', () => {
    expect(css).toMatch(/\.es2-dialog-result \.es2-dialog-body\{[^}]*overflow-x:hidden;overflow-y:auto/)
    expect(css).toMatch(/\.es2-dialog-result \.es2-result-hero\{[^}]*flex:1 1 [^;]+;[^}]*min-height:/)
    expect(css).toMatch(/\.es2-dialog-result \.es2-result-hero img\{[^}]*object-fit:contain/)
    expect(css).toMatch(/\.es2-dialog-result \.es2-result-banner\{[^}]*padding:0/)
    expect(css).toMatch(/\.es2-dialog-result \.es2-result-account-dock\{[^}]*flex:0 0 auto/)
    expect(css).toMatch(/\.es2-dialog-result \.es2-result-report\{[^}]*overflow-x:hidden;overflow-y:auto/)
  })

  it('keeps the destination shell opaque from its first paint', () => {
    expect(css).toMatch(/\.es2-menu \{ animation:none; opacity:1; \}/)
    expect(css).not.toMatch(/\.es2-menu\s*\{\s*animation:\s*es2-scene-fade/)
  })

  it('never breaks a stat number across lines; the label wraps instead', () => {
    // The shared stat strip allows overflow-wrap:anywhere, which split "1,834,502" at 320px.
    expect(css).toMatch(/\.es2-dialog-result \.es2-result-stats b\{[^}]*white-space:nowrap/)
    expect(css).toMatch(/\.es2-dialog-result \.es2-result-stats small\{[^}]*min-width:0/)
  })

  it.each([
    ['zh-TW', run, '本次遠征英雄：曙鋼騎士'],
    ['en', run, 'Expedition Hero: Dawnsteel Knight'],
    ['en', { ...run, specializationId: 'crimson-paladin' }, 'Expedition Hero: Crimson Paladin'],
  ] as const)('names the expedition hero in the portrait alt (%s)', (locale, result, alt) => {
    setLocale(locale, storage)
    const wrapper = mount(Es2Result, {
      props: { active: true, ending: '勝利', summary: '', result: result as RunStats, rewards: null },
      attachTo: document.body,
    })
    expect(document.body.querySelector('.es2-result-hero img')?.getAttribute('alt')).toBe(alt)
    wrapper.unmount()
  })

  it('uses a two-column banner/report layout on wide and landscape screens', () => {
    expect(css).toMatch(/@media \(min-width:640px\)\{[^@]*\.es2-dialog-result \.es2-result\{[^}]*display:grid;grid-template-columns:/)
  })
})
