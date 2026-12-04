import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { emptyProfile } from '../../../meta/profile'
import { createMetaState } from '../../../game/content/meta/state'
import { cosmeticAura } from '../../../meta/cosmetics'
import { HERO_DEFINITIONS } from '../../../game/content/heroes'
import type { RunStats } from '../../../meta/types'
import { UP } from '../../../game/constants'
import { BALANCE } from '../../../game/config'
import { BOSS_DEFINITIONS, BOSS_ATTACKS } from '../../../game/content/bosses/definitions'
import Es2MenuSystem from './Es2MenuSystem.vue'
import { monsterGroups } from './monster-details'
import { DEFAULT_ACCESSIBILITY_PREFERENCES } from '../../../game/content/accessibility/preferences'
import { WORLD_ART } from '../../../game/render/es2/production-world'
import { RELICS } from '../../../game/content/relics/catalog'
import { relicArtUrl } from '../../../game/relic-art'
import { t } from '../../../i18n'

const base = {
  screen: 'menu' as const, choice: 'knight' as const, runMode: 'quick' as const,
  version: '1.1.0', profile: emptyProfile(), upgrades: UP.slice(0, 3),
  upgradeEffect: 'still' as const, cameraShake: false, settingsOpen: false,
}
const wrappers: VueWrapper[] = []
const find = (selector: string) => document.querySelector<HTMLElement>(selector)!
const click = (selector: string) => find(selector).click()
const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key, code: /^[1-9]$/.test(key) ? `Digit${key}` : key, bubbles: true, cancelable: true }))
function mounted(props: Record<string, unknown> = {}) {
  const wrapper = mount(Es2MenuSystem, { attachTo: document.body, props: { ...base, ...props } })
  wrappers.push(wrapper)
  return wrapper
}
afterEach(() => { for (const wrapper of wrappers.splice(0)) wrapper.unmount(); document.body.innerHTML = '' })

