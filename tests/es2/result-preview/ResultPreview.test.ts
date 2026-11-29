import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ResultPreview from './ResultPreview.vue'

afterEach(()=>{vi.unstubAllGlobals();document.body.innerHTML=''})

describe('isolated result preview',()=>{
  it('replays the real result dialog and switches outcomes without running a game',async()=>{
    vi.stubGlobal('requestAnimationFrame',vi.fn(()=>1))
    vi.stubGlobal('cancelAnimationFrame',vi.fn())
    vi.stubGlobal('matchMedia',vi.fn(()=>({matches:false})))
    const w=mount(ResultPreview,{attachTo:document.body})
    const dialog=()=>document.body.querySelector<HTMLElement>('.es2-dialog-result')!
    const button=(name:string)=>dialog().querySelector<HTMLButtonElement>('[data-result-preview-'+name+']')!
    try{
      expect(dialog().classList.contains('es2-tone-victory')).toBe(true)
      expect(dialog().querySelectorAll('[data-result-highlight]')).toHaveLength(5)
      const old=dialog()
      const report=dialog().querySelector<HTMLElement>('.es2-result')!
      const down=new MouseEvent('pointerdown',{bubbles:true,button:0,detail:1})
      Object.defineProperty(down,'pointerType',{value:'mouse'})
      report.dispatchEvent(down)
      report.dispatchEvent(new MouseEvent('click',{bubbles:true,button:0,detail:1}))
      await nextTick()
      expect(dialog().querySelector('[data-result-revealing]')).toBeNull()
      button('replay').click()
      await nextTick()
      expect(dialog()).not.toBe(old)
      expect(dialog().querySelector('[data-result-revealing]')).not.toBeNull()
      button('outcome').click()
      await nextTick()
      expect(dialog().classList.contains('es2-tone-defeat')).toBe(true)
      expect(dialog().querySelector('[data-result-outcome-icon]')?.textContent).toBe('💀')
      expect(dialog().querySelector('[data-result-stat="hp"] b')?.getAttribute('data-result-target')).toBe('0')
    }finally{w.unmount()}
  })
})
