import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { createEngine } from '../game/engine'
import { useCloudWallet } from './use-cloud-wallet'
import * as cloudRuntimeModule from './cloud-runtime'

describe('Build Lab account isolation', () => {
  it('does not initialize auth-only Firebase in the isolated training app', async () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_ES4_HALL', '1')
    vi.stubEnv('VITE_ES2_UNLOCKED', '1')
    vi.stubEnv('VITE_ES2_FIREBASE_EMULATOR', '0')
    const runtime = vi.spyOn(cloudRuntimeModule, 'cloudRuntime').mockReturnValue({ mode: 'auth-only', config: 'not a Firebase config' })
    try {
      const engine = createEngine({ buildLab: true })
      let cloud!: ReturnType<typeof useCloudWallet>
      const wrapper = mount(defineComponent({
        setup() { cloud = useCloudWallet(engine); return () => null },
      }))
      try {
        expect(cloud.status.value).toBe('unavailable')
        expect(cloud.available.value).toBe(false)
        expect(cloud.busy.value).toBe(false)
        await cloud.login()
        expect(cloud.status.value).toBe('unavailable')
      } finally { wrapper.unmount() }
    } finally {
      runtime.mockRestore()
      vi.unstubAllEnvs()
    }
  })
})
