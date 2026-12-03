import type { HeroAnimation } from './animation'
import type { Ctx2D } from './ctx'
import type { HeroId } from '../types'

export interface ShadowbladeSideStageFrames {
  atlas: readonly number[]
  frames: readonly { rect: readonly number[]; anchor: readonly number[]; floor: number }[]
}

/** Art slots are named here, not inferred from the engine's cyclic gait phase. */
const Brake = 0, Loaded = 1, Strike = 2, Recover = 3
const CrossGuard = 4, DoubleCut = 5, Follow = 6, Ready = 7
const Dash = 8, Flinch = 9, Knee = 10, Down = 11
const SaluteIdle = 12, SaluteLift = 13, SaluteHold = 14, SaluteReturn = 15

export function shadowbladeSideFrame(anim: HeroAnimation): number | undefined {
  if (anim.reducedMotion || (anim.direction !== 0 && anim.direction !== 4) || !Number.isFinite(anim.phase)) return
  const p = anim.phase
  // Q wins over the underlying attack. Show contact near the front of its
  // existing effect window; never delay the effect or move the actor.
  if (anim.special) return p < .065 ? CrossGuard : p < .27 ? DoubleCut : p < .61 ? Follow : p < .8 ? Recover : Ready
  switch (anim.pose) {
    // The real four-frame gait remains owned by the original artwork.
    case 'run': return
    case 'idle':
      if (anim.actionStage === 'hold') return Loaded
      if (anim.actionStage === 'windup' && Number.isFinite(anim.actionPhase)) {
        return anim.actionPhase! >= .55 ? Loaded : Brake
      }
      return Ready
    case 'attack':
    case 'cast':
      return anim.actionStage === 'release' || p < .24 ? Strike : p < .67 ? Recover : Ready
    case 'dash': return p < .66 ? Dash : Brake
    case 'hurt': return p < .28 ? Flinch : p < .42 ? Brake : Ready
    case 'death': return p < .18 ? Flinch : p < .49 ? Knee : Down
    case 'victory': return p < .18 || p >= .82 ? SaluteIdle : p < .33 ? SaluteLift : p < .65 ? SaluteHold : SaluteReturn
  }
}

export function createShadowbladeSideStage(
  url: string, metadata: ShadowbladeSideStageFrames, makeImage = () => new Image(),
) {
  let image: HTMLImageElement | undefined
  let hero: HeroId | undefined
  let lastClock = NaN
  function clear() {
    if (image) image.src = ''
    image = undefined
    hero = undefined
    lastClock = NaN
  }
  return {
    clear,
    draw(ctx: Ctx2D, selected: HeroId, anim: HeroAnimation, clock: number): boolean {
      if (selected !== hero || clock < lastClock || anim.reducedMotion) clear()
      if (selected !== 'shadowblade' || anim.reducedMotion || !Number.isFinite(clock)) return false
      hero = selected
      lastClock = clock
      if (anim.direction !== 0 && anim.direction !== 4) return false
      // Warm on a side-facing run even though the original renderer owns it.
      // A pending/missing file never blanks the hero and is not retried per frame.
      if (!image) {
        image = makeImage()
        image.src = url
      }
      const slot = shadowbladeSideFrame(anim)
      const frame = slot === undefined ? undefined : metadata.frames[slot]
      if (!frame || !image.complete || image.naturalWidth !== metadata.atlas[0] ||
          image.naturalHeight !== metadata.atlas[1]) return false
      const [x, y, w, h] = frame.rect as readonly [number, number, number, number]
      const [ax, ay] = frame.anchor as readonly [number, number]
      ctx.save()
      // This twin-dagger side artwork is intentionally symmetric in grip and
      // equipment. Mirroring is limited to the companion W profile.
      if (anim.direction === 4) ctx.scale(-1, 1)
      ctx.drawImage(image, x, y, w, h, -ax / 3, frame.floor - ay / 3, w / 3, h / 3)
      ctx.restore()
      return true
    },
  }
}
