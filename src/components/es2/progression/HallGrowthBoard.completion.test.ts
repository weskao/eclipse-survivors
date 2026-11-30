import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { getLocale, setLocale } from '../../../i18n'
import HallGrowthBoard from './HallGrowthBoard.vue'
import type { HallNode } from './hall-model'

const node = (id: string, rank: number, maxRank = 5, extra: Partial<HallNode> = {}): HallNode => ({
  id, kind: 'research', title: id, description: id, art: '/test.webp', rank, maxRank,
  cost: rank === maxRank ? null : 25, locked: false, canBuy: rank < maxRank,
  requires: [], requirements: [], ...extra,
})

describe('Hall completed skill medallions', () => {
  it('marks actual maximum ranks, not locked or unavailable prices, and distinguishes single unlocks', async () => {
    const locale = getLocale()
    setLocale('zh-TW')
    const wrapper = mount(HallGrowthBoard, { props: { nodes: [
      node('full', 5), node('almost', 4), node('unavailable', 0, 5, { cost: null, locked: true, canBuy: false }),
      node('signature', 1, 1), node('unowned', 0, 1),
    ], writable: false, preview: true } })
    try {
      const full = wrapper.get('[data-hall-node="full"]')
      expect(full.attributes('data-hall-completion')).toBe('mastered')
      expect(full.find('.hall-completion-crest').exists()).toBe(true)
      expect(full.get('.hall-rank').text()).toBe('MAX')
      expect(full.get('.hall-status').text()).toBe('已滿階')
      expect(full.get('[role="progressbar"]').attributes('aria-valuenow')).toBe('5')
      expect(wrapper.get('[data-hall-node="almost"]').attributes('data-hall-completion')).toBe('none')
      expect(wrapper.get('[data-hall-node="unavailable"]').attributes('data-state')).toBe('locked')
      expect(wrapper.get('[data-hall-node="signature"]').attributes('data-hall-completion')).toBe('unlocked')
      expect(wrapper.get('[data-hall-node="signature"] .hall-rank').text()).toBe('1 / 1')
      expect(wrapper.findAll('.hall-completion-crest')).toHaveLength(2)
      expect(wrapper.findAll('[data-hall-upgraded]')).toHaveLength(0)
      await wrapper.get('[data-hall-inspect="full"]').trigger('click')
      expect(wrapper.get('[data-hall-detail-completion]').attributes('data-hall-detail-completion')).toBe('mastered')
      expect(wrapper.get('[data-hall-confirm]').attributes('disabled')).toBeDefined()
      await wrapper.get('[data-hall-confirm]').trigger('click')
      expect(wrapper.emitted('purchase')).toBeUndefined()
      setLocale('en')
      await wrapper.vm.$nextTick()
      expect(full.get('.hall-status').text()).not.toBe('已滿階')
    } finally { wrapper.unmount(); setLocale(locale) }
  })

  it('celebrates a committed final purchase once, then retains the permanent crest without replaying on reload', async () => {
    vi.useFakeTimers()
    const wrapper = mount(HallGrowthBoard, { props: { nodes: [node('power', 4)] } })
    try {
      await wrapper.get('[data-hall-confirm]').trigger('click')
      expect(wrapper.emitted('purchase')).toHaveLength(1)
      expect(wrapper.find('.hall-completion-crest').exists()).toBe(false)
      await wrapper.setProps({ nodes: [node('power', 5)] })
      expect(wrapper.get('[data-hall-upgraded="power"]').attributes('data-milestone')).toBe('true')
      expect(wrapper.get('[data-hall-node="power"]').attributes('data-hall-completion')).toBe('mastered')
      expect(wrapper.get('[data-hall-confirm]').attributes('disabled')).toBeDefined()
      vi.advanceTimersByTime(1800)
      await wrapper.vm.$nextTick()
      expect(wrapper.find('[data-hall-upgraded]').exists()).toBe(false)
      expect(wrapper.find('.hall-completion-crest').exists()).toBe(true)
      await wrapper.setProps({ nodes: [node('power', 5)] })
      expect(wrapper.find('[data-hall-upgraded]').exists()).toBe(false)
      await wrapper.setProps({ nodes: [node('power', 3)] })
      expect(wrapper.find('.hall-completion-crest').exists()).toBe(false)
    } finally { wrapper.unmount(); vi.useRealTimers() }
  })
})

it.each(['keystone','signature','resonance'] as const)('plays a distinct %s ceremony only after committed ownership',async talentType=>{
  vi.useFakeTimers()
  const wrapper=mount(HallGrowthBoard,{props:{nodes:[node('special',0,1,{talentType})]}})
  try{
    await wrapper.get('[data-hall-confirm]').trigger('click')
    expect(wrapper.find('[data-hall-ritual]').exists()).toBe(false)
    await wrapper.setProps({nodes:[node('special',1,1,{talentType})]})
    expect(wrapper.get('[data-hall-ritual]').attributes('data-hall-ritual')).toBe(talentType)
    expect(wrapper.findAll('.hall-ritual-ray')).toHaveLength(2)
    vi.advanceTimersByTime(1800)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-hall-ritual]').exists()).toBe(false)
  }finally{wrapper.unmount();vi.useRealTimers()}
})

