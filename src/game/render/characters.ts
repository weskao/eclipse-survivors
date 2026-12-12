import type { createHeroTerminalPresentation } from './es4-hero-terminal-presentation'
import type { EnemyRigReview } from './enemy-skeleton-review'
import { batLivingReviewImage, BAT_FLIGHT_DX, BAT_FLIGHT_DY } from './bat-native-living-review'
import { golemLivingReviewImage, GOLEM_FOOT_DX, GOLEM_FOOT_DY } from './golem-native-living-review'
import { TAU } from '../constants'
import { cosmeticAura } from '../../meta/cosmetics'
import { getMode } from '../../meta/modes'
import { BALANCE } from '../config'
import { previewBasicAttackAim } from '../combat'
import type { FactionBridge } from '../content/enemies/integration'
import { sampleHeroImpact } from '../health-impact'
import { applyBossBodyPose, applyEnemyDeathPose, applyEnemyPose, applyEnemyRecoil, enemyWeight } from './enemy-motion'
import type { Artwork } from '../art'
import type { GameState, Hero, Mob } from '../types'
import { aimNativePreparation, observedAimDirection, observedTravelDirection, peekHeroBodyDirection, sampleHeroAnimation, sampleHorizontalRun, type HeroAnimation } from './animation'
import { getFiringOrigin } from '../weapon-geometry'
import { sampleWeaponRig } from './weapon-rig'
import { gaitPoint, sampleGait, type GaitPoint } from './gait'
import { drawLoadedProjectile, drawRigidWeapon, getRigidWeaponLayers, type RigidWeaponLayers } from './rigid-weapons'
import type { HeroSheets } from './hero-sheets'
import type { HeroSkeleton } from './hero-skeleton'
import type { HeroCanvasReview, NativeBasicObservation } from './es4-hero-canvas-review'
import { nativeBasicTiming, NATIVE_BASIC_STRIKE_SECONDS, NATIVE_BASIC_WARM_SECONDS } from './native-basic-clock'
import { hallAttackDelay } from '../content/meta/hall-runtime'
import { drawProductionHeroFrame, productionHeroMotionReady, productionHeroPoseReady, productionHeroUsesPoseSheets, type ProductionHeroArtwork } from './es2/production-heroes'
import { isSpecializationId } from '../content/heroes'
import { BOSS_BASE_DRAW_PX, bossPhaseVisualScale, bossFrameLayout, drawProductionBossFrame, drawEs3EnemyDeath } from './es2/production-world'
import { BOSS_DRAW_CULL_MARGIN } from './es2/boss-phase-layout'
import { paintLegacyBossArtwork, sampleLegacyBossArtwork } from './legacy-boss-art'
import { LEGACY_BOSS_WORLD_HEIGHT } from './legacy-boss-motion'
import { drawBossAttackReference } from './es2/boss-motion-reference'
import type { BossBodyMotion, BossSnapshot } from '../content/bosses/controller'
import { drawBossHealthBar, drawEnemyHealthBar, sampleHealthBar, shouldShowHealthBar, type HealthBarMotion, type HealthBarTarget } from './health-bars'
import type { Ctx2D } from './ctx'
import { softGlow } from './environment'
import { cachedMobTint, type MobTintCache } from './tint-cache'

type Drawable = HTMLImageElement | HTMLCanvasElement
export type BossBodyRenderer = 'native-rig' | 'pixi-rig' | 'phase-atlas' | 'motion-reference' | 'fallback-sprite'
export interface ProductionBossDraw {
  image: HTMLImageElement
  phase: 1 | 2 | 3
  body?: BossBodyMotion
  motion?: { image: HTMLImageElement; snapshot: BossSnapshot }
  native?: (ctx: Ctx2D, size: number, reduced: boolean) => boolean
  nativeReady?: boolean
  nativePaintTop?: () => number | undefined
  rig?: (size: number) => boolean
  /** Only an actually painted DEV candidate can override the preview HUD anchor. */
  qaRigPaintTop?: () => number | undefined
  /** DEV capture only: report the body source that actually painted. */
  reportRenderer?: (renderer: BossBodyRenderer, rigDrawSizePx?: number) => void
}
const cellPoint: GaitPoint = { x: 0, y: 0, rotation: 0 }
const ease = (n: number): number => {
  const t = Math.max(0, Math.min(1, n))
  return t * t * (3 - 2 * t)
}

/**
 * Articulate the original transparent illustration using shoulder/elbow/wrist
 * constraints rather than one rigid full-body translation. Small texture cells
 * preserve the face and costume while the original sword, bow and staff
 * are completely excluded from every warped body tile and drawn as rigid art.
 */
