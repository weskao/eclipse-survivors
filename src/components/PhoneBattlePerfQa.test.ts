import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import PhoneBattlePerfQa from './PhoneBattlePerfQa.vue'

afterEach(() => vi.unstubAllGlobals())

function start() {
  let pending: FrameRequestCallback | undefined
  let runSeconds = 14.5
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    pending = callback
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => { pending = undefined })
  const frame = (timestamp: number, battleTime: number) => {
    const callback = pending
    expect(callback).toBeDefined()
    pending = undefined
    runSeconds = battleTime
    callback?.(timestamp)
  }
  const makeUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test')
  const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const wrapper = mount(PhoneBattlePerfQa, {
    props: {
      inBattle: true, inLobby: false, hero: 'knight', runMode: 'quick', rig: true,
      readRunTime: () => runSeconds, setArtObserver: vi.fn(), pixiRequested: false,
    },
    global: { stubs: { Es2Dialog: { template: '<div><slot /><slot name="actions" /></div>' } } },
  })
  return { wrapper, frame, makeUrl, cleanup() { wrapper.unmount(); makeUrl.mockRestore(); revokeUrl.mockRestore() } }
}

it('exports Battle time at both real sampling callbacks, not when the sample is queued', async () => {
  const { wrapper, frame, makeUrl, cleanup } = start()
  try {
    frame(500, 15)
    frame(1000, 15.3)
    frame(20500, 33.66)
    await flushPromises()
    const report = JSON.parse((wrapper.get('[data-es4-phone-perf-report]').element as HTMLTextAreaElement).value)
    expect(report).toMatchObject({ startRunSeconds: 15, endRunSeconds: 33.66, elapsedMs: 20000 })
    expect(makeUrl).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[data-es4-phone-perf-download]').attributes('href')).toBe('blob:test')
  } finally { cleanup() }
})

it('does not save a partial Battle endpoint when interrupted', async () => {
  const { wrapper, frame, makeUrl, cleanup } = start()
  try {
    frame(500, 15)
    await wrapper.setProps({ inBattle: false, inLobby: true })
    await flushPromises()
    expect(makeUrl).not.toHaveBeenCalled()
    expect(wrapper.find('[data-es4-phone-perf-download]').exists()).toBe(false)
  } finally { cleanup() }
})
