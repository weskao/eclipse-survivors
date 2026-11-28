import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { HALL_GROUPS, HALL_TALENTS } from '../../../game/content/meta/hall-talents'
import { createMetaState } from '../../../game/content/meta/state'
import HallTalentExplorer from './HallTalentExplorer.vue'

describe('ES4 talent explorer', () => {
  it('preserves one graph and inspector, with compact discipline, hero and resonance navigation', async () => {
    const state = createMetaState()
    state.embers = 50000
    const wrapper = mount(HallTalentExplorer, {props:{state,hero:'knight'}})
    expect(wrapper.findAll('[data-es4-discipline]')).toHaveLength(6)
    expect(wrapper.findAll('.hall-map [data-hall-node]')).toHaveLength(6)
    expect(wrapper.findAll('[data-hall-confirm]')).toHaveLength(1)
    expect(wrapper.get('[data-hall-confirm]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-es4-tree="hero"]').trigger('click')
    expect(wrapper.findAll('[data-es4-discipline]')).toHaveLength(6)
    expect(wrapper.findAll('.hall-map [data-hall-node]')).toHaveLength(5)
    await wrapper.get('[data-es4-discipline="shadowblade"]').trigger('click')
    expect(wrapper.find('[data-hall-node="shadowblade-blade"]').exists()).toBe(true)
    await wrapper.get('[data-es4-tree="synergy"]').trigger('click')
    expect(wrapper.findAll('.hall-map [data-hall-node]')).toHaveLength(6)
    expect(wrapper.get('[data-hall-confirm]').attributes('disabled')).toBeDefined()
    expect(state.embers).toBe(50000)
    wrapper.unmount()
  })
})

it('only enables purchase events for a writable isolated V4 state', async () => {
  const state = createMetaState()
  state.version = 4; state.hall = {ownership:{},attunement:{universal:[],hero:{},resonance:null}}
  state.research.power = 1; state.embers = 500
  const wrapper = mount(HallTalentExplorer,{props:{state,hero:'knight',writable:true}})
  await wrapper.get('[data-hall-inspect="offense-edge"]').trigger('click')
  await wrapper.get('[data-hall-confirm]').trigger('click')
  expect(wrapper.emitted('purchase')).toEqual([['offense-edge',0]])
  expect(state.embers).toBe(500)
  await wrapper.setProps({writable:false})
  expect(wrapper.get('[data-hall-confirm]').attributes('disabled')).toBeDefined()
  wrapper.unmount()
})

it('distinguishes owned from active resonance and lets any equipped slot be removed', async () => {
  const state=createMetaState()
  state.version=4;state.hall={ownership:{'offense-war-master':1,'synergy-blade-and-bastion':1},attunement:{universal:['offense-war-master'],hero:{},resonance:'synergy-blade-and-bastion'}}
  const wrapper=mount(HallTalentExplorer,{props:{state,hero:'knight',writable:true}})
  const slot=wrapper.get('[data-es4-active-slot="synergy-blade-and-bastion"]')
  expect(slot.text()).toMatch(/條件未滿足|Inactive/)
  await slot.trigger('click')
  expect(wrapper.emitted('attune')).toEqual([[['offense-war-master'],null,null]])
  wrapper.unmount()
})

it('shows current and next contributions without spending or inventing a next rank at MAX', async () => {
  const state=createMetaState()
  state.version=4;state.hall={ownership:{'offense-edge':2},attunement:{universal:[],hero:{},resonance:null}}
  const wrapper=mount(HallTalentExplorer,{props:{state,hero:'knight'}})
  expect(wrapper.get('.hall-comparison').text()).toContain('+2%')
  expect(wrapper.get('.hall-comparison').text()).toContain('+3%')
  await wrapper.setProps({state:{...state,hall:{...state.hall,ownership:{'offense-edge':5}}}})
  expect(wrapper.get('.hall-comparison').text()).toContain('+5%')
  expect(wrapper.findAll('.hall-comparison b')).toHaveLength(1)
  wrapper.unmount()
})

it('jumps from resonance to its prerequisite, then routes original research to the parent', async () => {
  const wrapper=mount(HallTalentExplorer,{props:{state:createMetaState(),hero:'knight'}})
  await wrapper.get('[data-es4-tree="synergy"]').trigger('click')
  await wrapper.get('[data-hall-inspect="synergy-blade-and-bastion"]').trigger('click')
  await wrapper.get('[data-hall-prerequisite="offense-war-master"]').trigger('click')
  expect(wrapper.get('[data-es4-tree="discipline"]').attributes('aria-selected')).toBe('true')
  expect(wrapper.get('[data-es4-discipline="offense"]').attributes('aria-selected')).toBe('true')
  expect(wrapper.get('[data-hall-inspect="offense-war-master"]').attributes('aria-pressed')).toBe('true')
  await wrapper.get('[data-hall-inspect="offense-edge"]').trigger('click')
  await wrapper.get('[data-hall-prerequisite="power"]').trigger('click')
  expect(wrapper.emitted('corePrerequisite')).toEqual([['power']])
  wrapper.unmount()
})

it('animates only an acknowledged equip or release, never a click or initial hydration',async()=>{
  vi.useFakeTimers()
  const state=createMetaState()
  state.version=4;state.hall={ownership:{'offense-war-master':1},attunement:{universal:[],hero:{},resonance:null}}
  const wrapper=mount(HallTalentExplorer,{props:{state,hero:'knight',writable:true}})
  try {
    await wrapper.get('[data-es4-attune="offense-war-master"]').trigger('click')
    expect(wrapper.find('[data-hall-attunement-fx]').exists()).toBe(false)
    const equipped={...state,hall:{...state.hall,attunement:{universal:['offense-war-master'],hero:{},resonance:null}}}
    await wrapper.setProps({state:equipped})
    expect(wrapper.get('[data-hall-attunement-fx]').attributes('data-hall-attunement-fx')).toBe('keystone')
    await wrapper.get('[data-es4-active-slot="offense-war-master"]').trigger('click')
    await wrapper.setProps({state})
    expect(wrapper.get('[data-hall-attunement-fx]').attributes('data-hall-attunement-fx')).toBe('release')
    vi.advanceTimersByTime(1300)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-hall-attunement-fx]').exists()).toBe(false)
    await wrapper.setProps({state:equipped})
    expect(wrapper.find('[data-hall-attunement-fx]').exists()).toBe(false)
  }finally{wrapper.unmount();vi.useRealTimers()}
})

