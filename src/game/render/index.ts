import { namedBossContactMotion } from './es2/deferred-named-boss'
import { createObstacleGlint, type ObstacleGlint } from './obstacle-glint'
import { drawChapterBossBody, drawChapterBossWarning, drawChapterBossWarningLabel, type ChapterBattlePresentation } from '../content/chapters/battle-presentation'
import type { createHeroTerminalPresentation } from './es4-hero-terminal-presentation'
import { atmosphereRequested, paintBattleWeather } from './pixi-vfx/atmosphere'
import type { EnemyRigReview } from './enemy-skeleton-review'
import { recordReviewVolleyOrigin } from './ranger-volley-origin'
import type { BossRigBattlePose } from './pixi-vfx/boss-rig-battle-motion'
import type { HeroSkeleton } from './hero-skeleton'
import type { HeroCanvasReview } from './es4-hero-canvas-review'
import { t } from '../../i18n'
import type { Artwork } from '../art'
import type { ContentRegistry } from '../content/registry'
import type { VisualPresentationPolicy } from '../content/accessibility/presentation'
import type { BossBodyMotion, BossBodyPose, BossEncounterController, BossSnapshot } from '../content/bosses/controller'
import type { BossId } from '../content/bosses/definitions'
import { bossRigCandidateIdFor, bossRigPhaseIdFor, bossRigPrototypeIdFor, selectBossRigForFrame, supportsBossP2ArtQa, type BossRigCandidateId, type BossRigId, type BossRigRenderId } from './pixi-vfx/boss-rig'
import type { FactionBridge } from '../content/enemies/integration'
import { drawBossImpacts, drawBossTelegraphs, preloadBossAttackArt } from '../content/bosses/render'
import { drawOathWorld } from '../content/difficulty/oath-render'
import { buildObstacleBases } from './obstacle-visual'
import { buildBiomeArt, type BiomeArt } from './biome-art'
import { currentSceneInfo } from '../state'
import type { ContentVisualFx, GameState, Hero, Mob } from '../types'
import { characterOutsideViewport, drawCharacter, drawHeroDamageCue, type BossBodyRenderer, type ProductionBossDraw } from './characters'
import type { PixiVfxBridge, BossRigPaintBounds, VfxFrame } from './pixi-vfx/bridge'
import type { HeroSpecialKind } from './pixi-vfx/hero-choreography'
import { runVfxPass } from './pixi-vfx/plan'
import { activeBossPhase } from './pixi-vfx/boss-phase-choreography'
import { drawBossPhaseCanvas } from './pixi-vfx/boss-phase-canvas'
import { preloadEnemyReleaseArt } from './enemy-motion'
import { preloadHitImpactArt } from './hit-impact'
import type { HealthBarMotion, HealthBarTarget } from './health-bars'
import { sampleHeroImpact } from '../health-impact'
import { createHeroSheets, type HeroSheets } from './hero-sheets'
import type { ProductionHeroArtwork } from './es2/production-heroes'
import { preloadHeroSpecialVfx } from './es2/hero-special-vfx'
import { BOSS_BASE_DRAW_PX, type WorldRuntimeImages } from './es2/production-world'
import { drawBossAttackReference } from './es2/boss-motion-reference'
import { selectBossNativeKeyframe, isBossNativeKeyframe } from './es2/boss-native-keyframes'
import { drawLiveFactionArt, drawLiveFactionProjectiles, type FactionArtwork } from './es2/production-factions'
import { drawBossPhaseIndicator, drawEnemyProjectiles, drawEnemyTelegraphs } from './enemy-attacks'
import { drawAbyssHazard } from '../content/objectives/abyss-hazard-render'
import type { Ctx2D } from './ctx'
import { drawEclipseWorld } from '../content/chapters/eclipse-render'
import { drawChapterWorld } from '../content/chapters/render'
import { drawAmbient, drawWorldMarkers, paintEnvironment, weatherLayer } from './environment'
import {
  buildGemSprites, buildMagicGlow, createParticleSpriteCache, type ParticleSpriteCache, type GemSprites, drawEchoes, drawFx, drawHeroAuras, drawHeroStatus, drawImpactWaves, drawLightning, drawNumbers, drawOrbs, drawShots, drawStars,
  drawSwipes, drawVignette,
} from './effects'
import { drawMiniMap as paintMiniMap } from './minimap'
import { drawMenuShade } from './menu-shade'
import { sharedProjectileSprites } from './projectile-art'
import { sharedHeroAttackArt, type HeroAttackSprites } from './hero-attack-art'
import { buildProps } from './props'
import { buildSprites, domCanvas, type MakeCanvas } from './sprites'
import type { MobTintCache } from './tint-cache'

export type { Ctx2D } from './ctx'

/** Actual body draw receipt; an eligible prototype may still take the atlas fallback. */
export interface BossRigQaFrame {
  readonly id: BossId
  readonly phase: 1 | 2 | 3
  readonly pose: BossBodyPose | null
  readonly progress: number | null
  readonly attackId?: BossBodyMotion['attackId']
  readonly renderer: BossBodyRenderer
  /** Nominal CSS-pixel scale supplied to the Pixi rig, not its alpha bounds. */
  readonly rigDrawSizePx: number | null
  readonly availability: 'phase-2-prototype' | 'prototype-qa-pending' | 'p2-art-qa-pending' | 'not-wired' | 'candidate-qa-pending'
  readonly enabled: boolean
  readonly reduced: boolean
  readonly eligible: boolean
  readonly battleMotion?: BossRigBattlePose
  readonly entryTransitionReady?: boolean
  readonly finalTransitionReady?: boolean
  readonly framing?: { zoom: number; viewport: { width: number; height: number }; origin: { x: number; y: number };
    rigEnvelope?: BossRigPaintBounds }
}

