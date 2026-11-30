import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setLocale } from '../../../i18n'
import type { RunStats } from '../../../meta/types'
import Es2Result from './Es2Result.vue'

const run: RunStats = { id:'result-a', mode:'quick', hero:'knight', victory:true, seconds:150,
  kills:960, level:19, damageDealt:1834502, damageTaken:400, remainingHp:50,
  bossDefeated:true, enemies:{}, abilities:[], xpEarned:400, firstUpgradeSeconds:8.2 }
const frames = new Map<number, FrameRequestCallback>()
let serial = 0
function clock() {
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++serial, callback); return serial })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  setLocale('en')
}
async function advance(time: number) {
  const pending = [...frames.values()]; frames.clear()
  pending.forEach(callback => callback(time)); await nextTick()
}
const root = () => document.body.querySelector<HTMLElement>('.es2-result')!
const value = (id: string) => root().querySelector<HTMLElement>('[data-result-stat="' + id + '"] b')!
const setup = (victory: boolean, still = false) => mount(Es2Result, { attachTo: document.body,
  props:{active:true,ending:victory?'🏆 遠征勝利！':'💀 冒險結束',summary:'',result:{...run,victory},rewards:{embers:120,newAchievements:[],newCosmetics:[]},still} })
afterEach(() => { frames.clear(); vi.unstubAllGlobals(); setLocale('zh-TW'); document.body.innerHTML = '' })
// Older Safari may deliver click as MouseEvent, so test the genuine pointer
// sequence rather than HTMLElement.click(), which is also used by keyboard activation.
function pointerClick(el:HTMLElement,pointerType='mouse'){
  const down=new MouseEvent('pointerdown',{bubbles:true,button:0,detail:1})
  Object.defineProperty(down,'pointerType',{value:pointerType})
  el.dispatchEvent(down)
  el.dispatchEvent(new MouseEvent('click',{bubbles:true,button:0,detail:1}))
}
const outcomeIcon = () => document.body.querySelector<HTMLElement>('[data-result-outcome-icon]')!
describe('result reveal and navigation', () => {
  it.each([true,false])('uses one impact presentation for records, milestones and confirmed unlock rewards (victory=%s)', async victory => {
    clock()
    const w=mount(Es2Result,{attachTo:document.body,props:{active:true,ending:'',summary:'',
      result:{...run,victory,bestKillStreak:50,bestMultiKill:10},
      rewards:{embers:120,newAchievements:['first-victory'],newCosmetics:[],recordStats:['kills','time']}}})
    try {
      const special=()=>[...root().querySelectorAll<HTMLElement>('[data-result-highlight]')]
      const impacts=()=>[...root().querySelectorAll<HTMLElement>('[data-result-impact]')]
      expect(special()).toHaveLength(5)
      const labels=()=>[...root().querySelectorAll<HTMLElement>('[data-result-highlight-label]')]
      expect(labels().map(el=>el.textContent)).toEqual(['New record','New record','Milestone','Milestone','Bonus reward'])
      expect(value('damage').hasAttribute('data-result-highlight')).toBe(false)
      expect(value('damage').parentElement?.querySelector('[data-result-highlight-label]')).toBeNull()
      expect(impacts()).toHaveLength(0)
      await advance(100); await advance(100+1800*.49)
      expect(impacts()).toEqual([value('time')])
      await advance(100+1800*.56)
      expect(impacts()).toEqual([value('time'),value('kills')])
      await advance(100+1800*.69)
      expect(impacts().length).toBeGreaterThan(0)
      for(const el of impacts())expect(el.textContent).toBe(el.getAttribute('data-result-target'))
      expect(value('kills').textContent).toBe('960')
      await advance(100+1800*.80)
      expect(impacts()).toHaveLength(5)
      expect(root().querySelector('[data-result-reward]')?.textContent).toBe('120')
      pointerClick(root());await nextTick()
      expect(impacts()).toHaveLength(0)
      expect(special()).toHaveLength(5)
      expect(labels()).toHaveLength(5)
      await w.setProps({active:false});await w.setProps({active:true})
      expect(impacts()).toHaveLength(0)
      await w.setProps({result:{...run,id:'still-impact',victory,bestKillStreak:50},still:true})
      expect(impacts()).toHaveLength(0)
      expect(frames.size).toBe(0)
    }finally{w.unmount()}
  })
  it('does not present ordinary values, zero rewards or low combos as exceptional',async()=>{
    clock()
    const w=mount(Es2Result,{attachTo:document.body,props:{active:true,ending:'',summary:'',
      result:{...run,bestKillStreak:9,bestMultiKill:2},
      rewards:{embers:0,newAchievements:['first-victory'],newCosmetics:[]}}})
    try{
      await advance(100);await advance(1500)
      expect(root().querySelectorAll('[data-result-highlight]')).toHaveLength(0)
      expect(root().querySelectorAll('[data-result-highlight-label]')).toHaveLength(0)
      expect(root().querySelectorAll('[data-result-impact]')).toHaveLength(0)
    }finally{w.unmount()}
  })

  it('retains localized highlight labels and final values without motion', async()=>{
    clock()
    setLocale('zh-TW')
    const w=mount(Es2Result,{attachTo:document.body,props:{active:true,ending:'',summary:'',still:true,
      result:{...run,bestKillStreak:50},rewards:{embers:120,newAchievements:[],newCosmetics:[],recordStats:['kills']}}})
    try{
      expect(value('kills').textContent).toBe('960')
      expect([...root().querySelectorAll('[data-result-highlight-label]')].map(el=>el.textContent)).toEqual(['新紀錄','里程碑'])
      expect(root().querySelectorAll('[data-result-impact]')).toHaveLength(0)
      expect(frames.size).toBe(0)
    }finally{w.unmount()}
  })

  it.each([true,false])('animates the original outcome glyph once and shares skip/still state (victory=%s)', async victory => {
    clock(); const w=setup(victory)
    try {
      const glyph=outcomeIcon()
      expect(glyph.textContent).toBe(victory?'🏆':'💀')
      expect(glyph.closest('h2')?.textContent).toContain(victory?'Expedition Victory!':'Expedition Ended')
      expect(glyph.getAttribute('aria-hidden')).toBe('true')
      expect(glyph.getAttribute('data-result-icon-revealing')).toBe('true')
      pointerClick(root()); await nextTick()
      expect(outcomeIcon()).toBe(glyph)
      expect(glyph.hasAttribute('data-result-icon-revealing')).toBe(false)
      await w.setProps({active:false}); await w.setProps({active:true})
      expect(outcomeIcon().hasAttribute('data-result-icon-revealing')).toBe(false)
      await w.setProps({result:{...run,id:'still-run',victory},still:true})
      expect(outcomeIcon().hasAttribute('data-result-icon-revealing')).toBe(false)
      await w.setProps({result:{...run,id:'next-run',victory},still:false})
      expect(outcomeIcon().getAttribute('data-result-icon-revealing')).toBe('true')
      await advance(100); await advance(2000)
      expect(outcomeIcon().hasAttribute('data-result-icon-revealing')).toBe(false)
    } finally {w.unmount()}
  })

  it.each([true,false])('settles all values immediately on click (victory=%s)', async victory => {
    clock(); const w=setup(victory)
    try {
      expect(value('kills').textContent).toBe('0')
      await advance(100); await advance(600)
      expect(Number(value('kills').textContent)).toBeGreaterThan(0)
      expect(Number(value('kills').textContent)).toBeLessThan(960)
      expect(value('first-upgrade').textContent).toMatch(/^\d+s$/)
      pointerClick(root()); await nextTick()
      expect(value('kills').textContent).toBe('960')
      expect(value('damage').textContent).toBe('1,834,502')
      expect(value('first-upgrade').textContent).toBe('8.2s')
      expect(root().querySelector('[data-result-reward]')?.textContent).toBe('120')
      expect(root().hasAttribute('data-result-revealing')).toBe(false)
      expect(frames.size).toBe(0)
      await w.setProps({active:false}); await w.setProps({active:true})
      expect(value('kills').textContent).toBe('960')
      await w.setProps({result:{...run,id:'result-b',victory}})
      expect(value('kills').textContent).toBe('0')
      document.body.querySelector<HTMLButtonElement>('.es2-dialog-actions .es2-secondary')!.click()
      await nextTick()
      expect(w.emitted('home')).toHaveLength(1)
      expect(root().hasAttribute('data-result-revealing')).toBe(true)
      await w.setProps({active:false})
      expect(frames.size).toBe(0)
    } finally {w.unmount()}
  })
  it.each([true,false])('reserves the final value footprint during the entire tally (victory=%s)',async victory=>{
    clock()
    const w=setup(victory)
    try{
      const damage=value('damage')
      const reward=root().querySelector<HTMLElement>('[data-result-reward]')!
      for(const el of [damage,reward,value('time'),value('first-upgrade')]){
        expect(el.classList.contains('es2-result-number')).toBe(true)
        expect(el.querySelector('.es2-result-number-text')).not.toBeNull()
      }
      expect(damage.getAttribute('data-result-target')).toBe('1,834,502')
      expect(reward.getAttribute('data-result-target')).toBe('120')
      await advance(100);await advance(900)
      expect(damage.textContent).not.toBe('1,834,502')
      expect(value('damage')).toBe(damage)
      expect(damage.getAttribute('data-result-target')).toBe('1,834,502')
      await advance(2000)
      expect(damage.textContent).toBe('1,834,502')
      expect(value('damage')).toBe(damage)
      expect(reward.textContent).toBe('120')
    }finally{w.unmount()}
  })
  it.each([true,false])('requires a fresh primary mouse click and ignores keyboard or touch skips (victory=%s)',async victory=>{
    clock();const w=setup(victory)
    try{
      await nextTick();await nextTick()
      const dialog=document.body.querySelector<HTMLElement>('.es2-dialog-result')!
      const skip=dialog.querySelector<HTMLButtonElement>('.es2-result-skip')!
      expect(document.activeElement).toBe(dialog)
      expect(skip.tabIndex).toBe(-1)
      const actions=dialog.querySelectorAll<HTMLButtonElement>('.es2-dialog-actions button')
      dialog.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}))
      expect(document.activeElement).toBe(actions[1])
      actions[1]!.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}))
      expect(document.activeElement).toBe(actions[0])
      actions[0]!.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}))
      expect(document.activeElement).toBe(actions[1])
      const assertRunning=()=>{
        expect(root().hasAttribute('data-result-revealing')).toBe(true)
        expect(outcomeIcon().hasAttribute('data-result-icon-revealing')).toBe(true)
        expect(frames.size).toBeGreaterThan(0)
      }
      for(const key of ['Enter',' ']){
        dialog.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
        skip.click()
        root().click()
        await nextTick();assertRunning()
      }
      root().dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}))
      await nextTick();assertRunning()
      pointerClick(root(),'touch');await nextTick();assertRunning()
      pointerClick(skip,'pen');await nextTick();assertRunning()
      pointerClick(skip);await nextTick()
      expect(value('kills').textContent).toBe('960')
      expect(root().hasAttribute('data-result-revealing')).toBe(false)
      expect(outcomeIcon().hasAttribute('data-result-icon-revealing')).toBe(false)
    }finally{w.unmount()}
  })
  it('finishes naturally and honors still presentation', async () => {
    clock(); const w=setup(true)
    try {
      await advance(100); await advance(2000)
      expect(value('kills').textContent).toBe('960')
      expect(frames.size).toBe(0)
      await w.setProps({result:{...run,id:'result-c'},still:true})
      expect(value('damage').textContent).toBe('1,834,502')
      expect(frames.size).toBe(0)
      document.body.querySelector<HTMLButtonElement>('.es2-dialog-actions .es2-primary')!.click()
      expect(w.emitted('again')).toHaveLength(1)
    } finally {w.unmount()}
  })
})
