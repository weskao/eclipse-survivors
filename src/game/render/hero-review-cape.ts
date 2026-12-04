import type { HeroId } from '../types'

type Point = readonly [number, number]
type Rect = readonly [number, number, number, number]
type CapeContext = Pick<CanvasRenderingContext2D, 'save' | 'restore' | 'transform' | 'drawImage'>

export const HERO_REVIEW_CAPE_BAND_COUNT = 9

const directions = [
  [1, 0], [Math.SQRT1_2, Math.SQRT1_2], [0, 1], [-Math.SQRT1_2, Math.SQRT1_2],
  [-1, 0], [-Math.SQRT1_2, -Math.SQRT1_2], [0, -1], [Math.SQRT1_2, -Math.SQRT1_2],
] as const

const cloth = {
  ranger: { force: 1, delay: .35, fastening: .19 },
  knight: { force: .79, delay: .39, fastening: .22 },
  wizard: { force: .72, delay: .41, fastening: .22 },
  shadowblade: { force: .94, delay: .33, fastening: .24 },
  'crimson-paladin': { force: .78, delay: .44, fastening: .21 },
} as const
type CapeHero = keyof typeof cloth
const hasCape = (hero: HeroId): hero is CapeHero => Object.prototype.hasOwnProperty.call(cloth, hero)

/** Summoner's 'cape' tiles in the front and side manifests are waist-mounted
 * dress/train panels. Rear manifests split the same skirt into contiguously
 * cropped strips. They keep the separately authored dress mechanics. */
export function isHeroReviewCape(hero: HeroId, boneName?: string): boolean {
  return hasCape(hero) && boneName === 'cape'
}

const wave = (phase: number) => Math.sin(2 * Math.PI * phase)
const unit = (value: number) => Math.min(1, Math.max(0, value))
const signed = (value: number) => Math.min(1, Math.max(-1, value))

/** Reference for the eight painted views, in Battle CSS pixels. The wave
 * travels down the fabric, rather than rotating the whole cape as a board. */
export function sampleHeroReviewCape(hero: HeroId, direction: number, phase: number, depth: number, travel?: Point): Point {
  if (!hasCape(hero)) return [0, 0]
  const { force, fastening, delay } = cloth[hero]
  const [dirX, dirY] = directions[direction] ?? [0, 0]
  // Turn lag uses a convex blend of signed screen-space travel vectors. Do
  // not normalize it: on a reversal the old load should briefly fall away.
  const dx = Number.isFinite(travel?.[0]) ? signed(travel![0]) : dirX
  const dy = Number.isFinite(travel?.[1]) ? signed(travel![1]) : dirY
  // Protect the painted shoulder fastening even on rear atlases whose crop
  // includes a larger amount of transparent space above the fastening.
  const t = unit((depth - fastening) / (1 - fastening))
  const sail = force * t * t * (3 - 2 * t)
  const pitch = phase - .08 - delay * t
  const lateralWave = wave(pitch) * (7.7 - 2.1 * Math.abs(dx)) + wave(2 * pitch + .28) * 1.7
  const liftWave = wave(2 * pitch + .13) * 2.2 + wave(pitch - .17) * 1.4
  return [
    sail * (-dx * 9.1 + lateralWave),
    sail * (-3.4 - dy * 5.2 + liftWave),
  ]
}

/**
 * The three left-facing Ranger paintings have an unusually high free edge.
 * Set the panel under gravity around its clasp rather than swinging the
 * attachment itself. These are local axes: positive X extends behind the
 * actor in SW/W/NW, so the exposed edge drops while (0,0) stays put.
 */
export function rangerCapeCollarFit(hero: HeroId, direction: number): Point | undefined {
  if (hero !== 'ranger') return
  if (direction === 3) return [.87, .47]
  if (direction === 4) return [.87, .37]
  if (direction === 5) return [.91, .30]
}
/** Deform the existing painted tile in small affine bands with shared
 * vertices. Top anchors never move; the attached clothing and other bones
 * still use their original transforms. No temporary surface or texture. */
export function drawHeroReviewCape(
  ctx: CapeContext,
  image: CanvasImageSource,
  rect: Rect,
  destination: Rect,
  hero: HeroId,
  direction: number,
  phase: number,
  mix: number,
  scale: Point,
  travel?: Point,
): boolean {
  const [sx, sy, sw, sh] = rect
  const [x, y, w, h] = destination
  if (!hasCape(hero) || !directions[direction]) return false
  if (!scale.every(value => Number.isFinite(value) && value > 0)) return false
  const fit = rangerCapeCollarFit(hero, direction)
  const moving = mix > 0 && sh >= HERO_REVIEW_CAPE_BAND_COUNT && Number.isFinite(phase)
  if (!fit && !moving) return false
  if (fit) {
    ctx.save()
    // Apply once for all strips, so their shared vertices stay coincident.
    ctx.transform(fit[0], fit[1] * scale[0] / scale[1], 0, 1, 0, 0)
  }
  if (!moving) {
    ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h)
    if (fit) ctx.restore()
    return true
  }
  const force = unit(mix)
  let row = 0
  let offset = sampleHeroReviewCape(hero, direction, phase, 0, travel)
  for (let band = 1; band <= HERO_REVIEW_CAPE_BAND_COUNT; band++) {
    const next = Math.floor(band * sh / HERO_REVIEW_CAPE_BAND_COUNT)
    const depth = row / sh
    const nextDepth = next / sh
    const nextOffset = sampleHeroReviewCape(hero, direction, phase, nextDepth, travel)
    const height = (nextDepth - depth) * h
    const dx = (nextOffset[0] - offset[0]) * force / scale[0]
    const dy = (nextOffset[1] - offset[1]) * force / scale[1]
    ctx.save()
    ctx.transform(1, 0, dx / height, 1 + dy / height,
      x + offset[0] * force / scale[0], y + depth * h + offset[1] * force / scale[1])
    ctx.drawImage(image, sx, sy + row, sw, next - row, 0, 0, w, height)
    ctx.restore()
    row = next
    offset = nextOffset
  }
  if (fit) ctx.restore()
  return true
}
