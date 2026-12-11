import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { BOSS_DEFINITIONS } from '../../../game/content/bosses/definitions'
import { CHAPTER_BOSS_PATTERNS } from '../../../game/content/chapters/encounter'
import { RELICS } from '../../../game/content/relics/catalog'
import { BASE_MONSTER_IDS, isEnemyMonster } from '../../../game/monster-catalog'
import { ACHIEVEMENTS } from '../../../meta/achievements'
import { archiveMotionUrl } from './archive-motion-art'
import { monsterGroups } from './monster-details'
import Es2CardDetails from './Es2CardDetails.vue'

let board: VueWrapper | undefined
afterEach(() => { board?.unmount(); board = undefined; vi.unstubAllGlobals(); document.body.innerHTML = '' })

describe('archive motion assets and playback', () => {
  it('suppresses native tap tint on the entire game including body-teleported attack rows', () => {
    const css = readFileSync(resolve('src/style.css'), 'utf8')
    expect(css).toMatch(/html,\s*body,\s*body \*\s*\{[^}]*-webkit-tap-highlight-color:\s*transparent;/)
  })
  it('resolves 87 distinct animations with separate static artwork', () => {
    const bosses = [...Object.values(BOSS_DEFINITIONS).flatMap(boss => monsterGroups(boss.id)), ...monsterGroups('boss'),
      ...monsterGroups('celestial-archon'), ...monsterGroups('eclipse-devourer')].flatMap(group => group.skills)
    const enemies = BASE_MONSTER_IDS.filter(isEnemyMonster).flatMap(id => monsterGroups(id)).flatMap(group => group.skills)
    expect(bosses).toHaveLength(34)
    expect(enemies).toHaveLength(15)
    for (const skill of [...bosses, ...enemies]) {
      expect(skill.animatedIcon).toContain('@3x-animated.webp')
      expect(skill.animatedIcon).not.toBe(skill.icon)
    }
    const urls = [...bosses, ...enemies].map(skill => skill.animatedIcon)
      .concat(RELICS.map(relic => archiveMotionUrl('relic', relic.id.slice('relics:'.length))),
        ACHIEVEMENTS.map(achievement => archiveMotionUrl('achievement', achievement.id)))
    expect(urls).toHaveLength(87)
    expect(urls.every(Boolean)).toBe(true)
    expect(new Set(urls).size).toBe(87)
  })
  it.each(['celestial-archon', 'eclipse-devourer'] as const)('uses distinct authored art for all %s attacks', boss => {
    const skills = monsterGroups(boss)[0]!.skills
    const attacks = new Set(Object.values(CHAPTER_BOSS_PATTERNS[boss]).flat().map(attack => attack.id))
    expect(new Set(skills.map(skill => skill.id))).toEqual(attacks)
    for (const skill of skills) {
      expect(skill.icon).toContain(`/boss-dossier/${skill.id}@3x.webp`)
      expect(skill.animatedIcon).toContain(`/archive-motion/boss/${skill.id}@3x-animated.webp`)
    }
  })
  it.each([
    ['abyss-monarch', 6], ['celestial-archon', 3], ['eclipse-devourer', 3],
  ] as const)('plays at most one %s row and returns to stills with reduced motion', async (boss, rowCount) => {
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }))
    board = mount(Es2CardDetails, { attachTo: document.body,
      props: { entries: { boss: { title: 'Boss', description: 'Boss', groups: monsterGroups(boss) } } },
      slots: { default: ({ open }: { open: (key: string) => void }) => h('button', { onClick: () => open('boss') }, 'Open') },
    })
    await board.get('button').trigger('click')
    await nextTick()
    const dialog = document.querySelector('[role="dialog"]')!
    const rows = [...dialog.querySelectorAll<HTMLElement>('[data-monster-skill]')]
    const playing = () => [...dialog.querySelectorAll('[data-monster-skill] picture')]
    expect(rows).toHaveLength(rowCount)
    expect(rows[0]!.getAttribute('role')).toBe('button')
    expect(rows[0]!.tabIndex).toBe(0)
    expect(playing()).toHaveLength(0)
    // The layout owns a persistent square slot, not the changing image source.
    const slot = rows[0]!.querySelector('[data-skill-icon-slot]')
    const copy = rows[0]!.querySelector('.es2-active-summary__copy')
    const cooldown = rows[0]!.querySelector('.es2-active-summary__cooldown')
    expect(slot).not.toBeNull()
    const enter = (pointerType: string) => rows[0]!.dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType }))
    enter('touch')
    await nextTick()
    expect(playing()).toHaveLength(0)
    enter('mouse')
    await nextTick()
    expect(playing()).toHaveLength(1)
    expect(slot?.querySelector('picture')).not.toBeNull()
    expect(rows[0]!.querySelector('[data-skill-icon-slot]')).toBe(slot)
    expect(rows[0]!.querySelector('.es2-active-summary__copy')).toBe(copy)
    expect(rows[0]!.querySelector('.es2-active-summary__cooldown')).toBe(cooldown)
    rows[0]!.dispatchEvent(new Event('pointerleave'))
    await nextTick()
    expect(playing()).toHaveLength(0)
    expect(rows[0]!.querySelector('[data-skill-icon-slot]')).toBe(slot)
    expect(slot?.querySelector('img')?.getAttribute('src')).toBe(monsterGroups(boss)[0]!.skills[0]!.icon)
    rows[0]!.click()
    await nextTick()
    expect(playing()).toHaveLength(1)
    expect(rows[0]!.querySelector('picture')).not.toBeNull()
    expect(rows[0]!.getAttribute('aria-pressed')).toBe('true')
    rows[1]!.click()
    await nextTick()
    expect(playing()).toHaveLength(1)
    expect(rows[1]!.querySelector('picture')).not.toBeNull()
    await board.setProps({ still: true })
    expect(playing()).toHaveLength(0)
    expect(rows[1]!.hasAttribute('role')).toBe(false)
  })
})