export function drawRigSprite(
  ctx: Ctx2D, img: Drawable, sx: number, sy: number, hero: Hero, anim: HeroAnimation, job: 'knight' | 'ranger' | 'wizard' = 'knight',
  preparedLayers?: RigidWeaponLayers,
  includeWeapon = true,
): void {
  const left = -sx / 2
  const top = -sy + 4
  const layers = preparedLayers ?? ('naturalWidth' in img ? getRigidWeaponLayers(img, job) : null)
  if (anim.reducedMotion) {
    ctx.drawImage(layers?.body ?? img, left, top, sx, sy)
    if (layers && includeWeapon) drawRigidWeapon(ctx, layers, job, hero, anim, sx, sy)
    return
  }
  if (!layers) {
    // Never deform equipment when no 2D canvas is available to isolate it.
    ctx.drawImage(img, left, top, sx, sy)
    return
  }
  const srcW = layers.body.width
  const srcH = layers.body.height
  const columns = 8
  const rows = 12
  const cw = sx / columns
  const ch = sy / rows
  const posed = sampleWeaponRig(job, hero, anim)
  const rest = sampleWeaponRig(job, hero, { ...anim, pose: 'idle', phase: 0 })
  const elbowX = posed.elbow.x - rest.elbow.x
  const elbowY = posed.elbow.y - rest.elbow.y
  const wristX = posed.hand.x - rest.hand.x
  const wristY = posed.hand.y - rest.hand.y
  const supportX = posed.supportHand.x - rest.supportHand.x
  const supportY = posed.supportHand.y - rest.supportHand.y
  const supportElbowX = posed.supportElbow.x - rest.supportElbow.x
  const supportElbowY = posed.supportElbow.y - rest.supportElbow.y
  const supportTurn = Math.atan2(posed.supportElbow.y - posed.supportShoulder.y, posed.supportElbow.x - posed.supportShoulder.x)
    - Math.atan2(rest.supportElbow.y - rest.supportShoulder.y, rest.supportElbow.x - rest.supportShoulder.x)
  const upperTurn = Math.atan2(posed.elbow.y - posed.shoulder.y, posed.elbow.x - posed.shoulder.x)
    - Math.atan2(rest.elbow.y - rest.shoulder.y, rest.elbow.x - rest.shoulder.x)
  const bladeTurn = posed.bladeAngle - ((anim.pose === 'attack' || anim.pose === 'cast') ? 0 : rest.bladeAngle)
  const action = anim.pose === 'attack' || anim.pose === 'cast'
  const recoil = action ? Math.sin(Math.PI * anim.phase) : 0
  // Run/dash: legs, pelvis and torso follow the shared human gait (weapon overlay uses the same sample).
  const gait = sampleGait(anim, true)

  for (let row = 0; row < rows; row++) {
    const v = (row + 0.5) / rows
    const chest = ease((v - 0.20) / 0.19) * (1 - ease((v - 0.68) / 0.16))
    const head = 1 - ease((v - 0.08) / 0.25)
    for (let col = 0; col < columns; col++) {
      const u = (col + 0.5) / columns
      // The image's weapon and casting arms occupy DIFFERENT sides by hero.
      // Skin original pixels once, so no extra sword / duplicate bow appears.
      const right = ease((u - 0.53) / 0.23) * ease((v - 0.16) / 0.15)
        * (1 - ease((v - 0.77) / 0.17))
      const leftArm = (1 - ease((u - 0.19) / 0.25)) * ease((v - 0.20) / 0.16)
        * (1 - ease((v - 0.73) / 0.15))
      const mainRight = job === 'ranger'
      const mainWeight = mainRight ? right : leftArm
      const supportWeight = mainRight ? leftArm : right
      const mainWrist = mainRight ? ease((u - 0.70) / 0.24) : 1 - ease((u - 0.14) / 0.27)
      const supportWrist = mainRight ? 1 - ease((u - 0.14) / 0.27) : ease((u - 0.70) / 0.24)
      const weapon = mainRight
        ? ease((u - 0.71) / 0.23) * ease((v - 0.08) / 0.13) * (1 - ease((v - 0.86) / 0.12))
        : (1 - ease((u - (job === 'wizard' ? 0.32 : 0.20)) / 0.21))
          * (job === 'wizard' ? 1 : ease((v - 0.26) / 0.17))
      let dx = mainWeight * (elbowX * (1 - mainWrist) + wristX * mainWrist) + weapon * wristX * 0.35
        + supportWeight * (supportElbowX * (1 - supportWrist) + supportX * supportWrist) * 0.55
      let dy = mainWeight * (elbowY * (1 - mainWrist) + wristY * mainWrist) + weapon * wristY * 0.35
        + supportWeight * (supportElbowY * (1 - supportWrist) + supportY * supportWrist) * 0.55
      let rotation = mainWeight * (upperTurn * (1 - mainWrist) + bladeTurn * mainWrist) * 0.55
        + weapon * bladeTurn * 0.28 + supportWeight * supportTurn * 0.35

      if (gait) {
        gaitPoint(gait, left + (col + 0.5) * cw, top + (row + 0.5) * ch, sy, cellPoint)
        dx += cellPoint.x
        dy += cellPoint.y
        rotation += cellPoint.rotation
      } else if (anim.pose === 'idle') {
        dx += Math.sin(anim.phase * TAU) * chest * 0.5
        dy -= Math.sin(anim.phase * TAU) * chest * 0.5
      } else if (action) {
        dx += chest * recoil * 2.4
        dy -= chest * recoil * 1.7
      } else if (anim.pose === 'hurt') {
        dx += (1 - anim.phase) * (head * 4 + chest * 3.6)
      } else if (anim.pose === 'death') {
        dx += anim.phase * (head * 9 + chest * 4.5)
        dy += anim.phase * (head * 11 + chest * 5.5)
      } else if (anim.pose === 'victory') {
        dx += Math.sin(anim.phase * TAU) * (head * 1.3 + chest * 1.7)
        dy -= Math.sin(anim.phase * Math.PI) * chest * 3.6
      }
      // Rotate each skinned cell around its own center; the overlapping tiles
      // smoothly connect the bend while keeping source texels and transparency.
      if (Math.abs(rotation) < 0.001) {
        // Most cells are stationary: avoid Canvas save/rotate/restore on mobile.
        ctx.drawImage(layers.body, srcW * col / columns, srcH * row / rows, srcW / columns, srcH / rows,
          left + col * cw + dx - 0.45, top + row * ch + dy - 0.45, cw + 0.9, ch + 0.9)
      } else {
        ctx.save()
        ctx.translate(left + (col + 0.5) * cw + dx, top + (row + 0.5) * ch + dy)
        ctx.rotate(rotation)
        ctx.drawImage(layers.body, srcW * col / columns, srcH * row / rows, srcW / columns, srcH / rows,
          -cw / 2 - 0.45, -ch / 2 - 0.45, cw + 0.9, ch + 0.9)
        ctx.restore()
      }
    }
  }
  if (includeWeapon) drawRigidWeapon(ctx, layers, job, hero, anim, sx, sy)
}

