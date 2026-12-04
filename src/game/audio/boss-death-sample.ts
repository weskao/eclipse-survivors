import type { BossId } from '../content/bosses/definitions'

/** Original elemental death Foley; distinct from phase changes and victory music. */
export const BOSS_DEATH_PROFILES = {
  'abyss-monarch': { seconds: 1.85, root: 48, grit: .48, metal: .16, choir: .18, seed: 1831, decay: 3.8 },
  'frost-sovereign': { seconds: 1.55, root: 92, grit: .25, metal: .85, choir: .08, seed: 1837, decay: 5.3 },
  'infernal-titan': { seconds: 1.95, root: 42, grit: .95, metal: .25, choir: .05, seed: 1847, decay: 3.3 },
  'eclipse-seraph': { seconds: 2.25, root: 73.42, grit: .18, metal: .42, choir: .85, seed: 1861, decay: 2.8 },
} as const satisfies Record<BossId, { seconds: number; root: number; grit: number; metal: number; choir: number; seed: number; decay: number }>

export function renderBossDeathSample(id: BossId, rate: number): Float32Array {
  const p = BOSS_DEATH_PROFILES[id], pcm = new Float32Array(Math.ceil(rate * p.seconds))
  const tau = Math.PI * 2, pole = 1 - Math.exp(-tau * 650 / rate)
  const echo = Math.max(1, Math.round(rate * .093))
  let seed: number = p.seed, low = 0, dc = 0, peak = 0
  for (let i = 0; i < pcm.length; i++) {
    const t = i / rate
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const noise = seed / 2147483648 - 1
    low += (noise - low) * pole
    const body = Math.sin(tau * (p.root * t + 2.5 * (1 - Math.exp(-t * 11))))
    const weight = (body + .32 * Math.sin(tau * p.root * 2.07 * t)) * Math.exp(-t * p.decay)
    const crack = p.grit * ((noise - low) * Math.exp(-t * 22) + low * Math.exp(-t * 4.5))
    const shards = p.metal * (Math.sin(tau * p.root * 9.17 * t) * Math.exp(-t * 7) +
      .51 * Math.sin(tau * p.root * 14.38 * t) * Math.exp(-t * 11))
    const u = Math.max(0, t - .13)
    const chorus = p.choir * (Math.sin(tau * p.root * 2 * u) + .64 * Math.sin(tau * p.root * 3 * u) +
      .38 * Math.sin(tau * p.root * 3.75 * u)) * (1 - Math.exp(-u * 12)) * Math.exp(-u * 2.8)
    const attack = Math.min(1, t / .009)
    const tail = Math.min(1, (pcm.length - 1 - i) / (rate * .16))
    const room = i >= echo ? pcm[i - echo]! * .16 : 0
    const raw = Math.tanh(attack * (.61 * weight + .54 * crack + .24 * shards + .25 * chorus) + room)
    dc += (raw - dc) * (1 - Math.exp(-tau * 24 / rate))
    pcm[i] = (raw - dc) * tail
    peak = Math.max(peak, Math.abs(pcm[i]!))
  }
  if (peak > 0) for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! * .72 / peak
  return pcm
}
