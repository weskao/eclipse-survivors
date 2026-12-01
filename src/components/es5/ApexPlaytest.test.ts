import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ApexPlaytest from './ApexPlaytest.vue'

describe('Apex isolated launcher', () => {
  it('offers all four trial categories and selects the canonical mythic boss', async () => {
    const wrapper = mount(ApexPlaytest)
    try {
      expect(wrapper.findAll('[data-apex-kind]').map(w => w.attributes('data-apex-kind'))).toEqual(['fair','hero','mythic','daily'])
      expect(wrapper.findAll('[data-apex-budget]').map(w => w.text())).toEqual(['15','30','50'])
      expect(wrapper.get('[data-apex-rank="power"]').text()).toBe('0')
      await wrapper.get('[data-apex-add="power"]').trigger('click')
      expect(wrapper.get('[data-apex-rank="power"]').text()).toBe('1')
      await wrapper.get('[data-apex-kind="hero"]').trigger('click')
      expect(wrapper.find('[data-apex-rank="power"]').exists()).toBe(false)
      await wrapper.get('[data-apex-kind="mythic"]').trigger('click')
      expect(wrapper.findAll('[data-apex-boss]')).toHaveLength(4)
      await wrapper.get('[data-apex-boss="infernal-titan"]').trigger('click')
      expect(wrapper.get('[data-apex-boss="infernal-titan"]').attributes('aria-pressed')).toBe('true')
      expect(wrapper.get('[data-apex-rules]').text()).toContain('apex-mythic-v1')
      expect(wrapper.find('[data-apex-rank="power"]').exists()).toBe(false)
      expect(wrapper.get('[data-apex-launch]').attributes('disabled')).toBeUndefined()
      await wrapper.get('[data-apex-kind="daily"]').trigger('click')
      expect(wrapper.find('[data-apex-hero]').exists()).toBe(false)
      expect(wrapper.get('[data-apex-rules]').text()).toContain('apex-daily-v1')
      expect(wrapper.get('[data-apex-launch]').attributes('disabled')).toBeUndefined()
    } finally { wrapper.unmount() }
  })
})