it('reserves the feedback region without replacing the attunement buttons or pretending success',()=>{
  const state=createMetaState()
  state.version=4;state.hall={ownership:{'offense-war-master':1},attunement:{universal:[],hero:{},resonance:null}}
  const wrapper=mount(HallTalentExplorer,{props:{state,hero:'knight',writable:true}})
  expect(wrapper.find('.es4-attune-status').exists()).toBe(true)
  expect(wrapper.find('[data-hall-attunement-fx]').exists()).toBe(false)
  expect(wrapper.find('[data-es4-attune="offense-war-master"]').exists()).toBe(true)
  wrapper.unmount()
})


it('renders every ES4 talent with its own WebP and the shared loading state', async () => {
  const urls = import.meta.glob<string>('/src/assets/es4/hall/*.webp', { eager: true, query: '?url', import: 'default' })
  const wrapper = mount(HallTalentExplorer, { props: { state: createMetaState(), hero: 'knight' } })
  try {
    const seen = new Set<string>()
    for (const group of HALL_GROUPS) {
      await wrapper.get('[data-es4-tree="' + group.kind + '"]').trigger('click')
      await wrapper.get('[data-es4-discipline="' + group.id + '"]').trigger('click')
      for (const node of HALL_TALENTS.filter(n => n.group === group.id)) {
        const expected = urls['/src/assets/es4/hall/' + node.id + '@3x.webp']
        expect(expected, node.id).toBeTruthy()
        const image = wrapper.get('[data-hall-node="' + node.id + '"] img')
        expect(image.attributes('src'), node.id).toBe(expected)
        expect(image.attributes('data-es2-image-state'), node.id).toBeDefined()
        await wrapper.get('[data-hall-inspect="' + node.id + '"]').trigger('click')
        expect(wrapper.get('.hall-detail-emblem img').attributes('src')).toBe(expected)
        expect(wrapper.get('.hall-detail-emblem img').attributes('data-es2-image-state')).toBeDefined()
        seen.add(node.id)
      }
      for (const image of wrapper.findAll('.es4-medal img')) {
        expect(Object.values(urls)).toContain(image.attributes('src'))
        expect(image.attributes('data-es2-image-state')).toBeDefined()
      }
    }
    expect(seen.size).toBe(72)
  } finally { wrapper.unmount() }
})