// The docked inspector folds .hall-detail-body on compact screens, so the ceremony status stays outside it.
it('keeps the confirmation and ceremony status outside the foldable detail body',async()=>{
  const wrapper=mount(HallGrowthBoard,{props:{nodes:[node('power',4)]}})
  try{
    const announcement = wrapper.get('[data-hall-detail] [role="status"]')
    expect(announcement.text()).toBe('')
    await wrapper.get('[data-hall-confirm]').trigger('click')
    await wrapper.setProps({nodes:[node('power',5)]})
    expect(announcement.text()).toContain('5 / 5')
    expect(wrapper.get('.hall-detail-body').find('[role="status"]').exists()).toBe(false)
    expect(wrapper.get('.hall-detail-body').find('[data-hall-confirm]').exists()).toBe(false)
  }finally{wrapper.unmount()}
})


it('shares native image loading, load and error handling between node and inspector', async () => {
  const wrapper = mount(HallGrowthBoard, { props: { nodes: [node('power', 0), node('vitality', 0, 5, { art: '/other.webp' })] } })
  try {
    const image = wrapper.get('[data-hall-node="power"] img')
    const detail = wrapper.get('.hall-detail-emblem img')
    expect(image.attributes('data-es2-image-state')).toBe('loading')
    expect(detail.attributes('data-es2-image-state')).toBe('loading')
    await image.trigger('load')
    expect(image.attributes('data-es2-image-state')).toBe('loaded')
    await detail.trigger('error')
    expect(detail.attributes('data-es2-image-state')).toBe('error')
    await wrapper.get('[data-hall-inspect="vitality"]').trigger('click')
    expect(detail.attributes('src')).toBe('/other.webp')
    expect(detail.attributes('data-es2-image-state')).toBe('loading')
    await detail.trigger('load')
    expect(detail.attributes('data-es2-image-state')).toBe('loaded')
  } finally { wrapper.unmount() }
})


it('tallies only an acknowledged upgrade, never a hover or an unrelated state change',async()=>{
  const callbacks=new Map<number,FrameRequestCallback>()
  let serial=0
  vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{callbacks.set(++serial,fn);return serial})
  vi.stubGlobal('cancelAnimationFrame',(id:number)=>callbacks.delete(id))
  const rankNode=(rank:number)=>node('power',rank,5,{current:'+'+(rank*4)+'%',currentTally:[{value:rank*4,precision:2,format:n=>'+'+n+'%'}]})
  const wrapper=mount(HallGrowthBoard,{props:{nodes:[rankNode(1),node('other',0)]}})
  const value=()=>wrapper.get('[data-hall-current] b')
  const step=async(now:number)=>{const pending=[...callbacks.values()];callbacks.clear();pending.forEach(fn=>fn(now));await wrapper.vm.$nextTick()}
  try{
    expect(value().text()).toBe('+4%')
    await wrapper.get('[data-hall-confirm]').trigger('click')
    expect(value().text()).toBe('+4%')
    await wrapper.setProps({nodes:[rankNode(2),node('other',0)]})
    expect(value().text()).toBe('+4%')
    expect(value().attributes('aria-label')).toBe('+8%')
    expect(value().attributes('data-tally-reserve')).toBe('+8%')
    await step(100);await step(325)
    expect(Number(value().text().replace(/[+%]/g,''))).toBeGreaterThan(4)
    expect(Number(value().text().replace(/[+%]/g,''))).toBeLessThan(8)
    expect(value().text()).toMatch(/^\+\d+%$/)
    await step(700)
    expect(value().text()).toBe('+8%')
    await wrapper.setProps({nodes:[rankNode(3),node('other',0)]})
    expect(value().text()).toBe('+12%')
    expect(callbacks.size).toBe(0)
  }finally{wrapper.unmount();vi.unstubAllGlobals()}
})

it('does not show decimal digits in a fractional skill tally, but preserves the committed final value',async()=>{
  const callbacks=new Map<number,FrameRequestCallback>()
  let serial=0
  vi.stubGlobal('requestAnimationFrame',(fn:FrameRequestCallback)=>{callbacks.set(++serial,fn);return serial})
  vi.stubGlobal('cancelAnimationFrame',(id:number)=>callbacks.delete(id))
  const rankNode=(rank:number,value:number)=>node('power',rank,5,{current:'+'+value+'%',currentTally:[{value,precision:2,format:n=>'+'+n+'%'}]})
  const w=mount(HallGrowthBoard,{props:{nodes:[rankNode(1,4.25)]}})
  const value=()=>w.get('[data-hall-current] b')
  const step=async(now:number)=>{const list=[...callbacks.values()];callbacks.clear();list.forEach(fn=>fn(now));await w.vm.$nextTick()}
  try{
    expect(value().text()).toBe('+4.25%')
    await w.get('[data-hall-confirm]').trigger('click')
    await w.setProps({nodes:[rankNode(2,8.75)]})
    expect(value().text()).toBe('+4%')
    await step(100);await step(325)
    expect(value().text()).toMatch(/^\+\d+%$/)
    await step(600)
    expect(value().text()).toBe('+8.75%')
  }finally{w.unmount();vi.unstubAllGlobals()}
})

