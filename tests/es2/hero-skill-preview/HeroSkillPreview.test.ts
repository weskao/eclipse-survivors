import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import HeroSkillPreview from './HeroSkillPreview.vue'
import { readFileSync } from 'node:fs'
describe('hero skill DEV preview', () => {
  it('offers all six heroes, the actual Q control, and the actual upgrade dialog', async () => {
    const w = mount(HeroSkillPreview, { attachTo: document.body })
    try {
      const select = w.get('[data-preview-hero]')
      expect(select.findAll('option')).toHaveLength(6)
      await select.setValue('shadowblade')
      expect(w.get('[data-hero-special-icon]').attributes('src')).toContain('shadowblade-special@3x-cutout.webp')
      await w.get('[data-preview-upgrade]').trigger('click')
      expect(document.querySelector('[data-choice="heroes:shadow-precision"] img')?.getAttribute('src')).toContain('shadowblade-precision@3x-cutout-animated.webp')
    } finally { w.unmount() }
  })
  it('exposes an isolated make target', () => {
    expect(readFileSync('Makefile', 'utf8')).toContain('dev-hero-skills: node_modules')
  })
})
