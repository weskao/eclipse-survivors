import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { ACHIEVEMENTS } from '../../../meta/achievements'
import { emptyProfile } from '../../../meta/profile'
import Es2Archive from './Es2Archive.vue'

describe('expedition achievement count matches the displayed catalog',()=>{
  it('reproduces the five unlocked cards and seven saved IDs without counting hidden achievements',async()=>{
    const profile=emptyProfile()
    profile.achievements=['first-blood','first-victory','monster-hunter','boss-slayer','three-heroes','veteran-explorer','victorious-five']
    const w=mount(Es2Archive,{props:{view:'achievements',hero:'knight',profile}})
    const cards=()=>w.findAll('[data-es2-context-card^="achievement:"]')
    const assertCount=(unlocked:number,total:number)=>{
      expect(cards()).toHaveLength(total)
      expect(cards().filter(card=>!card.classes().includes('es2-locked'))).toHaveLength(unlocked)
      expect(w.get('[data-es2-achievement-count]').text()).toBe(unlocked+' / '+total)
    }
    try{
      assertCount(5,ACHIEVEMENTS.length)
      await w.setProps({profile:{...profile,achievements:[...profile.achievements,'survivor','first-blood','unknown-id']}})
      assertCount(ACHIEVEMENTS.length,ACHIEVEMENTS.length)
      await w.setProps({profile:{...profile,achievements:['unknown-id','veteran-explorer']}})
      assertCount(0,ACHIEVEMENTS.length)
      expect(profile.achievements).toHaveLength(7)
    }finally{w.unmount()}
  })
  it('derives both counts and card rendering from the catalog when a new item is registered',()=>{
    const catalog=ACHIEVEMENTS as Array<(typeof ACHIEVEMENTS)[number]>
    const item={id:'future-achievement',icon:'✦',title:'Future achievement',hint:'Future requirement'}
    catalog.push(item)
    const profile=emptyProfile()
    profile.achievements=[item.id]
    const w=mount(Es2Archive,{props:{view:'achievements',hero:'knight',profile}})
    try{
      expect(w.get('[data-es2-achievement-count]').text()).toBe('1 / '+catalog.length)
      const card=w.get('[data-es2-context-card="achievement:future-achievement"]')
      expect(card.classes()).not.toContain('es2-locked')
      expect(card.find('img').exists()).toBe(false)
      expect(card.text()).toContain(item.icon)
      expect(w.findAll('[data-es2-context-card^="achievement:"]')).toHaveLength(catalog.length)
    }finally{w.unmount();catalog.pop()}
  })
})