/** Tiny aim-aligned accents trace the actual hand release, not a fixed screen spot. */
function drawPoseAccents(
  ctx: Ctx2D, kind: string, hero: Hero, anim: HeroAnimation,
): void {
  if (anim.reducedMotion || (anim.pose !== 'attack' && anim.pose !== 'cast' && anim.pose !== 'victory')) return
  // The projectile already exists in world space from the beginning of strike.
  // Do not draw a lingering held energy orb or a faux loaded arrow in recovery.
  if (anim.pose === 'cast' && anim.actionStage !== 'release') return
  const power = Math.max(0, Math.sin(Math.PI * anim.phase))
  const rig = sampleWeaponRig(kind as 'knight' | 'ranger' | 'wizard', hero, anim)
  if (anim.pose === 'cast') {
    const grip = getFiringOrigin('wizard', 1)
    ctx.save(); ctx.translate(grip.x, grip.y); ctx.rotate(rig.aim)
    ctx.strokeStyle = '#b6aaffb8'; ctx.lineWidth = 1.6; ctx.globalAlpha = power * 0.85
    ctx.beginPath(); ctx.ellipse(13 + power * 6, 0, 14 + power * 6, 6 + power * 2, anim.phase * TAU, 0, TAU); ctx.stroke()
    for (let i = 0; i < 4; i++) {
      const a = anim.phase * TAU + i * TAU / 4
      ctx.fillStyle = i % 2 ? '#c5ecff' : '#e7ceff'
      ctx.fillRect(18 + Math.cos(a) * 20, Math.sin(a) * 10, 2.5, 2.5)
    }
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = power * 0.6; ctx.strokeStyle = '#d5b6ff'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(rig.hand.x, rig.hand.y, 13, rig.bladeAngle - 1, rig.bladeAngle + 0.7); ctx.stroke()
    ctx.restore()
  } else if (anim.pose === 'attack' && kind === 'ranger' && anim.actionStage === 'release') {
    // Short bowstring rebound only: no shaft, duplicate arrow or lingering bow.
    const grip = getFiringOrigin('ranger', 1)
    ctx.save(); ctx.translate(grip.x, grip.y); ctx.rotate(rig.aim)
    ctx.strokeStyle = '#ffdf9b'; ctx.lineWidth = 1.1
    ctx.globalAlpha = Math.max(0, (0.22 - anim.phase) / 0.22) * 0.35
    ctx.beginPath(); ctx.moveTo(-2, -12); ctx.lineTo(-4, 0); ctx.lineTo(-2, 12); ctx.stroke()
    ctx.restore()
  } else if (anim.pose === 'attack' && kind === 'knight') {
    ctx.save()
    ctx.globalAlpha = power * 0.7; ctx.strokeStyle = '#ffdb9c'; ctx.lineWidth = 2.6
    ctx.beginPath(); ctx.arc(rig.hand.x, rig.hand.y, 26, rig.bladeAngle - 0.85, rig.bladeAngle + 0.7); ctx.stroke()
    ctx.restore()
  } else if (anim.pose === 'victory') {
    ctx.save(); ctx.globalAlpha = 0.20 + power * 0.24
    ctx.strokeStyle = '#f5dfa8'; ctx.lineWidth = 1.2
    ctx.beginPath(); ctx.ellipse(0, -65, 40, 72, 0, 0, TAU); ctx.stroke()
    ctx.restore()
  }
}

export function drawMobBody(ctx: Ctx2D, s: GameState, e: Mob, img: Drawable, sx: number, sy: number, reduced = false, dx = 0, dy = 0): void {
  if (reduced || e.hp <= 0) { ctx.drawImage(img, -sx / 2, -sy + 4, sx, sy); return }
  const a = e.visualPhase ?? (e.phase || s.worldClock)
  if (e.type === 'slime') {
    const v = Math.sin(a * 2.2)
    const jumping = e.ai?.state === 'attack' && e.ai.attack === 'pounce'
    const lift = jumping ? Math.sin(Math.PI * (1 - Math.max(0, e.ai!.timer) / 0.26)) * 20 : Math.abs(v) * 5
    ctx.translate(0, -lift)
    ctx.scale(1 + v * 0.05, 1 - v * 0.07)
  } else if (e.type === 'bat') {
    ctx.translate(0, Math.sin(a * 1.9) * 9 - 4)
    ctx.scale(1 + Math.sin(a * 4.4) * 0.095, 1 - Math.sin(a * 4.4) * 0.14)
  } else if (e.type === 'goblin') {
    ctx.rotate(Math.sin(a * 1.3) * 0.065)
    ctx.translate(Math.sin(a * 1.8) * 2, -Math.abs(Math.sin(a * 1.8)) * 2)
  } else if (e.type === 'warlock') {
    ctx.translate(0, Math.sin(a * 1.4) * 5 - 5)
  } else if (e.type === 'golem') {
    ctx.rotate(Math.sin(a * 0.6) * 0.02)
    ctx.scale(1 + Math.sin(a * 0.72) * 0.012, 1 - Math.sin(a * 0.72) * 0.015)
  } else if (e.type === 'boss') {
    ctx.translate(0, Math.sin(a * 0.65) * 4)
    ctx.rotate(Math.sin(a * 0.43) * 0.018)
  }
  if (e.type !== 'boss') {
    const ai = e.ai
    if (ai) {
      const duration = ai.state === 'windup' ? BALANCE.enemies.ai.windup[ai.attack] : ai.state === 'attack' ? (ai.attack === 'dive' ? BALANCE.enemies.ai.attackDuration.dive : BALANCE.enemies.ai.attackDuration.pounce) : 0.32
      const remaining = ai.state === 'recover' ? (ai.releaseFx ?? 0) : ai.timer
      applyEnemyPose(ctx, ai.state, duration > 0 ? remaining / duration : 0, ai.dirX, ai.dirY, enemyWeight(e.type), false)
    }
    applyEnemyRecoil(ctx, Math.max(0, e.hit) * 1.5, e.kx, e.ky, enemyWeight(e.type), false)
  }
  ctx.drawImage(img, -sx / 2 + dx, -sy + 4 + dy, sx, sy)
}

