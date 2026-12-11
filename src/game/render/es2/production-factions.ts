import type { EnemyRigReview } from '../enemy-skeleton-review'
import { drawEnergyMissile } from '../energy-art'
import { applyEnemyDeathPose, applyEnemyPose, applyEnemyRecoil, enemyWeight } from '../enemy-motion'
import { ENEMY_DEFINITIONS, type FactionKind } from '../../content/enemies/definitions'
import assassinMasterUrl from '../../../assets/es2/production/enemies/masters/shadow-assassin-6-poses-3x2-master-1536x1024.webp?url'
import frostWraithMasterUrl from '../../../assets/es2/production/enemies/masters/frost-wraith-6poses-3x2-master-1536x1024.webp?url'
import { factionPoseFrame, type FactionEnemy, type FactionRuntime } from '../../content/enemies/runtime'
import type { GameState } from '../../types'
import { WORLD_ART } from './production-world'
import { drawFactionTelegraphs } from '../../content/enemies/telegraphs'
import type { Ctx2D } from '../ctx'
import { drawEnemyHealthBar, sampleHealthBar, shouldShowHealthBar, type HealthBarMotion, type HealthBarTarget } from '../health-bars'
import { type ProjectileSprites, type ProjectileArtId } from '../projectile-art'

export interface FactionReviewGrid { cell: number; columns: number; frames: 6 | 7 }
export type FactionArtwork = Record<FactionKind, { body: HTMLImageElement; telegraph: HTMLImageElement; highResBody?: HTMLImageElement;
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
    if (import.meta.env.PROD && !dying && !reducedMotion && state.mode === 'play')
      pair?.requestApprovedDefeat?.()
    const body = pair?.body
    const master = pair?.highResBody
    const masterReady = !!master?.complete && master.naturalWidth === 1536 && master.naturalHeight === 1024
    const defeat = dying ? factionDefeatArt.get(enemy) : undefined
    const death = defeat ? (defeat.atlas ? defeat.image : undefined) : pair?.death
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
    const nativeLivingEnabled = import.meta.env.PROD || (import.meta.env.DEV && !!enemyRig)
    if (nativeLivingEnabled && state.mode === 'play' && !reducedMotion && !dying) pair?.requestLivingReview?.()
    const candidate = pair?.livingReview
    const review = nativeLivingEnabled && !reducedMotion && !dying &&
      candidate && reviewGridReady(enemy.kind,candidate) ? candidate : undefined
    const pinnedFallback = defeat && !defeat.atlas ? defeat : undefined
    const source = pinnedFallback?.image ?? review?.image ?? (masterReady && master ? master : ready(body,6) ? body : undefined)
    if (!source) continue
    const frame = dying ? 4 : review?.frames === 7 && (enemy.hitTime ?? 0) > .09 ? 6
      : !reducedMotion && enemy.visualHold && enemy.visualFrame !== undefined ? enemy.visualFrame : factionPoseFrame(enemy, reducedMotion ? 0 : state.worldClock)
    const h = size // Preserve square source-cell proportions and the existing feet anchor.
    ctx.save()
    ctx.translate(x, y)
    if (dying) {
      applyEnemyDeathPose(ctx, enemy.kind, enemy.deathVisual ?? 0, enemy.deathVisualTotal ?? .28, enemy.hitX ?? 0, enemy.hitY ?? 0)
    } else {
      const weight = enemyWeight(enemy.kind)
      const def = ENEMY_DEFINITIONS[enemy.kind]
      const remaining = enemy.state === 'windup' ? enemy.timer / (def.windup * (enemy.affix === 'swift' ? 0.8 : 1))
        : enemy.state === 'attack' ? enemy.timer / 0.34 : (enemy.releaseFx ?? 0) / 0.32
      applyEnemyPose(ctx, enemy.state, remaining, enemy.facingX, enemy.facingY, weight, reducedMotion)
      applyEnemyRecoil(ctx, enemy.hitTime ?? 0, enemy.hitX ?? 0, enemy.hitY ?? 0, weight, reducedMotion)
    }
    // These 6-frame strips share one artist-authored facing. This mirroring is
    // separate from the 8-direction hero atlas, which must NEVER be mirrored.
    if (enemy.facingX < 0) ctx.scale(-1, 1)
    const cell = pinnedFallback?.cell ?? review?.cell ?? (masterReady ? 512 : source.naturalHeight)
    const columns = pinnedFallback?.columns ?? review?.columns ?? (masterReady ? 3 : 6)
    if (dying && !defeat) factionDefeatArt.set(enemy, { image: source, atlas: false, cell, columns })
    const sourceX = (frame % columns) * cell
    const sourceY = Math.floor(frame / columns) * cell
    const rigDrawn = import.meta.env.DEV && !!(enemyRig && !reducedMotion &&
      enemyRig.draw(ctx, enemy, { kind: enemy.kind, clock: state.worldClock, state: enemy.state, hit: enemy.hitTime ?? 0,
        direction: (enemy.hitX ?? 0) * enemy.facingX, death: dying ? 1 - (enemy.deathVisual ?? 0) / (enemy.deathVisualTotal ?? .28) : 0 },
      source, sourceX, sourceY, cell, cell, -size / 2, -h + 5, size, h))
    if (!rigDrawn) {
      ctx.drawImage(source, sourceX, sourceY, cell, cell, -size / 2, -h + 5, size, h)
    }
    if (import.meta.env.DEV && reportLivingArt && !dying &&
        x + half > 0 && x - half < width && y + 5 > 0 && y - size + 5 < height)
      reportLivingArt(enemy.kind, !!review)
    if (!dying && enemy.state === 'windup' && pair && ready(pair.telegraph)) {
      // Decorative cue only; the true world-sized hitbox is drawn above.
      ctx.drawImage(pair.telegraph, 0, 0, pair.telegraph.naturalWidth, pair.telegraph.naturalHeight, -20, -h - 18, 40, 40)
    }
    ctx.restore()
    // Keep the bar above the windup cue in every pose so it never jumps or mirrors.
    if (dying) { drawn++; continue }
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
