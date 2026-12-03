import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import HeroSkillPreview from './HeroSkillPreview.vue'
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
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
  it('keeps the selected hero mastery as the third overview upgrade for all six heroes', async () => {
    const w = mount(HeroSkillPreview, { attachTo: document.body })
    const cases = [
      ['knight', 'preview:knight-mastery', 'knight-mastery'],
      ['ranger', 'preview:ranger-mastery', 'ranger-mastery'],
      ['wizard', 'preview:wizard-mastery', 'wizard-mastery'],
      ['shadowblade', 'heroes:shadow-precision', 'shadowblade-precision'],
      ['spirit-summoner', 'heroes:spirit-bond', 'spirit-summoner-bond'],
      ['crimson-paladin', 'heroes:crimson-vow', 'crimson-paladin-vow'],
    ] as const
    try {
      for (const [hero, id, stem] of cases) {
        await w.get('[data-preview-hero]').setValue(hero)
        await w.get('[data-preview-stage]').setValue('overview')
        await w.get('[data-preview-upgrade]').trigger('click')
        const cards = document.querySelectorAll<HTMLButtonElement>('.es2-choice-grid [data-choice]')
        expect(cards).toHaveLength(3)
        expect(cards[0]!.dataset.choice).toBe('preview:hero-active')
        expect(cards[2]!.dataset.choice).toBe(id)
        const classic = id.startsWith('preview:')
        if (!classic || existsSync('src/assets/es2/production/heroes/classic-mastery-preview/' + stem + '@3x-cutout-animated.webp')) {
          expect(cards[2]!.querySelector('img')?.getAttribute('src')).toContain(stem + '@3x-cutout-animated.webp')
          expect(cards[2]!.querySelector('source')?.getAttribute('srcset')).toContain(stem + '@3x-cutout.webp')
        }
        document.querySelector<HTMLButtonElement>('.es2-dialog-settings')!.click()
        await w.vm.$nextTick()
      }
    } finally { w.unmount() }
  })
  it('previews real mastery ranks from zero to max without inventing a fourth upgrade', async () => {
    const w = mount(HeroSkillPreview, { attachTo: document.body })
    try {
      await w.get('[data-preview-hero]').setValue('shadowblade')
      await w.get('[data-preview-stage]').setValue('mastery')
      for (const rank of [0, 1, 2, 3]) {
        await w.get('[data-preview-rank]').setValue(String(rank))
        await w.get('[data-preview-upgrade]').trigger('click')
        const card = document.querySelector<HTMLButtonElement>('[data-choice="heroes:shadow-precision"]')!
        expect(card.querySelector('img')?.getAttribute('src')).toContain('shadowblade-precision@3x-cutout-animated.webp')
        if (rank < 3) {
          expect(card.textContent).toContain(`Lv.${rank} → ${rank + 1} / 3`)
          expect(card.querySelector('.es2-mastery-stat')).not.toBeNull()
          expect(card.disabled).toBe(false)
        } else {
          expect(card.textContent).toContain('MAX')
          expect(card.disabled).toBe(true)
          expect(card.querySelector('.es2-mastery-stat')).toBeNull()
        }
        document.querySelector<HTMLButtonElement>('.es2-dialog-settings')!.click()
        await w.vm.$nextTick()
      }
    } finally { w.unmount() }
  })
  it('labels classic mastery as preview-only and separates active and mastery views', async () => {
    const w = mount(HeroSkillPreview, { attachTo: document.body })
    try {
      for (const id of ['knight', 'ranger', 'wizard']) {
        await w.get('[data-preview-hero]').setValue(id)
        await w.get('[data-preview-stage]').setValue('mastery')
        expect(w.get('[data-preview-mastery-status]').text()).toContain('美術預覽')
        await w.get('[data-preview-upgrade]').trigger('click')
        const card = document.querySelector(`[data-choice="preview:${id}-mastery"]`)!
        expect(card).not.toBeNull()
        expect(card.querySelector('.es2-mastery-stat')).toBeNull()
        expect(document.querySelector('[data-choice="preview:hero-active"]')).toBeNull()
        document.querySelector<HTMLButtonElement>('.es2-dialog-settings')!.click()
        await w.vm.$nextTick()
      }
      await w.get('[data-preview-stage]').setValue('active')
      await w.get('[data-preview-upgrade]').trigger('click')
      expect(document.querySelector('[data-choice="preview:hero-active"] img')?.getAttribute('src')).toContain('wizard-special@3x-cutout-animated.webp')
    } finally { w.unmount() }
  })
  it('validates imported classic preview art and its actual card sources when the candidate pack is present', async () => {
    const root = 'src/assets/es2/production/heroes/classic-mastery-preview/'
    // Before the operator imports the PNG pack, the preview deliberately has no candidate image.
    if (!existsSync(root + 'manifest.json')) {
      expect(existsSync(root + 'knight-mastery@3x-cutout.webp')).toBe(false)
      return
    }
    const manifest = JSON.parse(readFileSync(root + 'manifest.json', 'utf8'))
    expect(manifest.usage).toBe('DEV_ONLY')
    expect(manifest.assets).toHaveLength(3)
    const w = mount(HeroSkillPreview, { attachTo: document.body })
    try {
      for (const id of ['knight', 'ranger', 'wizard']) {
        const entry = manifest.assets.find((a: { stem: string }) => a.stem === id + '-mastery')
        expect(entry.qaStatus).toBe('QA_PENDING')
        expect(entry.frames).toBe(12)
        for (const kind of ['still', 'animated']) {
          const bytes = readFileSync(root + entry[kind])
          expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry[kind + 'Sha256'])
        }
        await w.get('[data-preview-hero]').setValue(id)
        await w.get('[data-preview-stage]').setValue('mastery')
        await w.get('[data-preview-upgrade]').trigger('click')
        const card = document.querySelector(`[data-choice="preview:${id}-mastery"]`)!
        expect(card.querySelector('img')?.getAttribute('src')).toContain(id + '-mastery@3x-cutout-animated.webp')
        expect(card.querySelector('source')?.getAttribute('srcset')).toContain(id + '-mastery@3x-cutout.webp')
        document.querySelector<HTMLButtonElement>('.es2-dialog-settings')!.click()
        await w.vm.$nextTick()
      }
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
