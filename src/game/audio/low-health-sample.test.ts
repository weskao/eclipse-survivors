import { expect, it } from 'vitest'
import { LOW_HEALTH_SAMPLE_SECONDS, renderLowHealthSample } from './low-health-sample'

const rms = (samples: Float32Array): number =>
  Math.sqrt(samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length)

it.each([22050, 44100, 48000])('renders an audible, finite low-HP warning at %s Hz', rate => {
  const pcm = renderLowHealthSample(rate)
  const segment = (start: number, end: number) => pcm.subarray(Math.round(rate * start), Math.round(rate * end))
  expect(LOW_HEALTH_SAMPLE_SECONDS).toBe(1.92)
  expect(pcm.length).toBe(Math.ceil(rate * LOW_HEALTH_SAMPLE_SECONDS))
  expect(pcm[0]).toBe(0)
  expect(pcm.at(-1)).toBe(0)
  let peak = 0
  for (const sample of pcm) {
    if (!Number.isFinite(sample)) throw new Error('non-finite PCM')
    peak = Math.max(peak, Math.abs(sample))
  }
  expect(peak).toBeGreaterThan(.4)
  expect(peak).toBeLessThan(.70)
  const attack = segment(0, .35)
  expect(rms(attack)).toBeGreaterThan(.12)
  // A first difference emphasizes the midrange over the low heartbeat.
  const differences = attack.subarray(1).map((sample, i) => sample - attack[i]!)
  expect(rms(differences) * rate / 44100).toBeGreaterThan(.005)
  expect(rms(segment(1.10, 1.50))).toBeGreaterThan(.05)
  expect(rms(segment(1.80, 1.90))).toBeLessThan(.004)
  expect(pcm).toEqual(renderLowHealthSample(rate))
})