type PaintedBossRig = { snapshot: BossSnapshot; clock: number; simulationTime: number; scene: number }

export interface RenderAssets {
  finishedOriginalBossRigs?: WeakMap<Mob, PaintedBossRig>
  bossRigQa?: (frame: BossRigQaFrame) => void
  autoRigQa?: { transform: WeakMap<Mob, { phase: number; ready: boolean }>; reportHero: () => void }
  enemyRigQa?: EnemyRigReview
  phoneArtObserver?: import('../performance/es2/phone-battle-sample').ObserveEnemyArt
  bossRigFramingQa?: () => { actor: Mob; offsetX: number; zoom: number } | undefined
  bossRigCandidateQa?: (boss: Mob) => BossRigCandidateId | undefined
  bossRigEntryTransitionQa?: WeakMap<Mob, boolean>
  bossRigFinalTransitionQa?: WeakMap<Mob, boolean>
  bossP2ArtQa?: (boss: Mob) => boolean
  bossP2TitanQa?: (boss: Mob) => boolean
  bossP2MaterialEntryQa?: boolean
  bossRigDeathQa?: (boss: Mob) => boolean
  bossRigDefeatQa?: {
    early: boolean; final: boolean
    lastPaint: WeakMap<Mob, { id: BossRigRenderId; clock: number; material: boolean }>
    choice: WeakMap<Mob, { id: BossRigRenderId; material: boolean } | false>
  }
  content?: ContentRegistry
  presentation?: () => VisualPresentationPolicy | null
  chapterBoss?: ChapterBattlePresentation
  bosses?: BossEncounterController
  pixiVfx?: PixiVfxBridge
  pixiSceneQa?: boolean
  art: Artwork
  sprites: Record<string, HTMLCanvasElement>
  heroSheets: HeroSheets
  heroSkeleton?: HeroSkeleton
  canvasHeroReview?: HeroCanvasReview
  canvasHeroTerminal?: ReturnType<typeof createHeroTerminalPresentation>
  productionHeroes?: ProductionHeroArtwork
  productionWorld?: WorldRuntimeImages
  factions?: FactionBridge
  factionArtwork?: FactionArtwork
  props: { tree: HTMLCanvasElement; ruin: HTMLCanvasElement; crystal: HTMLCanvasElement }
  prefersReducedMotion: () => boolean
  cameraShakeEnabled: () => boolean
  heroHpBarEnabled: () => boolean
  heroXpBarEnabled: () => boolean
  obstacleBases: HTMLCanvasElement[]
  obstacleGlint: ObstacleGlint
  biomes: BiomeArt[]
  depthOrder: (Hero | Mob)[]
  heroAttackArt?: HeroAttackSprites
  magicGlow: HTMLCanvasElement | null
  gems: GemSprites
  particles: ParticleSpriteCache
  mobTint: MobTintCache
  healthBars: WeakMap<HealthBarTarget, HealthBarMotion>
  weatherCache?: { ctx: Ctx2D; width: number; height: number; weather: string; gradient: CanvasGradient }
}

/** Start combat-only image preloads before the first expedition, not in a frame. */
export function preloadCombatArt(): void {
  preloadHeroSpecialVfx()
  preloadBossAttackArt()
  preloadEnemyReleaseArt()
  preloadHitImpactArt()
}

/** Eagerly paint cheap fallback assets once; preference updates are read live. */
export function createRenderAssets(art: Artwork, makeCanvas: MakeCanvas = domCanvas, preloadCombat = true): RenderAssets {
  const query = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null
  if (preloadCombat) preloadCombatArt()
  return {
    art, sprites: buildSprites(makeCanvas), props: buildProps(makeCanvas),
    heroSheets: createHeroSheets(makeCanvas),
    prefersReducedMotion: () => query?.matches ?? false,
    cameraShakeEnabled: () => true,
    heroHpBarEnabled: () => true,
    heroXpBarEnabled: () => true,
    depthOrder: [],
    ...(import.meta.env.DEV && typeof window !== 'undefined' ? { pixiSceneQa: atmosphereRequested(true, window.location.search) } : {}),
    biomes: buildBiomeArt(makeCanvas),
    obstacleBases: buildObstacleBases(makeCanvas),
    obstacleGlint: createObstacleGlint(),
    heroAttackArt: sharedHeroAttackArt(),
    magicGlow: buildMagicGlow(makeCanvas),
    gems: buildGemSprites(makeCanvas),
    particles: createParticleSpriteCache(makeCanvas),
    mobTint: { makeCanvas, variants: new WeakMap() },
    healthBars: new WeakMap(),
  }
}

