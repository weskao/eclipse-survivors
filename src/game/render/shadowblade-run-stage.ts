import type { HeroAnimation } from './animation'
import type { Ctx2D } from './ctx'
import type { HeroId } from '../types'

interface StrideFrame {
  readonly rect: readonly number[]
  readonly anchor: readonly number[]
  readonly floor: number
}

export interface ShadowbladeStride {
  readonly atlas: readonly number[]
  readonly tracks: Readonly<Partial<Record<number, readonly StrideFrame[]>>>
}

export function shadowbladeRunFrame(metadata: ShadowbladeStride, anim: HeroAnimation) {
  if (anim.pose !== 'run' || anim.reducedMotion || anim.special || !Number.isFinite(anim.phase)) return
  const mirrored = anim.direction === 4
  const track = metadata.tracks[mirrored ? 0 : anim.direction]
  if (!track?.length) return
  // Keep phase continuous when steering or moving across the sprite's
  // 10-tick display clock. Each of the four original contacts gets 1/4 cycle.
  const phase = ((anim.phase % 1) + 1) % 1
  const frame = track[Math.floor(phase * track.length)]
  if (frame) return { frame, mirrored }
}

export function createShadowbladeRunStage(
  url: string, metadata: ShadowbladeStride, makeImage = () => new Image(),
) {
  let image: HTMLImageElement | undefined
  let clock = -Infinity
  function clear() {
    if (image) image.src = ''
    image = undefined
    clock = -Infinity
  }
  return {
    clear,
    draw(ctx: Ctx2D, hero: HeroId, anim: HeroAnimation, now: number): boolean {
      if (hero !== 'shadowblade' || anim.reducedMotion || !Number.isFinite(now)) {
        if (image) clear()
        return false
      }
      if (now < clock) clear()
      clock = now
      const sample = shadowbladeRunFrame(metadata, anim)
      if (!sample) return false
      if (!image) {
        image = makeImage()
        image.src = url
      }
      if (!image.complete || image.naturalWidth !== metadata.atlas[0] ||
          image.naturalHeight !== metadata.atlas[1]) return false
      const { frame, mirrored } = sample
      const [x, y, w, h] = frame.rect as readonly [number, number, number, number]
      const [ax, ay] = frame.anchor as readonly [number, number]
      ctx.save()
      // Only the original twin-dagger E/W stride shares one profile. All
      // other tracks contain their own camera-facing frame pixels.
      if (mirrored) ctx.scale(-1, 1)
      ctx.drawImage(image, x, y, w, h, -ax / 3, frame.floor - ay / 3, w / 3, h / 3)
      ctx.restore()
      return true
    },
  }
}
