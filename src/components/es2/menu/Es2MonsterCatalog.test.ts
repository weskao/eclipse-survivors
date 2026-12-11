import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { emptyProfile } from '../../../meta/profile'
import { encyclopedia } from '../../../meta/compendium'
import { BASE_MONSTER_IDS, ES5_CHAPTER_BOSS_IDS, ES5_VARIANT_IDS, ES5_MONSTER_IDS, MONSTER_IDS } from '../../../game/monster-catalog'
import { ART_URLS } from '../../../game/art'
import { loadProductionFactionArt } from '../../../game/render/es2/production-factions'
import { ENEMY_RELEASE_ART } from '../../../game/render/enemy-motion'
import { ENEMY_DEFINITIONS, type FactionKind } from '../../../game/content/enemies/definitions'
import { WORLD_ART } from '../../../game/render/es2/production-world'
import Es2Archive from './Es2Archive.vue'
import { monsterGroups } from './monster-details'
import { measureMonsterPortrait } from './monster-portrait-fit'

const dossierStills = import.meta.glob('../../../assets/es2/production/skills/enemy-dossier/*@3x.webp', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>
const dossierStill = (stem: string): string | undefined =>
  dossierStills[`../../../assets/es2/production/skills/enemy-dossier/${stem}@3x.webp`]
describe('complete discovery-gated archive', () => {
  it('switches between monster and boss collections with separate discovery counts', async () => {
    const profile = emptyProfile()
    profile.discoveredMonsters = { slime: 7, boss: 3, 'eclipse-devourer': 2 }
    const wrapper = mount(Es2Archive, { attachTo: document.body, props: { view: 'monsters', hero: 'knight', profile } })
    try {
      const monsters = wrapper.get('[data-monster-category="enemies"]')
      const bosses = wrapper.get('[data-monster-category="bosses"]')
      const enemySection = wrapper.get('[data-monster-collection="enemies"]')
      const bossSection = wrapper.get('[data-monster-collection="bosses"]')
      const bossIds = ['boss', 'abyss-monarch', 'frost-sovereign', 'infernal-titan', 'eclipse-seraph', ...ES5_CHAPTER_BOSS_IDS]
      expect(bossSection.findAll('[data-monster-entry]').map(card => card.attributes('data-monster-entry')).sort()).toEqual(bossIds.sort())
      expect(enemySection.findAll('[data-monster-entry]')).toHaveLength(MONSTER_IDS.length - bossIds.length)
      expect(monsters.text()).toContain('1 / ' + (MONSTER_IDS.length - bossIds.length))
      expect(bosses.text()).toContain('2 / ' + bossIds.length)
      expect(enemySection.isVisible()).toBe(true)
      expect(bossSection.isVisible()).toBe(false)
      await bosses.trigger('click')
      expect(bosses.attributes('aria-pressed')).toBe('true')
      expect(monsters.attributes('aria-pressed')).toBe('false')
      expect(enemySection.isVisible()).toBe(false)
      expect(bossSection.isVisible()).toBe(true)
      expect(bossSection.get('[data-monster-entry="celestial-archon"]').classes()).toContain('es2-locked')
      await monsters.trigger('click')
      expect(enemySection.isVisible()).toBe(true)
      expect(bossSection.isVisible()).toBe(false)
    } finally { wrapper.unmount() }
  })

  it('registers every combat identity and hides undiscovered artwork and details', () => {
    const profile = emptyProfile()
    expect(encyclopedia(profile).monsters.map(x => x.id)).toEqual(MONSTER_IDS)
    const wrapper = mount(Es2Archive, { props: { view: 'monsters', hero: 'knight', profile } })
    expect(wrapper.findAll('[data-monster-entry]')).toHaveLength(MONSTER_IDS.length)
    expect(wrapper.findAll('[data-monster-portrait]')).toHaveLength(0)
    expect(wrapper.findAll('[data-es2-context-card]')).toHaveLength(0)
    wrapper.unmount()
  })
  it('renders only the discovered battle identity and crops the actual atlases', () => {
    const profile = emptyProfile()
    profile.discoveredMonsters = { warlock: 1, boss: 1, 'shadow-assassin': 2, 'frost-sovereign': 1 }
    const wrapper = mount(Es2Archive, { props: { view: 'monsters', hero: 'knight', profile } })
    expect(wrapper.findAll('[data-monster-portrait]')).toHaveLength(4)
    expect(wrapper.get('[data-monster-entry="warlock"] img').attributes('src')).toBe(ART_URLS.wizard)
    expect(wrapper.get('[data-monster-entry="boss"] img').attributes('src')).toBe(ART_URLS.boss)
    expect(wrapper.get('[data-monster-entry="shadow-assassin"] [data-monster-portrait]').attributes('style')).toContain('shadow-assassin-6-poses-3x2-master')
    expect(wrapper.get('[data-monster-entry="frost-sovereign"] [data-monster-portrait]').attributes('style')).toContain(WORLD_ART.bosses['frost-sovereign'])
    expect(wrapper.find('[data-monster-entry="abyss-monarch"] [data-monster-portrait]').exists()).toBe(false)
    expect(monsterGroups('boss')).toHaveLength(1)
    expect(monsterGroups('frost-sovereign')[0]?.id).toBe('frost-sovereign')
    for (const id of MONSTER_IDS) expect(monsterGroups(id)[0]?.skills.length).toBeGreaterThan(0)
    wrapper.unmount()
  })
  it('uses the shared loading state on all unlocked monster portraits', () => {
    const profile = emptyProfile()
    profile.discoveredMonsters = Object.fromEntries(BASE_MONSTER_IDS.map(id => [id, 1]))
    const wrapper = mount(Es2Archive, { props: { view: 'monsters', hero: 'knight', profile } })
    try {
      const portraits = wrapper.findAll('[data-monster-portrait]')
      expect(portraits).toHaveLength(BASE_MONSTER_IDS.length)
      expect(portraits.every(portrait => portrait.attributes('data-es2-image-state') === 'loading')).toBe(true)
      const slime = wrapper.get('[data-monster-entry="slime"] img')
      expect(slime.attributes('data-es2-image-state')).toBe('loading')
      slime.element.dispatchEvent(new Event('load'))
      expect(slime.attributes('data-es2-image-state')).toBe('loaded')
      const advanced = wrapper.get('[data-monster-entry="shadow-assassin"] [data-monster-portrait]')
      expect(advanced.attributes('data-es2-image-state')).toBe('loading')
    } finally { wrapper.unmount() }
  })
  it('uses the same centered portrait slot for achievements', () => {
    const wrapper = mount(Es2Archive, { props: { view: 'achievements', hero: 'knight', profile: emptyProfile() } })
    expect(wrapper.findAll('.es2-archive-art [data-es2-achievement-badge]')).toHaveLength(6)
    wrapper.unmount()
  })
})

it('fits the first atlas cell and the composed boss pose by the same visible bounds', () => {
  const image = new Image()
  Object.defineProperties(image, { naturalWidth: { value: 60 }, naturalHeight: { value: 10 } })
  const pose = document.createElement('canvas')
  pose.width = pose.height = 10
  const data = new Uint8ClampedArray(10 * 10 * 4)
  for (let y = 1; y < 5; y++) for (let x = 4; x < 6; x++) data[(y * 10 + x) * 4 + 3] = 255
  const drawImage = vi.fn()
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    (() => ({ drawImage, getImageData: () => ({ data }) })) as unknown as HTMLCanvasElement['getContext'],
  )
  try {
    const fit = measureMonsterPortrait(image, 6, 1)!
    expect(drawImage).toHaveBeenCalledWith(image, 0, 0, 10, 10, 0, 0, 10, 10)
    expect(fit).toEqual(measureMonsterPortrait(pose))
    expect(fit['--monster-portrait-width']).toBe(String(10 / 6))
    expect(fit['--monster-portrait-height']).toBe(fit['--monster-portrait-width'])
    expect(fit['--monster-portrait-x']).toBe('-50%')
    expect(fit['--monster-portrait-y']).toBe('-30%')
    expect(fit['--monster-portrait-inset']).toBe('0% 30% 40% 30%')
    data.fill(0)
    expect(measureMonsterPortrait(pose)).toBeUndefined()
  } finally { context.mockRestore() }
})

