// Original procedural sound design for the ten ES5 evolved enemies. The bank
// is rendered ahead of combat into mono buffers on the existing SFX context.
// Recipe order is the stable index from es5-variant-sfx.ts, not encounter RNG.
export const ES5_VARIANT_FOLEY_STAGES = ['warning', 'release', 'death'] as const
export type Es5VariantFoleyStage = typeof ES5_VARIANT_FOLEY_STAGES[number]

interface Material {
  root: number
  sweep: number
  ring: number
  partial: number
  brightness: number
  grain: number
  weight: number
  repeats: number
}
const materials = [
  // Twin blade, low choral staff, taut bowstring, spore body, plated ward.
  { root: 292, sweep: 1.9, ring: .34, partial: 2.43, brightness: 3400, grain: .64, weight: .28, repeats: 2 },
  { root: 159, sweep: .75, ring: .72, partial: 1.48, brightness: 1050, grain: .28, weight: .55, repeats: 2 },
  { root: 418, sweep: 1.4, ring: .32, partial: 2.75, brightness: 4500, grain: .44, weight: .25, repeats: 1 },
  { root: 111, sweep: .45, ring: .14, partial: 1.85, brightness: 910, grain: .82, weight: .82, repeats: 3 },
  { root: 255, sweep: .58, ring: .83, partial: 2.32, brightness: 2800, grain: .45, weight: .64, repeats: 1 },
  // Vacuum cloak, ignition and stone, ice lattice, iron axe, crystal cannon.
  { root: 194, sweep: 2.2, ring: .49, partial: 1.31, brightness: 1500, grain: .57, weight: .37, repeats: 1 },
  { root: 137, sweep: .39, ring: .21, partial: 1.94, brightness: 2450, grain: .91, weight: .96, repeats: 3 },
  { root: 512, sweep: .91, ring: .79, partial: 2.63, brightness: 4900, grain: .44, weight: .24, repeats: 3 },
  { root: 124, sweep: .55, ring: .36, partial: 2.26, brightness: 1900, grain: .65, weight: .94, repeats: 1 },
  { root: 236, sweep: 1.6, ring: .76, partial: 1.68, brightness: 3700, grain: .59, weight: .75, repeats: 2 },
] as const satisfies readonly Material[]

export const ES5_VARIANT_FOLEY_COUNT = materials.length
const TAU = 2 * Math.PI
const lengthByStage: Record<Es5VariantFoleyStage, number> = { warning: .34, release: .39, death: .47 }

export function isEs5VariantFoleyIndex(index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < ES5_VARIANT_FOLEY_COUNT
}

function tap(t: number, delay: number, speed: number): number {
  const d = t - delay
  return d > 0 ? (1 - Math.exp(-d * 900)) * Math.exp(-d * speed) : 0
}

export function renderEs5VariantFoley(stage: Es5VariantFoleyStage, index: number, rate: number): Float32Array | undefined {
  if (!isEs5VariantFoleyIndex(index) || !Number.isFinite(rate) || rate < 8000 || rate > 192000) return
  const material = materials[index]!
  const duration = lengthByStage[stage]
  const pcm = new Float32Array(Math.floor(rate * duration))
  const anticipation = stage === 'warning', fall = stage === 'death'
  let rng = 0x76dc71c7 ^ Math.imul(index + 1, 0x9e3779b1) ^ (anticipation ? 0x96098418 : fall ? 0xfbb53342 : 0x4b0aef23)
  let slow = 0, fast = 0, phase = 0, dc = 0
  const fastCoeff = 1 - Math.exp(-TAU * Math.min(rate * .42, material.brightness) / rate)
  const slowCoeff = 1 - Math.exp(-TAU * (175 + material.weight * 235) / rate)
  const dcCoeff = 1 - Math.exp(-TAU * 26 / rate)
  const reflection = Math.round(rate * (.018 + index * .0022))

  for (let i = 1; i < pcm.length - 1; i++) {
    const t = i / rate, u = t / duration
    rng ^= rng << 13; rng ^= rng >>> 17; rng ^= rng << 5
    const noise = (rng >>> 0) / 0x80000000 - 1
    fast += (noise - fast) * fastCoeff
    slow += (noise - slow) * slowCoeff
    const surface = fast - slow
    const flicker = .65 + .35 * Math.sin(TAU * (5 + index * .38) * t + (index % 3))
    const motion = anticipation ? .61 + material.sweep * u * .68
      : fall ? .92 - .48 * u + material.sweep * .12 : .63 + material.sweep * Math.exp(-t * 19)
    phase += TAU * material.root * motion / rate
    const shimmer = Math.sin(phase * material.partial + Math.sin(phase * .29) * (material.sweep + .1))
    const tone = Math.sin(phase) * .63
      + shimmer * material.ring * .44 + Math.sin(phase * (material.partial + .69)) * material.ring * .15
    const start = Math.min(1, t / .006)
    const detail = surface * material.grain * (.21 + 1.14 * tap(t, anticipation ? .13 : .003, 49))
      + slow * material.weight * tap(t, fall ? .08 : .011, 16) * 1.28
    let accents = 0
    for (let event = 1; event < material.repeats; event++) {
      const delay = (anticipation ? .1 : fall ? .079 : .031) * event
      accents += tap(t, delay, 31) * surface * (.59 / event)
    }
    const body = Math.sin(phase * .48) * material.weight * (fall ? tap(t, .091, 13) : tap(t, .005, 18)) * .47
    const envelope = anticipation
      ? (Math.sin(Math.PI * u) ** .8) * (.33 + .47 * u)
      : Math.exp(-t * (fall ? 5.7 : 8.4)) * (.92 - .45 * u)
    const tail = Math.min(1, (pcm.length - 1 - i) / (rate * .041))
    const wet = i >= reflection ? pcm[i - reflection]! * (.14 + material.ring * .06) : 0
    const raw = start * envelope * (tone * .48 * flicker + detail + accents + body) + wet
    dc += (raw - dc) * dcCoeff
    pcm[i] = Math.tanh((raw - dc) * (anticipation ? 1.06 : 1.31)) * (anticipation ? .56 : .77) * tail
  }
  return pcm
}
