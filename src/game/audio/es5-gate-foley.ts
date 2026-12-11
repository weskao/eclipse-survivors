/** One finite bronze gate / parchment reveal for opening the ES5 expedition picker. */
import type { SfxTone } from './sfx'

export const ES5_GATE_SCENE = 5
export const ES5_GATE_FOLEY_SECONDS = .415
export const ES5_GATE_FALLBACK: readonly SfxTone[] = [
  [55, 0, .19, .035, 'triangle'],
  [69, .024, .22, .025, 'sine'],
  [78, .094, .24, .014, 'sine'],
]

export function renderEs5GateFoley(rate: number): Float32Array {
  const pcm = new Float32Array(Math.floor(rate * ES5_GATE_FOLEY_SECONDS))
  let rng = 0x35d53113, paper = 0
  const tau = Math.PI * 2
  const delay = Math.round(rate * .032)
  const bell = (time: number, root: number, decay: number): number => time <= 0 ? 0
    : (1 - Math.exp(-time * 220)) * Math.exp(-time * decay)
      * (.70 * Math.sin(tau * root * time) + .22 * Math.sin(tau * root * 2.37 * time) + .08 * Math.sin(tau * root * 3.84 * time))
  const paperCoeff = 1 - Math.exp(-tau * 2200 / rate)
  for (let i = 1; i < pcm.length - 1; i++) {
    const t = i / rate
    rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5
    const noise = (rng >>> 0) / 0x80000000 - 1
    paper += (noise - paper) * paperCoeff
    const rustle = paper * Math.exp(-Math.abs(t - .059) * 21) * Math.min(1, t / .035)
    const resonance = i >= delay ? pcm[i - delay]! * .13 : 0
    const fade = Math.min(1, (pcm.length - 1 - i) / (rate * .063))
    pcm[i] = Math.tanh(.37 * bell(t, 196, 13) + .22 * bell(t - .027, 440, 9)
      + .104 * bell(t - .092, 739.99, 10) + rustle * .22 + resonance) * .65 * fade
  }
  return pcm
}
