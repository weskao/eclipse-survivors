import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { getLocale, setLocale } from '../../../i18n'
import Es2DifficultyPreview from './Es2DifficultyPreview.vue'

describe('Stage 02 reward-free preview selector', () => {
  it('uses translated copy, resolved modifiers and native keyboard-operable buttons', async () => {
    const previous = getLocale()
    const wrapper = mount(Es2DifficultyPreview, { props: { mode: 'quick', value: 'd1' } })
    try {
      for (const language of ['zh-TW', 'en'] as const) {
        setLocale(language)
        await wrapper.vm.$nextTick()
        expect(wrapper.get('h3').text()).toBe(language === 'en' ? 'Difficulty playtest' : '難度試玩')
        expect(wrapper.get('[data-es5-preview-notice]').text()).toBe(language === 'en' ? 'Candidate rules · No permanent rewards' : '候選規則 · 不發放永久獎勵')
        expect(wrapper.get('[data-es5-difficulty="d1"]').attributes('aria-pressed')).toBe('true')
        expect(wrapper.get('[data-es5-difficulty="d2"]').element.tagName).toBe('BUTTON')
      }
      await wrapper.get('[data-es5-difficulty="d2"]').trigger('click')
      expect(wrapper.emitted('select')).toEqual([['d2']])
      await wrapper.setProps({ mode: 'boss-rush', value: 'd0' })
      expect(wrapper.get('[data-es5-difficulty="d0"]').attributes('disabled')).toBeDefined()
      expect(wrapper.get('[role="status"]').text()).toBe('This difficulty is incompatible with the current expedition')
      expect(wrapper.find('[data-es5-modifiers]').exists()).toBe(false)
    } finally { wrapper.unmount(); setLocale(previous) }
  })
})
