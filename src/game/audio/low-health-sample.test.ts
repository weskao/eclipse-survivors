import { expect, it } from 'vitest'
import { renderLowHealthSample } from './low-health-sample'

it.each([22050, 44100, 48000])('renders a deterministic bounded soft one-shot at %s Hz', rate => {
  const pcm = renderLowHealthSample(rate)
  expect(pcm.length).toBe(Math.ceil(rate * 1.18))
  expect(pcm[0]).toBe(0)
  expect(pcm.at(-1)).toBe(0)
  let peak = 0
  for (const sample of pcm) {
    if (!Number.isFinite(sample)) throw new Error('non-finite PCM')
    peak = Math.max(peak, Math.abs(sample))
  }
  expect(peak).toBeGreaterThan(.1)
  expect(peak).toBeLessThan(.85)
  expect(pcm).toEqual(renderLowHealthSample(rate))
})
