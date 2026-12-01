import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import HeroSkillPreview from './HeroSkillPreview.vue'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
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
  it('the installed Vite CLI exposes the parallel dev-server flag', () => {
    const help = execFileSync(process.execPath, [resolve('node_modules/vite/bin/vite.js'), '--help'], { encoding: 'utf8' })
    expect(help).toContain('--bypass-lock')
  })
  it('exposes an isolated make target', () => {
    const makefile = readFileSync('Makefile', 'utf8')
    const recipe = makefile.match(/^dev-hero-skills: node_modules[^\n]*\n\t([^\n]+)/m)?.[1]
    // Vite 8.4 supports independent simultaneous QA servers and automatic port fallback.
    expect(recipe).toBe('$(PNPM) exec vite --host localhost --port $(PORT) --bypass-lock --open /tests/es2/hero-skill-preview/index.html')
  })
})