it('uses the same preferred battle artwork and correct first-cell geometry for every discovered faction', async () => {
  const makeImage = () => ({ src: '' }) as HTMLImageElement
  const runtimeArt = loadProductionFactionArt(makeImage)
  const profile = emptyProfile()
  const wrapper = mount(Es2Archive, { props: { view: 'monsters', hero: 'knight', profile } })
  try {
    const discovered = { ...profile, discoveredMonsters: Object.fromEntries(BASE_MONSTER_IDS.map(id => [id, 1])) }
    await wrapper.setProps({ profile: discovered })
    expect(wrapper.findAll('[data-monster-portrait]')).toHaveLength(BASE_MONSTER_IDS.length)
    expect(wrapper.findAll('[data-es2-context-card]')).toHaveLength(BASE_MONSTER_IDS.length)
    for (const kind of Object.keys(ENEMY_DEFINITIONS) as FactionKind[]) {
      const portrait = wrapper.get('[data-monster-entry="' + kind + '"] [data-monster-portrait]').element as HTMLElement
      const pair = runtimeArt[kind]
      expect(portrait.style.backgroundImage).toContain((pair.highResBody ?? pair.body).src)
      expect(portrait.style.backgroundSize).toBe(pair.highResBody ? '300% 200%' : '600% 100%')
      expect(portrait.style.backgroundPosition).toBe('left top')
      expect(monsterGroups(kind)[0]?.skills[0]?.icon).toBe(dossierStill(kind) ?? WORLD_ART.enemies[kind].telegraph)
    }
    await wrapper.setProps({ profile: { ...discovered, discoveredMonsters: { slime: 3 } } })
    expect(wrapper.findAll('[data-monster-portrait]')).toHaveLength(1)
    expect(wrapper.findAll('[data-es2-context-card]')).toHaveLength(1)
    expect(wrapper.get('[data-monster-entry="slime"]').text()).toContain('3')
  } finally { wrapper.unmount() }
})
it('uses matching enemy art and dedicated legacy boss dossier icons', () => {
  for (const [id, attack] of [['slime','pounce'], ['bat','dive'], ['goblin','jab'], ['golem','slam'], ['warlock','bolt']] as const)
    expect(monsterGroups(id)[0]?.skills[0]?.icon).toBe(dossierStill(attack) ?? ENEMY_RELEASE_ART[attack])
  for (const attack of ['bolt', 'slam', 'summon'] as const)
    expect(monsterGroups('boss')[0]?.skills.find(skill => skill.id === attack)?.icon).toContain(`/boss-dossier/legacy-${attack}@3x.webp`)
})

