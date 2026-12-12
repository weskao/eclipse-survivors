import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { mount } from '@vue/test-utils'
import { emptyProfile } from '../../../meta/profile'
import Es2Archive from './Es2Archive.vue'
import Es2ArchiveCard from './Es2ArchiveCard.vue'
import { WORLD_ART } from '../../../game/render/es2/production-world'
import { relicArtUrl } from '../../../game/relic-art'
import { attachUiFeedback, es5UiIndex } from '../../../game/audio/es5-interface'

describe('shared archive card presentation', () => {
  it('gives the same ES5 inspection cue to a card, its Info button, Enter and Space exactly once each', async () => {
    vi.stubEnv('VITE_ES5_EDITION', '1')
    const play = vi.fn()
    const stop = attachUiFeedback(document, { es5: true, wake: vi.fn(), play })
    const w = mount(Es2ArchiveCard, { attachTo: document.body, props: { title: 'Monster', detailId: 'monster:slime' } })
    try {
      await w.get('article strong').trigger('click')
      await w.get('article').trigger('keydown', { key: 'Enter' })
      await w.get('article').trigger('keydown', { key: ' ' })
      await w.get('article').trigger('keydown', { key: 'Enter', repeat: true })
      await w.get('[data-es2-card-info]').trigger('click')
      await w.setProps({ detailId: undefined })
      await w.get('article').trigger('click')
      expect(w.emitted('open')).toHaveLength(4)
      expect(play.mock.calls).toEqual(Array.from({ length: 4 }, () => ['es5-ui', es5UiIndex('inspect')]))
    } finally {
      stop(); w.unmount(); vi.unstubAllEnvs()
    }
  })
  it('uses one centered art slot and shared detail action', async () => {
    const wrapper = mount(Es2ArchiveCard, { props: { title: 'Relic', detailId: 'relic:a' },
      slots: { art: '<img src="relic.webp" alt="Relic" />', default: '<small>Owned</small>' } })
    expect(wrapper.get('article').classes()).toContain('es2-context-card')
    expect(wrapper.get('.es2-archive-art > img').attributes('src')).toBe('relic.webp')
    await wrapper.get('[data-es2-card-info]').trigger('click')
    expect(wrapper.emitted('open')).toEqual([['relic:a']])
    wrapper.unmount()
  })

  it('opens the same full dossier on card click, Enter or Space, without double firing Info', async()=>{
    const w=mount(Es2ArchiveCard,{props:{title:'Boss',detailId:'monster:boss'}})
    try{
      await w.get('article').trigger('click')
      await w.get('article').trigger('keydown',{key:'Enter'})
      await w.get('article').trigger('keydown',{key:' '})
      await w.get('[data-es2-card-info]').trigger('click')
      expect(w.emitted('open')).toEqual(Array.from({length:4},()=>['monster:boss']))
      expect(w.get('article').attributes('data-es2-context-card')).toBe('monster:boss')
      await w.setProps({detailId:undefined})
      expect(w.get('article').attributes('data-es2-context-card')).toBeUndefined()
      expect(w.get('article').classes()).not.toContain('es2-context-card')
      await w.get('article').trigger('click')
      expect(w.emitted('open')).toHaveLength(4)
    }finally{w.unmount()}
  })

  it.each(['relics', 'skills', 'monsters', 'achievements'] as const)('centers every %s card, including locked placeholders', view => {
    const profile = emptyProfile()
    profile.discoveredMonsters = { slime: 1, 'shadow-assassin': 1 }
    const wrapper = mount(Es2Archive, { props: { view, profile, hero: 'knight',
      relics: [
        { id: 'relics:frost-rune', title: 'Frost Rune', rarity: 'common', owned: true, imageSrc: WORLD_ART.ui['achievement-explorer'] },
        { id: 'relics:vampire-fang', title: 'Vampire Fang', rarity: 'rare', owned: false, icon: '✧' },
      ] } })
    const cards = wrapper.findAll('.es2-archive-card')
    expect(cards.length).toBeGreaterThan(0)
    for (const card of cards) {
      expect(card.findAll(':scope > .es2-archive-art')).toHaveLength(1)
      expect(card.findAll(':scope > img, :scope > .es2-archive-glyph')).toHaveLength(0)
      expect(card.get('.es2-archive-art').element.childElementCount).toBe(1)
    }
    if (view === 'relics') {
      const known = wrapper.get('[data-relic-entry="relics:frost-rune"]')
      const locked = wrapper.get('[data-relic-entry="relics:vampire-fang"]')
      expect(known.classes()).toContain('es2-rarity-common')
      expect(known.find('[data-es2-card-info]').exists()).toBe(true)
      expect(known.get('img').attributes('src')).toBe(relicArtUrl('relics:frost-rune'))
      expect(locked.classes()).toContain('es2-locked')
      expect(locked.find('[data-es2-card-info]').exists()).toBe(false)
    }
    wrapper.unmount()
  })
})