it.each([undefined,'rank'] as const)('keeps the shared ceremony through a same-rank refresh and replays each committed upgrade (%s)',async talentType=>{
  vi.useFakeTimers()
  const make=(rank:number,cost=25)=>node('power',rank,5,{talentType,cost})
  const child=(locked:boolean)=>node('next',0,5,{locked,requires:[{id:'power',rank:1,title:'Power'}]})
  const w=mount(HallGrowthBoard,{props:{tree:true,nodes:[make(0),child(true)]}})
  try{
    await w.get('[data-hall-confirm]').trigger('click')
    await w.setProps({nodes:[make(0,30),child(true)]})
    expect(w.find('[data-hall-upgraded]').exists()).toBe(false)
    await w.setProps({nodes:[make(1),child(false)]})
    const effect=w.get('[data-hall-node="power"] .hall-ring [data-hall-upgraded]')
    expect(effect.attributes('data-ceremony')).toBe('rank')
    expect(w.get('[data-hall-edge="power:next"]').attributes('data-revealed')).toBe('true')
    expect(w.get('[data-hall-node="next"]').attributes('data-hall-arrived')).toBe('true')
    expect(w.get('[data-hall-confirm-fx]').attributes('data-hall-confirm-fx')).toBe('1')
    const previous=effect.element
    await w.get('[data-hall-confirm]').trigger('click')
    await w.setProps({nodes:[make(2),child(false)]})
    expect(w.get('[data-hall-upgraded]').element).not.toBe(previous)
    expect(w.get('[data-hall-confirm-fx]').attributes('data-hall-confirm-fx')).toBe('2')
    expect(w.get('[data-hall-edge="power:next"]').attributes('data-revealed')).toBe('false')
    await w.setProps({visible:false})
    expect(w.find('[data-hall-upgraded]').exists()).toBe(false)
    expect(w.attributes('data-hall-visible')).toBe('false')
    await w.setProps({visible:true})
    expect(w.find('[data-hall-upgraded]').exists()).toBe(false)
  }finally{w.unmount();vi.useRealTimers()}
})

it('keeps the selected purchase stable when scrolling generates pointer boundary events; previews actual movement', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const wrapper = mount(HallGrowthBoard, { props: { nodes: [node('first', 0), node('second', 0)] } })
  try {
    const first = wrapper.get('[data-hall-inspect="first"]')
    await first.trigger('pointerdown', { pointerType: 'mouse', clientX: 40, clientY: 50 })
    await first.trigger('click')
    const second = wrapper.get('[data-hall-node="second"]')
    // A layout/scroll change can enter a node under a stationary pointer.
    await second.trigger('pointerenter', { pointerType: 'mouse' })
    expect(wrapper.get('[data-hall-confirm]').attributes('data-hall-purchase')).toBe('first')
    expect(wrapper.get('[data-hall-confirm]').attributes('disabled')).toBeUndefined()
    await second.trigger('pointermove', { pointerType: 'mouse', clientX: 40, clientY: 50 })
    expect(wrapper.get('[data-hall-confirm]').attributes('data-hall-purchase')).toBe('first')
    expect(wrapper.get('[data-hall-confirm]').attributes('disabled')).toBeUndefined()
    await second.trigger('pointermove', { pointerType: 'mouse', clientX: 45, clientY: 60 })
    expect(wrapper.get('[data-hall-confirm]').attributes('data-hall-purchase')).toBe('second')
    expect(wrapper.get('[data-hall-confirm]').attributes('disabled')).toBeDefined()
    await second.trigger('pointerleave', { pointerType: 'mouse' })
    expect(wrapper.get('[data-hall-confirm]').attributes('data-hall-purchase')).toBe('first')
    await second.trigger('pointermove', { pointerType: 'mouse', clientX: 46, clientY: 61 })
    expect(wrapper.get('[data-hall-confirm]').attributes('data-hall-purchase')).toBe('second')
    await second.trigger('pointercancel', { pointerType: 'mouse' })
    expect(wrapper.get('[data-hall-confirm]').attributes('data-hall-purchase')).toBe('first')
    await wrapper.get('[data-hall-confirm]').trigger('click')
    expect(wrapper.emitted('purchase')?.[0]?.[0]).toMatchObject({ id: 'first' })
  } finally {
    wrapper.unmount()
    vi.unstubAllGlobals()
  }
})
