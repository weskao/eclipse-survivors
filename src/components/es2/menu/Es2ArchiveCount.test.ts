import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { getLocale, setLocale } from '../../../i18n'
import { encyclopedia } from '../../../meta/compendium'
import { emptyProfile } from '../../../meta/profile'
import type { Profile } from '../../../meta/types'
import Es2Archive from './Es2Archive.vue'
import { RELICS } from '../../../game/content/relics/catalog'

describe('archive collection counts',()=>{
  it('counts distinct defeated monster types and named bosses, not total kills or unknown records',async()=>{
    const profile=emptyProfile()
    profile.discoveredMonsters={slime:67,'eclipse-seraph':1,bat:0,'unknown-monster':99} as Profile['discoveredMonsters']
    const total=encyclopedia(profile).monsters.length
    const w=mount(Es2Archive,{props:{view:'monsters',hero:'knight',profile}})
    const count=()=>w.get('[data-es2-archive-count]').text()
    try{
      expect(w.findAll('[data-monster-entry]')).toHaveLength(total)
      expect(w.findAll('[data-monster-entry]:not(.es2-locked)')).toHaveLength(2)
      expect(count()).toBe('2 / '+total)
      await w.setProps({profile:{...profile,discoveredMonsters:{...profile.discoveredMonsters,bat:1}}})
      expect(count()).toBe('3 / '+total)
      await w.setProps({profile:emptyProfile()})
      expect(count()).toBe('0 / '+total)
    }finally{w.unmount()}
  })

  it('counts only discoverable awakening abilities, not always-visible hero active skills or duplicate IDs',async()=>{
    const profile=emptyProfile()
    const abilities=encyclopedia(profile).abilities
    const first=abilities[0]!.id,second=abilities[1]!.id
    profile.discoveredAbilities=[first,first,'unknown-ability'] as Profile['discoveredAbilities']
    const w=mount(Es2Archive,{props:{view:'skills',hero:'knight',profile}})
    const count=()=>w.get('[data-es2-archive-count]').text()
    try{
      expect(w.find('[data-hero-active-catalog]').exists()).toBe(true)
      expect(w.findAll('.es2-archive-grid .es2-archive-card')).toHaveLength(abilities.length)
      expect(w.findAll('.es2-archive-grid .es2-archive-card:not(.es2-locked)')).toHaveLength(1)
      expect(count()).toBe('1 / '+abilities.length)
      await w.setProps({profile:{...profile,discoveredAbilities:[first,second]}})
      expect(count()).toBe('2 / '+abilities.length)
      await w.setProps({profile:{...profile,discoveredAbilities:abilities.map(entry=>entry.id)}})
      expect(count()).toBe(abilities.length+' / '+abilities.length)
    }finally{w.unmount()}
  })

  it('localizes the shared counter and updates when switching archive pages',async()=>{
    const locale=getLocale()
    setLocale('zh-TW')
    const profile=emptyProfile()
    const w=mount(Es2Archive,{props:{view:'monsters',hero:'knight',profile}})
    try{
      expect(w.get('[data-es2-archive-progress] small').text()).toBe('已收錄')
      await w.setProps({view:'skills'})
      expect(w.get('[data-es2-archive-progress] small').text()).toBe('已覺醒')
      setLocale('en')
      await w.vm.$nextTick()
      expect(w.get('[data-es2-archive-progress] small').text()).toBe('Awakened')
      await w.setProps({view:'monsters'})
      expect(w.get('[data-es2-archive-progress] small').text()).toBe('Discovered')
      await w.setProps({view:'relics'})
      expect(w.get('[data-es2-archive-count]').text()).toBe('0 / '+RELICS.length)
      expect(w.get('[data-es2-archive-progress] small').text()).toBe('Discovered')
    }finally{w.unmount();setLocale(locale)}
  })
})