function weatherGrade(ctx: Ctx2D, W: number, H: number, weather: string): CanvasGradient {
  const grade = ctx.createLinearGradient(0, 0, W, H)
  if (weather === 'storm') {
    grade.addColorStop(0, '#6ea5ff26'); grade.addColorStop(0.45, '#12213d14'); grade.addColorStop(1, '#050e1f58')
  } else if (weather === 'snow') {
    grade.addColorStop(0, '#d7f0ff24'); grade.addColorStop(0.45, '#eefaff12'); grade.addColorStop(1, '#0a1d2b34')
  } else if (weather === 'embers') {
    grade.addColorStop(0, '#ffb05d22'); grade.addColorStop(0.45, '#7e22110f'); grade.addColorStop(1, '#2209045e')
  } else {
    grade.addColorStop(0, '#f9ca8230'); grade.addColorStop(0.35, '#bdeab808'); grade.addColorStop(1, '#1229462b')
  }
  return grade
}

/** Original `draw()` minus frame counter and minimap call (engine owns both). */
const HERO_FX_PREFIX = 'combat-vfx:hero-'
const HERO_FX_ID_OFFSET = 'combat-vfx:'.length

export function drawFrame(ctx: Ctx2D, s: GameState, dpr: number, assets: RenderAssets): void {
  const framingQa = import.meta.env.DEV ? assets.bossRigFramingQa?.() : undefined
  const liveState = s
  const cssWidth = s.W, cssHeight = s.H, zoom = framingQa?.zoom ?? 1
  if (import.meta.env.DEV && zoom < 1) {
    // Expand only the rendered world; keep the real game state, collision,
    // stage positions and backing canvas pixels unchanged.
    s = { ...s, W: cssWidth / zoom, H: cssHeight / zoom }
    dpr *= zoom
  }
  const { W, H } = s
  const hero = s.hero
  const policy = assets.presentation?.()
  const reduced = policy?.reduceMotion ?? assets.prefersReducedMotion()
  const bossRigBridge = assets.pixiVfx?.bossRig && !reduced ? assets.pixiVfx : undefined
  const keepOriginalRig = !!bossRigBridge && policy?.bossSkeletalAnimation === true
  if (!keepOriginalRig) assets.finishedOriginalBossRigs = undefined
  const showFullHealthBars = policy?.showFullEnemyHealthBars ?? false
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#27352d'
  ctx.fillRect(0, 0, W, H)
  // Fixed camera comparison, not a per-pose zoom or a change to encounter positions.
  let ox = W * 0.5 - (hero ? s.cam.x : 0) + (framingQa?.offsetX ?? 0)
  let oy = H * 0.53 - (hero ? s.cam.y : 0)
  const heroImpact = hero && s.mode === 'play' ? sampleHeroImpact(hero, s.worldClock) : undefined
  if (heroImpact && heroImpact.severity !== 'normal' && !reduced && assets.cameraShakeEnabled()) {
    ox += heroImpact.offsetX; oy += heroImpact.offsetY
  } else if (hero && s.mode === 'play' && s.cameraKick > 0 && !reduced && assets.cameraShakeEnabled()) {
    // Cap even externally-triggered recoil; avoid high-frequency screen oscillation.
    const nudge = Math.min(s.cameraKick, 1.6)
    if (s.cameraKickAngle !== undefined) {
      ox += Math.cos(s.cameraKickAngle) * nudge
      oy += Math.sin(s.cameraKickAngle) * nudge * .55
    } else {
      ox += Math.sin(s.worldClock * 19) * nudge
      oy += Math.cos(s.worldClock * 17) * nudge * .55
    }
  }
  paintEnvironment(ctx, s, assets.art, assets.props, assets.biomes, ox, oy, assets.productionWorld, assets.obstacleBases, assets.obstacleGlint, reduced || !!policy?.reduceFlashing)
  const scene = currentSceneInfo(s)
  const cached = assets.weatherCache
  if (!cached || cached.ctx !== ctx || cached.width !== W || cached.height !== H || cached.weather !== scene.weather) {
    assets.weatherCache = { ctx, width: W, height: H, weather: scene.weather, gradient: weatherGrade(ctx, W, H, scene.weather) }
  }
  ctx.fillStyle = assets.weatherCache!.gradient
  ctx.fillRect(0, 0, W, H)
  if (!reduced && (policy?.ambientDensity ?? 1) >= 0.5) {
    if (import.meta.env.DEV && hero && assets.pixiSceneQa) {
      drawAmbient(ctx, s, ox, oy, true)
      paintBattleWeather(
        () => assets.pixiVfx?.atmosphere?.({ ctx, width: W, height: H, dpr, clock: s.worldClock, weather: scene.weather }) === true,
        () => weatherLayer(ctx, scene.weather, W, H, s.worldClock, policy?.reduceFlashing),
      )
    } else drawAmbient(ctx, s, ox, oy)
  }
  drawWorldMarkers(ctx, s, ox, oy, assets.productionWorld, reduced, !!policy?.reduceFlashing)
  if(s.eclipseWorld)drawEclipseWorld(ctx,s,ox,oy,reduced||!!policy?.reduceFlashing)
  if(s.chapterWorld)drawChapterWorld(ctx,s,ox,oy,reduced||!!policy?.reduceFlashing)
  // These match the compact title breakpoints in hud.css.
  const compactHud = W <= H ? W <= 700 : W <= 1100 && H <= 520
  if (!hero || !compactHud) {
    ctx.save(); ctx.globalAlpha = 0.7; ctx.textAlign = 'center'; ctx.font = '700 14px Georgia'; ctx.fillStyle = '#f4e1ba'
    ctx.fillText(s.eclipseWorld?t('終焉日蝕（測試）'):s.chapterWorld?t('破碎天界（測試）'):t(scene.name) + ' · ' + t(scene.label), W / 2, 34)
    ctx.restore()
  }
  const heroSkeleton = hero && !reduced && s.mode !== 'menu' ? assets.heroSkeleton : undefined
  if (!heroSkeleton) assets.heroSkeleton?.clear()
  const canvasHeroReview = import.meta.env.DEV && hero && !reduced && s.mode !== 'menu'
    ? assets.canvasHeroReview : undefined
  if (import.meta.env.DEV && !canvasHeroReview) assets.canvasHeroReview?.clear()
  if (import.meta.env.DEV && s.mode === 'play') canvasHeroReview?.warm(s.heroId)
  const enemyRig = import.meta.env.DEV && !reduced ? assets.enemyRigQa : undefined
  assets.enemyRigQa?.startFrame()
  if (!hero) {
    drawMenuShade(ctx, W, H, dpr)
    return
  }
  drawStars(ctx, s, ox, oy, reduced, assets.gems)
  const projectiles = sharedProjectileSprites()
  if(s.abyssHazard)drawAbyssHazard(ctx,s,ox,oy,reduced||!!policy?.reduceFlashing)
  if (s.oathWorld) drawOathWorld(ctx, s, ox, oy, reduced || !!policy?.reduceFlashing)
  drawEnemyTelegraphs(ctx, s, ox, oy, reduced)
  const chapterSnapshot = assets.chapterBoss?.snapshot(liveState)
  if(chapterSnapshot) drawChapterBossWarning(ctx,s,chapterSnapshot,ox,oy,reduced||!!policy?.reduceFlashing)
  const bossSnapshot = assets.bosses?.snapshot(liveState)
  const vfxFrame: VfxFrame | undefined = bossSnapshot?.id && assets.pixiVfx ? { ctx, snapshot: bossSnapshot, ox, oy, width: W, height: H, dpr, reduced, policy } : undefined
  if (bossSnapshot) {
    // Warning geometry stays in Canvas. GPU composition follows the same under-actor layer.
    if (vfxFrame && (bossSnapshot.projectiles.length || bossSnapshot.telegraphs.length)) {
      // Paint boundaries exactly once, only after the GPU lower pass confirms ownership.
      if (assets.pixiVfx!.projectiles(vfxFrame)) drawBossTelegraphs(ctx, bossSnapshot, ox, oy, reduced, W, H, projectiles, undefined, policy ?? undefined, undefined, true, true)
      else drawBossTelegraphs(ctx, bossSnapshot, ox, oy, reduced, W, H, projectiles, undefined, policy ?? undefined)
    } else drawBossTelegraphs(ctx, bossSnapshot, ox, oy, reduced, W, H, projectiles, undefined, policy ?? undefined)
  }
  if (bossSnapshot && activeBossPhase(bossSnapshot)) {
    const quiet = reduced || !!policy?.reduceFlashing
    runVfxPass(() => !!vfxFrame && !!assets.pixiVfx?.bossPhase?.(vfxFrame),
      () => drawBossPhaseCanvas(ctx,bossSnapshot,ox,oy,W,H,quiet,(policy?.vfxOpacity ?? 1)*(quiet?.6:1),policy?.quality))
  }
  if (!reduced) drawEchoes(ctx, s, ox, oy)
  if (s.impactWaves.some(wave => wave.behindBodies))
    drawImpactWaves(ctx, s, ox, oy, reduced, policy?.reduceFlashing ?? false, policy?.vfxOpacity ?? 1, true)
  if (!reduced && s.fx.some(effect => effect.behindBodies))
    drawFx(ctx, s, ox, oy, false, assets.particles, projectiles, true)
  if (assets.factions && assets.factionArtwork)
    drawLiveFactionArt(ctx, s, assets.factions.runtime, assets.factionArtwork, ox, oy, assets.healthBars, reduced, showFullHealthBars, policy?.reduceFlashing ?? false, enemyRig, import.meta.env.DEV ? assets.phoneArtObserver : undefined)
  const objects = assets.depthOrder
  objects.length = 0
  // Reject offscreen and dead mobs before sorting, not after the sort in drawCharacter.
  // Keep the same conservative bounds as the individual sprite renderer.
  for (const mob of s.mobs) {
    const x = mob.x + ox, y = mob.y + oy
    if (mob.hp > 0 && !characterOutsideViewport(x, y, W, H, mob.type === 'boss')) objects.push(mob)
  }
  const defeatReview = import.meta.env.DEV ? assets.bossRigDefeatQa : undefined
  if (reduced && defeatReview) for (const mob of s.fallenMobs) {
    if (assets.bossRigDeathQa?.(mob)) defeatReview.choice.set(mob, false)
  }
  if (!reduced) for (const mob of s.fallenMobs) {
    const x = mob.x + ox, y = mob.y + oy
    if (mob.deathVisual && x >= -180 && x <= W + 180 && y >= -240 && y <= H + 220) objects.push(mob)
  }
  // Live movement keeps world depth. Settlement reserves one later paint
  // for the original-size hero, above the now-frozen actors and effects.
  const settled = s.mode === 'result'
  if (!settled) objects.push(hero)
  objects.sort((a, b) => a.y - b.y)
  const paintActor = (obj: Hero | Mob, bossArt?: ProductionBossDraw) =>
    drawCharacter(ctx, s, assets.art, assets.sprites, obj, ox, oy, reduced, assets.heroSheets, assets.mobTint, assets.productionHeroes, bossArt, assets.healthBars, showFullHealthBars, policy?.reduceFlashing ?? false,
      'type' in obj ? assets.productionWorld?.enemyDeaths?.[obj.type] : undefined, heroSkeleton, assets.factions, enemyRig, assets.autoRigQa?.reportHero, import.meta.env.DEV ? assets.phoneArtObserver : undefined, canvasHeroReview,
      import.meta.env.DEV ? assets.canvasHeroTerminal : undefined)
  const nativeKey = import.meta.env.DEV && bossSnapshot && assets.productionWorld?.bossNativeKeyframes
    ? selectBossNativeKeyframe(bossSnapshot) : null
  const nativeImage = nativeKey ? assets.productionWorld?.bossNativeKeyframes?.[nativeKey] : undefined
  const motionReference = nativeImage && bossSnapshot?.id ? { id: bossSnapshot.id, image: nativeImage } : assets.productionWorld?.bossMotionReference
  for (const obj of objects) {
    if ('type' in obj && obj.chapterBossId) {
      if (assets.chapterBoss && chapterSnapshot?.actor === obj)
        drawChapterBossBody(ctx,s,assets.chapterBoss,chapterSnapshot,ox,oy,reduced||!!policy?.reduceFlashing)
      continue // This actor must never borrow the legacy body.
    }
    const boss = 'type' in obj && obj.type === 'boss' ? obj : undefined
    const bossId = boss?.bossArtId ?? (boss?.hp && bossSnapshot?.id || undefined)
    const phase = boss?.bossPhase ?? bossSnapshot?.phase
    const bossImage = bossId && assets.productionWorld?.bosses[bossId]
    const candidateQa = import.meta.env.DEV && boss && assets.bossRigCandidateQa?.(boss)
      || undefined
    let candidateForPhase = candidateQa === (bossId + '/phase-' + phase) ? candidateQa : undefined
    let finalTransformQa = false
    let finalTransitionReady: boolean | undefined
    // Only an explicitly staged P1 encounter can opt into the P3 choreography.
    // Latch the choice on the first P3 frame: a late texture cannot replace a
    // visible classic transition halfway through or pop in just after it.
    const review = import.meta.env.DEV ? assets.bossRigFinalTransitionQa : undefined
    const finalCandidate = review && boss && bossSnapshot?.id === bossId &&
      candidateQa === bossRigCandidateIdFor(bossId ?? null, 1) ? bossRigCandidateIdFor(bossId ?? null, 3) : null
    if (review && boss && finalCandidate) {
      if (phase === 1 || phase === 2) {
        if (!reduced) finalTransitionReady = assets.pixiVfx?.prepareBossRigQa?.(finalCandidate) === true
      } else if (phase === 3) {
        if (reduced) review.set(boss, false)
        if (!review.has(boss)) review.set(boss, bossSnapshot?.bodyMotion?.pose === 'transform' &&
          assets.pixiVfx?.prepareBossRigQa?.(finalCandidate) === true)
        if (review.get(boss)) {
          candidateForPhase = finalCandidate
          finalTransformQa = true
        }
      }
    }
    let entryTransformQa: BossRigId | false | undefined
    let entryTransitionReady: boolean | undefined
    let entryP2Material = false
    const entryReview = import.meta.env.DEV ? assets.bossRigEntryTransitionQa : undefined
    if (entryReview && boss && bossSnapshot && bossSnapshot.id === bossId && candidateQa &&
        candidateQa === bossRigCandidateIdFor(bossId ?? null, 1)) {
      const entryRig = bossRigPrototypeIdFor(bossSnapshot.id)
      entryP2Material = !!assets.bossP2MaterialEntryQa && supportsBossP2ArtQa(bossSnapshot.id)
      if (entryRig && phase === 1 && !reduced) entryTransitionReady = assets.pixiVfx?.prepareBossRigQa?.(entryRig, entryP2Material) === true
      if (entryRig && phase === 2) {
        if (reduced) entryReview.set(boss, false)
        if (!entryReview.has(boss)) entryReview.set(boss, bossSnapshot.bodyMotion?.pose === 'transform' &&
          assets.pixiVfx?.prepareBossRigQa?.(entryRig, entryP2Material) === true)
        entryTransformQa = entryReview.get(boss) ? entryRig : false
      }
    }
    const auto = import.meta.env.DEV && !!assets.autoRigQa && !!boss && !!phase && !!bossSnapshot && bossSnapshot.id === bossId
    const autoId = auto ? bossRigPhaseIdFor(bossId ?? null, phase!) : null
    const autoMaterial = !!autoId && phase === 2 && supportsBossP2ArtQa(bossId ?? null)
    if (autoId && boss && assets.autoRigQa && !reduced && boss.hp > 0) {
      const prepare = assets.pixiVfx?.prepareBossRigQa
      const ready = prepare?.(autoId, autoMaterial) === true
      if (phase === 1 || phase === 2) {
        const next = bossRigPhaseIdFor(bossId ?? null, phase + 1 as 2 | 3)
        if (next) prepare?.(next, phase === 1 && supportsBossP2ArtQa(bossId ?? null))
      }
      // Choose the phase-transition renderer on entry and hold it until
      // the transition finishes, even if a missing texture arrives mid-pose.
      const isTransform = bossSnapshot?.bodyMotion?.pose === 'transform'
      const latches = assets.autoRigQa.transform
      let latch = latches.get(boss)
      if (isTransform && latch?.phase !== phase) {
        latch = { phase: phase!, ready }
        latches.set(boss, latch)
      } else if (!isTransform) latches.delete(boss)
      if (!isTransform || latch?.ready) {
        if (phase === 2) entryTransformQa = autoId as BossRigId
        else {
          candidateForPhase = bossRigCandidateIdFor(bossId ?? null, phase!) ?? undefined
          finalTransformQa = phase === 3 && isTransform
        }
      } else if (isTransform) {
        candidateForPhase = undefined
        if (phase === 2) entryTransformQa = false
      }
    }
    const stagedTitanPrototype = import.meta.env.DEV && !!boss && phase === 2 && bossId === 'infernal-titan' &&
      assets.bossP2TitanQa?.(boss) === true
    if (stagedTitanPrototype && bossSnapshot?.bodyMotion?.pose !== 'transform') entryTransformQa = 'infernal-titan/phase-2'
    const plannedP2Material = import.meta.env.DEV && !!boss && phase === 2 &&
      (autoMaterial || entryP2Material || assets.bossP2ArtQa?.(boss) === true)
    const deathReceipt = import.meta.env.DEV && boss && boss.hp <= 0 && !!boss.deathVisual && assets.bossRigDeathQa?.(boss)
    let defeatRigQa: BossRigRenderId | undefined
    let defeatP2Material = false
    const deathProgress = deathReceipt && boss ? Math.max(0, Math.min(1,
      1 - (boss.deathVisual ?? 0) / (boss.deathVisualTotal ?? .7))) : null
    if (defeatReview && deathReceipt && boss) {
      const last = defeatReview.lastPaint.get(boss)
      const elapsed = last === undefined ? Infinity : s.worldClock - last.clock
      const expected = phase ? bossRigPhaseIdFor(bossId ?? null, phase) : null
      if (!defeatReview.choice.has(boss)) {
        const canSettle = expected && last?.id === expected && (phase === 3 ? defeatReview.final : defeatReview.early) &&
          elapsed >= 0 && elapsed <= .25 && bossSnapshot?.id === bossId &&
          bossSnapshot?.bodyMotion?.pose === 'death' && assets.pixiVfx?.prepareBossRigQa?.(expected, last.material) === true
        defeatReview.choice.set(boss, canSettle ? { id: expected, material: last.material } : false)
      }
      const chosen = defeatReview.choice.get(boss)
      if (chosen) {
        defeatRigQa = chosen.id
        defeatP2Material = chosen.material
      }
    }
    const bossP2ArtQa = deathReceipt ? defeatP2Material : plannedP2Material
    const defeatSnapshot = defeatRigQa && bossSnapshot?.bodyMotion && deathProgress !== null ?
      { ...bossSnapshot, bodyMotion: { ...bossSnapshot.bodyMotion, progress: deathProgress } } : undefined
    // Production retains the last successfully drawn original P2 pose. The
    // deliberately staged review defeat path owns its own snapshots and clock.
    const originalP2 = keepOriginalRig && phase === 2 && bossSnapshot?.phase === 2 &&
      !candidateForPhase && !entryTransformQa && !defeatRigQa && !finalTransformQa &&
      !bossP2ArtQa && !stagedTitanPrototype && !deathReceipt
    const savedRig = boss && originalP2 && boss.hp <= 0 && bossSnapshot?.id === bossId &&
      boss.deathVisual !== undefined && boss.deathVisualTotal !== undefined
      ? assets.finishedOriginalBossRigs?.get(boss) : undefined
    const corpseAge = (boss?.deathVisualTotal ?? 0) - (boss?.deathVisual ?? 0)
    const unseenTime = savedRig ? s.time - savedRig.simulationTime - corpseAge : Infinity
    const heldRig = savedRig?.scene === s.currentScene && unseenTime >= -.001 && unseenTime <= .12
      ? savedRig : undefined
    if (boss && !originalP2) assets.finishedOriginalBossRigs?.delete(boss)
    let candidatePaintTop: number | undefined
    const measureFraming = !!framingQa && framingQa.actor === boss
    let rigEnvelope: BossRigPaintBounds | undefined
    let battleMotion: BossRigBattlePose | undefined
    const nativeMotion = boss && phase && bossId ? (boss.hp <= 0
      ? { pose: 'death' as const, phase, progress: Math.max(0, Math.min(1, 1 - (boss.deathVisual ?? 0) / Math.max(.001, boss.deathVisualTotal ?? .7))), x: boss.x, y: boss.y }
      : bossSnapshot?.id === bossId ? namedBossContactMotion(bossSnapshot.bodyMotion, boss.hit) : undefined) : undefined
    const nativeSnapshot = bossSnapshot && bossId && phase && nativeMotion
      ? { ...bossSnapshot, id: bossId, phase, bodyMotion: nativeMotion } : undefined
    const nativeBoss = boss && nativeSnapshot
      ? assets.productionWorld?.namedBosses?.select(boss, nativeSnapshot, s.worldClock, boss.bossMoving === true) : undefined
    const liveBossArt = boss && bossImage && phase
      ? { image: bossImage, phase, native: nativeBoss, nativeReady: !!nativeBoss, nativePaintTop: nativeBoss?.paintTop,
          body: boss.hp > 0 && bossSnapshot?.id === bossId ? bossSnapshot.bodyMotion : undefined,
          rig: (policy?.bossSkeletalAnimation || candidateForPhase || entryTransformQa || defeatRigQa || bossP2ArtQa) && (boss.hp > 0 || defeatRigQa || heldRig) && bossRigBridge && vfxFrame && bossSnapshot?.id === bossId
            ? (size: number) => {
              const frame = { ...vfxFrame, snapshot: heldRig?.snapshot ?? defeatSnapshot ?? vfxFrame.snapshot, x: boss.x + ox, y: boss.y + oy, size, clock: heldRig?.clock ?? s.worldClock, candidateQa: candidateForPhase, finalTransformQa, defeatRigQa, entryTransformQa, bossP2ArtQa,
                battleMotionQa: import.meta.env.DEV && assets.bossRigQa && (candidateForPhase || entryTransformQa || defeatRigQa || bossP2ArtQa || stagedTitanPrototype || autoId)
                  ? { actor: boss, pursuing: boss.bossMoving === true, report: pose => { battleMotion = pose } } : undefined,
                reportFramingBounds: measureFraming ? bounds => { rigEnvelope = bounds } : undefined,
                reportPaintTop: import.meta.env.DEV && (candidateForPhase || entryTransformQa || bossP2ArtQa) ? (top: number) => { candidatePaintTop = top } : undefined,
              } satisfies Parameters<NonNullable<PixiVfxBridge['bossRig']>>[0]
              const painted = bossRigBridge.bossRig!(frame)
              if (originalP2 && boss.hp > 0 && painted) {
                const poses = assets.finishedOriginalBossRigs ??= new WeakMap()
                poses.set(boss, { snapshot: frame.snapshot, clock: frame.clock, simulationTime: s.time, scene: s.currentScene })
              } else if (!painted) assets.finishedOriginalBossRigs?.delete(boss)
              return painted
            } : undefined,
          qaRigPaintTop: import.meta.env.DEV && (candidateForPhase || entryTransformQa || bossP2ArtQa) ? () => candidatePaintTop : undefined,
          motion: boss.hp > 0 && bossSnapshot && bossSnapshot.id === bossId && motionReference?.id === bossId ? { image: motionReference.image, snapshot: bossSnapshot } : undefined,
          reportRenderer: import.meta.env.DEV && assets.bossRigQa && bossId && (deathReceipt || (boss.hp > 0 && bossSnapshot?.id === bossId))
            ? (renderer: BossBodyRenderer, rigDrawSizePx?: number) => {
                const enabled = policy?.bossSkeletalAnimation === true
                if (defeatReview && assets.bossRigDeathQa?.(boss) && boss.hp > 0 && bossSnapshot) {
                  const painted = renderer === 'pixi-rig' && selectBossRigForFrame(
                    enabled, reduced, bossSnapshot, candidateForPhase, finalTransformQa, undefined, entryTransformQa, bossP2ArtQa)
                  if (painted) defeatReview.lastPaint.set(boss, { id: painted, clock: s.worldClock, material: bossP2ArtQa })
                  else defeatReview.lastPaint.delete(boss)
                }
                const body = bossSnapshot?.bodyMotion
                assets.bossRigQa!({ id: bossId, phase, renderer, rigDrawSizePx: rigDrawSizePx === undefined ? null : rigDrawSizePx * zoom,
                  pose: deathReceipt ? 'death' : body?.pose ?? null, attackId: body?.attackId, progress: deathReceipt ? deathProgress : body?.progress ?? null,
                  ...(battleMotion ? { battleMotion } : {}),
                  availability: plannedP2Material ? 'p2-art-qa-pending' : candidateForPhase ? 'candidate-qa-pending' : (stagedTitanPrototype || (autoId !== null && bossId === 'infernal-titan' && phase === 2)) ? 'prototype-qa-pending' : phase === 2 ? 'phase-2-prototype' : 'not-wired', enabled, reduced, entryTransitionReady, finalTransitionReady,
                  ...(measureFraming ? { framing: { zoom, viewport: { width: cssWidth, height: cssHeight },
                    origin: { x: (boss.x + ox) * zoom, y: (boss.y + oy) * zoom },
                    rigEnvelope: rigEnvelope && { left: rigEnvelope.left * zoom, top: rigEnvelope.top * zoom,
                      right: rigEnvelope.right * zoom, bottom: rigEnvelope.bottom * zoom } } } : {}),
                  eligible: (!deathReceipt || !!defeatRigQa) && !!bossSnapshot && !!selectBossRigForFrame(enabled, reduced, defeatSnapshot ?? bossSnapshot, candidateForPhase, finalTransformQa, defeatRigQa, entryTransformQa, bossP2ArtQa) })
              }
            : undefined }
      : undefined
    paintActor(obj, liveBossArt)
  }
  // Dead mobs are excluded from depthOrder. Only explicit DEV review may paint a death reference.
  const deathReference = motionReference
  const death = bossSnapshot?.bodyMotion
  if (import.meta.env.DEV && bossSnapshot && deathReference && death?.pose === 'death' && bossSnapshot.id === deathReference.id
      && (isBossNativeKeyframe(deathReference.image) || (deathReference.image.naturalWidth === 948 && deathReference.image.naturalHeight === 1659))
      && !objects.some(obj => 'type' in obj && obj.type === 'boss')) {
    ctx.save()
    ctx.translate(death.x + ox, death.y + oy)
    drawBossAttackReference(ctx, deathReference.image, bossSnapshot, BOSS_BASE_DRAW_PX, reduced)
    ctx.restore()
  }
  drawHeroAuras(ctx, s, hero, ox, oy, reduced, assets.heroAttackArt)
  drawSwipes(ctx, s, ox, oy, assets.heroAttackArt, reduced)
  drawShots(ctx, s, ox, oy, assets.magicGlow, projectiles, reduced, assets.heroAttackArt, heroSkeleton?.launchSocket?.())
  drawEnemyProjectiles(ctx, s, ox, oy, projectiles, reduced)
  if (assets.factions) drawLiveFactionProjectiles(ctx, s, assets.factions.runtime, ox, oy, projectiles, reduced)
  drawOrbs(ctx, s, hero, ox, oy, projectiles)
  drawImpactWaves(ctx, s, ox, oy, reduced, policy?.reduceFlashing ?? false, policy?.vfxOpacity ?? 1)
  drawLightning(ctx, s, ox, oy, reduced || !!policy?.reduceFlashing)
  drawFx(ctx, s, ox, oy, reduced, assets.particles, projectiles)
  if (bossSnapshot) runVfxPass(() => !!vfxFrame && assets.pixiVfx!.impacts(vfxFrame), () => drawBossImpacts(ctx, bossSnapshot, ox, oy, reduced, W, H, undefined, policy ?? undefined))
  // One owner per hero Q cast: the GPU pass when it paints, otherwise the Canvas registry.
  if (import.meta.env.DEV && hero && s.heroId === 'ranger' && !reduced) {
    const socket = heroSkeleton?.specialSocket?.()
    if (socket) {
      const effect = s.content.effects.find(fx => fx.id === 'combat-vfx:hero-ranger')
      if (effect) recordReviewVolleyOrigin(effect, hero, socket)
    }
  }
  let heroOwned: ContentVisualFx | undefined
  if (assets.pixiVfx) {
    for (const effect of s.content.effects) {
      if (!effect.id.startsWith(HERO_FX_PREFIX)) continue
      const kind = effect.id.slice(HERO_FX_ID_OFFSET) as HeroSpecialKind
      if (assets.pixiVfx.heroSpecial({ ctx, effect, kind, ox, oy, width: W, height: H, dpr, reduced, policy })) heroOwned = effect
      break
    }
  }
  assets.content?.render(ctx, liveState, ox, oy, heroOwned)
  if (settled) paintActor(hero)
  if (policy?.showDamageNumbers !== false) drawNumbers(ctx, s, ox, oy, reduced)
  drawVignette(ctx, s)
  if (heroImpact && heroImpact.severity !== 'normal' && !policy?.reduceFlashing && !reduced && (policy?.vfxOpacity ?? 1) > 0) {
    const p = heroImpact.progress
    const sideX = Math.cos(heroImpact.angle), sideY = Math.sin(heroImpact.angle)
    const cx = W / 2 - sideX * W * .44, cy = H / 2 - sideY * H * .44
    ctx.save(); ctx.globalAlpha = (1 - p) * .65 * (policy?.vfxOpacity ?? 1)
    ctx.strokeStyle = '#ffd49a'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(cx - sideY * 18, cy + sideX * 18); ctx.lineTo(cx, cy); ctx.lineTo(cx + sideY * 18, cy - sideX * 18); ctx.stroke(); ctx.restore()
  }
  if (hero && heroImpact) drawHeroDamageCue(ctx, hero.x+ox, hero.y+oy, heroImpact, reduced || !!policy?.reduceFlashing)
  // The foot readouts are gameplay information: keep them above world/cast VFX.
  drawHeroStatus(ctx, s, hero, ox, oy, reduced, assets.healthBars, policy?.reduceFlashing ?? false, assets.heroHpBarEnabled(), assets.heroXpBarEnabled())
  // A boss robe can obscure text in the ground hazard pass. Keep the
  // geometry beneath the actors, and put the instructions above the action.
  if (chapterSnapshot) drawChapterBossWarningLabel(ctx,s,chapterSnapshot,ox,oy)
  if (import.meta.env.DEV && zoom < 1) {
    // HUD remains at the original screen anchor and readable scale.
    const screenDpr = dpr / zoom
    ctx.setTransform(screenDpr, 0, 0, screenDpr, 0, 0)
    drawBossPhaseIndicator(ctx, liveState)
  } else drawBossPhaseIndicator(ctx, s)
}

export function drawMiniMap(p: Ctx2D, s: GameState, assets: RenderAssets): void {
  paintMiniMap(p, s, assets.art)
}
