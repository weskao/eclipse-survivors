import { evolvedMonsterActions, evolvedMonsterBody, evolvedMonsterCue } from './evolved-monster-art'
import type { EnemyRigReview } from '../enemy-skeleton-review'
import { drawEnergyMissile } from '../energy-art'
import { applyEnemyDeathPose, applyEnemyPose, applyEnemyRecoil, enemyWeight } from '../enemy-motion'
import { ENEMY_DEFINITIONS, type FactionKind } from '../../content/enemies/definitions'
import assassinMasterUrl from '../../../assets/es2/production/enemies/masters/shadow-assassin-6-poses-3x2-master-1536x1024.webp?url'
import frostWraithMasterUrl from '../../../assets/es2/production/enemies/masters/frost-wraith-6poses-3x2-master-1536x1024.webp?url'
import { FACTION_VARIANT_RULES, factionPoseFrame, factionWindupSeconds, type FactionEnemy, type FactionRuntime } from '../../content/enemies/runtime'
import type { GameState } from '../../types'
import { WORLD_ART } from './production-world'
import { drawFactionTelegraphs } from '../../content/enemies/telegraphs'
import type { Ctx2D } from '../ctx'
import { drawEnemyHealthBar, sampleHealthBar, shouldShowHealthBar, type HealthBarMotion, type HealthBarTarget } from '../health-bars'
import { type ProjectileSprites, type ProjectileArtId } from '../projectile-art'

export interface FactionReviewGrid { cell: number; columns: number; frames: 6 | 7 }
export type FactionArtwork = Record<FactionKind, { body: HTMLImageElement; telegraph: HTMLImageElement; variantBody?: HTMLImageElement; variantTelegraph?: HTMLImageElement; variantActions?: HTMLImageElement; highResBody?: HTMLImageElement;
  livingReview?: FactionReviewGrid & { image: HTMLImageElement }; requestLivingReview?: () => void; requestApprovedDefeat?: () => void; death?: HTMLImageElement }>

/** Only existing authentic 512px 3×2 source grids: never upscale undersized strips. */
export const FACTION_MASTER_URLS: Readonly<Partial<Record<FactionKind, string>>> = {
  'shadow-assassin': assassinMasterUrl,
  'frost-wraith': frostWraithMasterUrl,
}

/** Visual-only dimensions in game px, independently calibrated against original mob / boss silhouettes.
 * Some native WebPs contain 25–35% transparent padding and looked too small at 88–128px.
 * The largest enemy is 198px, clearly below the enlarged 255px first-phase Boss. Physics is untouched.
 * Authored six-frame square source rectangles and world-space foot anchors remain unchanged. */
export const FACTION_VISUAL_SIZE: Readonly<Record<FactionKind, number>> = {
  'shadow-assassin': 146,
  necromancer: 168,
  'dark-archer': 154,
  'plague-carrier': 176,
  'shield-guardian': 198,
  phantom: 152,
  'fire-imp': 142,
  'frost-wraith': 166,
  berserker: 172,
  'crystal-sentinel': 198,
}

// Lazy developer-only import graph; eager imports would emit review art in prod.
const variantReviewLoaders = (import.meta.env.VITE_ES5_EDITION === '1' ||
    (import.meta.env.DEV && import.meta.env.VITE_ES2_UNLOCKED === '1'))
  ? {
    ...import.meta.glob<string>('../../../assets/es5/batch-05/*@3x.webp', { query: '?url', import: 'default' }),
    ...import.meta.glob<string>('../../../assets/es5/stage-05-review/*@3x.webp', { query: '?url', import: 'default' }),
  }
  : {}

function reviewGridReady(kind: FactionKind, {cell,columns,frames,image}: FactionReviewGrid & {image: HTMLImageElement}): boolean {
  return image.complete && Number.isInteger(cell) && cell >= FACTION_VISUAL_SIZE[kind] * 3 &&
    (columns === 3 || columns === 4 || columns === 6) && (frames === 6 || frames === 7) &&
    image.naturalWidth === cell * columns && image.naturalHeight === cell * Math.ceil(frames / columns) &&
    image.naturalWidth <= 4096 && image.naturalHeight <= 4096
}

