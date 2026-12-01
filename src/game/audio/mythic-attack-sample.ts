export type TrialBoss = 'abyss-monarch' | 'frost-sovereign' | 'infernal-titan' | 'eclipse-seraph'
const palette = {
  'abyss-monarch': [49, 1.414, .62, .18, 8317],
  'frost-sovereign': [98, 1.5, .18, .78, 8329],
  'infernal-titan': [43.65, 1.335, .88, .32, 8353],
  'eclipse-seraph': [73.42, 1.498, .28, .58, 8363],
} as const

/** Original elemental warning/impact, independent of gameplay randomness. */
export function renderMythicAttack(boss: TrialBoss, phase: 1|2|3, stage: 'warning'|'release', rate: number, seconds: number): Float32Array {
  const [root, interval, grit, metal, initial] = palette[boss]
  const length = Math.round(rate * seconds), pcm = new Float32Array(length)
  const tau = Math.PI * 2, warning = stage === 'warning', pitch = root * (1 + .12 * (phase - 1))
  let seed = initial + phase, low = 0, peak = 0
  const pole = 1 - Math.exp(-tau * 650 / rate)
  for (let i = 0; i < length; i++) {
    const t = i / rate, u = i / Math.max(1,length - 1)
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    const noise = seed / 2147483648 - 1
    low += (noise - low) * pole
    const angle = tau * pitch * (warning ? t * (1 + .8 * u) : t + 1.6 * (1 - Math.exp(-t * 12)) / pitch)
    const pulse = .65 + .35 * Math.cos(tau * (phase + 1) * u)
    const envelope = warning ? (.16 + .84 * u ** 2) * pulse : Math.exp(-t * 4.7) * (1 - Math.exp(-t * 160))
    const body = Math.sin(angle) * .46 + Math.sin(angle * interval) * .22 + Math.sin(angle * 2) * .16
    const detail = (Math.sin(angle * 7.13) * .14 + Math.sin(angle * 11.27) * .09) * metal + (warning ? noise - low : low) * grit * .25
    const fade = Math.min(1, i / (rate * .012), (length - 1 - i) / (rate * .065))
    const value = Math.tanh((body + detail) * envelope) * fade
    pcm[i] = value; peak = Math.max(peak,Math.abs(value))
  }
  const gain = peak ? (warning ? .48 : .72) / peak : 0
  for (let i = 0; i < length; i++) pcm[i] = pcm[i]! * gain
  if (length) { pcm[0] = 0; pcm[length - 1] = 0 }
  return pcm
}