const DIMS: Record<string, [number, number]> = {
  knight: [108, 134], ranger: [111, 144], wizard: [117, 147], slime: [87, 75],
  bat: [114, 92], goblin: [92, 108], golem: [139, 134], warlock: [105, 127], boss: [BOSS_BASE_DRAW_PX, LEGACY_BOSS_WORLD_HEIGHT],
}

/** Identical culling for the depth sort and body painter, including enlarged boss silhouettes. */
export function characterOutsideViewport(x: number, y: number, W: number, H: number, boss: boolean): boolean {
  const horizontal = boss ? BOSS_DRAW_CULL_MARGIN : 180
  return x < -horizontal || x > W + horizontal || y < -(boss ? BOSS_DRAW_CULL_MARGIN : 240) || y > H + (boss ? BOSS_DRAW_CULL_MARGIN : 220)
}

// Track deliberate motion only; a hidden auto-aim update should not rotate
// a neutral whole-frame body away from the heading the player just chose.
const canvasTravelHeading = import.meta.env.DEV ? new WeakMap<Hero, number>() : undefined
const canvasPaintedHeading = import.meta.env.DEV ? new WeakMap<Hero, number>() : undefined

export type HeroCanvasTerminalFacing = { readonly direction: number; readonly source: 'native' | 'sampled' }

/** Keep terminal art continuous with the body that painted, not with hidden aim or damage. */
export function peekHeroCanvasTerminalFacing(hero: Hero): HeroCanvasTerminalFacing {
  const native = canvasPaintedHeading?.get(hero)
  return native === undefined
    ? { direction: peekHeroBodyDirection(hero), source: 'sampled' }
    : { direction: native, source: 'native' }
}

type MobDefeatSource = { atlas: HTMLImageElement } | { fallback: HTMLImageElement | HTMLCanvasElement }
// A late atlas or base sprite must not replace the first body drawn mid-fall.
const mobDefeatSources = new WeakMap<Mob, MobDefeatSource>()

function applyOldBossDefeat(ctx: Ctx2D, mob: Mob): void {
  const alpha = Math.min(1, (mob.deathVisual ?? 0) / (mob.deathVisualTotal ?? .7))
  ctx.globalAlpha = alpha
  ctx.translate(mob.kx * (1 - alpha) * 12, (1 - alpha) * 8)
  ctx.scale(1, .65 + .35 * alpha)
}