describe('ES2 main menu integration adapter', () => {
  it('lists all six hero actives in the skill archive using the shared full summary', async () => {
    mounted()
    document.querySelectorAll<HTMLButtonElement>('.es2-hall-links button')[3]!.click()
    await nextTick()
    const catalog = find('[data-hero-active-catalog]')
    expect(catalog).toBeTruthy()
    const skills = [...catalog.querySelectorAll('[data-hero-active-summary="full"]')]
    expect(skills.map(el => el.getAttribute('data-active-hero'))).toEqual(['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'])
    expect(skills.every(el => el.querySelector('[data-active-skill-name]') && el.querySelector('[data-active-skill-cooldown]'))).toBe(true)
  })

  it('re-enters archive pages on navigation without delaying or remounting the same page', async () => {
    mounted()
    const links = document.querySelectorAll<HTMLButtonElement>('.es2-hall-links button')
    links[0]!.click()
    await nextTick()
    const progression = find('[data-es2-archive-page]')
    expect(progression.getAttribute('data-es2-archive-page')).toBe('progression')
    links[1]!.click()
    await nextTick()
    const relics = find('[data-es2-archive-page]')
    expect(relics.getAttribute('data-es2-archive-page')).toBe('relics')
    expect(relics).not.toBe(progression)
    expect(progression.isConnected).toBe(false)
    links[1]!.click()
    await nextTick()
    expect(find('[data-es2-archive-page]')).toBe(relics)
    click('[data-es2-return-lobby]')
    await nextTick()
    expect(document.querySelector('[data-es2-archive-page]')).toBeNull()
    expect(find('[data-es2-lobby-content]').hasAttribute('hidden')).toBe(false)
  })

  it('keeps legacy hero, mode and start action names with original artwork', async () => {
    const wrapper = mounted()
    click('[data-hero="ranger"]')
    click('[data-es2-expedition-navigation]')
    await nextTick()
    click('[data-mode="challenge"]')
    click('.es2-start')
    expect(wrapper.emitted('select')).toEqual([['ranger']])
    expect(wrapper.emitted('mode')).toEqual([['challenge']])
    expect(wrapper.emitted('start')).toHaveLength(1)
    expect(find('[data-hero="knight"] img').getAttribute('src')).toBeTruthy()
  })

  it('uses a single progression heading and authoritative hall wallet without redundant inner chrome', async () => {
    const profile = emptyProfile()
    profile.embers = 184
    const state = createMetaState()
    state.embers = 184
    mounted({ profile, metaState: state, metaStatus: 'ready' })
    click('.es2-hall-links button')
    await nextTick()
    const archive = find('[data-es2-archive-page]')
    expect(archive.querySelectorAll('h2')).toHaveLength(1)
    expect(archive.querySelector('.es2-progression-wallet')).toBeNull()
    expect(document.querySelectorAll('[data-es2-ember-wallet]')).toHaveLength(1)
    expect(find('[data-es2-ember-value]').textContent).toBe('184')
    expect(archive.querySelector('[data-research="power"]')).not.toBeNull()
  })

  it('previews the actual equipped cosmetic palette and forwards unlocked selection without mutating the profile', async () => {
    const profile = emptyProfile()
    profile.unlockedCosmetics.push('knight-gilded')
    const wrapper = mounted({ profile })
    click('.es2-hall-links button')
    await nextTick()
    const skin = find('[data-es2-cosmetic-option="knight-gilded"]')
    expect(skin.querySelector('img')?.getAttribute('src')).toBeTruthy()
    expect(skin.style.getPropertyValue('--es2-skin-ring')).toBe(cosmeticAura('knight-gilded')[1])
    skin.click()
    expect(wrapper.emitted('cosmetic')).toEqual([['knight', 'knight-gilded']])
    expect(profile.equippedCosmetics.knight).toBe('knight-default')
    await wrapper.setProps({ profile: { ...profile, equippedCosmetics: { ...profile.equippedCosmetics, knight: 'knight-gilded' } } })
    expect(skin.getAttribute('aria-pressed')).toBe('true')
    expect(find('[data-hero="knight"]').getAttribute('data-es2-cosmetic')).toBe('knight-gilded')
    expect(find('[data-hero="knight"]').style.getPropertyValue('--es2-skin-ring')).toBe(cosmeticAura('knight-gilded')[1])
    expect(cosmeticAura('knight-default')).not.toEqual(cosmeticAura('knight-gilded'))
  })

  it('passes the actual selected specialization into its cosmetic cards', async () => {
    const profile = emptyProfile()
    const wrapper = mounted({ profile, choice: 'knight', heroId: 'shadowblade' })
    click('.es2-hall-links button')
    await nextTick()
    expect(find('[data-es2-cosmetic-option="knight-gilded"] img').getAttribute('src')).toBe(HERO_DEFINITIONS.shadowblade.portraitSrc)
    await wrapper.setProps({ choice: 'wizard', heroId: 'spirit-summoner' })
    expect(find('[data-es2-cosmetic-option="wizard-astral"] img').getAttribute('src')).toBe(HERO_DEFINITIONS['spirit-summoner'].portraitSrc)
    await wrapper.setProps({ choice: 'knight', heroId: 'crimson-paladin' })
    expect(find('[data-es2-cosmetic-option="knight-default"] img').getAttribute('src')).toBe(HERO_DEFINITIONS['crimson-paladin'].portraitSrc)
  })

  it('opens progression, spends nothing without funds, and confirms reset safely', async () => {
    const wrapper = mounted()
    click('.es2-hall-links button')
    await nextTick()
    expect(find('[data-es2-archive-page]')?.textContent).toContain('永久強化')
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    const buy = find('[data-hall-purchase="power"]') as HTMLButtonElement
    expect(buy.disabled).toBe(true)
    click('.es2-danger')
    await nextTick()
    expect(find('.es2-dialog')?.textContent).toContain('重置所有遠征紀錄')
    click('.es2-dialog-actions .es2-secondary')
    await nextTick()
    expect(wrapper.emitted('reset')).toBeUndefined()
    click('.es2-danger')
    await nextTick()
    click('.es2-danger-filled')
    expect(wrapper.emitted('reset')).toHaveLength(1)
  })

  it('shows both victory and defeat results with correct actions', async () => {
    const completed: RunStats = {
      id: 'r1', mode: 'quick', hero: 'knight', victory: true,
      seconds: 154, kills: 92, level: 14, damageDealt: 1200, damageTaken: 90,
      remainingHp: 20, bossDefeated: true, enemies: {}, abilities: [],
    }
    const wrapper = mounted({ screen: 'result', ending: '勝利', summary: '黎明再臨', runResult: completed })
    await nextTick()
    expect(find('.es2-dialog').classList.contains('es2-tone-victory')).toBe(true)
    expect(find('.es2-result')?.textContent).toContain('02:34')
    click('.es2-dialog-actions .es2-primary')
    expect(wrapper.emitted('again')).toHaveLength(1)
    expect(wrapper.props('runResult')).toBeDefined()
    await wrapper.setProps({ runResult: { ...completed, victory: false }, ending: '落敗' })
    expect(find('.es2-dialog').classList.contains('es2-tone-defeat')).toBe(true)
    click('.es2-dialog-actions .es2-secondary')
    expect(wrapper.emitted('home')).toHaveLength(1)
  })

  it('renders ordinary, weapon and hero upgrades with the same before/after emphasis', async () => {
    mounted({ screen: 'level', upgrades: [
      { ...UP[0]!, level: 1 },
      { id: 'weapons:shadow-daggers', title: 'Shadow Daggers', desc: '', icon: '✦', rarity: 'common', level: 1, maxLevel: 5 },
      { id: 'heroes:shadow-precision', title: 'Shadow Precision', desc: '', icon: '✦', rarity: 'rare', level: 0, maxLevel: 3 },
    ] })
    await nextTick()
    for (const [id, expected] of [
      ['damage', '163.84%'], ['weapons:shadow-daggers', '65%'], ['heroes:shadow-precision', '188%'],
    ]) {
      const card = find('[data-choice="' + id + '"]')
      const values = card.querySelector('.es2-mastery-values')
      expect(values?.textContent).toContain('→')
      expect(values?.querySelector('strong')?.textContent).toBe(expected)
    }
  })

  it('aligns distinct old and new values and omits inactive placeholders on first unlock', async () => {
    mounted({ screen: 'level', upgrades: [
      { id: 'weapons:bone-spears', title: 'Bone Spears', desc: '', icon: '✦', rarity: 'common', level: 0, maxLevel: 5 },
      { ...UP[0]!, level: 1 },
    ] })
    await nextTick()
    const fresh = find('[data-choice="weapons:bone-spears"] .es2-mastery-stat')
    expect(fresh.querySelector('.es2-mastery-label')?.textContent?.trim()).toBeTruthy()
    expect(fresh.querySelector('.es2-mastery-before')).toBeNull()
    expect(fresh.querySelector('.es2-mastery-arrow')).toBeNull()
    expect(fresh.querySelector('.es2-mastery-after')?.textContent).toBe('76%')
    const projectile = find('[data-choice="weapons:bone-spears"] .es2-mastery-stat:nth-child(2)')
    expect(projectile.querySelector('.es2-mastery-before')?.textContent).toBe('0')
    expect(projectile.querySelector('.es2-mastery-arrow')?.textContent).toBe('→')
    expect(projectile.querySelector('.es2-mastery-after')?.textContent).toBe('3')
    const learned = find('[data-choice="damage"] .es2-mastery-stat')
    expect(learned.querySelector('.es2-mastery-before')?.textContent).toBe('128%')
    expect(learned.querySelector('.es2-mastery-arrow')?.textContent).toBe('→')
    expect(learned.querySelector('.es2-mastery-after')?.textContent).toBe('163.84%')
  })

  it('forwards both legacy level-up and independently supplied treasure choices', async () => {
    const wrapper = mounted({ screen: 'level' })
    await nextTick()
    press('1')
    expect(wrapper.emitted('choose')).toEqual([[UP[0]!.id]])
    await wrapper.setProps({ screen: 'hidden', specialChoice: { kind: 'treasure', items: [{ id: 'relic:moon', title: '月之聖物' }] } })
    await nextTick()
    click('[data-choice="relic:moon"]')
    expect(wrapper.emitted('specialChoose')).toEqual([['relic:moon']])
  })

  it('illustrates every special evolution choice with its own animated/still 3x artwork', async () => {
    const item = { id: 'evolution2:solar-tempest', title: 'Solar Tempest', rarity: 'legendary' as const }
    const wrapper = mounted({ screen: 'hidden', upgradeEffect: 'soft',
      specialChoice: { kind: 'evolution', items: [item] } })
    await nextTick()
    const image = find('[data-choice="evolution2:solar-tempest"] .es2-card-art img') as HTMLImageElement
    expect(image.getAttribute('src')).toContain('solar-tempest@3x-animated.webp')
    expect(image.closest('picture')?.querySelector('source')?.getAttribute('srcset')).toContain('solar-tempest@3x.webp')
    await wrapper.setProps({ upgradeEffect: 'still' })
    const stillImage = find('[data-choice="evolution2:solar-tempest"] .es2-card-art img') as HTMLImageElement
    expect(stillImage.getAttribute('src')).toContain('solar-tempest@3x.webp')
  })

  it('uses animated skill art normally and still art for accessibility preferences', async () => {
    const wrapper = mounted({ screen: 'level', upgradeEffect: 'soft', upgrades: [UP.find(u => u.id === 'speed')!],
      accessibilityPreferences: { ...DEFAULT_ACCESSIBILITY_PREFERENCES } })
    const image = () => find('[data-choice="speed"] .es2-card-art img').getAttribute('src')
    expect(image()).toContain('speed@3x-animated.webp')
    await wrapper.setProps({ accessibilityPreferences: { ...DEFAULT_ACCESSIBILITY_PREFERENCES, reducedFlashing: true } })
    expect(image()).toContain('speed@3x.webp')
    await wrapper.setProps({ accessibilityPreferences: { ...DEFAULT_ACCESSIBILITY_PREFERENCES, reducedMotion: 'on' } })
    expect(image()).toContain('speed@3x.webp')
  })

  it('uses the same three-choice layout for treasure and upgrades with no extra chest header art', async () => {
    const wrapper = mounted({ screen: 'level' })
    await nextTick()
    const upgradeDialog = find('.es2-dialog-choice')
    const upgradeClasses = [...upgradeDialog.querySelectorAll('.es2-choice')].map(card => card.classList.contains('es2-skill-card'))
    expect(upgradeClasses).toEqual([true, true, true])

    await wrapper.setProps({ specialChoice: { kind: 'treasure', items: [
      { id: 'relics:frost-rune', title: 'Frost Rune', rarity: 'common' },
      { id: 'relics:guardian-sigil', title: 'Guardian Sigil', rarity: 'rare' },
      { id: 'relics:fragile-crown', title: 'Fragile Crown', rarity: 'legendary' },
    ] } })
    await nextTick()
    const rewardDialog = find('.es2-dialog-choice')
    expect(rewardDialog.classList.contains('es2-dialog-wide')).toBe(true)
    expect(rewardDialog.querySelector('.es2-dialog-header img')).toBeNull()
    expect(rewardDialog.querySelectorAll('.es2-selection-scene > :not(.es2-choice-grid)')).toHaveLength(0)
    expect(rewardDialog.querySelector('.es2-dialog-actions [data-es3-skip-reveal]')).not.toBeNull()
    expect([...rewardDialog.querySelectorAll('.es2-choice')].map(card => card.classList.contains('es2-skill-card'))).toEqual(upgradeClasses)
    expect(rewardDialog.querySelectorAll('.es2-card-art img')).toHaveLength(3)
    click('[data-choice="relics:guardian-sigil"]')
    expect(wrapper.emitted('specialChoose')).toEqual([['relics:guardian-sigil']])
  })

  it('uses the uploaded independent Epic artwork in the live three-choice reward dialog', async () => {
    mounted({ screen: 'hidden', specialChoice: { kind: 'treasure', items: [
      { id: 'relic:qa-epic', title: 'Epic reward', rarity: 'epic' },
      { id: 'relic:qa-rare', title: 'Rare reward', rarity: 'rare' },
    ] } })
    await nextTick()
    const epic = find('[data-choice="relic:qa-epic"] .es2-card-art img').getAttribute('src')
    const rare = find('[data-choice="relic:qa-rare"] .es2-card-art img').getAttribute('src')
    expect(epic).toContain('treasure-epic@3x.webp')
    expect(rare).toBe(WORLD_ART.ui['treasure-rare'])
    expect(epic).not.toBe(rare)
  })

  it('resolves each known relic through the shared art owner, including cursed relics', async () => {
    mounted({ screen: 'hidden', specialChoice: { kind: 'treasure', items: [
      { id: 'relics:ashen-heart', title: 'Ashen Heart', rarity: 'epic' },
      { id: 'relics:fragile-crown', title: 'Fragile Crown', rarity: 'legendary' },
      { id: 'relics:frost-rune', title: 'Frost Rune', rarity: 'common' },
    ] } })
    await nextTick()
    for (const id of ['relics:ashen-heart', 'relics:fragile-crown']) {
      expect(find('[data-choice="' + id + '"] .es2-card-art img').getAttribute('src')).toBe(relicArtUrl(id))
    }
    expect(find('[data-choice="relics:frost-rune"] .es2-card-art img').getAttribute('src')).toBe(relicArtUrl('relics:frost-rune'))
  })

  it('keeps the settings hit target stable when the audio unlock button disappears', async () => {
    const wrapper = mounted({ audioUnlocked: false, musicOn: true })
    const settings = find('[data-es2-settings]')
    expect(find('[data-es2-audio-unlock]')).not.toBeNull()
    await wrapper.setProps({ audioUnlocked: true })
    await nextTick()
    expect(document.querySelector('[data-es2-audio-unlock]')).toBeNull()
    expect(find('[data-es2-settings]')).toBe(settings)
    settings.click()
    expect(wrapper.emitted('settings')).toHaveLength(1)
  })

  it('forwards menu settings action to the host', async () => {
    const wrapper = mounted()
    click('[data-es2-settings]')
    await nextTick()
    expect(wrapper.emitted('settings')).toHaveLength(1)
  })

  it('keeps settings controlled and emits immediate volume, animation and shake changes', async () => {
    const wrapper = mounted({ settingsOpen: true, musicVolume: 70, sfxVolume: 50 })
    await nextTick()
    expect(find('.es2-dialog')?.textContent).toContain('遊戲設定')
    const sliders = document.querySelectorAll<HTMLInputElement>('.es2-slider-row input[type="range"]')
    sliders[0]!.value = '32'
    sliders[0]!.dispatchEvent(new Event('input', { bubbles: true }))
    expect(wrapper.emitted('musicVolume')).toEqual([[32]])
    click('.es2-toggle-set button:last-child')
    expect(wrapper.emitted('upgradeEffect')).toEqual([['still']])
    const audioButtons = document.querySelectorAll<HTMLButtonElement>('.es2-slider-row > button')
    expect(audioButtons).toHaveLength(2)
    expect(document.querySelectorAll('.es2-slider-row [role="switch"]')).toHaveLength(0)
    expect(audioButtons[0]?.textContent).toBe('♫')
    expect(audioButtons[1]?.textContent).toBe('♬')
    expect(audioButtons[0]?.getAttribute('aria-pressed')).toBe('false')
    expect(audioButtons[1]?.getAttribute('aria-pressed')).toBe('false')
    expect(find('.es2-slider-row label').textContent?.trim()).toBe('音樂 70%')
    expect(document.querySelectorAll('.es2-slider-row label')[1]?.textContent?.trim()).toBe('音效 50%')
    expect(find('.es2-setting-option > [role="switch"]').getAttribute('aria-checked')).toBe('false')
    audioButtons[0]!.click()
    audioButtons[1]!.click()
    await wrapper.setProps({ musicOn: false, sfxOn: false })
    expect(audioButtons[0]?.querySelector('svg[data-audio-icon="music-muted"] path[data-mute-mark]')).not.toBeNull()
    expect(audioButtons[1]?.querySelector('svg[data-audio-icon="sfx-muted"] path[data-mute-mark]')).not.toBeNull()
    expect(audioButtons[0]?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(audioButtons[1]?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(audioButtons[0]?.textContent).toBe('')
    expect(audioButtons[1]?.textContent).toBe('')
    expect(audioButtons[0]?.getAttribute('aria-pressed')).toBe('true')
    expect(audioButtons[1]?.getAttribute('aria-pressed')).toBe('true')
    expect(wrapper.emitted('toggleMusic')).toHaveLength(1)
    expect(wrapper.emitted('toggleSfx')).toHaveLength(1)
    await wrapper.setProps({ musicOn: true })
    expect(audioButtons[0]?.textContent).toBe('♫')
    expect(audioButtons[0]?.querySelector('svg')).toBeNull()
    expect(audioButtons[1]?.querySelector('[data-audio-icon="sfx-muted"]')).not.toBeNull()
    click('.es2-setting-option > [role="switch"]')
    expect(wrapper.emitted('cameraShake')).toEqual([[true]])
    expect(find('#settingsHeroHpBar').getAttribute('aria-checked')).toBe('true')
    expect(find('#settingsHeroXpBar').getAttribute('aria-checked')).toBe('true')
    click('#settingsHeroHpBar')
    click('#settingsHeroXpBar')
    expect(wrapper.emitted('heroHpBar')).toEqual([[false]])
    expect(wrapper.emitted('heroXpBar')).toEqual([[false]])
    click('.es2-close')
    expect(wrapper.emitted('closeSettings')).toHaveLength(1)
  })

  it('lists the complete locked relic catalogue without inventing loot and supports archive categories', async () => {
    mounted()
    click('.es2-hall-links button:nth-child(2)')
    await nextTick()
    expect(document.querySelectorAll('[data-relic-entry]')).toHaveLength(RELICS.length)
    expect(document.querySelectorAll('[data-relic-entry].es2-locked')).toHaveLength(RELICS.length)
    expect(find('[data-es2-archive-count]').textContent).toBe('0 / '+RELICS.length)
    expect(document.querySelector('[data-relic-entry] [data-es2-card-info]')).toBeNull()
    for (const index of [3, 4, 5]) {
      click(`.es2-hall-links button:nth-child(${index})`)
      await nextTick()
      expect(find('.es2-archive-section')).not.toBeNull()
      expect(find(`.es2-hall-links button:nth-child(${index})`).getAttribute('aria-current')).toBe('page')
      expect(document.querySelector('[role="dialog"]')).toBeNull()
    }
  })

  it('shows unlocked archive details on request, with no disclosure of undiscovered entries', async () => {
    const [known, secret] = RELICS
    const metaState = createMetaState()
    metaState.discoveries.relics = [known!.id]
    const wrapper = mounted({ metaState, metaStatus: 'ready', relics: [] })
    click('.es2-hall-links button:nth-child(2)')
    await nextTick()
    expect(find('[data-es2-archive-page]').textContent).not.toContain(t(known!.description))
    expect(find(`[data-es2-card-info="relic:${known!.id}"]`)).not.toBeNull()
    expect(document.querySelector(`[data-es2-card-info="relic:${secret!.id}"]`)).toBeNull()
    expect(find('[data-es2-archive-page]').textContent).not.toContain(t(secret!.title))
    expect(find('[data-es2-archive-page]').textContent).not.toContain(t(secret!.description))
    click(`[data-es2-card-info="relic:${known!.id}"]`)
    await nextTick()
    expect(find('[role="dialog"]').textContent).toContain(t(known!.description))
    expect(find('[role="dialog"]').textContent).not.toContain(t(secret!.description))
    expect(wrapper.emitted('purchase')).toBeUndefined()
    click('.es2-close')
    await nextTick()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('shows authoritative monster stats and skill icons only after discovery', async () => {
    const profile = emptyProfile()
    profile.discoveredMonsters.slime = 2
    profile.discoveredMonsters.boss = 1
    for (const boss of Object.values(BOSS_DEFINITIONS)) profile.discoveredMonsters[boss.id] = 1
    mounted({ profile })
    click('.es2-hall-links button:nth-child(3)')
    await nextTick()
    expect(document.querySelector('[data-es2-card-info="monster:bat"]')).toBeNull()
    click('[data-es2-card-info="monster:slime"]')
    await nextTick()
    const dialog = find('[role="dialog"]')
    expect(dialog.querySelector('[data-monster-stat="HP"]')?.textContent).toContain(String(BALANCE.enemies.baseHp.slime))
    expect(dialog.querySelector('[data-monster-stat="ATK"]')?.textContent).toContain(String(BALANCE.enemies.baseDamage))
    expect(dialog.querySelector('[data-monster-stat="SPD"]')?.textContent).toContain(String(BALANCE.enemies.baseSpeed.slime))
    const skillSrc = dialog.querySelector('[data-monster-skill="pounce"] img')?.getAttribute('src')
    expect(skillSrc).toBe(monsterGroups('slime')[0]?.skills[0]?.icon)
    expect(skillSrc).toMatch(/\/enemy-(?:release|dossier)\/pounce(?:@3x)?\.webp$/)
    click('.es2-close')
    await nextTick()
    for (const boss of Object.values(BOSS_DEFINITIONS)) {
      click('[data-es2-card-info="monster:' + boss.id + '"]')
      await nextTick()
      const section = find('[data-monster-group="' + boss.id + '"]')
      expect(section.querySelector('[data-monster-stat="HP"]')?.textContent).toContain(String(boss.health))
      for (const attacks of boss.phases) for (const attack of attacks) {
        const skill = section.querySelector('[data-monster-skill="' + attack + '"]')
        expect(skill?.querySelector('img')).not.toBeNull()
        expect(skill?.textContent).toContain(String(BOSS_ATTACKS[attack].damage))
      }
      click('.es2-close')
      await nextTick()
    }
  })

  it('uses a single hall navigation, preserves lobby selection and restores the expedition page when returning', async () => {
    const wrapper = mounted({ heroId: 'shadowblade', runMode: 'boss-rush' })
    click('[data-es2-expedition-navigation]')
    await nextTick()
    click('.es2-hall-links button')
    await nextTick()
    expect(document.querySelectorAll('[data-es2-hall-navigation]')).toHaveLength(1)
    expect(document.querySelector('.es2-archive-tabs')).toBeNull()
    expect(find('[data-es2-archive-page]').getAttribute('data-es2-archive-page')).toBe('progression')
    expect(find('[data-es2-lobby-content]').getAttribute('hidden')).not.toBeNull()
    expect(find('.es2-menu-action-bar').style.display).toBe('none')
    expect(wrapper.emitted('start')).toBeUndefined()
    click('[data-es2-return-lobby]')
    await nextTick()
    expect(document.querySelector('[data-es2-archive-page]')).toBeNull()
    expect(find('.es2-menu').getAttribute('data-es2-menu-page')).toBe('modes')
    expect(find('[data-es2-expedition-summary]').getAttribute('data-run-mode')).toBe('boss-rush')
    expect(find('[data-hero-id="shadowblade"]').getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('[data-es2-selected-hero]')).toBeNull()
    expect(find('.es2-menu-action-bar').style.display).not.toBe('none')
  })
})

describe('ES2 responsive and motion CSS contract', () => {
  const css = readFileSync(resolve('src/styles/es2/menu.css'), 'utf8')
  it('supports mobile safe areas, viewport-bounded dialogs and reduced motion', () => {
    expect(css).toContain('env(safe-area-inset-top)')
    expect(css).toContain('100dvh')
    expect(css).toContain('@media(max-width:610px)')
    expect(css).toContain('prefers-reduced-motion:reduce')
  })
  describe('shared scene transitions', () => {
    const start = css.indexOf('/* Scene transitions')
    const end = css.indexOf('/* Expedition result:', start)
    const block = css.slice(start, end)
    it('has explicit ordered section boundaries', () => {
      expect(start).toBeGreaterThanOrEqual(0)
      expect(end).toBeGreaterThan(start)
    })
    const ms = (token: string) => Number(block.match(new RegExp(`--es2-scene-${token}:\\s*(\\d+)ms`))?.[1])
    it('reuses one arrival keyframe with short, bounded duration tokens', () => {
      expect(block).toMatch(/@keyframes es2-scene-arrive\s*\{\s*from\s*\{\s*opacity:\s*0;\s*translate:\s*var\(--es2-scene-from, 0 0\);\s*scale:\s*var\(--es2-scene-scale, 1\);\s*\}\s*\}/)
      for (const token of ['fast', 'base', 'slow']) expect(ms(token)).toBeGreaterThan(0)
      expect(ms('fast')).toBeLessThan(ms('base'))
      expect(ms('slow')).toBeLessThanOrEqual(320)
      const delays = [...block.matchAll(/animation-delay:\s*(\d+)ms/g)].map(match => Number(match[1]))
      expect(Math.max(...delays) + ms('base')).toBeLessThanOrEqual(360)
      // Old one-off fades are replaced, not layered.
      expect(css).not.toMatch(/es2-page-arrive|es2-enter\b/)
    })
    it('keeps the lobby opaque immediately and the dock fade opacity-only without persistent compositing layers', () => {
      const menuRule = block.match(/^\.es2-menu\s*\{([^}]*)\}/m)?.[1] ?? ''
      expect(menuRule).toMatch(/animation:\s*none\b/)
      expect(menuRule).toMatch(/opacity:\s*1\b/)
      expect(menuRule).not.toMatch(/translate|scale|transform|filter|perspective/)
      const dockRule = block.match(/^\.es2-menu-action-bar\s*\{([^}]*)\}/m)?.[1] ?? ''
      const keyframe = dockRule.match(/animation:\s*([\w-]+)/)?.[1] ?? ''
      expect(keyframe).toBe('es2-scene-fade')
      const frames = block.match(new RegExp(`@keyframes ${keyframe}\\s*\\{([^}]*\\})\\s*\\}`))?.[1] ?? ''
      expect(frames).toContain('opacity')
      expect(frames).not.toMatch(/translate|scale|transform|filter|perspective/)
      expect(dockRule).toContain('backwards')
    })
    it('covers home pages, dialogs, choice cards, loading and combat entry', () => {
      for (const selector of ['.es2-menu', '.es2-hero-section', '.es2-mode-section', '.es2-archive-page', '.es2-menu-action-bar',
        '.es2-backdrop', '.es2-dialog', '.es2-choice-grid > .es2-choice', '.es2-loading', '#game[data-es2-combat-scene]',
        '.es2-hud--active .es2-hud__top', '.es2-hud--active .es2-hud__bottom']) expect(block).toContain(selector)
      // Interactive selection grids fade in place: first-frame hit targets must not shift.
      const selectionRule = block.match(/\.es2-hero-section,\s*\.es2-mode-section\s*\{([^}]*)\}/)?.[1] ?? ''
      expect(selectionRule).toContain('animation: es2-scene-fade')
      expect(selectionRule).toContain('backwards')
      expect(selectionRule).not.toMatch(/translate|--es2-scene-from|scale/)
      expect(block).toMatch(/#game\[data-es2-combat-scene\]\s*\{[^}]*--es2-scene-scale:\s*1\.\d+;[^}]*var\(--es2-scene-slow\)/)
      // Never uses `transform`, so hover lifts and the centered HUD bottom bar keep working.
      expect(block.slice(block.indexOf('@keyframes es2-scene-arrive'))).not.toMatch(/transform\s*:/)
    })
    it('disables every scene transition for both reduced-motion paths', () => {
      const reduced = block.match(/\[data-es2-reduce-motion="true"\] :is\(([^)]+(?:\([^)]*\)[^)]*)*)\)/)?.[1] ?? ''
      for (const selector of ['.es2-menu', '.es2-dialog', '.es2-choice', '#game[data-es2-combat-scene]', '.es2-hud__top', '.es2-hud__bottom'])
        expect(reduced).toContain(selector)
      expect(block).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*:is\([^}]+animation: none !important;/)
    })
  })
  it('never adds gameplay screen-shake animations to upgrade cards', () => {
    expect(css).not.toMatch(/@keyframes\s+.*shake/i)
  })
})