it('lists every evolved enemy and both chapter bosses; discovery exposes the exact dossier', async () => {
  const profile = emptyProfile()
  const wrapper = mount(Es2Archive, { props: { view: 'monsters', hero: 'knight', profile } })
  try {
    for (const id of [...ES5_VARIANT_IDS, ...ES5_CHAPTER_BOSS_IDS]) {
      const entry = wrapper.get('[data-monster-entry="' + id + '"]')
      expect(entry.classes()).toContain('es2-locked')
      expect(entry.find('[data-monster-portrait]').exists()).toBe(false)
    }
    profile.discoveredMonsters = Object.fromEntries([...ES5_VARIANT_IDS, ...ES5_CHAPTER_BOSS_IDS].map(id => [id, 1]))
    await wrapper.setProps({ profile: { ...profile } })
    await flushPromises()
    for (const id of [...ES5_VARIANT_IDS, ...ES5_CHAPTER_BOSS_IDS]) {
      const entry = wrapper.get('[data-monster-entry="' + id + '"]')
      expect(entry.classes()).not.toContain('es2-locked')
      expect(entry.attributes('data-es2-context-card')).toBe('monster:' + id)
      expect(monsterGroups(id)[0]?.stats.find(stat => stat.label === 'HP')?.value).toBeGreaterThan(0)
    }
    expect(monsterGroups('celestial-archon')[0]?.skills.map(skill => skill.id)).toEqual(['light-verdict','dark-verdict','broken-seal'])
    expect(monsterGroups('eclipse-devourer')[0]?.skills.map(skill => skill.id)).toEqual(['corruption','devour','eclipse-ring'])
  } finally { wrapper.unmount() }
})