export function drawCharacter(
  ctx: Ctx2D, s: GameState, art: Artwork, sprites: Record<string, HTMLCanvasElement>,
  e: Hero | Mob, ox: number, oy: number, reducedMotion = false, heroSheets?: HeroSheets,
  tintCache?: MobTintCache,
  productionHeroes?: ProductionHeroArtwork,
  productionBoss?: ProductionBossDraw,
  healthBars?: WeakMap<HealthBarTarget, HealthBarMotion>, showFullHealthBars = false, reduceFlashing = false,
  enemyDeath?: HTMLImageElement,
  skeleton?: HeroSkeleton,
  factions?: Pick<FactionBridge, 'nearestFaction'>,
  enemyRig?: EnemyRigReview,
  reportHeroRig?: () => void,
  reportLivingArt?: import('../performance/es2/phone-battle-sample').ObserveEnemyArt,
  canvasHeroReview?: HeroCanvasReview,
  terminalPresentation?: ReturnType<typeof createHeroTerminalPresentation>,
): void {
  const { W, H } = s
  const mob = 'type' in e ? e : null
  const hero = 'type' in e ? null : e
  const x = e.x + ox
  const y = e.y + oy
  const kind = mob ? mob.type : s.choice
  if (characterOutsideViewport(x, y, W, H, mob?.type === 'boss')) return
  const dims = DIMS[kind] || [86, 100]
  const sx = dims[0]!
  const sy = dims[1]!
  const move = hero ? hero.moveAmount : 1
  // Ground shadow is painted before the y-sorted body and never jumps with it.
  ctx.save()
  ctx.fillStyle = '#02070b70'
  ctx.beginPath()
  ctx.ellipse(x + 5, y + 5, sx * 0.32 * (1 + 0.12 * move), sy * 0.095, 0, 0, TAU)
  ctx.fill()
  if (mob?.type === 'boss' && mob.hp > 0) {
    // The persistent boss footprint complements the timed, dodgeable AI telegraphs.
    ctx.strokeStyle = '#ed9e7155'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.ellipse(x, y + 5, mob.r + 15, (mob.r + 15) * 0.48, 0, 0, TAU); ctx.stroke()
  }
  ctx.restore()
  const terminal = import.meta.env.DEV && hero && s.mode === 'result' && !reducedMotion
    ? terminalPresentation?.sample(hero) : undefined
  const anim = terminal ?? (hero ? sampleHeroAnimation(s, hero, reducedMotion) : null)
  const hurt = hero && s.mode === 'play' ? sampleHeroImpact(hero, s.worldClock) : undefined
  if (hero) {
    const aura = cosmeticAura(s.cosmetic)
    softGlow(ctx, x, y, 72, aura[0]!, reducedMotion ? 0.4 : 0.8)
    ctx.strokeStyle = aura[1]!; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(x, y + 2, 35, 11, 0, 0, TAU); ctx.stroke()
    if (hero.dash > 0 && !reducedMotion) {
      ctx.save(); ctx.strokeStyle = '#c9effa99'; ctx.lineWidth = 2; ctx.beginPath()
      ctx.ellipse(x, y + 2, 50 + Math.sin(s.worldClock * 28) * 4, 13, 0, 0, TAU); ctx.stroke(); ctx.restore()
    }
  }
  ctx.save(); ctx.translate(x, y)
  const defeatingMob = !reducedMotion && mob && mob.type !== 'boss' && mob.deathVisual && mob.hp <= 0 ? mob : undefined
  const defeatSource = defeatingMob && mobDefeatSources.get(defeatingMob)
  const defeatAtlas = defeatSource ? ('atlas' in defeatSource ? defeatSource.atlas : undefined) : enemyDeath
  if (defeatingMob && defeatAtlas &&
      drawEs3EnemyDeath(ctx, defeatAtlas, defeatingMob.deathVisual!, defeatingMob.deathVisualTotal ?? .28, sx, sy, reduceFlashing)) {
    if (!defeatSource) mobDefeatSources.set(defeatingMob, { atlas: defeatAtlas })
    ctx.restore()
    return
  }
  const legacyBossFrame = import.meta.env.VITE_ES5_EDITION === '1' && mob?.type === 'boss' && !productionBoss
    ? sampleLegacyBossArtwork(art.boss, mob, s.worldClock, reducedMotion) : undefined
  if (mob?.deathVisual && mob.hp <= 0) {
    if (mob.type === 'boss') {
      if (!productionBoss?.nativeReady && legacyBossFrame?.pose !== 'defeat' && legacyBossFrame?.pose !== 'fall') applyOldBossDefeat(ctx, mob)
    } else if (!reducedMotion) {
      applyEnemyDeathPose(ctx, mob.type, mob.deathVisual, mob.deathVisualTotal ?? .28, mob.kx, mob.ky)
    }
  }
  if (hero && hero.inv > 0 && !reducedMotion) ctx.globalAlpha = hurt ? 1 : .85
  // Same body response for every art path; never change gameplay coordinates.
  if (hurt && !reducedMotion && !reduceFlashing) {
    ctx.translate(hurt.bodyOffsetX, hurt.bodyOffsetY)
    if (hurt.progress < .5 && typeof ctx.filter === 'string') ctx.filter = 'sepia(.55) saturate(2.2) hue-rotate(320deg) brightness(1.2)'
  }
  if (import.meta.env.DEV && hero && anim && canvasHeroReview) {
    const ordinaryTravelPose = !anim.special &&
      (anim.pose === 'run' || anim.pose === 'attack' || anim.pose === 'cast')
    if (s.mode === 'play' && hero.moveAmount > .15 &&
        (ordinaryTravelPose || anim.special || anim.pose === 'hurt' || anim.pose === 'dash')) {
      const travel = observedTravelDirection(hero.vx, hero.vy)
      if (travel !== undefined) {
        // Input-driven velocity can turn while a real hit, dash or cast
        // owns the body. Remember it only for the next neutral body.
        canvasTravelHeading?.set(hero, travel)
        // Never change an active impact/dash's decode lane from the new
        // neutral heading or retarget a real Q activation.
        if (ordinaryTravelPose) {
          canvasHeroReview.primeHurt?.(s.heroId, travel)
          if (anim.pose === 'run') canvasHeroReview.primeDash?.(s.heroId, travel)
        }
        canvasHeroReview.primeIdle?.(s.heroId, travel)
      }
    }
    const dashDirection = s.mode === 'play' && anim.pose === 'dash'
      ? observedTravelDirection(hero.vx, hero.vy) : undefined
    const canPrepare = (anim.pose === 'idle' || anim.pose === 'run') && anim.actionPhase !== undefined
    const hasNativeBasic = s.mode === 'play' && !anim.special &&
      canvasHeroReview.hasBasicClip?.(s.heroId) === true
    const timing = hasNativeBasic ? nativeBasicTiming(hero.delay * hallAttackDelay(s)) : undefined
    const shortRecovery = timing !== undefined && timing.strikeSeconds < NATIVE_BASIC_STRIKE_SECONDS
    // Faster attacks can finish their drawn recovery while the original
    // combat strike flag is still positive. On planted feet, let the next
    // real target begin preparation only after the previous drawn recovery.
    const afterFastRecovery = shortRecovery && (anim.pose === 'attack' || anim.pose === 'cast') &&
      hero.moveAmount <= .15 && NATIVE_BASIC_STRIKE_SECONDS - hero.strike >= timing.strikeSeconds
    const canWarmBasic = hasNativeBasic && (anim.pose === 'idle' || afterFastRecovery) &&
      hero.attack > 0 && hero.attack <= (afterFastRecovery ? timing.prepSeconds : NATIVE_BASIC_WARM_SECONDS)
    const aim = canWarmBasic || canPrepare ? previewBasicAttackAim(s, hero, factions) : undefined
    // A runner may prepare only along its displayed travel. A target at a
    // different heading should not drop the authored movement body to legacy
    // art before the actual attack, which still uses its own aim and clock.
    const preparing = canPrepare && aimNativePreparation(anim, aim).actionPhase !== undefined
    let basic: NativeBasicObservation | undefined
    const prepFacing = canWarmBasic ? observedAimDirection(aim) : undefined
    if (prepFacing !== undefined && canvasHeroReview.hasBasicClip?.(s.heroId, prepFacing)) {
      basic = { stage: 'prep', remaining: hero.attack, direction: prepFacing,
        ...(shortRecovery ? { duration: timing.prepSeconds } : {}),
        ...(afterFastRecovery ? { afterFastRecovery: true as const } : {}),
      }
    } else if (s.mode === 'play' && !anim.special && (anim.pose === 'attack' || anim.pose === 'cast') &&
      canvasHeroReview.hasBasicClip?.(s.heroId, anim.direction)) {
      basic = { stage: 'strike', remaining: hero.strike, direction: anim.direction,
        ...(shortRecovery ? { duration: timing.strikeSeconds } : {}),
      }
    }
    const idleHeading = anim.pose === 'idle' ? canvasTravelHeading?.get(hero) : undefined
    // Pre-release aim cannot replace a whole-body side stride with the
    // differently posed legacy sprite. A real release still owns its action.
    const lateralStride = anim.pose === 'run' && (anim.direction === 0 || anim.direction === 4)
    const legacyPreparation = preparing && !basic && !lateralStride
    if (legacyPreparation) canvasHeroReview.interruptBasic?.()
    let nativePainted = !legacyPreparation &&
      canvasHeroReview.draw(ctx, s.heroId, anim, 0, 0, reduceFlashing, idleHeading, hurt?.progress, dashDirection, basic)
    if (!nativePainted && ordinaryTravelPose && anim.pose !== 'run' && s.mode === 'play') {
      // Never replace a genuine native action. When no intact moving basic
      // is ready, keep feet running instead of snapping to a standing actor.
      // Damage and projectiles still resolve at the normal attack tick.
      const stride = sampleHorizontalRun(hero)
      if (stride) nativePainted = canvasHeroReview.draw(ctx, s.heroId, stride, 0, 0, reduceFlashing)
    }
    if (s.mode === 'play' && hero.hp > 0) {
      const direction = nativePainted ? canvasHeroReview.lastPaintedDirection : undefined
      if (direction === undefined) canvasPaintedHeading?.delete(hero)
      else canvasPaintedHeading?.set(hero, direction)
      // Warm only the visible heading near a real timed clear. This never
      // alters combat, the clock, or whether the expedition actually wins.
      const terminalFacing = direction ?? anim.direction
      const timedClear = s.bossSpawned && hero.hp > hero.max * .18 ? getMode(s.runMode) : undefined
      let warmingVictory = false
      if (timedClear?.victory === 'timed-boss' && timedClear.duration !== null) {
        const remaining = timedClear.duration - s.time
        const nearClear = s.bossDefeated
          ? remaining > 0 && remaining <= 1.25
          : remaining <= 0 && s.mobs.some(enemy => enemy.type === 'boss' && enemy.hp > 0 && enemy.hp <= enemy.max * .12)
        if (nearClear) warmingVictory = canvasHeroReview.primeTerminal?.(s.heroId, 'victory', terminalFacing) === true
      }
      if (!warmingVictory && hero.hp <= hero.max * .50) {
        if (canvasHeroReview.primeLikelyDeath) canvasHeroReview.primeLikelyDeath(s.heroId, terminalFacing)
        else canvasHeroReview.primeTerminal?.(s.heroId, 'death', terminalFacing)
      }
    }
    if (nativePainted) {
      if (terminal) terminalPresentation?.painted(hero, terminal)
      ctx.restore()
      return
    }
  }
  if (import.meta.env.DEV && hero && s.mode === 'play' && !canvasHeroReview)
    canvasPaintedHeading?.delete(hero)
  if (hero && anim && !reducedMotion && skeleton) {
    const rigAnim = anim.actionPhase === undefined ? anim
      : aimNativePreparation(anim, previewBasicAttackAim(s, hero, factions))
    if (skeleton.draw(ctx, s.heroId, rigAnim, s.worldClock)) {
      reportHeroRig?.()
      ctx.restore()
      return
    }
  }
  // Hit tint takes priority over warlock tint, which takes priority over elite.
  // Reuse a 2x bitmap instead of a Canvas CSS filter on every visible enemy.
  const tint = mob?.hit && mob.hit > 0 && !reducedMotion && !reduceFlashing ? 'brightness(1.3) sepia(.25)'
    : mob?.type === 'warlock' ? 'hue-rotate(15deg) saturate(1.2)'
      : mob?.elite ? 'hue-rotate(75deg) saturate(1.5) brightness(1.1)' : null
  const im = art[kind === 'warlock' ? 'wizard' : kind]
  const spriteKey = kind === 'golem' ? 'goblin' : kind === 'warlock' ? 'wizard' : kind
  const source = defeatSource && 'fallback' in defeatSource ? defeatSource.fallback
    : im && im.complete && im.naturalWidth ? im : sprites[spriteKey]
  const drawable = source && tint ? cachedMobTint(source, tint, sx, sy, tintCache) : source
  const productionImage = hero && productionHeroes && Object.prototype.hasOwnProperty.call(productionHeroes, s.heroId)
    ? productionHeroes[s.heroId as keyof ProductionHeroArtwork] : undefined
  if (tint && source === drawable) ctx.filter = tint // Canvas fallback when tint caching is unavailable.
  let bossMotionPainted = false
  let bossRigPainted = false
  let bossNativePainted = false
  if (drawable) {
    if (hero && anim) {
      // Original three heroes keep their existing rig and equipment animation.
      ctx.save()
      // Eight-direction atlases already contain an authored left-facing frame.
      // Mirroring them produces the wrong direction and artwork. Keep the
      // original fallback mirror for unloaded art.
      const directionalReady = productionHeroUsesPoseSheets(productionImage)
        || productionHeroPoseReady(productionImage, anim)
        || productionHeroMotionReady(productionImage)
        || (productionImage?.complete
          && productionImage.naturalWidth === 1024 && productionImage.naturalHeight === 512)
      // Follow the same octant/facing contract as the original three heroes.
      // Keep legacy rig mirroring only for the original classes. Specialization
      // portraits contain baked equipment and have no approved portrait mirror.
      const facing = anim.direction === 2 || anim.direction === 6 ? hero.face
        : anim.direction > 2 && anim.direction < 6 ? -1 : 1
      if (facing < 0 && !directionalReady && !isSpecializationId(s.heroId)) ctx.scale(-1, 1)
      let productionDrawn = productionImage
        ? drawProductionHeroFrame(ctx, productionImage, anim, sx, sy, heroSheets) : false
      if (!productionDrawn && isSpecializationId(s.heroId)) {
        // s.choice is the legacy base class: a specialization hero must never fall back to
        // that rig. Unauthored poses (hurt/death/victory) hold the authored idle cell; while
        // the atlas is not decoded nothing is drawn rather than showing another class.
        anim.pose = 'idle' // anim is a throwaway per-call sample; no extra allocation
        if (productionImage) drawProductionHeroFrame(ctx, productionImage, anim, sx, sy, heroSheets)
        productionDrawn = true
      }
      if (!productionDrawn) {
        // Preserve existing animation while the new WebP decodes or if it fails.
        const layers = im && drawable === im ? getRigidWeaponLayers(drawable, s.choice) : null
        const prebaked = !!(heroSheets && im && drawable === im
          && heroSheets.draw(ctx, drawable, s.choice, hero, anim, sx, sy))
        if (prebaked) {
          if (layers) drawRigidWeapon(ctx, layers, s.choice, hero, anim, sx, sy)
        } else drawRigSprite(ctx, drawable, sx, sy, hero, anim, s.choice, layers ?? undefined)
        if (layers) drawLoadedProjectile(ctx, layers, s.choice, hero, anim, sx, sy)
        drawPoseAccents(ctx, kind, hero, anim)
      }
      ctx.restore()
    } else if (mob) {
      // Reuse each authored phase illustration, with one cheap motion transform
      // per visible boss and no added textures or per-frame bitmap allocations.
      if (mob.type === 'boss' && mob.bossMoving && !reducedMotion && !productionBoss?.nativeReady && !legacyBossFrame) {
        const rhythm = Math.sin((mob.visualPhase ?? mob.phase) * 1.8)
        if (mob.bossArtId === 'infernal-titan') {
          ctx.translate(0, -Math.abs(rhythm) * 3) // Heavy footsteps.
          ctx.rotate(rhythm * 0.009)
        } else if (mob.bossArtId === 'frost-sovereign') {
          ctx.translate(rhythm * 2, -5 - rhythm * 3) // Ice levitation.
          ctx.rotate(rhythm * 0.013)
        } else if (mob.bossArtId === 'eclipse-seraph') {
          ctx.translate(rhythm * 2.5, -7 - rhythm * 4) // Celestial glide.
          ctx.rotate(rhythm * 0.023)
        } else {
          ctx.translate(rhythm * 2, -3 - rhythm * 2) // Shadow glide.
          ctx.rotate(rhythm * 0.018)
        }
      }
      // Use the controller's real phase; the original boss sprite remains the decode fallback.
      let painted = false
      let nativePainted = false
      if (mob.type === 'boss' && productionBoss) {
        const rigSize = Math.min(sx, sy) * bossPhaseVisualScale(productionBoss.phase)
        bossNativePainted = productionBoss.native?.(ctx, rigSize, reducedMotion) ?? false
        if (!bossNativePainted && productionBoss.nativeReady && mob.deathVisual && mob.hp <= 0) applyOldBossDefeat(ctx, mob)
        const rigPainted = !bossNativePainted && (productionBoss.rig?.(rigSize) ?? false)
        bossRigPainted = rigPainted
        bossMotionPainted = bossNativePainted || (!rigPainted && !!(productionBoss.motion && drawBossAttackReference(ctx, productionBoss.motion.image, productionBoss.motion.snapshot, Math.min(sx, sy), reducedMotion)))
        if (!rigPainted && !bossMotionPainted) {
          if (productionBoss.body?.phase === productionBoss.phase)
            applyBossBodyPose(ctx, mob.bossArtId, productionBoss.body, reducedMotion)
          painted = drawProductionBossFrame(ctx, productionBoss.image, productionBoss.phase, sx, sy)
        } else painted = true
        if (painted) productionBoss.reportRenderer?.(bossNativePainted ? 'native-rig' : rigPainted ? 'pixi-rig' : bossMotionPainted ? 'motion-reference' : 'phase-atlas',
          bossNativePainted || rigPainted ? rigSize : undefined)
      } else if (legacyBossFrame) {
        paintLegacyBossArtwork(ctx, legacyBossFrame, mob)
        painted = true
      }
      const native = !painted && !reducedMotion && mob.hp > 0 &&
        (import.meta.env.PROD || (import.meta.env.DEV && !!enemyRig))
        ? mob.type === 'golem' ? golemLivingReviewImage()
          : mob.type === 'bat' ? batLivingReviewImage() : undefined : undefined
      const dx = native ? sx * (mob.type === 'bat' ? BAT_FLIGHT_DX : GOLEM_FOOT_DX) : 0
      const dy = native ? sy * (mob.type === 'bat' ? BAT_FLIGHT_DY : GOLEM_FOOT_DY) : 0
      if (!painted && import.meta.env.DEV && enemyRig && !reducedMotion && (mob.type !== 'boss' || !productionBoss)) {
        // The experimental DEV mesh is separate from approved release art.
        const rigImage = native && tint ? cachedMobTint(native, tint, sx, sy, tintCache) : native ?? drawable
        const sourceW = 'naturalWidth' in rigImage ? rigImage.naturalWidth : rigImage.width
        const sourceH = 'naturalHeight' in rigImage ? rigImage.naturalHeight : rigImage.height
        if (native && tint) {
          ctx.save()
          ctx.filter = rigImage === native ? tint : 'none'
        }
        painted = enemyRig.draw(ctx, mob, { kind: mob.type, clock: s.worldClock, state: mob.ai?.state, hit: mob.hit,
          direction: mob.kx, attackX: mob.type === 'boss' ? undefined : mob.ai?.dirX, death: mob.hp <= 0 ? 1 - (mob.deathVisual ?? 0) / (mob.deathVisualTotal ?? .28) : 0 },
        rigImage, 0, 0, sourceW, sourceH, -sx / 2 + dx, -sy + 4 + dy, sx, sy)
        if (native && tint) ctx.restore()
        if (import.meta.env.DEV) nativePainted = painted && !!native
      }
      if (!painted) {
        const released = import.meta.env.PROD ? native : undefined
        if (released) {
          const tinted = tint ? cachedMobTint(released, tint, sx, sy, tintCache) : released
          if (tint) ctx.filter = tinted === released ? tint : 'none'
          drawMobBody(ctx, s, mob, tinted, sx, sy, false, dx, dy)
        } else drawMobBody(ctx, s, mob, drawable, sx, sy, reducedMotion)
        if (mob.type === 'boss') productionBoss?.reportRenderer?.('fallback-sprite')
      }
      if (defeatingMob && source && !defeatSource) mobDefeatSources.set(defeatingMob, { fallback: source })
      if (import.meta.env.DEV && reportLivingArt && mob.hp > 0 && mob.type !== 'boss' &&
          x + sx / 2 > 0 && x - sx / 2 < W && y + 4 > 0 && y - sy + 4 < H)
        reportLivingArt(mob.type, nativePainted)
    }
  }
  ctx.restore()
  if (mob && mob.hp > 0) {
    // The cache is renderer-owned and weakly keyed. Full-health enemies only seed one entry;
    // no gradients, timers or extra frame loops are needed in dense combat.
    const motion = sampleHealthBar(mob, s.worldClock, healthBars, reducedMotion)
    if (!shouldShowHealthBar(motion, showFullHealthBars)) return
    if (mob.type === 'boss') {
      const base = Math.min(sx, sy)
      const layout = productionBoss && !bossMotionPainted ? bossFrameLayout(productionBoss.image, productionBoss.phase) : undefined
      const growth = productionBoss ? base * (bossPhaseVisualScale(productionBoss.phase) - 1) : 0
      const measured = bossNativePainted ? productionBoss?.nativePaintTop?.()
        : import.meta.env.DEV && bossRigPainted ? productionBoss?.qaRigPaintTop?.()
        : legacyBossFrame?.rect.y
      const candidateTop = typeof measured === 'number' && Number.isFinite(measured) ? measured : undefined
      const healthY = candidateTop === undefined ? (layout ? y + 4 + base * layout.bodyTop - 25 : y - sy - 25 - growth)
        : y + candidateTop - 22
      // On a vertically cropped DEV pose, the normal combat HUD still carries HP.
      // Do not clamp the local bar over the visible face/halo just to keep it onscreen.
      if (candidateTop === undefined || healthY >= 22) drawBossHealthBar(ctx, motion, x, healthY, reduceFlashing)
    } else {
      drawEnemyHealthBar(ctx, motion, x, y - sy - 8, sx, mob.elite, reduceFlashing)
    }
  }
}