describe('Adventurer Hall selected mastery integration', () => {
  it('forwards the actual selected specialization instead of displaying its legacy job mastery', async () => {
    const state = createMetaState()
    state.mastery['heroes:shadowblade'] = { xp: 900, level: 3 }
    const wrapper = mounted({ metaState: state, metaStatus: 'ready', choice: 'knight', heroId: 'shadowblade' })
    click('.es2-hall-links button')
    await nextTick()
    expect(find('.es2-progression-mastery').textContent).toContain('影刃行者')
    expect(find('.es2-progression-mastery strong').textContent).toContain('Lv. 3')
    await wrapper.setProps({ heroId: 'crimson-paladin' })
    expect(find('.es2-progression-mastery strong').textContent).toContain('Lv. 1')
  })
})

describe('ES3 treasure presentation accessibility', () => {
  it('reads and persists the chest skip checkbox through the accessibility preferences', async () => {
    const prefs = { ...DEFAULT_ACCESSIBILITY_PREFERENCES, reducedMotion: 'off' as const, skipRewardReveal: true }
    const wrapper = mounted({ screen: 'level', upgradeEffect: 'soft', accessibilityPreferences: prefs,
      specialChoice: { kind: 'treasure', tier: 'epic', items: [{ id: 'reward', title: 'Reward', rarity: 'epic' }] },
    })
    await nextTick()
    expect(document.querySelector('[data-es3-chest-reveal]')).toBeNull()
    expect(find('[data-es3-skip-reveal]').getAttribute('aria-checked')).toBe('true')
    click('[data-es3-skip-reveal]')
    expect(wrapper.emitted('accessibility')).toEqual([[{ ...prefs, skipRewardReveal: false }]])
    expect(wrapper.emitted('specialChoose')).toBeUndefined()
  })

  it('uses the actual system motion setting and responds to preference changes without claiming the reward', async () => {
    const media = new EventTarget()
    let matches = true
    vi.stubGlobal('matchMedia', vi.fn(() => Object.assign(media, { matches })))
    let wrapper: VueWrapper | undefined
    try {
      wrapper = mounted({ screen: 'level', upgradeEffect: 'soft',
        accessibilityPreferences: { ...DEFAULT_ACCESSIBILITY_PREFERENCES, reducedMotion: 'system' },
        specialChoice: { kind: 'treasure', tier: 'legendary', items: [{ id: 'reward', title: 'Reward', rarity: 'legendary' }] },
      })
      await nextTick()
      expect(document.querySelector('[data-es3-chest-reveal]')).toBeNull()
      expect(document.querySelector('.es2-dialog-actions [data-es3-skip-reveal]')).not.toBeNull()
      matches = false
      media.dispatchEvent(Object.assign(new Event('change'), { matches }))
      await nextTick()
      expect(document.querySelector('[data-es3-chest-reveal]')).not.toBeNull()
      await wrapper.setProps({ accessibilityPreferences: { ...DEFAULT_ACCESSIBILITY_PREFERENCES, reducedFlashing: true } })
      expect(document.querySelector('[data-es3-chest-reveal]')).toBeNull()
      expect(wrapper.emitted('specialChoose')).toBeUndefined()
      click('[data-choice="reward"]')
      click('[data-choice="reward"]')
      expect(wrapper.emitted('specialChoose')).toEqual([['reward']])
    } finally {
      if (wrapper) { wrappers.splice(wrappers.indexOf(wrapper), 1); wrapper.unmount() }
      vi.unstubAllGlobals()
    }
  })
})


describe('isolated Stage 02 difficulty selection', () => {
  it('does not render candidate choices in the ordinary lobby', () => {
    const wrapper = mounted()
    expect(wrapper.find('[data-es5-difficulty-preview]').exists()).toBe(false)
    expect(wrapper.get('.es2-start').attributes('disabled')).toBeUndefined()
  })
  it('blocks incompatible modes without changing the selected tier and forwards an available choice', async () => {
    const wrapper = mounted({ previewDifficulty: 'd0', runMode: 'quick' })
    click('[data-es2-expedition-navigation]')
    await nextTick()
    expect(wrapper.get('[data-es5-difficulty="d0"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-es5-modifiers]').text()).toContain('85%')
    await wrapper.setProps({ runMode: 'challenge' })
    expect(wrapper.get('[data-es5-difficulty="d0"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('.es2-start').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-es5-preview-status]').text()).toContain('D0')
    await wrapper.get('[data-es5-difficulty="d2"]').trigger('click')
    expect(wrapper.emitted('difficulty')).toEqual([['d2']])
    await wrapper.setProps({ previewDifficulty: 'd2' })
    expect(wrapper.get('.es2-start').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('[data-es5-modifiers]').text()).toContain('140%')
  })
})
