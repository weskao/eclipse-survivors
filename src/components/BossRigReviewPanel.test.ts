import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { Engine } from '../game/engine'
import BossRigReviewPanel from './BossRigReviewPanel.vue'

describe('boss rig DEV action panel', () => {
  it('stages a specific phase, and never asks for unsupported candidate art', async () => {
    const stageBossRigQa = vi.fn(() => true)
    const stageBossRigCandidateQa = vi.fn(() => true)
    const setBossRigWideQa = vi.fn(() => true)
    const engine = { testApi: { bossRigQa: null, bossRigWideQa: false, setBossRigWideQa, stageBossRigQa, stageBossRigCandidateQa } } as unknown as Engine
    const wrapper = mount(BossRigReviewPanel, { props: { engine } })
    try {
      const chooseBoss = wrapper.get('[data-es4-boss-rig-boss]')
      const choosePhase = wrapper.get('[data-es4-boss-rig-phase]')
      const candidate = wrapper.get('[data-es4-boss-rig-preview]')
      for (const boss of ['eclipse-seraph', 'abyss-monarch', 'infernal-titan', 'frost-sovereign']) {
        await chooseBoss.setValue(boss)
        for (const phase of [1, 3]) {
          await choosePhase.setValue(String(phase))
          expect(candidate.attributes('disabled')).toBeUndefined()
          await candidate.trigger('click')
          expect(stageBossRigCandidateQa).toHaveBeenLastCalledWith(boss, phase)
        }
        await choosePhase.setValue('2')
        if (boss === 'infernal-titan') expect(candidate.attributes('disabled')).toBeDefined()
        else {
          expect(candidate.attributes('disabled')).toBeUndefined()
          await candidate.trigger('click')
          expect(stageBossRigCandidateQa).toHaveBeenLastCalledWith(boss, 2)
        }
      }
      expect(stageBossRigCandidateQa).toHaveBeenCalledTimes(11)
      await wrapper.get('[data-es4-boss-rig-baseline]').trigger('click')
      expect(stageBossRigQa).toHaveBeenCalledExactlyOnceWith('frost-sovereign', 2)
      const wide = wrapper.get('[data-es4-boss-rig-wide]')
      await wide.setValue(true)
      await wide.setValue(false)
      expect(setBossRigWideQa.mock.calls).toEqual([[true], [false]])
      expect(stageBossRigQa).toHaveBeenCalledTimes(1)
      expect(stageBossRigCandidateQa).toHaveBeenCalledTimes(11)
    } finally {
      wrapper.unmount()
    }
  })
})