it('previews desktop routes without changing the committed group, node or transactions', async () => {
  vi.stubGlobal('matchMedia', vi.fn((media:string) => ({ matches: true, media, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
  const state=createMetaState()
  state.version=4;state.embers=50000;state.research.power=1
  state.hall={ownership:{},attunement:{universal:[],hero:{},resonance:null}}
  const wrapper=mount(HallTalentExplorer,{props:{state,hero:'knight',writable:true}})
  try {
    const offense=wrapper.get('[data-es4-discipline="offense"]')
    const defense=wrapper.get('[data-es4-discipline="defense"]')
    const arcana=wrapper.get('[data-es4-discipline="arcana"]')
    const original=HALL_TALENTS.filter(n=>n.group==='offense')[1]!.id
    await wrapper.get('[data-hall-inspect="'+original+'"]').trigger('click')
    await defense.trigger('pointerenter',{pointerType:'mouse'})
    expect(defense.attributes('data-es4-hover-preview')).toBe('true')
    expect(offense.attributes('aria-selected')).toBe('true')
    expect(defense.attributes('aria-selected')).toBe('false')
    expect(wrapper.find('[data-es4-route-preview] [data-hall-node="defense-armor"]').exists()).toBe(true)
    expect(wrapper.get('[data-es4-route-preview] [data-hall-confirm]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-es4-route-preview] [data-hall-confirm]').trigger('click')
    expect(wrapper.emitted('purchase')).toBeUndefined()
    await defense.trigger('pointerleave',{pointerType:'mouse'})
    expect(wrapper.find('[data-es4-route-preview]').exists()).toBe(false)
    expect(wrapper.get('[data-hall-inspect="'+original+'"]').attributes('aria-pressed')).toBe('true')
    await arcana.trigger('pointerenter',{pointerType:'mouse'})
    await arcana.trigger('click')
    await arcana.trigger('pointerleave',{pointerType:'mouse'})
    expect(arcana.attributes('aria-selected')).toBe('true')
    expect(wrapper.find('[data-es4-route-preview]').exists()).toBe(false)
    expect(wrapper.find('[data-hall-node="arcana-focus"]').exists()).toBe(true)
    await defense.trigger('pointerenter',{pointerType:'touch'})
    expect(wrapper.find('[data-es4-route-preview]').exists()).toBe(false)
    await defense.trigger('click')
    expect(defense.attributes('aria-selected')).toBe('true')
    await defense.trigger('keydown',{key:'ArrowRight'})
    expect(arcana.attributes('aria-selected')).toBe('true')
    await wrapper.get('[data-es4-discipline="offense"]').trigger('pointerenter',{pointerType:'mouse'})
    await wrapper.get('[data-es4-tree="hero"]').trigger('click')
    expect(wrapper.find('[data-es4-route-preview]').exists()).toBe(false)
    await wrapper.get('[data-es4-tree="discipline"]').trigger('click')
    expect(wrapper.get('[data-es4-discipline="arcana"]').attributes('aria-selected')).toBe('true')
    expect(wrapper.emitted('attune')).toBeUndefined()
    expect(state.embers).toBe(50000)
  } finally {wrapper.unmount();vi.unstubAllGlobals()}
})

it('ignores synthetic hover on coarse-pointer devices and keeps click navigation', async () => {
  vi.stubGlobal('matchMedia', vi.fn((media:string) => ({ matches: false, media })))
  const wrapper=mount(HallTalentExplorer,{props:{state:createMetaState(),hero:'knight'}})
  try {
    const defense=wrapper.get('[data-es4-discipline="defense"]')
    await defense.trigger('pointerenter',{pointerType:'mouse'})
    expect(wrapper.find('[data-es4-route-preview]').exists()).toBe(false)
    expect(wrapper.get('[data-es4-discipline="offense"]').attributes('aria-selected')).toBe('true')
    await defense.trigger('click')
    expect(defense.attributes('aria-selected')).toBe('true')
  } finally {wrapper.unmount();vi.unstubAllGlobals()}
})
