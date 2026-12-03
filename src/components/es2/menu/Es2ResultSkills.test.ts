import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setLocale, t } from '../../../i18n'
import type { RunStats } from '../../../meta/types'
import type { HudSkill } from '../../../game/store'
import Es2Result from './Es2Result.vue'
import { summarizeRelicInventory } from '../../../game/content/relics/catalog'
import { relicArtUrl } from '../../../game/relic-art'

const run = { id: 'result-skills-a', mode: 'quick', hero: 'knight', victory: true,
  seconds: 60, kills: 12, level: 4, remainingHp: 25, damageDealt: 200, damageTaken: 20,
  bossDefeated: false, enemies: {}, abilities: ['damage', 'frost'] } satisfies RunStats
const skills: (HudSkill & { description: string })[] = [
  { id: 'damage', icon: '⚔', title: '銳利祝福', description: '所有傷害 +28%', rarity: 'common', level: 3, maxLevel: 5, cooldown: 0, cooldownPct: 0, evolved: false },
  { id: 'frost', icon: '❄', title: '寒霜新星', description: '技能說明', rarity: 'rare', level: 5, maxLevel: 5, cooldown: 1.2, cooldownPct: 30, evolved: true },
]
const storage = { getItem: () => null, setItem: () => {} }
afterEach(() => { setLocale('zh-TW', storage); document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.useRealTimers() })
describe('final run skill inspection', () => {
  it.each([true, false])('shows earned skill art, final ranks and Q for victory=%s, with exclusive click details', async victory => {
    const w = mount(Es2Result, { attachTo: document.body, props: { active: true, still: true, ending: '', summary: '', result: { ...run, victory }, skills } })
    try {
      const root = document.querySelector('.es2-result-skills')!
      expect(root.querySelectorAll('[data-result-skill]')).toHaveLength(3)
      expect(root.querySelector('[data-result-skill="damage"] img')?.getAttribute('src')).toContain('damage@3x.webp')
      expect(root.querySelector('[data-result-skill="damage"]')?.textContent).toContain('3')
      expect(document.querySelector('[data-result-skill-detail]')).toBeNull()
      const click = async (id: string) => {
        root.querySelector<HTMLButtonElement>('[data-result-skill="' + id + '"]')!.click()
        await nextTick()
      }
      await click('damage')
      expect(document.querySelector('[data-result-skill-detail]')?.textContent).toContain('所有傷害 +28%')
      expect(root.querySelector('[data-result-skill="damage"]')?.getAttribute('aria-expanded')).toBe('true')
      await click('frost')
      expect(document.querySelector('[data-result-skill-detail]')?.textContent).toContain(t('已進化'))
      expect(root.querySelector('[data-result-skill="damage"]')?.getAttribute('aria-expanded')).toBe('false')
      await click('hero-active')
      expect(document.querySelector('[data-result-skill-detail]')?.textContent).toContain(t('主動技能'))
      expect(document.querySelector('[data-result-skill-detail]')?.textContent).not.toContain('Lv.1')
      await click('hero-active')
      expect(document.querySelector('[data-result-skill-detail]')).toBeNull()
      await click('damage')
      await w.setProps({ result: { ...run, id: 'result-skills-b' } })
      expect(document.querySelector('[data-result-skill-detail]')).toBeNull()
    } finally { w.unmount() }
  })
  it('translates the summary and uses no fictitious equipment for old results', async () => {
    setLocale('en', storage)
    const w = mount(Es2Result, { attachTo: document.body, props: { active: true, still: true, ending: '', summary: '', result: run, skills: [] } })
    try {
      const root = document.querySelector('.es2-result-skills')!
      expect(root.textContent).toContain('Active Ability')
      expect(root.querySelectorAll('[data-result-skill]')).toHaveLength(1)
      expect(root.querySelector('[data-result-skill="damage"]')).toBeNull()
    } finally { w.unmount() }
  })
})

function pointer(el: Element, type: 'pointerover' | 'pointerout', pointerType = 'mouse') {
  const event = new MouseEvent(type, { bubbles: true })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  el.dispatchEvent(event)
}

