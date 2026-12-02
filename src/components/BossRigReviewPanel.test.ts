import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { Engine } from '../game/engine'
import BossRigReviewPanel from './BossRigReviewPanel.vue'

describe('boss rig DEV action panel', () => {
  it('stages a specific phase, and never asks for unsupported candidate art', async () => {
    const stageBossRigQa = vi.fn(() => true)
    const stageBossRigCandidateQa = vi.fn(() => true)
    const engine = { testApi: { bossRigQa: null, stageBossRigQa, stageBossRigCandidateQa } } as unknown as Engine
    const wrapper = mount(BossRigReviewPanel, { props: { engine } })
    try {
      const chooseBoss = wrapper.get('[data-es4-boss-rig-boss]')
      const choosePhase = wrapper.get('[data-es4-boss-rig-phase]')
      const candidate = wrapper.get('[data-es4-boss-rig-preview]')
      await choosePhase.setValue('3')
      await candidate.trigger('click')
      expect(stageBossRigCandidateQa).toHaveBeenCalledExactlyOnceWith('eclipse-seraph', 3)

      await choosePhase.setValue('2')
      expect(candidate.attributes('disabled')).toBeDefined()
      await choosePhase.setValue('1')
      await chooseBoss.setValue('frost-sovereign')
      expect(candidate.attributes('disabled')).toBeDefined()
      await wrapper.findAll('button')[0]!.trigger('click')
      expect(stageBossRigQa).toHaveBeenCalledExactlyOnceWith('frost-sovereign', 1)
      expect(stageBossRigCandidateQa).toHaveBeenCalledTimes(1)
      await chooseBoss.setValue('abyss-monarch')
      expect(candidate.attributes('disabled')).toBeUndefined()
      await candidate.trigger('click')
      expect(stageBossRigCandidateQa).toHaveBeenLastCalledWith('abyss-monarch', 1)
    } finally {
      wrapper.unmount()
    }
  })
})