/** Bounds computed once rather than scanning sizes in the hot draw loop. */
/** One decode per art asset on game mount, no new Image allocations in the rAF loop. */
export function loadProductionFactionArt(makeImage: () => HTMLImageElement = () => new Image()): FactionArtwork {
  const out = {} as FactionArtwork
  for (const kind of Object.keys(ENEMY_DEFINITIONS) as FactionKind[]) {
    const body = makeImage()
    const telegraph = makeImage()
    body.src = WORLD_ART.enemies[kind].body
    telegraph.src = WORLD_ART.enemies[kind].telegraph
    const authoredMasterUrl = FACTION_MASTER_URLS[kind]
    if (authoredMasterUrl) {
      // Existing 512px authored source, decoded once per renderer. No per-actor allocations.
      const highResBody = makeImage()
      highResBody.src = authoredMasterUrl
      out[kind] = { body, telegraph, highResBody }
    } else out[kind] = { body, telegraph }
  }
  return out
}

export function factionVariantArtworkUrl(id: keyof typeof FACTION_VARIANT_RULES): Promise<string> | undefined {
  const load = variantReviewLoaders[`../../../assets/es5/batch-05/${id}@3x.webp`]
    ?? variantReviewLoaders[`../../../assets/es5/stage-05-review/${id}@3x.webp`]
  return evolvedMonsterBody(id) ?? load?.()
}

export async function loadFactionVariantReviewArt(
  art: FactionArtwork, makeImage: () => HTMLImageElement = () => new Image(),
): Promise<void> {
  const decoded = await Promise.all(Object.entries(FACTION_VARIANT_RULES).map(async ([id, rule]) => {
    const url = factionVariantArtworkUrl(id as keyof typeof FACTION_VARIANT_RULES)
    if (!url) throw Error(`Missing evolved enemy art: ${id}`)
    const image = makeImage()
    image.src = await url
    await image.decode()
    const cell = FACTION_VISUAL_SIZE[rule.base] * 3
    if (image.naturalHeight !== cell || image.naturalWidth !== cell * 6) {
      throw Error(`Invalid evolved enemy atlas dimensions: ${id}`)
    }
    const cueUrl = await evolvedMonsterCue(id as keyof typeof FACTION_VARIANT_RULES)
    const cue = cueUrl ? makeImage() : undefined
    if (cue && cueUrl) cue.src = cueUrl
    const actionUrl = await evolvedMonsterActions(id as keyof typeof FACTION_VARIANT_RULES)
    const actionArt = actionUrl ? makeImage() : undefined
    if (actionArt && actionUrl) {
      actionArt.src = actionUrl
      await actionArt.decode()
      if (actionArt.naturalHeight !== cell || actionArt.naturalWidth !== cell * 2) {
        throw Error(`Invalid evolved enemy actions atlas dimensions: ${id}`)
      }
    }
    return [rule.base, image, cue, actionArt] as const
  }))
  // Publish an entire usable roster, not individually loaded textures. The
  // render path intentionally never swaps an actor's art after its first frame.
  for (const [base, image, cue, actionArt] of decoded) {
    art[base].variantBody = image
    art[base].variantTelegraph = cue
    art[base].variantActions = actionArt
  }
}

