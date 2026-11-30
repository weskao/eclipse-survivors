import { afterEach, describe, expect, it } from 'vitest'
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
