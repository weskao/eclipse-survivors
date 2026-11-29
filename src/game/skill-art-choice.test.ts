import { describe, expect, it } from 'vitest'
import { hasGeneratedSkillArt, resolveSkillChoiceArt } from './ui-art'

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
  it('keeps native skill SVG and generated animated icon behavior', () => {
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
        expect(art.imageSrc).toContain(stem + '-animated.webp')
        expect(art.reducedMotionSrc).toContain(stem + '.webp')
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
