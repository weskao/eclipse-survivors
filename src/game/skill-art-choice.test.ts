import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { hasGeneratedSkillArt, resolveSkillChoiceArt, skillImageSrc, animatedSkillImageSrc } from './ui-art'
import type { AbilityId } from './types'

describe('all battle skill choice illustrations', () => {
  it('selects the animated 3x painting for each authored weapon and evolution', () => {
    for (const kind of ['weapons', 'evolution2'] as const) {
      const name = kind === 'weapons' ? 'shadow-daggers' : 'solar-tempest'
      const art = resolveSkillChoiceArt(`${kind}:${name}`, undefined, false)
      expect(art.imageSrc).toContain(name + '@3x-animated.webp')
      expect(art.reducedMotionSrc).toContain(name + '@3x.webp')
      expect(resolveSkillChoiceArt(`${kind}:${name}`, undefined, true).imageSrc).toContain(name + '@3x.webp')
    }
  })
  it('uses WebP only for built-in still and animated skill artwork', () => {
    expect(resolveSkillChoiceArt('damage', undefined, false).imageSrc).toContain('damage@3x-animated.webp')
    expect(resolveSkillChoiceArt('speed', undefined, false).imageSrc).toContain('speed@3x-animated.webp')
    expect(resolveSkillChoiceArt('speed', undefined, true).imageSrc).toContain('speed@3x.webp')
  })
  it('provides an illustrated 3x icon for every hero specialization and its passive progression', () => {
    const owned = [
      ['shadowblade', 'shadow-daggers', 'shadow-precision', 'precision'],
      ['spirit-summoner', 'spirit-orb', 'spirit-bond', 'bond'],
      ['crimson-paladin', 'crimson-guard', 'crimson-vow', 'vow'],
    ] as const
    for (const [hero, starting, progression, mastery] of owned) {
      for (const id of [starting, progression]) {
        const art = resolveSkillChoiceArt(`heroes:${id}`, undefined, false)
        const stem = `${hero}-${id === starting ? 'special' : mastery}@3x`
        expect(art.imageSrc).toContain(stem + '-cutout-animated.webp')
        expect(art.reducedMotionSrc).toContain(stem + '-cutout.webp')
        expect(resolveSkillChoiceArt(`heroes:${id}`, undefined, true).imageSrc).toBe(art.reducedMotionSrc)
      }
    }
  })

  it('resolves each new illustration to animated and still art without adding it to the HUD atlas', () => {
    const ids = ['speed', 'haste', 'maxhp', 'magnet', 'bolt', 'frozen-thunderstorm', 'infernal-singularity', 'apocalypse-rain', 'blade-tempest', 'guardian-sanctuary'] as const
    for (const id of ids) {
      expect(resolveSkillChoiceArt(id).imageSrc).toContain(id + '@3x-animated.webp')
      expect(resolveSkillChoiceArt(id, undefined, true).imageSrc).toContain(id + '@3x.webp')
      expect(hasGeneratedSkillArt(id)).toBe(false)
    }
  })

  it('does not replace externally owned illustrations with a generic icon', () => {
    expect(resolveSkillChoiceArt('other:custom', '/custom-illustration.webp', false)).toEqual({
      imageSrc: '/custom-illustration.webp', reducedMotionSrc: '/custom-illustration.webp',
    })
  })
})


it('ships only WebP illustrations for every built-in skill and evolution', () => {
  const ids = ["apocalypse-rain","blade-tempest","blaze","bolt","chain","damage","frost","frozen-thunderstorm","guardian-sanctuary","haste","heal","infernal-singularity","magnet","maxhp","meteor","multi","orb","shield","speed","vortex"] as const satisfies readonly AbilityId[]
  expect(readdirSync('assets/skill-icons').filter(name => name.endsWith('.svg'))).toEqual([])
  for (const id of ids) {
    expect(skillImageSrc(id)).toBe('./assets/skill-icons/' + id + '@3x.webp')
    expect(animatedSkillImageSrc(id)).toBe('./assets/skill-icons/' + id + '@3x-animated.webp')
    for (const path of [skillImageSrc(id), animatedSkillImageSrc(id)]) {
      const bytes = readFileSync(path)
      expect(bytes.toString('ascii', 0, 4), id).toBe('RIFF')
      expect(bytes.toString('ascii', 8, 12), id).toBe('WEBP')
    }
  }
})
