import { fitsAtmosphereSurface, type AtmosphereFrame } from './atmosphere'
import type { BossRigBattlePose } from './boss-rig-battle-motion'
import type { Ctx2D } from '../ctx'
import type { BossSnapshot } from '../../content/bosses/controller'
import type { VisualPresentationPolicy } from '../../content/accessibility/presentation'
import type { PixiBossRenderer } from './renderer'
import type { ContentVisualFx } from '../../types'
import type { HeroSpecialKind } from './hero-choreography'
import { activeBossPhase } from './boss-phase-choreography'
import { selectBossRigForFrame, type BossRigRenderId, type BossRigId, type BossRigCandidateId } from './boss-rig'

export interface VfxFrame {
  ctx: Ctx2D; snapshot: BossSnapshot; ox: number; oy: number; width: number; height: number; dpr: number
  reduced: boolean; policy?: VisualPresentationPolicy | null
}
/** A conservative screen-space quad envelope, which includes transparent pixels. */
export interface BossRigPaintBounds { left: number; top: number; right: number; bottom: number }
export interface BossRigFrame extends VfxFrame {
  x: number; y: number; size: number; clock: number
  candidateQa?: BossRigCandidateId
  finalTransformQa?: boolean
  defeatRigQa?: BossRigRenderId
  entryTransformQa?: BossRigId | false
  bossP2ArtQa?: boolean
  battleMotionQa?: { actor: object; pursuing: boolean; report: (pose: BossRigBattlePose) => void }
  /** DEV candidate only: CSS pixels relative to the painted boss origin. */
  reportPaintTop?: (localTop: number) => void
  /** DEV framing review only; actual output after the character transform. */
  reportFramingBounds?: (bounds: BossRigPaintBounds) => void
}
export interface PixiAtmosphereFrame extends AtmosphereFrame { ctx: Ctx2D; dpr: number }
export interface PixiVfxStats { status: 'idle' | 'loading' | 'ready' | 'fallback' | 'disposed'; projectilePasses: number; releasePasses: number; heroPasses: number; phasePasses?: number; scenePasses?: number; sceneFallbacks?: number; fallbackPasses: number; attackIds: readonly string[] }
export interface PixiVfxBridge {
  stats(): PixiVfxStats
  atmosphere?(frame: PixiAtmosphereFrame): boolean
  projectiles(frame: VfxFrame): boolean
  impacts(frame: VfxFrame): boolean
  bossPhase?(frame: VfxFrame): boolean
  bossRig?(frame: BossRigFrame): boolean
  prepareBossRigQa?(id: BossRigRenderId, p2Material?: boolean): boolean
  /** Start the lazy WebGL load ahead of the first cast. */
  warm(): void
  heroSpecial(frame: HeroVfxFrame): boolean
  dispose(): void
}
export interface HeroVfxFrame {
  ctx: Ctx2D; effect: ContentVisualFx; kind: HeroSpecialKind; ox: number; oy: number
  width: number; height: number; dpr: number; reduced: boolean; policy?: VisualPresentationPolicy | null
}
/** Lazy initialize only when an actual encounter needs VFX. No independent frame loop. */
export function createPixiVfxBridge(): PixiVfxBridge {
  let renderer: PixiBossRenderer | undefined
  let loading = false, failed = false, disposed = false
  let projectilePasses = 0, releasePasses = 0, heroPasses = 0, phasePasses = 0, fallbackPasses = 0
  let scenePasses = 0, sceneFallbacks = 0
  const attackIds = new Set<string>()
  const ensure = () => {
    if (loading || failed || disposed || renderer) return
    loading = true
    void import('./renderer').then(m => m.createPixiBossRenderer()).then(value => {
      if (disposed) value.dispose()
      else renderer = value
    }).catch(() => { failed = true }).finally(() => { loading = false })
  }
  const draw = (frame: VfxFrame, kind: 'projectiles' | 'impacts'): boolean => {
    if (disposed || !frame.snapshot.id) return false
    const active = kind === 'projectiles' ? (frame.snapshot.projectiles.length > 0 || frame.snapshot.telegraphs.length > 0) : !!frame.snapshot.impacts?.length && frame.policy?.vfxOpacity !== 0
    if (failed) { if (active) fallbackPasses++; return false }
    if (!renderer) { ensure(); if (active) fallbackPasses++; return false }
    try {
      const painted = renderer[kind](frame)
      if (painted && active) {
        if (kind === 'projectiles') projectilePasses++
        else {
          releasePasses++
          for (const id of renderer.lastReleaseIds()) attackIds.add(id)
        }
      } else if (active) fallbackPasses++
      return painted
    }
    catch {
      failed = true
      if (active) fallbackPasses++
      renderer.dispose()
      renderer = undefined
      return false
    }
  }
  const fail = (): false => {
    failed = true
    fallbackPasses++
    renderer?.dispose()
    renderer = undefined
    return false
  }
  const heroSpecial = (frame: HeroVfxFrame): boolean => {
    if (disposed) return false
    if (failed) { fallbackPasses++; return false }
    if (!renderer) { ensure(); fallbackPasses++; return false }
    try {
      const painted = renderer.heroSpecial(frame)
      if (painted) heroPasses++
      else fallbackPasses++
      return painted
    } catch { return fail() }
  }
  const bossPhase = (frame: VfxFrame): boolean => {
    if (!activeBossPhase(frame.snapshot) || frame.policy?.vfxOpacity === 0 || disposed) return true
    if (failed) { fallbackPasses++; return false }
    if (!renderer) { ensure(); fallbackPasses++; return false }
    try {
      const painted = renderer.bossPhase(frame)
      if (painted) phasePasses++; else fallbackPasses++
      return painted
    } catch { return fail() }
  }
  const bossRig = (frame: BossRigFrame): boolean => {
    if (disposed || failed || !selectBossRigForFrame(frame.policy?.bossSkeletalAnimation === true, frame.reduced, frame.snapshot, frame.candidateQa, frame.finalTransformQa, frame.defeatRigQa, frame.entryTransformQa, frame.bossP2ArtQa)) return false
    if (!renderer) { ensure(); return false }
    try { return renderer.bossRig?.(frame) ?? false } catch { return fail() }
  }
  const prepareBossRigQa = (id: BossRigRenderId, p2Material = false): boolean => {
    if (!import.meta.env.DEV || failed || disposed) return false
    if (!renderer) { ensure(); return false }
    try { return renderer.prepareBossRigQa(id, p2Material) } catch { return false }
  }
  const atmosphere = (frame: PixiAtmosphereFrame): boolean => {
    if (disposed) return false
    if (!failed && fitsAtmosphereSurface(frame.width, frame.height, frame.dpr)) {
      if (!renderer) ensure()
      else try {
        if (renderer.atmosphere?.(frame)) { scenePasses++; return true }
      } catch {
        // A cosmetic pass must not disable the existing boss and hero VFX.
        // Renderer clears layer visibility in finally.
      }
    }
    sceneFallbacks++
    return false
  }
  return { ...(import.meta.env.DEV ? { atmosphere } : {}), bossRig, prepareBossRigQa, bossPhase, projectiles: frame => draw(frame, 'projectiles'), impacts: frame => draw(frame, 'impacts'),
    warm: ensure, heroSpecial,
    stats: () => ({ status: disposed ? 'disposed' : failed ? 'fallback' : renderer ? 'ready' : loading ? 'loading' : 'idle', projectilePasses, releasePasses, heroPasses, phasePasses, ...(import.meta.env.DEV ? { scenePasses, sceneFallbacks } : {}), fallbackPasses, attackIds: [...attackIds] }),
    dispose() { disposed = true; renderer?.dispose(); renderer = undefined } }
}
