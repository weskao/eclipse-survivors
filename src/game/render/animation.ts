import { MAX_BATTLE_FRAME_STEP, TAU } from '../constants'
import type { GameState, Hero } from '../types'

export type HeroPose = 'idle' | 'run' | 'attack' | 'cast' | 'dash' | 'hurt' | 'death' | 'victory'

export interface HeroAnimation {
  pose: HeroPose
  frame: number
  count: number
  phase: number
  /** Screen-space octant: E, SE, S, SW, W, NW, N, NE. */
  direction: number
  reducedMotion: boolean
  /** True while the selected new hero's active skill is visually playing. */
  special?: boolean
  /** An exact Canvas clip scheduled by the ordinary result presentation. */
  authoredTerminal?: true
  /** Projectile is created at attack start; subsequent strike frames are release/recovery. */
  actionStage?: 'windup' | 'hold' | 'release' | 'recover' | 'none'
  /** One-shot progress through a live cooldown prep stage; never replaces idle/run gait phase. */
  actionPhase?: number
}

/** Select the authored contact from a four-frame locomotion sheet on the
 * simulation's discrete animation clock. Keep mirrored/repacked copies on the
 * same contact as the original sheet, including when they finish decoding. */
export function fourFrameRunContact(frame: number, count: number): number | undefined {
  if (!Number.isFinite(frame) || !Number.isFinite(count)) return
  return Math.min(3, Math.floor(Math.max(0, frame) * 4 / Math.max(1, count)) % 4)
}

const FRAMES: Record<HeroPose, number> = {
  idle: 8, run: 10, attack: 12, cast: 12, dash: 6, hurt: 4, death: 8, victory: 8,
}

// Rendering-only history. Weak keys let old runs/characters be collected without
// touching combat state or requiring a parallel animation update loop.
const entered = new WeakMap<Hero, { pose: HeroPose; clock: number; reduced: boolean; direction: number }>()
type SpecialActivation = { clock: number; direction: number }
const lastSpecialActivation = new WeakMap<Hero, SpecialActivation>()
export const HERO_SPECIAL_ANIMATION_SECONDS = 0.56
export function readHeroSpecialAimDirection(hero: Hero): number {
  return Number.isFinite(hero.aimAngle) ? octant(hero.aimAngle) : hero.face < 0 ? 4 : 0
}
export function markHeroSpecialAnimation(hero: Hero, worldClock: number): void {
  if (Number.isFinite(worldClock)) {
    lastSpecialActivation.set(hero, { clock: worldClock, direction: readHeroSpecialAimDirection(hero) })
  }
}

function octant(angle: number): number {
  return ((Math.round(angle / (TAU / 8)) % 8) + 8) % 8
}

/** Read true screen-facing from an ordinary aim sample without mutating it. */
export function observedAimDirection(angle: number | undefined): number | undefined {
  return angle !== undefined && Number.isFinite(angle) ? octant(angle) : undefined
}

/** Read the actually displayed travel; a motionless dash has no facing. */
export function observedTravelDirection(vx: number, vy: number): number | undefined {
  return Number.isFinite(vx) && Number.isFinite(vy) && vx * vx + vy * vy > 1
    ? octant(Math.atan2(vy, vx)) : undefined
}

/** Keep the distance-driven whole-body cycle available when the normal game
 * reports a moving shot without a seamless native shooting body. This is a
 * render sample only; the attack, aim, movement and original clock stay live. */
export function sampleHorizontalRun(hero: Hero): HeroAnimation | undefined {
  if (hero.moveAmount <= .15) return
  const direction = observedTravelDirection(hero.vx, hero.vy)
  if (direction !== 0 && direction !== 4) return
  const phase = travelPhase(hero.step)
  const count = FRAMES.run
  return { pose: 'run', phase, count, frame: Math.floor(phase * count), direction, reducedMotion: false }
}

const travelPhase = (step: number) => ((step % TAU) + TAU) % TAU / TAU

function poseFor(s: GameState, hero: Hero): HeroPose {
  if (hero.hp <= 0) return 'death'
  if (s.mode === 'result') return 'victory'
  if (hero.dash > 0) return 'dash'
  // Dash i-frames last <= .35 s; damage i-frames start at .8 s.
  if (hero.inv > 0.45) return 'hurt'
  if (hero.strike > 0) return s.choice === 'wizard' ? 'cast' : 'attack'
  return hero.moveAmount > 0.15 ? 'run' : 'idle'
}

const clamp = (v: number): number => Math.max(0, Math.min(1, v))

type HeroAttackPrep = { stage: 'none' } | { stage: 'windup' | 'hold'; phase: number }

/** Read the existing attack cooldown; neither advances it nor requires a target. */
export function sampleHeroAttackPrep(remaining: number, delay: number): HeroAttackPrep {
  if (!Number.isFinite(remaining) || !Number.isFinite(delay)) return { stage: 'none' }
  const windup = Math.max(0.08, delay * 0.24)
  // A 30ms hold could fall entirely between two capped 33ms Battle frames.
  // Start the visual hold slightly earlier; do not move the actual release.
  const hold = Math.max(MAX_BATTLE_FRAME_STEP + 0.001, delay * 0.08)
  if (remaining > windup) return { stage: 'none' }
  if (remaining > hold) return { stage: 'windup', phase: clamp((windup - remaining) / (windup - hold)) }
  return { stage: 'hold', phase: clamp((hold - remaining) / hold) }
}