it('pins a discovered boss dossier on explicit click until outside dismissal',async()=>{
  const profile=emptyProfile()
  profile.discoveredMonsters={'eclipse-seraph':1,slime:1}
  const w=mount(Es2Archive,{attachTo:document.body,props:{view:'monsters',hero:'knight',profile}})
  try{
    const card=w.get('[data-es2-context-card="monster:eclipse-seraph"]')
    await card.trigger('click')
    const dialog=document.body.querySelector<HTMLElement>('.es2-dialog[role="dialog"]')!
    expect(dialog).not.toBeNull()
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.querySelector('.es2-dialog-body')?.getAttribute('tabindex')).toBe('0')
    expect(dialog.querySelectorAll('[data-monster-skill]').length).toBeGreaterThan(3)
    await card.trigger('pointerout')
    expect(document.body.contains(dialog)).toBe(true)
    const backdrop=dialog.closest<HTMLElement>('.es2-backdrop')!
    const other=w.get('[data-es2-context-card="monster:slime"]')
    const backgroundClick=vi.fn()
    other.element.addEventListener('click',backgroundClick)
    backdrop.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:1,isPrimary:true}))
    await w.vm.$nextTick()
    // Keep the actual hit target mounted through release/click, even when
    // the click coordinates are over another archive card.
    expect(document.body.contains(dialog)).toBe(true)
    expect(backdrop.isConnected).toBe(true)
    backdrop.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,button:0,pointerId:1,isPrimary:true}))
    backdrop.click()
    await w.vm.$nextTick()
    expect(document.body.contains(dialog)).toBe(false)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(backgroundClick).not.toHaveBeenCalled()
    await other.trigger('click')
    expect(backgroundClick).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[role="dialog"] [data-monster-group="slime"]')).not.toBeNull()
  }finally{w.unmount()}
})

it('shares the native themed action cursor and optional accent for actionable archive cards',()=>{
  const selector='[data-es2-context-card]:not([aria-disabled="true"])'
  const css=readFileSync('src/styles/es2/menu.css','utf8')
  expect(css).toMatch(/body :is\([^\n]*\[data-es2-context-card\][^\n]*\)\{\s*cursor:url\([^\n]*cursor-action\.svg/)
  expect(css).toMatch(/@media \(forced-colors:active\)\{[^}]*\}[^}]*\[data-es2-context-card\][^}]*cursor:pointer!important/)
  expect(readFileSync('src/cursor-accent.ts','utf8')).toContain(selector)
})

it('keeps the shared responsive art slot while centering the capped achievement badge', () => {
  const css = readFileSync('src/styles/es2/menu.css', 'utf8')
  expect(css).toMatch(/\.es2-archive-art\s*>\s*img\s*\{[^}]*width:100%;height:100%;[^}]*object-fit:contain/)
  expect(css).toMatch(/\.es2-archive-art\s*\{[^}]*height:132px/)
  expect(css).toMatch(/@media\(max-width:700px\)\{\.es2-archive-art\{height:115px\}/)
  // The slot is shared; the badge inside it has its own 3× source-density limit.
  expect(css).toMatch(/\.es2-archive-art\s*>\s*\.es2-achievement-icon\s*\{[^}]*width:64px;height:64px;margin:auto/)
})