// Exactly the signed-off preferred sources. The five older face fallbacks
// are distinct and only reachable through the DEV review fixture below.
const approvedDefeatUrls = import.meta.glob<string>([
  '../../../assets/es3/production/enemies/candidates/faction-death-batch-02/berserker-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-crystal-face-repair-2026-12-03/crystal-sentinel-face-repair-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-batch-02/dark-archer-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-batch-02/fire-imp-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-spectral-face-repair-2026-12-03/frost-wraith-face-repair-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-hood-face-repair/necromancer-face-repair-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-spectral-face-repair-2026-12-03/phantom-face-repair-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-batch-02/plague-carrier-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-hood-face-repair/shadow-assassin-face-repair-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-batch-02/shield-guardian-death-candidate@3x.webp',
], { query: '?url', import: 'default' })
const devDefeatFallbackUrls = import.meta.env.DEV
  ? import.meta.glob<string>([
  '../../../assets/es3/production/enemies/candidates/faction-death-batch-02/crystal-sentinel-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-batch-02/frost-wraith-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-batch-02/necromancer-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-batch-02/phantom-death-candidate@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-death-batch-02/shadow-assassin-death-candidate@3x.webp',
], { query: '?url', import: 'default' })
  : {} as Record<string, () => Promise<string>>

const defeatKind = /\/([a-z-]+?)(?:-face-repair)?-death-candidate@3x\.webp$/
const approvedDefeatByKind = new Map(Object.entries(approvedDefeatUrls).map(([path, load]) => [defeatKind.exec(path)?.[1], load]))
const devDefeatFallbackByKind = new Map(Object.entries(devDefeatFallbackUrls).map(([path, load]) => [defeatKind.exec(path)?.[1], load]))

async function decodeDefeat(load: () => Promise<string>, makeImage: () => HTMLImageElement) {
  try {
    const image = makeImage()
    image.src = await load()
    await image.decode()
    if (image.complete && image.naturalWidth === 1254 && image.naturalHeight === 1254) return image
  } catch { /* Preserve the same-species canonical body when a decode fails. */ }
}

/** In release, only seen species load. Limit decodes and never ask for DEV fallbacks. */
export function armApprovedFactionDefeats(art: FactionArtwork, makeImage: () => HTMLImageElement = () => new Image()) {
  let disposed = false, active = 0
  const queued: Array<() => Promise<void>> = []
  const pump = () => {
    while (!disposed && active < FACTION_DEATH_DECODE_LIMIT && queued.length) {
      active++
      void queued.shift()!().finally(() => { active--; pump() })
    }
  }
  for (const kind of Object.keys(art) as FactionKind[]) {
    const load = approvedDefeatByKind.get(kind)
    if (!load) continue
    const pair = art[kind]
    pair.requestApprovedDefeat = () => {
      if (!pair.requestApprovedDefeat || disposed) return
      delete pair.requestApprovedDefeat
      queued.push(async () => {
        const image = await decodeDefeat(load, makeImage)
        if (!disposed && image) pair.death = image
      })
      pump()
    }
  }
  return () => {
    disposed = true
    queued.length = 0
    for (const pair of Object.values(art)) {
      delete pair.requestApprovedDefeat
      delete pair.death
    }
  }
}

// The renderer owns the decoded images; only a currently loading request
// needs a cache entry. A failed asset can be retried explicitly without
// re-decoding the rest or retaining released renderers.
const factionDeathReviewPending = new WeakMap<FactionArtwork, Promise<void>>()
const FACTION_DEATH_DECODE_LIMIT = 2

export async function loadFactionDeathReviewArt(
  art: FactionArtwork, makeImage: () => HTMLImageElement = () => new Image(),
): Promise<void> {
  if (!import.meta.env.DEV) return
  const pending = factionDeathReviewPending.get(art)
  if (pending) return pending
  const kinds = Object.keys(ENEMY_DEFINITIONS) as FactionKind[]
  const loadKind = async (kind: FactionKind): Promise<void> => {
    const pair = art[kind]
    if (pair.death) return
    for (const load of [approvedDefeatByKind.get(kind), devDefeatFallbackByKind.get(kind)]) {
      if (!load) continue
      const image = await decodeDefeat(load, makeImage)
      if (image) { pair.death = image; return }
    }
  }
  // Keep warm-up ahead of combat, but do not start all large atlas decodes
  // alongside the first Battle render. A fallback attempt keeps the same slot.
  let next = 0
  const loading = Promise.all(Array.from({ length: FACTION_DEATH_DECODE_LIMIT }, async () => {
    while (next < kinds.length) await loadKind(kinds[next++]!)
  })).then(() => {})
  factionDeathReviewPending.set(art, loading)
  try {
    await loading
  } finally {
    factionDeathReviewPending.delete(art)
  }
}