function liveSpecial(s: GameState, hero: Hero): SpecialActivation | undefined {
  const triggered = lastSpecialActivation.get(hero)
  return s.mode === 'play' && hero.hp > 0 && triggered !== undefined &&
    s.worldClock >= triggered.clock && s.worldClock - triggered.clock < HERO_SPECIAL_ANIMATION_SECONDS ? triggered : undefined
}

/** Read the visual pose without updating direction or transition history. */
export function peekHeroVisualPose(s: GameState, hero: Hero): HeroPose {
  return liveSpecial(s, hero) !== undefined ? 'cast' : poseFor(s, hero)
}

/** The last sampled heading; the Canvas may use a separate exact facing when it paints. */
export function peekHeroBodyDirection(hero: Hero): number {
  return entered.get(hero)?.direction ?? (hero.face < 0 ? 4 : 0)
}

/** Ordinary Battle evidence can distinguish a real Q from a basic spell. */
export function peekHeroSpecialVisualDirection(s: GameState, hero: Hero): number | undefined {
  return liveSpecial(s, hero)?.direction
}

/** A deterministic visual sample; no changes to damage, movement, AI or timers. */
export function sampleHeroAnimation(s: GameState, hero: Hero, reducedMotion = false): HeroAnimation {
  const triggered = liveSpecial(s, hero)
  const special = triggered !== undefined
  const pose = special ? 'cast' : poseFor(s, hero)
  const count = FRAMES[pose]
  const old = entered.get(hero)
  const attacking = pose === 'attack' || pose === 'cast'
  // ES2 directional locomotion must follow actual dash travel, not stale facing.
  const directionalDash = pose === 'dash' && (s.heroId === 'shadowblade' ||
    s.heroId === 'spirit-summoner' || s.heroId === 'crimson-paladin')
  const running = (pose === 'run' || directionalDash) &&
    (hero.vx * hero.vx + hero.vy * hero.vy > 1)
  // Basic auto-aim keeps updating during Q. It may not change the authored
  // body's facing mid-action, but remains untouched in the combat state.
  const direction = triggered?.direction ?? (attacking ? octant(hero.aimAngle)
    : running ? octant(Math.atan2(hero.vy, hero.vx))
      : old?.direction ?? (hero.face < 0 ? 4 : 0))
  if (!old || old.pose !== pose || old.reduced !== reducedMotion || s.worldClock < old.clock) {
    entered.set(hero, { pose, clock: s.worldClock, reduced: reducedMotion, direction })
  } else old.direction = direction
  const start = entered.get(hero)!
  if (reducedMotion || s.mode === 'paused' || s.mode === 'level') {
    const actionStage = attacking ? 'release' : 'none'
    return { pose, frame: 0, count, phase: 0, direction, reducedMotion, actionStage, special }
  }
  const elapsed = Math.max(0, s.worldClock - start.clock)
  let progress = 0
  if (triggered !== undefined) progress = clamp((s.worldClock - triggered.clock) / HERO_SPECIAL_ANIMATION_SECONDS)
  else switch (pose) {
    case 'run':
      progress = travelPhase(hero.step)
      break
    case 'idle':
      progress = (elapsed * 0.75) % 1
      break
    case 'attack':
    case 'cast':
      // The brief contact hold is a visual-only hit-stop. Simulation never stalls.
      progress = clamp((1 - clamp(hero.strike / 0.29) - 0.10) / 0.90)
      break
    case 'dash':
      progress = clamp(1 - hero.dash / 0.22)
      break
    case 'hurt':
      progress = clamp(1 - hero.inv / 0.8)
      break
    case 'death':
      progress = clamp(elapsed / 0.80)
      break
    case 'victory':
      progress = (elapsed / 1.20) % 1
      break
  }
  const frame = Math.min(count - 1, Math.floor(progress * count))
  // attack() spawns the real projectile on the same tick it starts strike.
  // Never imply a loaded arrow or held spell during release/recover frames.
  const prep = attacking ? undefined : sampleHeroAttackPrep(hero.attack, hero.delay)
  const actionStage = prep?.stage ?? (progress < 0.22 ? 'release' : 'recover')
  const sampled: HeroAnimation = { pose, frame, count, phase: progress, direction, reducedMotion, actionStage, special }
  if ((pose === 'idle' || pose === 'run') && prep && prep.stage !== 'none') sampled.actionPhase = prep.phase
  return sampled
}


/** The native body may anticipate a real target, without changing legacy visual history. */
export function aimNativePreparation(anim: HeroAnimation, aim: number | undefined): HeroAnimation {
  if (anim.actionPhase === undefined || (anim.actionStage !== 'windup' && anim.actionStage !== 'hold')) return anim
  const direction = aim !== undefined && Number.isFinite(aim) ? octant(aim) : undefined
  // Split upper and lower motion only within one authored silhouette. A
  // runner never shows a body facing sideways/backwards into the travel.
  if (direction === undefined || anim.pose === 'run' && direction !== anim.direction) {
    return { ...anim, actionStage: 'none', actionPhase: undefined }
  }
  return direction === anim.direction ? anim : { ...anim, direction }
}