/** Local contrast brackets preserve the silhouette, even without animation or filters. */
export function drawHeroDamageCue(ctx: Ctx2D,x:number,y:number,hurt:NonNullable<ReturnType<typeof sampleHeroImpact>>,quiet:boolean):void {
  const w=38,top=y-86,bottom=y-14,arm=11
  ctx.save()
  ctx.globalAlpha=quiet ? .85 : Math.max(.25,1-hurt.progress)
  ctx.beginPath()
  ctx.moveTo(x-w,top+arm);ctx.lineTo(x-w,top);ctx.lineTo(x-w+arm,top)
  ctx.moveTo(x+w-arm,top);ctx.lineTo(x+w,top);ctx.lineTo(x+w,top+arm)
  ctx.moveTo(x-w,bottom-arm);ctx.lineTo(x-w,bottom);ctx.lineTo(x-w+arm,bottom)
  ctx.moveTo(x+w-arm,bottom);ctx.lineTo(x+w,bottom);ctx.lineTo(x+w,bottom-arm)
  ctx.strokeStyle='#251219';ctx.lineWidth=6;ctx.stroke()
  ctx.strokeStyle=hurt.severity==='normal'?'#ff777d':'#ffd29c';ctx.lineWidth=3;ctx.stroke()
  ctx.restore()
}