// Retain the first rendered appearance for evolved actors.
const variantAppearance = new WeakMap<FactionRuntime['enemies'][number], boolean>()

const ready = (image: HTMLImageElement | undefined, columns = 1): image is HTMLImageElement =>
  !!image?.complete && image.naturalHeight >= 96 && image.naturalWidth === image.naturalHeight * columns

type DefeatArt = { image: HTMLImageElement; atlas: true } |
  { image: HTMLImageElement; atlas: false; cell: number; columns: number }
// An asynchronously decoded atlas must not replace the body mid-fall. Weak
// ownership allows the chosen source to disappear with the defeated actor.
const factionDefeatArt = new WeakMap<FactionEnemy, DefeatArt>()

/**
 * Visible-only rendering of authoritative faction runtime actors. All gameplay
 * physics/collisions/HP/telegraphs stay in the existing faction simulation.
 * six square source slots (legacy 96px or authored 3x) are validated before drawing.
 */
export function drawLiveFactionArt(
  ctx: Ctx2D, state: GameState, runtime: FactionRuntime, images: Partial<FactionArtwork>,
  ox: number, oy: number,
  healthBars?: WeakMap<HealthBarTarget, HealthBarMotion>, reducedMotion = false, showFullHealthBars = false, reduceFlashing = false, enemyRig?: EnemyRigReview,
  reportLivingArt?: import('../../performance/es2/phone-battle-sample').ObserveEnemyArt,
): number {
  // Original warning geometries, tied to true aim/radius, are painted first.
  drawFactionTelegraphs(ctx as CanvasRenderingContext2D, runtime, ox, oy, reducedMotion || reduceFlashing, state.W, state.H)
  let drawn = 0
  const width = state.W, height = state.H
  for (let i = 0; i < runtime.enemies.length + runtime.fallen.length; i++) {
    const enemy = i < runtime.enemies.length ? runtime.enemies[i]! : runtime.fallen[i - runtime.enemies.length]!
    const dying = enemy.hp <= 0
    if (dying && (reducedMotion || !enemy.deathVisual)) continue
    const x = enemy.x + ox, y = enemy.y + oy
    const size = FACTION_VISUAL_SIZE[enemy.kind]
    const half = size / 2
    // One bounded test per visible actor: preserve telegraph decoration within 24px.
    // A shared max-size margin needlessly drew small enemies below the screen.
    if (x + half < -24 || x - half > width + 24 ||
        y + 5 < -24 || y - size + 5 > height + 24) continue
    const pair = images[enemy.kind]
    if (import.meta.env.PROD && !enemy.variant && !dying && !reducedMotion && state.mode === 'play')
      pair?.requestApprovedDefeat?.()
    const variant = enemy.variant ? pair?.variantBody : undefined
    const firstAppearance = enemy.variant ? variantAppearance.get(enemy) : undefined
    const useVariant = firstAppearance ?? (ready(variant, 6) && variant.naturalHeight === size * 3)
    const body = useVariant ? variant : pair?.body
    const master = useVariant ? undefined : pair?.highResBody
    const masterReady = !!master?.complete && master.naturalWidth === 1536 && master.naturalHeight === 1024
    const defeat = dying ? factionDefeatArt?.get(enemy) : undefined
    const death = defeat?.atlas ? defeat.image : !defeat && !enemy.variant && !useVariant ? pair?.death : undefined
    // The four-cell review atlas owns this draw; the living rig is the fallback only.
    if (dying && death?.complete && death.naturalWidth === 1254 && death.naturalHeight === 1254) {
      const total = enemy.deathVisualTotal ?? .28
      const remaining = enemy.deathVisual ?? 0
      if (Number.isFinite(total) && total > 0 && Number.isFinite(remaining) && remaining > 0) {
        const progress = Math.max(0, Math.min(1, 1 - remaining / total))
        const frame = Math.min(3, Math.floor(progress * 4))
        if (!defeat) factionDefeatArt.set(enemy, { image: death, atlas: true })
        ctx.save()
        ctx.translate(x, y)
        // Retain the existing faction facing convention and foot anchor.
        if (enemy.facingX < 0) ctx.scale(-1, 1)
        ctx.globalAlpha *= Math.min(1, (1 - progress) * 4) * (reduceFlashing ? .5 : 1)
        ctx.drawImage(death, frame % 2 * 627, Math.floor(frame / 2) * 627, 627, 627, -size / 2, -size + 5, size, size)
        ctx.restore()
        drawn++
        continue
      }
    }
    // Approved original forms must never replace an ES5 variant's own identity.
    const nativeLivingEnabled = !enemy.variant && (import.meta.env.PROD || (import.meta.env.DEV && !!enemyRig))
    if (nativeLivingEnabled && state.mode === 'play' && !reducedMotion && !dying) pair?.requestLivingReview?.()
    const candidate = pair?.livingReview
    const review = nativeLivingEnabled && !reducedMotion && !dying &&
      candidate && reviewGridReady(enemy.kind,candidate) ? candidate : undefined
    const pinnedFallback = defeat && !defeat.atlas ? defeat : undefined
    const actionArt = useVariant && !reducedMotion && ready(pair?.variantActions, 2) &&
      pair.variantActions.naturalHeight === size * 3 ? pair.variantActions : undefined
    const actionProgress = dying ? 1 - Math.min(1, (enemy.deathVisual ?? 0) / Math.max(.001, enemy.deathVisualTotal ?? .28)) : 0
    const land = dying && actionProgress >= .60
    const reacting = !dying && (enemy.hitTime ?? 0) > .09 && enemy.state !== 'attack' && enemy.state !== 'windup' && enemy.state !== 'phase'
    const actionSource = actionArt && (dying || reacting) ? actionArt : undefined
    const source = actionSource ?? pinnedFallback?.image ?? review?.image ?? (masterReady && master ? master : ready(body,6) ? body : undefined)
    if (!source) continue
    if (enemy.variant && firstAppearance === undefined) variantAppearance.set(enemy, useVariant)
    // A hit-stop snapshot may contain an evolved special cel. Do not apply it
    // to an original-art fallback or the reduced-motion presentation.
    const heldFrame = !reducedMotion && enemy.visualHold && enemy.visualFrame !== undefined &&
      (useVariant || enemy.visualFrame !== 5 || !enemy.variant) ? enemy.visualFrame : undefined
    const frame = actionSource ? (land ? 1 : 0) : dying ? 4 : review?.frames === 7 && (enemy.hitTime ?? 0) > .09 ? 6
      : heldFrame ?? factionPoseFrame(enemy, reducedMotion ? 0 : state.worldClock, useVariant && !reducedMotion)
    const h = size // Preserve square source-cell proportions and the existing feet anchor.
    ctx.save()
    ctx.translate(x, y)
    if (actionSource && land) {
      // The dedicated landing cel already contains the crouch/ground contact.
      ctx.globalAlpha *= Math.min(1, (1 - actionProgress) * 2.5) * (reduceFlashing ? .5 : 1)
    } else if (dying) {
      applyEnemyDeathPose(ctx, enemy.kind, enemy.deathVisual ?? 0, enemy.deathVisualTotal ?? .28, enemy.hitX ?? 0, enemy.hitY ?? 0)
    } else {
      const weight = enemyWeight(enemy.kind)
      const remaining = enemy.state === 'windup' ? enemy.timer / factionWindupSeconds(enemy)
        : enemy.state === 'attack' ? enemy.timer / 0.34 : (enemy.releaseFx ?? 0) / 0.32
      applyEnemyPose(ctx, enemy.state, remaining, enemy.facingX, enemy.facingY, weight, reducedMotion)
      applyEnemyRecoil(ctx, enemy.hitTime ?? 0, enemy.hitX ?? 0, enemy.hitY ?? 0, weight, reducedMotion)
    }
    // These 6-frame strips share one artist-authored facing. This mirroring is
    // separate from the 8-direction hero atlas, which must NEVER be mirrored.
    if (enemy.facingX < 0) ctx.scale(-1, 1)
    const cell = pinnedFallback?.cell ?? review?.cell ?? (masterReady ? 512 : source.naturalHeight)
    const columns = actionSource ? 2 : pinnedFallback?.columns ?? review?.columns ?? (masterReady ? 3 : 6)
    if (dying && !defeat && !actionSource) factionDefeatArt?.set(enemy, { image: source, atlas: false, cell, columns })
    const sourceX = (frame % columns) * cell
    const sourceY = Math.floor(frame / columns) * cell
    const rigDrawn = import.meta.env.DEV && !!(enemyRig && !actionSource && !reducedMotion &&
      enemyRig.draw(ctx, enemy, { kind: enemy.kind, clock: state.worldClock, state: enemy.state, hit: enemy.hitTime ?? 0,
        direction: (enemy.hitX ?? 0) * enemy.facingX, death: dying ? 1 - (enemy.deathVisual ?? 0) / (enemy.deathVisualTotal ?? .28) : 0 },
      source, sourceX, sourceY, cell, cell, -size / 2, -h + 5, size, h))
    if (!rigDrawn) {
      ctx.drawImage(source, sourceX, sourceY, cell, cell, -size / 2, -h + 5, size, h)
    }
    if (import.meta.env.DEV && reportLivingArt && !dying &&
        x + half > 0 && x - half < width && y + 5 > 0 && y - size + 5 < height)
      reportLivingArt(enemy.kind, !!review)
    const cue = enemy.variant ? pair?.variantTelegraph : pair?.telegraph
    if (!dying && enemy.state === 'windup' && ready(cue)) {
      // Decorative cue only; the true, readable geometry above never waits for it.
      ctx.drawImage(cue, 0, 0, cue.naturalWidth, cue.naturalHeight, -20, -h - 18, 40, 40)
    }
    ctx.restore()
    // Keep the bar above the windup cue in every pose so it never jumps or mirrors.
    if (dying) {
      drawn++
      continue
    }
    const motion = sampleHealthBar(enemy, state.worldClock, healthBars, reducedMotion)
    if (shouldShowHealthBar(motion, showFullHealthBars))
      drawEnemyHealthBar(ctx, motion, x, y - h - 26, size, !!enemy.affix, reduceFlashing)
    drawn++
  }
  return drawn
}

/** Renderer-only projectiles; no changes to collision, damage or simulation. */
export function drawLiveFactionProjectiles(
  ctx: Ctx2D, state: GameState, runtime: FactionRuntime, ox: number, oy: number,
  sprites?: Partial<ProjectileSprites>, reduced = false,
): void {
  for (const shot of runtime.projectiles) {
    const x = shot.x + ox, y = shot.y + oy
    const margin = Math.max(48, shot.radius * 4)
    if (x < -margin || y < -margin || x > state.W + margin || y > state.H + margin) continue
    const art: ProjectileArtId = shot.kind === 'fire-imp' ? 'enemy-ember'
      : shot.kind === 'dark-archer' ? 'spectral-arrow'
        : shot.kind === 'frost-wraith' || shot.kind === 'crystal-sentinel' ? 'arcane-bolt' : 'enemy-hex'
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.atan2(shot.vy, shot.vx))
    drawEnergyMissile(ctx, sprites, art, shot.radius, shot.life, ENEMY_DEFINITIONS[shot.kind].telegraphColor, '#fff3dc', reduced)
    ctx.restore()
  }
}