describe('shared archive hover dossier and compact result skills', () => {
  it.each([true, false])('reuses the archive tooltip, switches on hover and never inserts details in the report (victory=%s)', async victory => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    vi.useFakeTimers()
    const w = mount(Es2Result, { attachTo: document.body, props: { active: true, still: true, ending: '', summary: '', result: { ...run, victory }, skills } })
    try {
      const root = document.querySelector('.es2-result-skills')!
      const damage = root.querySelector<HTMLButtonElement>('[data-result-skill="damage"]')!
      const frost = root.querySelector<HTMLButtonElement>('[data-result-skill="frost"]')!
      const detail = () => document.querySelector('[data-result-skill-detail]')
      const count = root.childElementCount
      pointer(damage, 'pointerover')
      await nextTick()
      expect(detail()?.textContent).toContain('銳利祝福')
      expect(detail()?.matches('.es2-hover-details[role="tooltip"]')).toBe(true)
      expect(detail()?.parentElement).toBe(document.body)
      expect(damage.getAttribute('aria-describedby')).toBe(detail()?.id)
      expect(root.childElementCount).toBe(count)
      pointer(damage, 'pointerout')
      vi.advanceTimersByTime(350)
      await nextTick()
      expect(detail()).toBeNull()
      pointer(damage, 'pointerover')
      damage.click()
      await nextTick()
      expect(damage.getAttribute('aria-expanded')).toBe('true')
      expect(root.childElementCount).toBe(count)
      pointer(frost, 'pointerover')
      await nextTick()
      expect(detail()?.textContent).toContain('寒霜新星')
      expect(damage.getAttribute('aria-expanded')).toBe('false')
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await nextTick()
      expect(detail()).toBeNull()
      pointer(damage, 'pointerover', 'touch')
      await nextTick()
      expect(detail()).toBeNull()
      damage.click()
      await nextTick()
      pointer(damage, 'pointerout', 'touch')
      vi.advanceTimersByTime(400)
      await nextTick()
      expect(detail()?.textContent).toContain('銳利祝福')
      damage.click()
      await nextTick()
      expect(detail()).toBeNull()
    } finally { w.unmount() }
  })

  it('renders every earned skill in one scrollable strip, and resets details for a new run', async () => {
    const more = (['speed', 'haste', 'maxhp', 'multi', 'orb', 'shield', 'heal'] as const).map(id => ({ ...skills[0]!, id, title: id }))
    const w = mount(Es2Result, { attachTo: document.body, props: { active: true, still: true, ending: '', summary: '', result: run, skills: [...skills, ...more] } })
    try {
      const root = document.querySelector('.es2-result-skills')!
      const strip = root.querySelector<HTMLElement>('.es2-result-skill-grid')!
      const ids = () => Array.from(root.querySelectorAll('[data-result-skill]'), el => el.getAttribute('data-result-skill'))
      expect(ids()).toEqual(['hero-active', 'damage', 'frost', 'speed', 'haste', 'maxhp', 'multi', 'orb', 'shield', 'heal'])
      const scrollBy = vi.fn()
      Object.defineProperties(strip, { clientWidth: { value: 240 }, scrollBy: { value: scrollBy } })
      root.querySelector<HTMLButtonElement>('[data-result-skill="damage"]')!.click()
      await nextTick()
      root.querySelector<HTMLButtonElement>('[data-result-skill-next]')!.click()
      await nextTick()
      expect(scrollBy).toHaveBeenCalledWith({ left: 192, behavior: 'auto' })
      expect(ids()).toHaveLength(10)
      expect(document.querySelector('[data-result-skill-detail]')).toBeNull()
      root.querySelector<HTMLButtonElement>('[data-result-skill="heal"]')!.click()
      await nextTick()
      expect(document.querySelector('[data-result-skill-detail]')).not.toBeNull()
      await w.setProps({ result: { ...run, id: 'result-skills-next' } })
      expect(document.querySelector('[data-result-skill-detail]')).toBeNull()
      expect(document.querySelector('[data-result-skill="hero-active"]')).not.toBeNull()
    } finally { w.unmount() }
  })
})

it('keeps selection paint on the icon and shares the teleported archive surface', () => {
  const source = readFileSync('src/components/es2/menu/Es2ResultSkills.vue', 'utf8')
  const surface = readFileSync('src/components/es2/menu/Es2DetailSurface.vue', 'utf8')
  expect(source).toMatch(/\.es2-result-skill\{[^}]*-webkit-tap-highlight-color:transparent/)
  expect(source).toMatch(/\.es2-result-skill-grid\{[^}]*display:flex;[^}]*overflow-x:auto/)
  expect(source).toContain('<Es2DetailSurface')
  expect(surface).toContain('to="body"')
  expect(source).toMatch(/\.es2-result-skill:focus-visible \.es2-result-skill-icon/)
})

it.each([true, false])('shares skill and relic elements, art, hover and touch on both outcomes (%s)', async victory => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const relics = summarizeRelicInventory([{ id: 'relics:frost-rune', stacks: 2 }, { id: 'relics:ashen-heart', stacks: 1 }])
  const w = mount(Es2Result, { attachTo: document.body, props: { active: true, still: true, ending: '', summary: '', result: { ...run, victory }, skills, relics } })
  try {
    const section = document.querySelector('[data-result-collection="relic"]')!
    expect(section.querySelectorAll('.es2-result-skill')).toHaveLength(2)
    const frost = section.querySelector<HTMLButtonElement>('[data-result-relic="relics:frost-rune"]')!
    const heart = section.querySelector<HTMLButtonElement>('[data-result-relic="relics:ashen-heart"]')!
    expect(frost.querySelector('img')?.getAttribute('src')).toBe(relicArtUrl('relics:frost-rune'))
    expect(frost.querySelector('b')?.textContent).toBe('×2')
    const tooltip = () => document.querySelector('[data-result-skill-detail]')
    pointer(frost, 'pointerover')
    await nextTick()
    expect(tooltip()?.textContent).toContain(t(relics[0]!.description))
    expect(tooltip()?.textContent).toContain(t('疊加層數：{count}/{max}', { count: 2, max: 3 }))
    heart.click()
    await nextTick()
    expect(tooltip()?.textContent).toContain(t(relics[1]!.description))
    expect(tooltip()?.textContent).toContain(t('⚠ 詛咒遺物：包含負面代價'))
    pointer(document.querySelector('[data-result-skill="damage"]')!, 'pointerover')
    await nextTick()
    expect(document.querySelectorAll('[data-result-skill-detail]')).toHaveLength(1)
    expect(tooltip()?.textContent).toContain('所有傷害 +28%')
    heart.click()
    await nextTick()
    expect(heart.getAttribute('aria-expanded')).toBe('true')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    await nextTick()
    expect(tooltip()).toBeNull()
    await w.setProps({ result: { ...run, id: 'empty-next' }, relics: [] })
    expect(document.querySelectorAll('[data-result-relic]')).toHaveLength(0)
    expect(document.querySelector('[data-result-collection="relic"]')?.textContent).toContain(t('本次遠征未獲得聖物'))
  } finally { w.unmount() }
})
