import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { BALANCE } from '../../../game/config'
import { BOSS_DEFINITIONS } from '../../../game/content/bosses/definitions'
import Es2CardDetails from './Es2CardDetails.vue'
import { monsterGroups } from './monster-details'
import { BASE_MONSTER_IDS, ES5_CHAPTER_BOSS_IDS, type MonsterId } from '../../../game/monster-catalog'
import { currentLocale, setLocale } from '../../../i18n'

let wrapper: VueWrapper | undefined
afterEach(() => { wrapper?.unmount(); wrapper = undefined; vi.unstubAllGlobals(); document.body.innerHTML = '' })

function setup(hover: boolean, id: MonsterId) {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: hover }))
  wrapper = mount(Es2CardDetails, {
    attachTo: document.body,
    props: { entries: { [id]: { title: id, description: 'Description', groups: monsterGroups(id) } } },
    slots: { default: ({ open }: { open: (key: string) => void }) => h('article', { 'data-es2-context-card': id, tabindex: 0 },
      [h('button', { onClick: () => open(id) }, 'Info')]) },
  })
  return wrapper
}
describe('shared monster dossiers', () => {
  it('shows actual stats and the same skill rows on mouse hover and info-button dialog', async () => {
    const board = setup(true, 'slime')
    await board.get('article').trigger('pointerover', { pointerType: 'mouse' })
    const tooltip = document.querySelector('[role="tooltip"]')!
    expect(tooltip.querySelector('[data-monster-stat="ATK"]')?.textContent).toContain(String(BALANCE.enemies.baseDamage))
    expect(tooltip.querySelector('[data-monster-stat="CDMG"]')?.textContent).toContain(String(BALANCE.enemies.contactDamage.slime))
    expect(tooltip.querySelector('[data-monster-skill="pounce"] .es2-active-summary__icon')).not.toBeNull()
    const content = tooltip.querySelector('[data-monster-group="slime"]')?.textContent
    await board.get('button').trigger('click')
    await nextTick()
    expect(document.querySelector('[role="tooltip"]')).toBeNull()
    const dialog = document.querySelector('[role="dialog"]')!
    expect(dialog.querySelector('[data-monster-group="slime"]')?.textContent).toBe(content)
  })

  it('reuses the canonical portrait and its Shimmer in the enemy dialog only', async () => {
    const board = setup(true, 'slime')
    await board.setProps({ entries: { slime: { title: 'Slime', description: 'Description', groups: monsterGroups('slime'), portrait: 'slime' } } })
    await board.get('article').trigger('pointerover', { pointerType: 'mouse' })
    expect(document.querySelector('[role="tooltip"] [data-monster-dossier-portrait]')).toBeNull()
    await board.get('button').trigger('click')
    await nextTick()
    const portrait = document.querySelector('[role="dialog"] [data-monster-dossier-portrait] [data-monster-portrait]')
    expect(portrait?.getAttribute('src')).toContain('slime.webp')
    expect(portrait?.getAttribute('data-es2-image-state')).toBe('loading')
  })

  it('reuses shared picture, responsive motion source and bounded decode fallback for animated enemy skills', async () => {
    const board = setup(false, 'slime')
    const groups = monsterGroups('slime')
    const skill = groups[0]!.skills[0]!
    skill.icon = '/enemy-test-static.webp'
    skill.animatedIcon = '/enemy-test-animated.webp'
    await board.setProps({ entries: { slime: { title: 'Slime', description: 'Description', groups } } })
    await board.get('button').trigger('click')
    await nextTick()
    const image = () => document.querySelector<HTMLImageElement>('[role="dialog"] [data-monster-skill] img')!
    const reducedSource = document.querySelector('[role="dialog"] [data-monster-skill] source')
    expect(reducedSource?.getAttribute('media')).toBe('(prefers-reduced-motion: reduce)')
    expect(reducedSource?.getAttribute('srcset')).toBe(skill.icon)
    expect(image().getAttribute('src')).toBe(skill.animatedIcon)
    expect(image().dataset.es2ImageState).toBe('loading')
    image().dispatchEvent(new Event('error'))
    expect(image().getAttribute('src')).toBe(skill.icon)
    image().dispatchEvent(new Event('error'))
    expect(image().style.display).not.toBe('none')
    expect(image().dataset.es2ImageState).toBe('error')
    await board.setProps({ still: true })
    expect(document.querySelector('[role="dialog"] [data-monster-skill] picture')).toBeNull()
    expect(image().getAttribute('src')).toBe(skill.icon)
    image().dispatchEvent(new Event('load'))
    expect(image().dataset.es2ImageState).toBe('loaded')
  })

  it.each(Object.values(BOSS_DEFINITIONS))('opens the discovered boss $id on touch', async boss => {
    const board = setup(false, boss.id)
    await board.get('article').trigger('pointerover', { pointerType: 'touch' })
    expect(document.querySelector('[role="tooltip"]')).toBeNull()
    await board.get('button').trigger('click')
    await nextTick()
    const dialog = document.querySelector('[role="dialog"]')!
    expect(dialog.querySelectorAll('[data-monster-group]')).toHaveLength(1)
    {
      const section = dialog.querySelector('[data-monster-group="' + boss.id + '"]')!
      expect(section.querySelector('[data-monster-stat="HP"]')?.textContent).toContain(String(boss.health))
      for (const attack of new Set(boss.phases.flat())) {
        expect(section.querySelector('[data-monster-skill="' + attack + '"] img')).not.toBeNull()
      }
    }
  })

  it('assigns a distinct authored icon to every expanded boss attack', () => {
    const skills = Object.values(BOSS_DEFINITIONS).flatMap(boss => monsterGroups(boss.id)).flatMap(group => group.skills)
    expect(skills).toHaveLength(new Set(skills.map(skill => skill.id)).size)
    expect(new Set(skills.map(skill => skill.icon)).size).toBe(skills.length)
    expect(skills.every(skill => !!skill.icon && !skill.icon.includes('/skill-icons/'))).toBe(true)
  })
})

it.each(BASE_MONSTER_IDS)('exposes the exact configured contact damage for %s', id => {
  expect(monsterGroups(id)[0]?.stats.find(value=>value.label==='CDMG')?.value).toBe(BALANCE.enemies.contactDamage[id])
})

it.each(ES5_CHAPTER_BOSS_IDS)('shows %s contact damage on hover and in the dossier dialog', async id => {
  const board = setup(true, id)
  const value = BALANCE.enemies.contactDamage[id]
  expect(monsterGroups(id)[0]?.stats.find(stat => stat.label === 'CDMG')?.value).toBe(value)
  await board.get('article').trigger('pointerover', { pointerType: 'mouse' })
  expect(document.querySelector('[role="tooltip"] [data-monster-stat="CDMG"] strong')?.textContent).toBe(String(value))
  await board.get('button').trigger('click')
  expect(document.querySelector('[role="dialog"] [data-monster-stat="CDMG"] strong')?.textContent).toBe(String(value))
})

it.each([['zh-TW','接觸傷害'],['en','Contact damage']] as const)('renders a localized contact label on the %s touch dossier', async (locale,label) => {
  const previous=currentLocale.value
  try {
    setLocale(locale)
    const board=setup(false,'infernal-titan')
    await board.get('button').trigger('click')
    await nextTick()
    const field=document.querySelector('[role="dialog"] [data-monster-stat="CDMG"]')
    expect(field?.textContent).toContain(label)
    expect(field?.textContent).toContain(String(BALANCE.enemies.contactDamage['infernal-titan']))
  } finally { setLocale(previous) }
})