it('opens unlocked ES5 dossiers only in the Monster Encyclopedia without manufacturing kills', async () => {
  vi.stubEnv('DEV', true)
  vi.stubEnv('VITE_ES2_UNLOCKED', '1')
  vi.stubEnv('VITE_ES5_ARCHIVE_PREVIEW', '1')
  const profile = emptyProfile()
  profile.discoveredMonsters['frost-weaver'] = 3
  const wrapper = mount(Es2Archive, { attachTo: document.body, props: { view: 'relics', hero: 'knight', profile, still: true } })
  try {
    expect(wrapper.findAll('[data-monster-entry]')).toHaveLength(0)
    expect(wrapper.findAll('[data-relic-entry]').length).toBeGreaterThan(0)
    await wrapper.setProps({ view: 'monsters' })
    expect(wrapper.findAll('[data-relic-entry]')).toHaveLength(0)
    for (const id of ES5_MONSTER_IDS) {
      const card = wrapper.get('[data-monster-entry="' + id + '"]')
      expect(card.classes()).not.toContain('es2-locked')
      expect(card.attributes('data-es2-context-card')).toBe('monster:' + id)
      const label = card.get('small').text()
      if (id === 'frost-weaver') expect(label).toMatch(/3$/)
      else expect(label).toMatch(/未計擊倒|No defeat recorded/)
      await card.get('[data-es2-card-info]').trigger('click')
      const dossier = document.querySelector('[role="dialog"] [data-monster-group="' + id + '"]')!
      expect(dossier?.querySelectorAll('[data-monster-skill]').length).toBe(monsterGroups(id)[0]?.skills.length)
      expect(dossier?.textContent).toContain(String(monsterGroups(id)[0]?.stats[0]?.value))
    }
    expect(profile.discoveredMonsters).toEqual({ 'frost-weaver': 3 })
    expect(wrapper.get('[data-es2-archive-count]').text()).toMatch(/^1\s*\//)
    await wrapper.setProps({ view: 'relics' })
    expect(wrapper.findAll('[data-monster-entry]')).toHaveLength(0)
    expect(document.querySelector('[role="dialog"] [data-monster-group]')).toBeNull()
  } finally {
    wrapper.unmount()
    vi.unstubAllEnvs()
  }
})

it.each([
  ['ordinary ES5 development', true, '1', '0'],
  ['non-unlocked development', true, '0', '1'],
  ['production with the DEV flags accidentally set', false, '1', '1'],
] as const)('keeps ES5 dossiers discovery-gated in %s', async (_mode, dev, unlocked, preview) => {
  vi.stubEnv('DEV', dev)
  vi.stubEnv('VITE_ES2_UNLOCKED', unlocked)
  vi.stubEnv('VITE_ES5_ARCHIVE_PREVIEW', preview)
  const wrapper = mount(Es2Archive, { props: { view: 'relics', hero: 'knight', profile: emptyProfile() } })
  try {
    expect(wrapper.findAll('[data-monster-entry]')).toHaveLength(0)
    await wrapper.setProps({ view: 'monsters' })
    if (dev) expect(wrapper.get('[data-monster-entry="celestial-archon"]').classes()).toContain('es2-locked')
    else expect(wrapper.find('[data-monster-entry="celestial-archon"]').exists()).toBe(false)
  } finally {
    wrapper.unmount()
    vi.unstubAllEnvs()
  }
})
