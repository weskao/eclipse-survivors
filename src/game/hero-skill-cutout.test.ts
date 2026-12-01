import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import HeroSpecialAction from '../components/es2/hero-roster/HeroSpecialAction.vue'
import { resolveSkillChoiceArt } from './ui-art'
import HeroActiveSummary from '../components/es2/hero-roster/HeroActiveSummary.vue'
import LevelUpOverlay from '../components/LevelUpOverlay.vue'
import type { AbilityId, HeroId, UpgradeDef } from './types'

const choices = {
  'heroes:shadow-daggers': 'shadowblade-special',
  'heroes:shadow-precision': 'shadowblade-precision',
  'heroes:spirit-orb': 'spirit-summoner-special',
  'heroes:spirit-bond': 'spirit-summoner-bond',
  'heroes:crimson-guard': 'crimson-paladin-special',
  'heroes:crimson-vow': 'crimson-paladin-vow',
} as const
const heroes = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin'] as const satisfies readonly HeroId[]

describe('transparent animated hero skill cards', () => {
  it('selects the cutout for all six ES2 choices and static reduced motion', () => {
    for (const [id, stem] of Object.entries(choices)) {
      const choice = resolveSkillChoiceArt(id as AbilityId)
      expect(choice.imageSrc).toContain(stem + '@3x-cutout-animated.webp')
      expect(choice.reducedMotionSrc).toContain(stem + '@3x-cutout.webp')
      expect(resolveSkillChoiceArt(id as AbilityId, undefined, true).imageSrc).toBe(choice.reducedMotionSrc)
    }
  })
  it('shows each hero-specific animation and a still reduced-motion source in the active summary', () => {
    for (const heroId of heroes) {
      const wrapper = mount(HeroActiveSummary, { props: { heroId } })
      expect(wrapper.get('[data-hero-skill-icon]').attributes('src')).toContain(heroId + '-special@3x-cutout-animated.webp')
      expect(wrapper.get('picture source').attributes('srcset')).toContain(heroId + '-special@3x-cutout.webp')
      wrapper.unmount()
    }
  })
  it('unmounts legacy upgrade images when closed', async () => {
    const upgrade: UpgradeDef = { id: 'heroes:shadow-precision', title: 'Precision', desc: 'Precision', icon: '✦', rarity: 'rare', maxLevel: 5 }
    const wrapper = mount(LevelUpOverlay, { props: { active: true, upgrades: [upgrade] } })
    expect(wrapper.get('img.skill-art').attributes('src')).toContain('@3x-cutout-animated.webp')
    await wrapper.setProps({ active: false })
    expect(wrapper.find('img.skill-art').exists()).toBe(false)
    wrapper.unmount()
  })
  it('ships alpha-enabled stills and 12-frame WebP for each of nine independent images', () => {
    const stems = new Set([...heroes.map(h => h + '-special'), ...Object.values(choices)])
    expect(stems.size).toBe(9)
    for (const stem of stems) {
      for (const suffix of ['', '-animated']) {
        const bytes = readFileSync('src/assets/es2/production/heroes/' + stem + '@3x-cutout' + suffix + '.webp')
        expect(bytes.toString('ascii', 8, 12)).toBe('WEBP')
        expect(bytes.toString('ascii', 12, 16)).toBe('VP8X')
        expect(bytes[20]! & 0x10).toBeTruthy()
        expect(bytes.readUIntLE(24, 3) + 1).toBe(384)
        expect(bytes.readUIntLE(27, 3) + 1).toBe(384)
        if (suffix) {
          expect(bytes[20]! & 0x02).toBeTruthy()
          let frames = 0
          for (let at = 12; at + 8 <= bytes.length;) {
            const size = bytes.readUInt32LE(at + 4)
            if (bytes.toString('ascii', at, at + 4) === 'ANMF') frames++
            at += 8 + size + (size % 2)
          }
          expect(frames).toBe(12)
        }
      }
    }
  })
  it('uses hero-specific static cutouts in the live Q control', () => {
    for (const heroId of heroes) {
      const wrapper = mount(HeroSpecialAction, { props: { heroId, active: true, snapshot: { cooldown: 0, stealth: 0, barrier: 0, companions: [] } } })
      expect(wrapper.get('[data-hero-special-icon]').attributes('src')).toContain(heroId + '-special@3x-cutout.webp')
      wrapper.unmount()
    }
  })
  it('matches the uploaded manifest sizes and hashes', () => {
    const root = 'src/assets/es2/production/heroes/'
    const manifest = JSON.parse(readFileSync(root + 'hero-skill-cutout-manifest.json', 'utf8'))
    expect(manifest.assets).toHaveLength(9)
    for (const asset of manifest.assets) {
      for (const kind of ['still', 'animated']) {
        const bytes = readFileSync(root + asset[kind])
        expect(bytes.length).toBe(asset[kind + 'Bytes'])
        expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset[kind + 'Sha256'])
        if (kind === 'animated') expect(bytes.length).toBeLessThanOrEqual(1_200_000)
      }
    }
  })
  it('does not change shared weapon art', () => {
    expect(resolveSkillChoiceArt('weapons:holy-lance').imageSrc).toContain('holy-lance@3x-animated.webp')
  })
})
