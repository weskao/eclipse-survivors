import { afterEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setLocale, t } from '../../../i18n'
import type { RunStats } from '../../../meta/types'
import type { HudSkill } from '../../../game/store'
import Es2Result from './Es2Result.vue'

const run = { id: 'result-skills-a', mode: 'quick', hero: 'knight', victory: true,
  seconds: 60, kills: 12, level: 4, remainingHp: 25, damageDealt: 200, damageTaken: 20,
  bossDefeated: false, enemies: {}, abilities: ['damage', 'frost'] } satisfies RunStats
const skills: (HudSkill & { description: string })[] = [
  { id: 'damage', icon: '⚔', title: '銳利祝福', description: '所有傷害 +28%', rarity: 'common', level: 3, maxLevel: 5, cooldown: 0, cooldownPct: 0, evolved: false },
  { id: 'frost', icon: '❄', title: '寒霜新星', description: '技能說明', rarity: 'rare', level: 5, maxLevel: 5, cooldown: 1.2, cooldownPct: 30, evolved: true },
]
const storage = { getItem: () => null, setItem: () => {} }
afterEach(() => { setLocale('zh-TW', storage); document.body.innerHTML = '' })
describe('final run skill inspection', () => {
  it.each([true, false])('shows earned skill art, final ranks and Q for victory=%s, with exclusive click details', async victory => {
    const w = mount(Es2Result, { attachTo: document.body, props: { active: true, still: true, ending: '', summary: '', result: { ...run, victory }, skills } })
    try {
      const root = document.querySelector('.es2-result-skills')!
      expect(root.querySelectorAll('[data-result-skill]')).toHaveLength(3)
      expect(root.querySelector('[data-result-skill="damage"] img')?.getAttribute('src')).toContain('damage@3x.webp')
      expect(root.querySelector('[data-result-skill="damage"]')?.textContent).toContain('3')
      expect(root.querySelector('[data-result-skill-detail]')).toBeNull()
      const click = async (id: string) => {
        root.querySelector<HTMLButtonElement>('[data-result-skill="' + id + '"]')!.click()
        await nextTick()
      }
      await click('damage')
      expect(root.querySelector('[data-result-skill-detail]')?.textContent).toContain('所有傷害 +28%')
      expect(root.querySelector('[data-result-skill="damage"]')?.getAttribute('aria-expanded')).toBe('true')
      await click('frost')
      expect(root.querySelector('[data-result-skill-detail]')?.textContent).toContain(t('已進化'))
      expect(root.querySelector('[data-result-skill="damage"]')?.getAttribute('aria-expanded')).toBe('false')
      await click('hero-active')
      expect(root.querySelector('[data-result-skill-detail]')?.textContent).toContain(t('主動技能'))
      expect(root.querySelector('[data-result-skill-detail]')?.textContent).not.toContain('Lv.1')
      await click('hero-active')
      expect(root.querySelector('[data-result-skill-detail]')).toBeNull()
      await click('damage')
      await w.setProps({ result: { ...run, id: 'result-skills-b' } })
      expect(document.querySelector('.es2-result-skills [data-result-skill-detail]')).toBeNull()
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

function pointer(el: Element, type: 'pointerenter' | 'pointerleave', pointerType = 'mouse') {
  const event = new MouseEvent(type)
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  el.dispatchEvent(event)
}

describe('desktop preview and bounded equipment pages', () => {
  it.each([true, false])('previews, pins, changes and unpins without hover overriding the pin (victory=%s)', async victory => {
    const w = mount(Es2Result, { attachTo: document.body, props: { active: true, still: true, ending: '', summary: '', result: { ...run, victory }, skills } })
    try {
      const root = document.querySelector('.es2-result-skills')!
      const damage = root.querySelector<HTMLButtonElement>('[data-result-skill="damage"]')!
      const frost = root.querySelector<HTMLButtonElement>('[data-result-skill="frost"]')!
      const detail = () => root.querySelector('[data-result-skill-detail]')
      pointer(damage, 'pointerenter')
      await nextTick()
      expect(detail()?.textContent).toContain('銳利祝福')
      expect(detail()?.getAttribute('data-pinned')).not.toBe('true')
      pointer(root, 'pointerleave')
      await nextTick()
      expect(detail()).toBeNull()
      pointer(damage, 'pointerenter')
      damage.click()
      await nextTick()
      expect(detail()?.getAttribute('data-pinned')).toBe('true')
      pointer(frost, 'pointerenter')
      pointer(root, 'pointerleave')
      await nextTick()
      expect(detail()?.textContent).toContain('銳利祝福')
      frost.click()
      await nextTick()
      expect(detail()?.textContent).toContain('寒霜新星')
      frost.click()
      await nextTick()
      expect(detail()).toBeNull()
      pointer(damage, 'pointerenter', 'touch')
      await nextTick()
      expect(detail()).toBeNull()
      pointer(damage, 'pointerenter')
      await nextTick()
      expect(detail()?.textContent).toContain('銳利祝福')
      detail()!.querySelector('button')!.click()
      await nextTick()
      expect(detail()).toBeNull()
    } finally { w.unmount() }
  })

  it('renders at most six icons per page, including Q, and keeps pinned details across pages', async () => {
    const more = (['speed', 'haste', 'maxhp', 'multi', 'orb', 'shield', 'heal'] as const).map(id => ({ ...skills[0]!, id, title: id }))
    const w = mount(Es2Result, { attachTo: document.body, props: { active: true, still: true, ending: '', summary: '', result: run, skills: [...skills, ...more] } })
    try {
      const root = document.querySelector('.es2-result-skills')!
      const ids = () => Array.from(root.querySelectorAll('[data-result-skill]'), el => el.getAttribute('data-result-skill'))
      const button = (direction: string) => root.querySelector<HTMLButtonElement>('[data-result-skill-' + direction + ']')!
      expect(ids()).toEqual(['hero-active', 'damage', 'frost', 'speed', 'haste', 'maxhp'])
      expect(button('prev').disabled).toBe(true)
      root.querySelector<HTMLButtonElement>('[data-result-skill="damage"]')!.click()
      button('next').click()
      await nextTick()
      expect(ids()).toEqual(['multi', 'orb', 'shield', 'heal'])
      expect(root.querySelector('[data-result-skill-detail]')?.textContent).toContain('銳利祝福')
      expect(button('next').disabled).toBe(true)
      button('prev').click()
      await nextTick()
      expect(ids()).toHaveLength(6)
      await w.setProps({ result: { ...run, id: 'result-skills-next' } })
      expect(document.querySelector('.es2-result-skills [data-result-skill-detail]')).toBeNull()
      expect(document.querySelector('[data-result-skill="hero-active"]')).not.toBeNull()
    } finally { w.unmount() }
  })
})

it('keeps result selection paint on the skill icon and removes the filled detail surface', () => {
  const source = readFileSync('src/components/es2/menu/Es2ResultSkills.vue', 'utf8')
  expect(source).toMatch(/\.es2-result-skill\{[^}]*-webkit-tap-highlight-color:transparent/)
  expect(source).toMatch(/\.es2-result-skill-detail\{[^}]*background:transparent/)
  expect(source).toMatch(/\.es2-result-skill:focus-visible \.es2-result-skill-icon/)
})
