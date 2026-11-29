import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import Es2EmberWallet from './Es2EmberWallet.vue'
import { tallyStillKey } from '../../shared/number-tally'
import { ref } from 'vue'

it('starts at the actual balance, smoothly settles changes and honors still mode',async()=>{
  const callbacks=new Map<number,FrameRequestCallback>()
  let serial=0
  vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{callbacks.set(++serial,fn);return serial})
  vi.stubGlobal('cancelAnimationFrame',(id:number)=>callbacks.delete(id))
  const still=ref(false)
  const w=mount(Es2EmberWallet,{props:{embers:1000},global:{provide:{[tallyStillKey as symbol]:still}}})
  const value=()=>w.get('[data-es2-ember-value]')
  const step=async(t:number)=>{const list=[...callbacks.values()];callbacks.clear();list.forEach(fn=>fn(t));await w.vm.$nextTick()}
  try{
    expect(value().text()).toBe('1,000')
    expect(callbacks.size).toBe(0)
    await w.setProps({embers:500})
    expect(value().attributes('aria-label')).toBe('500')
    expect(value().attributes('data-tally-reserve')).toBe('1,000')
    expect(value().text()).toBe('1,000')
    await step(100);await step(300)
    const middle=Number(value().text().replaceAll(',',''))
    expect(middle).toBeLessThan(1000)
    expect(middle).toBeGreaterThan(500)
    await w.setProps({embers:400})
    expect(Number(value().text().replaceAll(',',''))).toBe(middle)
    still.value=true
    await w.vm.$nextTick()
    expect(value().text()).toBe('400')
    expect(callbacks.size).toBe(0)
  }finally{w.unmount();vi.unstubAllGlobals()}
})
