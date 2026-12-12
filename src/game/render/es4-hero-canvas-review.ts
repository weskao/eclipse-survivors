import type { TerminalPose, TerminalReadiness } from './es4-hero-terminal-presentation'
import type { HeroId } from '../types'
import type { HeroAnimation } from './animation'
import type { Ctx2D } from './ctx'
import { continuesNativeBasicPaint, nativeBasicPrepFrame, nativeBasicStrikeFrame } from './native-basic-clock'

type ReviewPage = { file: string; width: number; height: number }
type ReviewFrame = {
  page: number
  rect: readonly [number, number, number, number]
  /** Anatomical contact position local to this crop, not to the page. */
  anchor: readonly [number, number]
}
type Point = [number, number]
type Cosmetic = ReviewPage & {
  layer: 'behind' | 'front'
  opacity: number
  scale: number
  offset?: Point
  sockets?: Point[]
}
type ReviewClip = { scale: number; pages: ReviewPage[]; frames: ReviewFrame[]; cosmetics: Cosmetic[]; decodedBytes: number }
const foxFile = 'idle-fox.webp'
const hurtFamiliarFile = 'hurt-familiar.webp'
const wizardFiles = new Set(['idle-staff-glint.webp', 'idle-hand-fringe.webp'])

const east = 0, southeast = 1, south = 2, southwest = 3, west = 4, northwest = 5, north = 6, northeast = 7
const compass = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const
type ClipSpec = {
  folder: `${TerminalPose | 'basic' | 'q' | 'dash' | 'run' | 'idle' | 'hurt'}-${typeof compass[number]}`
  pose: 'idle' | 'run' | 'hurt' | 'q' | 'dash' | 'basic' | TerminalPose
  direction: number
  frames: number
  clearance: number
}
export type CanvasFacingRegistration = { readonly heroId: HeroId; readonly direction: number }
export type BasicCanvasClip = CanvasFacingRegistration
export type QCanvasClip = CanvasFacingRegistration
export type DashCanvasClip = CanvasFacingRegistration
// Additional aim octants are opt-in only with verified complete artwork.
const authoredBasicClips: readonly BasicCanvasClip[] = [
  { heroId: 'wizard', direction: northwest },
  { heroId: 'spirit-summoner', direction: northwest },
  { heroId: 'wizard', direction: north },
  { heroId: 'spirit-summoner', direction: west },
  { heroId: 'spirit-summoner', direction: north },
  { heroId: 'knight', direction: northwest },
  { heroId: 'wizard', direction: southwest },
  { heroId: 'spirit-summoner', direction: southwest },
  { heroId: 'wizard', direction: southeast },
  { heroId: 'spirit-summoner', direction: east },
  { heroId: 'spirit-summoner', direction: northeast },
  { heroId: 'spirit-summoner', direction: southeast },
  { heroId: 'wizard', direction: east },
  { heroId: 'wizard', direction: northeast },
  { heroId: 'wizard', direction: west },
  { heroId: 'shadowblade', direction: west },
  { heroId: 'shadowblade', direction: north },
  { heroId: 'shadowblade', direction: northeast },
  { heroId: 'shadowblade', direction: northwest },
  { heroId: 'shadowblade', direction: southwest },
  { heroId: 'shadowblade', direction: southeast },
  { heroId: 'knight', direction: west },
  { heroId: 'ranger', direction: west },
  { heroId: 'shadowblade', direction: south },
  { heroId: 'knight', direction: southeast },
  { heroId: 'knight', direction: northeast },
  { heroId: 'knight', direction: southwest },
  { heroId: 'knight', direction: north },
  { heroId: 'crimson-paladin', direction: northeast },
  { heroId: 'crimson-paladin', direction: northwest },
  { heroId: 'crimson-paladin', direction: north },
  { heroId: 'crimson-paladin', direction: east },
  { heroId: 'crimson-paladin', direction: southeast },
  { heroId: 'crimson-paladin', direction: south },
  { heroId: 'spirit-summoner', direction: south },
  { heroId: 'knight', direction: south },
  { heroId: 'knight', direction: east },
  { heroId: 'ranger', direction: east },
  { heroId: 'ranger', direction: southeast },
  { heroId: 'ranger', direction: south },
  { heroId: 'ranger', direction: southwest },
  { heroId: 'ranger', direction: northwest },
  { heroId: 'ranger', direction: north },
  { heroId: 'ranger', direction: northeast },
  { heroId: 'shadowblade', direction: east },
  { heroId: 'wizard', direction: south },
  { heroId: 'crimson-paladin', direction: west },
  { heroId: 'crimson-paladin', direction: southwest },
]
const authoredQClips: readonly QCanvasClip[] = [
  { heroId: 'knight', direction: northeast },
  { heroId: 'shadowblade', direction: southwest },
  { heroId: 'shadowblade', direction: northeast },
  { heroId: 'shadowblade', direction: northwest },
  { heroId: 'shadowblade', direction: north },
  { heroId: 'wizard', direction: southwest },
  { heroId: 'knight', direction: northwest },
  { heroId: 'knight', direction: southwest },
  { heroId: 'knight', direction: north },
  { heroId: 'spirit-summoner', direction: west },
  { heroId: 'spirit-summoner', direction: north },
  { heroId: 'spirit-summoner', direction: northeast },
  { heroId: 'spirit-summoner', direction: northwest },
  { heroId: 'wizard', direction: west },
  { heroId: 'wizard', direction: south },
  { heroId: 'spirit-summoner', direction: southwest },
  { heroId: 'knight', direction: southeast },
  { heroId: 'shadowblade', direction: west },
  { heroId: 'shadowblade', direction: southeast },
  { heroId: 'spirit-summoner', direction: southeast },
  { heroId: 'wizard', direction: north },
  { heroId: 'wizard', direction: northwest },
  { heroId: 'wizard', direction: northeast },
  { heroId: 'shadowblade', direction: east },
  { heroId: 'knight', direction: west },
  { heroId: 'knight', direction: south },
  { heroId: 'wizard', direction: southeast },
  { heroId: 'crimson-paladin', direction: north },
  { heroId: 'crimson-paladin', direction: northwest },
  { heroId: 'crimson-paladin', direction: southwest },
  { heroId: 'spirit-summoner', direction: east },
  { heroId: 'crimson-paladin', direction: northeast },
  { heroId: 'crimson-paladin', direction: east }, { heroId: 'knight', direction: east },
  { heroId: 'wizard', direction: east },
  { heroId: 'ranger', direction: south },
  { heroId: 'ranger', direction: east },
  { heroId: 'ranger', direction: northeast },
  { heroId: 'ranger', direction: north },
  { heroId: 'ranger', direction: southeast },
  { heroId: 'ranger', direction: southwest },
  { heroId: 'ranger', direction: west },
  { heroId: 'ranger', direction: northwest },
  { heroId: 'spirit-summoner', direction: south },
  { heroId: 'crimson-paladin', direction: south },
  { heroId: 'crimson-paladin', direction: southeast },
  { heroId: 'crimson-paladin', direction: west },
  { heroId: 'shadowblade', direction: south },
]
const fullHeroRoster: readonly HeroId[] = ['knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin']
const southFirstHurtRoster: readonly HeroId[] = ['knight', 'wizard', 'ranger']
const southeastFirstHurtRoster: readonly HeroId[] = ['shadowblade', 'spirit-summoner', 'crimson-paladin']
const authoredHurtClips: readonly CanvasFacingRegistration[] = [
  ...southFirstHurtRoster.flatMap(heroId => [south, southeast, east].map(direction => ({ heroId, direction }))),
  ...southeastFirstHurtRoster.flatMap(heroId => [southeast, south, east].map(direction => ({ heroId, direction }))),
  ...fullHeroRoster.flatMap(heroId =>
    [north, northeast, northwest, west, southwest].map(direction => ({ heroId, direction }))),
]

const authoredDashClips: readonly DashCanvasClip[] = fullHeroRoster.flatMap(heroId =>
  [east, southeast, south, southwest, west, northwest, north, northeast].map(direction => ({ heroId, direction })),
)
const authoredIdleClips: readonly CanvasFacingRegistration[] = [
  { heroId: 'spirit-summoner', direction: west },
  { heroId: 'spirit-summoner', direction: northwest },
  { heroId: 'spirit-summoner', direction: southwest },
  { heroId: 'wizard', direction: northwest },
  { heroId: 'wizard', direction: southwest },
  { heroId: 'shadowblade', direction: northwest },
  { heroId: 'shadowblade', direction: southwest },
  { heroId: 'shadowblade', direction: northeast },
  { heroId: 'wizard', direction: west },
  { heroId: 'knight', direction: southwest },
  { heroId: 'knight', direction: northwest },
  { heroId: 'shadowblade', direction: west },
  { heroId: 'spirit-summoner', direction: northeast },
  { heroId: 'knight', direction: northeast },
  { heroId: 'wizard', direction: northeast },
  { heroId: 'crimson-paladin', direction: northeast },
  { heroId: 'crimson-paladin', direction: northwest },
  { heroId: 'crimson-paladin', direction: west },
  { heroId: 'crimson-paladin', direction: southwest },
  { heroId: 'ranger', direction: southeast },
  { heroId: 'ranger', direction: northeast },
  { heroId: 'ranger', direction: southwest },
  { heroId: 'spirit-summoner', direction: north },
  { heroId: 'crimson-paladin', direction: north },
  ...fullHeroRoster.map(heroId => ({ heroId, direction: south })),
  { heroId: 'knight', direction: east },
  { heroId: 'knight', direction: west },
  { heroId: 'knight', direction: southeast },
  { heroId: 'ranger', direction: east },
  { heroId: 'crimson-paladin', direction: east },
  { heroId: 'shadowblade', direction: east },
  { heroId: 'shadowblade', direction: southeast },
  { heroId: 'shadowblade', direction: north },
  { heroId: 'knight', direction: north },
  { heroId: 'ranger', direction: north },
  { heroId: 'ranger', direction: west },
  { heroId: 'wizard', direction: north },
  { heroId: 'crimson-paladin', direction: southeast },
  { heroId: 'spirit-summoner', direction: east },
  { heroId: 'spirit-summoner', direction: southeast },
  { heroId: 'wizard', direction: east },
  { heroId: 'wizard', direction: southeast },
  { heroId: 'ranger', direction: northwest },
]
const authoredRunClips: readonly CanvasFacingRegistration[] = [
  { heroId: 'wizard', direction: north },
  { heroId: 'spirit-summoner', direction: north },
  { heroId: 'wizard', direction: northeast },
  { heroId: 'knight', direction: southwest },
  { heroId: 'spirit-summoner', direction: southeast },
  { heroId: 'spirit-summoner', direction: northeast },
  { heroId: 'wizard', direction: southeast },
  { heroId: 'knight', direction: north },
  { heroId: 'shadowblade', direction: west },
  { heroId: 'shadowblade', direction: southeast },
  { heroId: 'ranger', direction: west },
  { heroId: 'spirit-summoner', direction: west },
  { heroId: 'shadowblade', direction: northeast },
  { heroId: 'crimson-paladin', direction: southwest },
  { heroId: 'ranger', direction: southeast },
  { heroId: 'ranger', direction: southwest },
  { heroId: 'wizard', direction: west },
  { heroId: 'knight', direction: southeast },
  { heroId: 'crimson-paladin', direction: north },
  { heroId: 'spirit-summoner', direction: east },
  { heroId: 'wizard', direction: southwest },
  ...fullHeroRoster.map(heroId => ({ heroId, direction: south })),
  { heroId: 'knight', direction: east },
  { heroId: 'knight', direction: west },
  { heroId: 'ranger', direction: east },
  { heroId: 'crimson-paladin', direction: east },
  { heroId: 'wizard', direction: east },
  { heroId: 'spirit-summoner', direction: southwest },
  { heroId: 'shadowblade', direction: east },
  { heroId: 'shadowblade', direction: north },
  { heroId: 'shadowblade', direction: northwest },
  { heroId: 'knight', direction: northwest },
  { heroId: 'knight', direction: northeast },
  { heroId: 'crimson-paladin', direction: northeast },
  { heroId: 'spirit-summoner', direction: northwest },
  { heroId: 'shadowblade', direction: southwest },
  { heroId: 'wizard', direction: northwest },
  { heroId: 'ranger', direction: northwest },
  { heroId: 'ranger', direction: northeast },
  { heroId: 'ranger', direction: north },
  { heroId: 'crimson-paladin', direction: northwest },
  { heroId: 'crimson-paladin', direction: southeast },
  { heroId: 'crimson-paladin', direction: west },
]

const maxSide = 1280
const decodedBudget = 12 * 1024 * 1024
// A real hit is shorter than a cold network + image decode. Reserve one
// small early-loaded set for it; both lanes together cap at 16.5 MiB.
const hurtDecodedBudget = 4.5 * 1024 * 1024
// Opt-in only while a registered hero heads toward the authored dash direction.
// One set at a time; total review-owned art never exceeds 24 MiB.
const dashDecodedBudget = 7.5 * 1024 * 1024
const totalDecodedBudget = decodedBudget + hurtDecodedBudget + dashDecodedBudget
const pageName = /^page-(?:0|[1-9][0-9]{0,2})\.webp$/

export type TerminalCanvasClip = { readonly heroId: HeroId; readonly pose: TerminalPose; readonly direction: number }
// Populate after measuring intact, native terminal cels. An absent registration
// does not start IO and never hides the ordinary result panel.
const authoredTerminalClips: readonly TerminalCanvasClip[] = [
  { heroId: 'knight', pose: 'death', direction: west },
  { heroId: 'knight', pose: 'death', direction: southeast },
  { heroId: 'knight', pose: 'death', direction: northwest },
  { heroId: 'knight', pose: 'death', direction: north },
  { heroId: 'knight', pose: 'death', direction: northeast },
  { heroId: 'knight', pose: 'death', direction: southwest },
  { heroId: 'spirit-summoner', pose: 'death', direction: south },
  { heroId: 'wizard', pose: 'death', direction: west },
  { heroId: 'knight', pose: 'death', direction: east },
  { heroId: 'wizard', pose: 'death', direction: east },
  { heroId: 'spirit-summoner', pose: 'death', direction: east },
  { heroId: 'knight', pose: 'death', direction: south },
  { heroId: 'crimson-paladin', pose: 'death', direction: northeast },
  { heroId: 'crimson-paladin', pose: 'death', direction: northwest },
  { heroId: 'crimson-paladin', pose: 'death', direction: north },
  { heroId: 'crimson-paladin', pose: 'death', direction: southwest },
  { heroId: 'crimson-paladin', pose: 'death', direction: south },
  { heroId: 'crimson-paladin', pose: 'death', direction: west },
  { heroId: 'crimson-paladin', pose: 'death', direction: east },
  { heroId: 'crimson-paladin', pose: 'death', direction: southeast },
  { heroId: 'crimson-paladin', pose: 'victory', direction: northwest },
  { heroId: 'crimson-paladin', pose: 'victory', direction: north },
  { heroId: 'crimson-paladin', pose: 'victory', direction: west },
  { heroId: 'crimson-paladin', pose: 'victory', direction: northeast },
  { heroId: 'crimson-paladin', pose: 'victory', direction: south },
  { heroId: 'crimson-paladin', pose: 'victory', direction: southeast },
  { heroId: 'crimson-paladin', pose: 'victory', direction: southwest },
  { heroId: 'crimson-paladin', pose: 'victory', direction: east },
  { heroId: 'knight', pose: 'victory', direction: south },
  { heroId: 'knight', pose: 'victory', direction: southwest },
  { heroId: 'ranger', pose: 'death', direction: southwest },
  { heroId: 'ranger', pose: 'death', direction: south },
  { heroId: 'ranger', pose: 'death', direction: east },
  { heroId: 'ranger', pose: 'death', direction: southeast },
  { heroId: 'ranger', pose: 'death', direction: northeast },
  { heroId: 'ranger', pose: 'death', direction: north },
  { heroId: 'ranger', pose: 'death', direction: northwest },
  { heroId: 'ranger', pose: 'death', direction: west },
  { heroId: 'wizard', pose: 'death', direction: southeast },
  { heroId: 'spirit-summoner', pose: 'death', direction: southeast },
  { heroId: 'spirit-summoner', pose: 'death', direction: northwest },
  { heroId: 'spirit-summoner', pose: 'death', direction: northeast },
  { heroId: 'spirit-summoner', pose: 'death', direction: north },
  { heroId: 'spirit-summoner', pose: 'death', direction: west },
  { heroId: 'spirit-summoner', pose: 'death', direction: southwest },
  { heroId: 'wizard', pose: 'death', direction: northwest },
  { heroId: 'shadowblade', pose: 'death', direction: southeast },
  { heroId: 'shadowblade', pose: 'death', direction: east },
  { heroId: 'shadowblade', pose: 'death', direction: south },
  { heroId: 'shadowblade', pose: 'death', direction: west },
  { heroId: 'shadowblade', pose: 'death', direction: north },
  { heroId: 'shadowblade', pose: 'death', direction: northwest },
  { heroId: 'shadowblade', pose: 'death', direction: southwest },
  { heroId: 'shadowblade', pose: 'death', direction: northeast },
  { heroId: 'wizard', pose: 'death', direction: northeast },
  { heroId: 'wizard', pose: 'death', direction: south },
  { heroId: 'wizard', pose: 'death', direction: north },
  { heroId: 'wizard', pose: 'death', direction: southwest },
]

export type NativeBasicObservation =
  | { stage: 'prep'; remaining: number; direction?: number; duration?: number; afterFastRecovery?: true }
  | { stage: 'strike'; remaining: number; direction?: number; duration?: number }

export interface HeroCanvasReview {
  /** Warm the selected hero only once Battle starts, before the first idle segment. */
  warm(heroId: HeroId): void
  /** Read only; ordinary evidence can wait for the currently retained Q pages. */
  isQReady?(heroId: HeroId, direction: number): boolean
  /** Speculate only the actual ready special heading without replacing the living body. */
  primeQ?(heroId: HeroId, direction: number): void
  /** Only ordinary deliberate movement may warm the actual authored dash. */
  primeDash?(heroId: HeroId, direction: number): void
  /** Warm a possible recoil from real travel, even during the basic-attack overlay. */
  primeHurt?(heroId: HeroId, direction: number): void
  /** An exact future neutral body can borrow spare capacity during real travel. */
  primeIdle?(heroId: HeroId, direction: number): void
  /** Lower-cost guard for the ordinary aim/cooldown sampling path. */
  hasBasicClip?(heroId: HeroId, direction?: number): boolean
  interruptBasic?(): void
  /** Request an exact terminal action using only spare memory; false when no such clip exists. */
  primeTerminal?(heroId: HeroId, pose: TerminalPose, direction: number): boolean
  /** Warm the exact or sole known defeat body without deciding the real result direction. */
  primeLikelyDeath?(heroId: HeroId, direction: number): void
  /** Called only after a genuine outcome and for the last visible body heading. */
  prepareTerminal?(heroId: HeroId, pose: TerminalPose, direction: number): TerminalReadiness | undefined
  /** Exact visible octant of the most recent successful draw; undefined on failure. */
  readonly lastPaintedDirection?: number
  /** XYZ-independent Canvas draw; x/y may be zero in the actor's local context. */
  draw(ctx: Ctx2D, heroId: HeroId, anim: HeroAnimation, x: number, y: number, reduceFlashing?: boolean, idleDirection?: number, impactPhase?: number, dashDirection?: number, basic?: NativeBasicObservation): boolean
  clear(): void
}

export interface HeroCanvasReviewIO {
  loadManifest(url: string, signal: AbortSignal): Promise<unknown>
  loadPage(url: string, signal: AbortSignal): Promise<HTMLImageElement>
  preloadEncodedPage?(url: string, signal: AbortSignal): Promise<void>
}

const browserIO: HeroCanvasReviewIO = {
  async loadManifest(url, signal) {
    const response = await fetch(url, { signal, credentials: 'same-origin', redirect: 'error' })
    if (!response.ok) throw new Error('Canvas review manifest unavailable')
    return response.json()
  },
  async preloadEncodedPage(url, signal) {
    const response = await fetch(url, { signal, cache: 'force-cache', priority: 'low', credentials: 'same-origin', redirect: 'error' })
    if (!response.ok || !response.headers.get('Content-Type')?.startsWith('image/webp'))
      throw new Error('Canvas review encoding unavailable')
    // Finish the HTTP transfer without keeping an image or an RGBA buffer.
    await response.arrayBuffer()
  },
  async loadPage(url, signal) {
    signal.throwIfAborted()
    const image = new Image()
    const cancel = () => image.removeAttribute('src')
    signal.addEventListener('abort', cancel, { once: true })
    try {
      image.src = url
      await image.decode()
      signal.throwIfAborted()
      return image
    } catch (error) {
      cancel()
      throw error
    } finally {
      signal.removeEventListener('abort', cancel)
    }
  },
}

const reviewHeroes: ReadonlySet<HeroId> = new Set([
  'knight', 'ranger', 'wizard', 'shadowblade', 'spirit-summoner', 'crimson-paladin',
])
const integer = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value)
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function prepareClip(raw: unknown, heroId: HeroId, spec: ClipSpec): ReviewClip | undefined {
  if (!record(raw) || raw.version !== 1 || raw.status !== 'QA_PENDING' || raw.heroId !== heroId ||
      raw.pose !== spec.pose || raw.direction !== spec.direction || !finite(raw.scale) || raw.scale <= 0 || raw.scale > 1 / 3 ||
      !Array.isArray(raw.pages) || raw.pages.length < 1 || raw.pages.length > spec.frames ||
      !Array.isArray(raw.frames) || raw.frames.length !== spec.frames) return
  const { scale } = raw
  const pages: ReviewPage[] = []
  const files = new Set<string>()
  let bytes = 0
  const clipBudget = spec.pose === 'hurt' ? hurtDecodedBudget : spec.pose === 'dash' ? dashDecodedBudget : decodedBudget
  for (const candidate of raw.pages as unknown[]) {
    if (!record(candidate)) return
    const { file, width, height } = candidate
    if (typeof file !== 'string' || file.trim() !== file || !pageName.test(file) || files.has(file) ||
        !integer(width) || !integer(height) || width < 1 || height < 1 || width > maxSide || height > maxSide) return
    bytes += width * height * 4
    if (bytes > clipBudget) return
    files.add(file)
    pages.push({ file, width, height })
  }

  const frames: ReviewFrame[] = []
  const seen = new Set<string>()
  const usedPages = new Set<number>()
  for (const candidate of raw.frames as unknown[]) {
    if (!record(candidate)) return
    const { page, rect, anchor } = candidate
    if (!integer(page) || page < 0 || page >= pages.length ||
        !Array.isArray(rect) || rect.length !== 4 || !rect.every(integer) ||
        !Array.isArray(anchor) || anchor.length !== 2 || !anchor.every(finite)) return
    const [x, y, width, height] = rect as [number, number, number, number]
    const [ax, ay] = anchor as [number, number]
    const size = pages[page]!
    if (x < 0 || y < 0 || width < 1 || height < 1 || x + width > size.width || y + height > size.height ||
        ax < 0 || ay < 0 || ax > width || (ay - height) * scale > spec.clearance) return
    const key = `${page}:${rect.join(',')}`
    if (seen.has(key)) return
    seen.add(key)
    usedPages.add(page)
    frames.push({ page, rect: [x, y, width, height], anchor: [ax, ay] })
  }
  if (usedPages.size !== pages.length) return
  const cosmetics: Cosmetic[] = []
  const summonerReaction = heroId === 'spirit-summoner' && (spec.pose === 'hurt' || spec.pose === 'dash')
  const summonerDiagonal = summonerReaction && spec.direction === southeast
  const summonerCompanion = summonerDiagonal || (summonerReaction && spec.direction === south)
  if (summonerCompanion && (!Array.isArray(raw.cosmetics) || raw.cosmetics.length !== 1)) return
  if (raw.cosmetics !== undefined) {
    if ((spec.pose !== 'idle' && !summonerCompanion) ||
        !Array.isArray(raw.cosmetics) || raw.cosmetics.length > 2) return
    const point = (value: unknown): value is Point =>
      Array.isArray(value) && value.length === 2 && value.every(finite)
    for (const effect of raw.cosmetics as unknown[]) {
      if (!record(effect)) return
      const { file, width, height, scale: fxScale, offset, sockets, opacity = 1 } = effect
      const behind = heroId === 'spirit-summoner' &&
        (summonerDiagonal ? file === hurtFamiliarFile : file === foxFile)
      const front = spec.pose === 'idle' && heroId === 'wizard' && typeof file === 'string' && wizardFiles.has(file)
      if ((!behind && !front) || typeof file !== 'string' || files.has(file) ||
          !integer(width) || !integer(height) || width < 1 || height < 1 ||
          width > maxSide || height > maxSide ||
          !finite(fxScale) || fxScale <= 0 || fxScale > 1 / 3 ||
          !finite(opacity) || opacity <= 0 || opacity > 1 ||
          width * fxScale > (behind ? 64 : 24) || height * fxScale > (behind ? 80 : 24)) return
      bytes += width * height * 4
      if (bytes > clipBudget) return
      files.add(file)
      if (behind) {
        if (!point(offset) || Math.abs(offset[0]) > 145 || offset[1] < -160 || offset[1] > 12) return
        cosmetics.push({ file, width, height, layer: 'behind', opacity, scale: fxScale, offset })
      } else {
        if (!Array.isArray(sockets) || sockets.length !== frames.length ||
            !sockets.every((value, index) => point(value) &&
              value[0] >= 0 && value[1] >= 0 &&
              value[0] <= frames[index]!.rect[2] && value[1] <= frames[index]!.rect[3])) return
        cosmetics.push({ file, width, height, layer: 'front', opacity, scale: fxScale, sockets })
      }
    }
  }
  return { scale, pages, frames, cosmetics, decodedBytes: bytes }
}

function frameIndex(anim: HeroAnimation, frames: number): number | undefined {
  if (integer(anim.count) && anim.count > 0 && integer(anim.frame) && anim.frame >= 0 && anim.frame < anim.count)
    return Math.floor((anim.frame / anim.count) * frames)
  if (finite(anim.phase) && anim.phase >= 0 && anim.phase <= 1) return Math.min(frames - 1, Math.floor(anim.phase * frames))
}

function paintCosmetics(ctx: Ctx2D, clip: ReviewClip, images: readonly HTMLImageElement[],
  layer: Cosmetic['layer'], index: number, x: number, y: number, left: number, top: number,
  reduceFlashing: boolean): void {
  if (reduceFlashing && layer === 'front') return
  for (let i = 0; i < clip.cosmetics.length; i++) {
    const decoration = clip.cosmetics[i]!
    if (decoration.layer !== layer) continue
    const width = decoration.width * decoration.scale, height = decoration.height * decoration.scale
    const socket = decoration.sockets?.[index]
    const dx = socket ? left + socket[0] * clip.scale - width / 2 : x + decoration.offset![0]
    const dy = socket ? top + socket[1] * clip.scale - height / 2 : y + decoration.offset![1]
    const priorAlpha = ctx.globalAlpha
    ctx.globalAlpha = priorAlpha * decoration.opacity
    try { ctx.drawImage(images[i]!, dx, dy, width, height) }
    finally { ctx.globalAlpha = priorAlpha }
  }
}

/** Install only from a DEV-guarded caller. A review crop is never a fallback for another pose, direction, or hero. */
export interface NativeCanvasRegistrations {
  terminal?: readonly TerminalCanvasClip[]
  basic?: readonly BasicCanvasClip[]
  q?: readonly QCanvasClip[]
  dash?: readonly DashCanvasClip[]
  idle?: readonly CanvasFacingRegistration[]
  run?: readonly CanvasFacingRegistration[]
  hurt?: readonly CanvasFacingRegistration[]
}

export function createHeroCanvasReview(io: HeroCanvasReviewIO = browserIO, {
  terminal: terminalClips = authoredTerminalClips,
  basic: basicClips = authoredBasicClips,
  q: qClips = authoredQClips,
  dash: dashClips = authoredDashClips,
  idle: idleClips = authoredIdleClips,
  run: runClips = authoredRunClips,
  hurt: hurtClips = authoredHurtClips,
}: NativeCanvasRegistrations = {}): HeroCanvasReview {
  type Ready = { clip: ReviewClip; images: readonly HTMLImageElement[]; cosmetics: readonly HTMLImageElement[] }
  type Attempt = { controller: AbortController; ready?: Ready; bytes?: number }
  type Selection = { heroId: HeroId; spec: ClipSpec; attempt?: Attempt }
  function registerActions(pose: 'basic' | 'q' | 'dash' | 'idle' | 'run' | 'hurt', entries: readonly CanvasFacingRegistration[]) {
    const registered = new Map<HeroId, Map<number, ClipSpec>>()
    for (const { heroId, direction } of entries) {
      const slug = compass[direction]
      if (!slug || !reviewHeroes.has(heroId)) continue
      let facings = registered.get(heroId)
      if (!facings) registered.set(heroId, facings = new Map())
      facings.set(direction, { folder: `${pose}-${slug}`, direction, pose,
        frames: ({ dash: 6, idle: 8, run: 10, hurt: 4, q: 12, basic: 12 })[pose],
        clearance: pose === 'dash' || pose === 'run' ? 36 : 0 })
    }
    return registered
  }
  const registeredBasic = registerActions('basic', basicClips)
  const registeredQ = registerActions('q', qClips)
  const registeredDash = registerActions('dash', dashClips)
  const registeredIdle = registerActions('idle', idleClips)
  const registeredRun = registerActions('run', runClips)
  const registeredHurt = registerActions('hurt', hurtClips)
  const idleInDirection = (heroId: HeroId, direction: number) => registeredIdle.get(heroId)?.get(direction)
  const runInDirection = (heroId: HeroId, direction: number) => registeredRun.get(heroId)?.get(direction)
  const hurtInDirection = (heroId: HeroId, direction: number) => registeredHurt.get(heroId)?.get(direction)
  const dashInDirection = (hero: HeroId, direction: number | undefined) =>
    direction === undefined ? undefined : registeredDash.get(hero)?.get(direction)
  const basicInDirection = (heroId: HeroId, direction: number) => registeredBasic.get(heroId)?.get(direction)
  const qInDirection = (heroId: HeroId, direction: number) => registeredQ.get(heroId)?.get(direction)
  let lastPaintedDirection: number | undefined
  let selected: Selection | undefined
  // One dormant exact body (idle or one recent authored basic) can remain
  // ready across brief motion changes. It has no priority over any live lane.
  let retainedBody: Selection | undefined
  let retainedQ: Selection | undefined
  let summonerWestRetarget: { spec: ClipSpec; samples: number } | undefined
  // Keep only the two horizontal originals through direction reversals and
  // brief neutral/action poses. Neither speculative decode owns the body.
  const retainedHorizontalRuns = new Map<ClipSpec, Selection>()
  const attemptedHorizontalWarm = new Set<ClipSpec>()
  const horizontalRun = (spec?: ClipSpec) => spec?.pose === 'run' &&
    (spec.direction === east || spec.direction === west)
  function releaseHorizontalRun(spec: ClipSpec) {
    cancel(retainedHorizontalRuns.get(spec))
    retainedHorizontalRuns.delete(spec)
  }
  const attemptedQWarm = new Set<ClipSpec>()
  const qCapacityDenied = new Map<ClipSpec, number>()
  const attemptedIdleWarm = new Set<ClipSpec>()
  let hurtReadyLane: Selection | undefined
  let dashReadyLane: Selection | undefined
  let latestBodyPose: HeroAnimation['pose'] | undefined
  type WarmTerminal = { heroId: HeroId; spec: ClipSpec; controller: AbortController; manifest: Promise<unknown>; selection?: Selection }
  let warmTerminal: WarmTerminal | undefined
  const warmActionEncodings = new Map<ClipSpec, { controller: AbortController; manifest: Promise<unknown> }>()
  const terminalCapacityDenied = new Map<string, number>()
  let currentHurt: { spec?: ClipSpec; accepted: boolean; phase: number } | undefined
  let currentDash: { spec?: ClipSpec; accepted: boolean; phase: number } | undefined
  let currentQ: { spec: ClipSpec; accepted: boolean; lastPhase: number } | undefined
  let currentBasic: { spec: ClipSpec; stage: NativeBasicObservation['stage']; index: number; remaining: number; accepted: boolean } | undefined

  function cancel(previous: Selection | undefined): void {
    if (previous?.attempt) {
      // A valid Q that was only superseded by another facing can be warmed
      // again. Keep the failure latch for invalid or failed source attempts.
      if (previous.spec.pose === 'q' && !previous.attempt.controller.signal.aborted)
        attemptedQWarm.delete(previous.spec)
      previous.attempt.ready = undefined
      previous.attempt.bytes = undefined
      previous.attempt.controller.abort()
    }
  }

  const footprint = (lane?: Selection) => lane?.attempt?.bytes ?? 0

  // A budget eviction is not a broken source. Retry once real active
  // reservations shrink; holding on the same full scene must not reload.
  function releasePrimedQ(blockingFootprint: number): void {
    if (!retainedQ) return
    qCapacityDenied.set(retainedQ.spec, blockingFootprint)
    attemptedQWarm.delete(retainedQ.spec)
    cancel(retainedQ)
    retainedQ = undefined
  }

  const terminalKey = (heroId: HeroId, spec: ClipSpec) => `${heroId}/${spec.folder}`

  function releaseWarmTerminal(bytes: number): void {
    if (!warmTerminal?.selection) return
    terminalCapacityDenied.set(terminalKey(warmTerminal.heroId, warmTerminal.spec), bytes)
    cancel(warmTerminal.selection)
    warmTerminal.selection = undefined
  }

  function clearWarm(): void {
    cancel(warmTerminal?.selection)
    warmTerminal?.controller.abort()
    warmTerminal = undefined
  }

  function terminalSpec(heroId: HeroId, pose: TerminalPose, direction: number): ClipSpec | undefined {
    const slug = compass[direction]
    if (slug && terminalClips.some(clip => clip.heroId === heroId && clip.pose === pose && clip.direction === direction))
      return { folder: `${pose}-${slug}`, pose, direction, frames: 8, clearance: 0 }
  }

  function folder(heroId: HeroId, spec: ClipSpec): string {
    return `/docs/art-review/es4-hero-canvas/${heroId}/${spec.folder}/`
  }

  function clear(): void {
    lastPaintedDirection = undefined
    latestBodyPose = undefined
    summonerWestRetarget = undefined
    clearWarm()
    terminalCapacityDenied.clear()
    for (const entry of warmActionEncodings.values()) entry.controller.abort()
    warmActionEncodings.clear()
    cancel(selected)
    cancel(retainedBody)
    retainedBody = undefined
    attemptedIdleWarm.clear()
    for (const spec of retainedHorizontalRuns.keys()) releaseHorizontalRun(spec)
    attemptedHorizontalWarm.clear()
    cancel(retainedQ)
    retainedQ = undefined
    attemptedQWarm.clear()
    qCapacityDenied.clear()
    cancel(hurtReadyLane)
    cancel(dashReadyLane)
    selected = undefined
    hurtReadyLane = undefined
    dashReadyLane = undefined
    currentHurt = undefined
    currentDash = undefined
    currentQ = undefined
    currentBasic = undefined
  }

  function preloadKnownActionEncodings(heroId: HeroId): void {
    if (!import.meta.env.DEV || !io.preloadEncodedPage) return
    // Only measured authored clips borrow encoded storage, never decoded slots.
    const directions = heroId === 'wizard' ? [southeast, east, west, north, northeast, northwest] : heroId === 'spirit-summoner' ? [east, southeast, north, northeast, northwest] : []
    const candidates = directions.map(direction => basicInDirection(heroId, direction))
    // Observed West casts use three encoded pages. Warm just this exact Q from
    // the normal hero entry, without decoding or occupying a Canvas lane.
    if (heroId === 'spirit-summoner') candidates.push(qInDirection(heroId, west))
    for (const spec of candidates) {
      if (!spec || warmActionEncodings.has(spec)) continue
      const controller = new AbortController()
      const { signal } = controller
      const dir = folder(heroId, spec)
      const manifest = io.loadManifest(dir + 'manifest.json', signal).catch(() => undefined)
      warmActionEncodings.set(spec, { controller, manifest })
      void manifest.then(async raw => {
        const clip = prepareClip(raw, heroId, spec)
        if (!clip || signal.aborted) return
        await Promise.all(clip.pages.map(page => io.preloadEncodedPage!(dir + page.file, signal)))
      }).catch(() => {}) // The normal loader can still proceed if prefetch fails.
    }
  }

  function load(selection: Selection, warm?: WarmTerminal): void {
    const controller = new AbortController()
    const attempt: Attempt = { controller }
    selection.attempt = attempt
    const { signal } = controller
    const dir = folder(selection.heroId, selection.spec)
    if (warm) signal.addEventListener('abort', () => warm.controller.abort(), { once: true })
    const current = () => (selected === selection || retainedBody === selection || retainedQ === selection || hurtReadyLane === selection ||
      dashReadyLane === selection || warmTerminal?.selection === selection ||
      retainedHorizontalRuns.get(selection.spec) === selection) && !signal.aborted
    void (async () => {
      const early = warmActionEncodings.get(selection.spec)
      const primed = warm ? await warm.manifest : early ? await early.manifest : undefined
      if (!current()) return
      const raw = primed ?? await io.loadManifest(dir + 'manifest.json', signal)
      if (!current()) return
      const clip = prepareClip(raw, selection.heroId, selection.spec)
      if (!clip) { controller.abort(); return }
      let active = [selected, hurtReadyLane, dashReadyLane]
        .reduce((sum, other) => sum + (other !== selection ? other?.attempt?.bytes ?? 0 : 0), 0)
      const upcoming = warmTerminal?.selection
      const reserved = (lane: Selection | undefined) =>
        lane === selection ? 0 : lane?.attempt?.bytes ?? 0
      const total = () => active + clip.decodedBytes + reserved(retainedBody) +
        reserved(retainedQ) + reserved(upcoming) +
        [...retainedHorizontalRuns.values()].reduce((sum, lane) => sum + reserved(lane), 0)
      const optionalRun = retainedHorizontalRuns.get(selection.spec) === selection
      const releaseDormantRunSpace = () => {
        for (const spec of retainedHorizontalRuns.keys()) {
          if (total() <= totalDecodedBudget) break
          releaseHorizontalRun(spec)
        }
      }
      if (optionalRun && horizontalRun(selected?.spec)) {
        // The player is already traveling horizontally. A speculative idle
        // or Q should not claim the bytes needed for an immediate reversal.
        if (total() > totalDecodedBudget && retainedBody?.spec.pose === 'idle') {
          cancel(retainedBody)
          retainedBody = undefined
        }
        if (total() > totalDecodedBudget) releasePrimedQ(total() - footprint(retainedQ))
      }
      // The exact measured West Summoner Q can borrow a dormant neutral
      // slot. Never evict the displayed body, an action, or a terminal clip.
      const dormantNeutral = retainedBody?.spec.pose === 'idle' ? retainedBody : undefined
      if (selection === retainedQ && selection.heroId === 'spirit-summoner' && selection.spec.direction === west &&
          dormantNeutral && total() > totalDecodedBudget &&
          total() - footprint(dormantNeutral) <= totalDecodedBudget) {
        cancel(dormantNeutral)
        retainedBody = undefined
      }
      // A dormant attack is only a cold-start optimization. Yield it
      // before asking a live body or another anticipated action to wait.
      if (retainedBody && selection !== retainedBody &&
          retainedBody.spec.pose === 'basic' && total() > totalDecodedBudget) {
        cancel(retainedBody)
        retainedBody = undefined
      }
      const westPriming = retainedQ?.heroId === 'spirit-summoner' && retainedQ.spec.direction === west
      const dormantDash = latestBodyPose !== 'dash' && latestBodyPose !== 'run' && !currentDash &&
        dashReadyLane?.heroId === 'spirit-summoner' && dashReadyLane !== selection ? dashReadyLane : undefined
      if (westPriming && dormantDash && selection !== upcoming && total() > totalDecodedBudget) {
        // Standby dash pages are expendable only while the actor isn't
        // traveling or dashing, and only if they let both live art and
        // the exact West cast stay within the existing decoded budget.
        const fallbackNeutral = retainedBody?.spec.pose === 'idle' ? retainedBody : undefined
        const dashBytes = footprint(dormantDash)
        const neutralBytes = footprint(fallbackNeutral)
        if (total() - dashBytes - neutralBytes <= totalDecodedBudget) {
          if (fallbackNeutral && total() - dashBytes > totalDecodedBudget) {
            cancel(fallbackNeutral)
            retainedBody = undefined
          }
          cancel(dormantDash)
          dashReadyLane = undefined
          active -= dashBytes
        }
      }
      if (selection === upcoming && selection.spec.pose === 'death' &&
          active + clip.decodedBytes <= totalDecodedBudget) {
        // This exact impending defeat can volunteer only dormant bytes.
        // The current living body, dash and recoil retain their reservations.
        if (total() > totalDecodedBudget && retainedBody) {
          cancel(retainedBody)
          retainedBody = undefined
        }
        if (total() > totalDecodedBudget) releasePrimedQ(total() - footprint(retainedQ))
        releaseDormantRunSpace()
      }
      if (optionalRun || selection === retainedBody || selection === retainedQ || selection === upcoming) {
        // Optional pages never displace an already reserved live lane.
        if (total() > totalDecodedBudget) {
          if (optionalRun) releaseHorizontalRun(selection.spec)
          if (selection === retainedBody) { cancel(retainedBody); retainedBody = undefined }
          if (selection === retainedQ) releasePrimedQ(total() - clip.decodedBytes)
          if (selection === upcoming) releaseWarmTerminal(clip.decodedBytes)
          return
        }
      } else {
        const upcomingBytes = footprint(upcoming)
        if (total() > totalDecodedBudget && upcomingBytes > 0) releaseWarmTerminal(upcomingBytes)
        // A newly displayed body may retire the previous neutral body.
        // When discarding only that dormant copy suffices, retain the
        // three-page West action instead of aborting its admitted decode.
        // Active body, running standby, hurt/dash and the cap are unchanged.
        const retainedWest = retainedQ?.heroId === 'spirit-summoner' && retainedQ.spec.direction === west
        if (retainedWest && dormantNeutral && retainedBody === dormantNeutral &&
            total() > totalDecodedBudget && total() - footprint(dormantNeutral) <= totalDecodedBudget) {
          cancel(dormantNeutral)
          retainedBody = undefined
        }
        if (total() > totalDecodedBudget) releasePrimedQ(total() - footprint(retainedQ))
        if (total() > totalDecodedBudget) { cancel(retainedBody); retainedBody = undefined }
        releaseDormantRunSpace()
      }
      attempt.bytes = clip.decodedBytes
      // Pages load only after the first exact clip request. Publish them as
      // one set so an eight-frame cycle cannot flash fallback at a page boundary.
      const loadImage = async (page: ReviewPage) => {
        const image = await io.loadPage(dir + page.file, signal)
        if (!image.complete || image.naturalWidth !== page.width || image.naturalHeight !== page.height)
          throw new Error('Canvas review page dimensions do not match the manifest')
        return image
      }
      const [images, cosmetics] = await Promise.all([
        Promise.all(clip.pages.map(loadImage)), Promise.all(clip.cosmetics.map(loadImage)),
      ])
      if (current()) attempt.ready = { clip, images, cosmetics }
    })().catch(() => {
      attempt.ready = undefined
      attempt.bytes = undefined
      controller.abort()
    }) // One attempt per selected hero; no repeated 404s/decodes per frame.
  }

  function selectMain(heroId: HeroId, spec: ClipSpec): Selection {
    if (selected?.heroId === heroId && selected.spec === spec) return selected
    const body = retainedBody?.heroId === heroId && retainedBody.spec === spec ? retainedBody : undefined
    if (body) retainedBody = undefined
    const run = retainedHorizontalRuns.get(spec)
    if (run) retainedHorizontalRuns.delete(spec)
    const q = retainedQ?.heroId === heroId && retainedQ.spec === spec ? retainedQ : undefined
    if (q) retainedQ = undefined
    const previousPose = selected?.spec.pose
    // Retain at most one exact authored basic through idle, travel or a
    // brief retarget. For retargeting, only keep already decoded art.
    // Admitted action timing never transfers between different bearings.
    const keepBasic = previousPose === 'basic' && (spec.pose === 'run' || spec.pose === 'idle' ||
      (spec.pose === 'basic' && selected?.attempt?.ready !== undefined))
    const keepIdle = previousPose === 'idle' && retainedBody?.spec.pose !== 'basic'
    if (selected?.heroId === heroId && horizontalRun(selected.spec) && selected.attempt &&
        !selected.attempt.controller.signal.aborted) {
      retainedHorizontalRuns.set(selected.spec, selected)
    } else if (selected?.heroId === heroId && (keepIdle || keepBasic) && selected.attempt &&
        !selected.attempt.controller.signal.aborted) {
      cancel(retainedBody)
      retainedBody = selected
    } else if (!retainedQ && selected?.heroId === heroId && selected.spec.pose === 'q' &&
        selected.attempt && !selected.attempt.controller.signal.aborted) {
      retainedQ = selected
    } else cancel(selected)
    selected = run ?? body ?? q ?? { heroId, spec }
    return selected
  }

  function selectHurt(heroId: HeroId, spec: ClipSpec): Selection {
    if (hurtReadyLane?.heroId === heroId && hurtReadyLane.spec === spec) return hurtReadyLane
    cancel(hurtReadyLane)
    hurtReadyLane = { heroId, spec }
    load(hurtReadyLane)
    return hurtReadyLane
  }

  function selectDash(heroId: HeroId, spec: ClipSpec): Selection {
    if (dashReadyLane?.heroId === heroId && dashReadyLane.spec === spec) return dashReadyLane
    cancel(dashReadyLane)
    dashReadyLane = { heroId, spec }
    load(dashReadyLane)
    return dashReadyLane
  }

  function primeTerminal(heroId: HeroId, pose: TerminalPose, direction: number): boolean {
    const spec = terminalSpec(heroId, pose, direction)
    if (!spec) return false
    const key = terminalKey(heroId, spec)
    const matching = warmTerminal?.heroId === heroId && warmTerminal.spec.folder === spec.folder ? warmTerminal : undefined
    const attempt = matching?.selection?.attempt
    if (attempt) return !attempt.controller.signal.aborted

    // Once the manifest has established the footprint, do not restart on
    // every frame or discard a different warm outcome while it cannot fit.
    const denied = terminalCapacityDenied.get(key)
    if (denied !== undefined) {
      const occupied = [selected, hurtReadyLane, dashReadyLane, ...(pose === 'death' ? [] : [retainedBody, retainedQ])]
        .reduce((sum, lane) => sum + footprint(lane), 0)
      if (occupied + denied > totalDecodedBudget) return false
      terminalCapacityDenied.delete(key)
    }

    const selection: Selection = { heroId, spec }
    if (matching) {
      // Its manifest already resolved before admission or eviction.
      matching.selection = selection
    } else {
      clearWarm()
      const controller = new AbortController()
      const manifest = io.loadManifest(folder(heroId, spec) + 'manifest.json', controller.signal).catch(() => undefined)
      warmTerminal = { heroId, spec, controller, manifest, selection }
    }
    load(selection, warmTerminal)
    return true
  }

  return {
    clear,
    hasBasicClip(heroId, direction) {
      const facings = registeredBasic.get(heroId)
      return direction === undefined ? !!facings?.size : !!facings?.has(direction)
    },
    interruptBasic() { currentBasic = undefined },
    primeTerminal,
    primeLikelyDeath(heroId, direction) {
      if (terminalSpec(heroId, 'death', direction)) {
        primeTerminal(heroId, 'death', direction)
        return
      }
      const candidates = terminalClips.filter(clip => clip.heroId === heroId && clip.pose === 'death')
      if (candidates.length === 1) primeTerminal(heroId, 'death', candidates[0]!.direction)
    },
    prepareTerminal(heroId, pose, direction) {
      const spec = terminalSpec(heroId, pose, direction)
      if (!spec) return
      const warm = warmTerminal?.heroId === heroId && warmTerminal.spec.folder === spec.folder ? warmTerminal : undefined
      if (warm) warmTerminal = undefined
      clear()
      const carried = warm?.selection
      const inFlight = carried?.attempt
      // A last-moment Ranger defeat can settle between the exact manifest
      // request and its decoded-byte reservation. Hand that request to the
      // result instead of aborting and reissuing it on a slow viewport.
      const reusePendingDefeat = heroId === 'ranger' && pose === 'death'
      const reusable = inFlight && !inFlight.controller.signal.aborted && (inFlight.bytes || reusePendingDefeat)
      const lane = reusable && carried ? carried : selectMain(heroId, spec)
      if (lane === carried) selected = lane
      else {
        cancel(carried)
        load(lane, warm)
      }
      return () => selected !== lane || !lane.attempt || lane.attempt.controller.signal.aborted
        ? 'unavailable' : lane.attempt.ready ? 'ready' : 'loading'
    },
    isQReady(heroId, direction) {
      const exact = qInDirection(heroId, direction)
      return exact !== undefined && [selected, retainedQ].some(lane =>
        lane?.heroId === heroId && lane.spec === exact && !!lane.attempt?.ready)
    },
    primeQ(heroId, direction) {
      if (selected?.heroId !== heroId) return
      const spec = qInDirection(heroId, direction)
      if (!spec || spec === selected.spec || retainedQ?.spec === spec || attemptedQWarm.has(spec)) {
        summonerWestRetarget = undefined
        return
      }
      // A target flicker should not evict the existing three-page West
      // reservation. Asynchronous decode spans several ordinary samples.
      // Never pin an unreserved attempt, allocate a second standby lane,
      // override budget eviction, or draw West art for a different bearing.
      const summonerWestAttempt = heroId === 'spirit-summoner' && retainedQ?.heroId === heroId &&
        retainedQ.spec.direction === west ? retainedQ.attempt : undefined
      if (summonerWestAttempt?.bytes && !summonerWestAttempt.controller.signal.aborted) {
        const samples = summonerWestRetarget?.spec === spec ? summonerWestRetarget.samples + 1 : 1
        const threshold = summonerWestAttempt.ready ? 2 : 5
        if (samples < threshold) {
          summonerWestRetarget = { spec, samples }
          return
        }
      }
      summonerWestRetarget = undefined
      const deniedAt = qCapacityDenied.get(spec)
      // Match the original reservations that refused Q. Omitting the
      // standby run repeatedly refetched the same manifest under pressure.
      const exactSummonerWest = heroId === 'spirit-summoner' && direction === west
      const occupied = [selected, retainedBody, hurtReadyLane, dashReadyLane, warmTerminal?.selection,
        ...(exactSummonerWest ? retainedHorizontalRuns.values() : [])]
        .reduce((sum, lane) => sum + footprint(lane), 0)
      if (deniedAt !== undefined && occupied >= deniedAt) return
      qCapacityDenied.delete(spec)
      attemptedQWarm.add(spec)
      cancel(retainedQ)
      retainedQ = { heroId, spec }
      load(retainedQ)
    },
    warm(heroId) {
      if (!reviewHeroes.has(heroId) || selected?.heroId === heroId) return
      clear()
      // The Wizard and Paladin open facing East. Prewarm their exact short
      // cast in the main lane, never both a whole run and a whole Q.
      const qOpening = heroId === 'crimson-paladin' || heroId === 'wizard' ? qInDirection(heroId, east) : undefined
      const opening = qOpening ?? idleInDirection(heroId, south)
      if (opening) load(selectMain(heroId, opening))
      const reaction = registeredHurt.get(heroId)?.values().next().value
      if (reaction) selectHurt(heroId, reaction)
      preloadKnownActionEncodings(heroId)
    },
    primeDash(heroId, direction) {
      if (selected?.heroId !== heroId) return
      const spec = dashInDirection(heroId, direction)
      if (!spec) {
        cancel(dashReadyLane)
        dashReadyLane = undefined
        return
      }
      selectDash(heroId, spec)
    },
    primeHurt(heroId, direction) {
      if (selected?.heroId !== heroId || (registeredHurt.get(heroId)?.size ?? 0) <= 1) return
      const spec = hurtInDirection(heroId, direction)
      if (spec) selectHurt(heroId, spec)
    },
    primeIdle(heroId, direction) {
      if (selected?.heroId !== heroId) return
      const spec = idleInDirection(heroId, direction)
      if (!spec || spec === selected.spec || retainedBody?.spec === spec ||
          retainedBody?.spec.pose === 'basic' || attemptedIdleWarm.has(spec)) return
      // One speculative attempt per exact heading in this encounter. The
      // main idle draw may request it again if the memory cap evicts it.
      attemptedIdleWarm.add(spec)
      cancel(retainedBody)
      retainedBody = { heroId, spec }
      load(retainedBody)
    },
    get lastPaintedDirection() { return lastPaintedDirection },
    draw(ctx, heroId, anim, x, y, reduceFlashing = false, idleDirection = anim.direction, impactPhase, dashDirection, basic) {
      lastPaintedDirection = undefined
      if (!reviewHeroes.has(heroId) || anim.reducedMotion) {
        clear()
        return false
      }
      if ((selected ?? hurtReadyLane ?? dashReadyLane)?.heroId !== heroId) clear()
      latestBodyPose = anim.pose
      if (hurtReadyLane?.heroId === heroId && !anim.special &&
          (anim.pose === 'run' || anim.pose === 'idle') &&
          (registeredHurt.get(heroId)?.size ?? 0) > 1) {
        // Neutral already resolves the last genuine travel independently of
        // lingering attack aim. Use the same direction for recoil prewarming.
        // Brief auto-aim during a strike still cannot evict the travel preload.
        const nearby = hurtInDirection(heroId, anim.pose === 'idle' ? idleDirection : anim.direction)
        if (nearby) selectHurt(heroId, nearby)
      }
      const aim = basic?.direction ?? anim.direction
      const matchingBasic = basic && !anim.special &&
        (basic.stage === 'prep' ? anim.pose === 'idle' || basic.afterFastRecovery === true &&
          (anim.pose === 'attack' || anim.pose === 'cast')
          : (anim.pose === 'attack' || anim.pose === 'cast') && anim.direction === aim)
        ? basicInDirection(heroId, aim) : undefined
      if (!matchingBasic) currentBasic = undefined
      const terminal = anim.authoredTerminal === true && selected?.heroId === heroId &&
        (anim.pose === 'death' || anim.pose === 'victory') &&
        selected.spec.pose === anim.pose && selected.spec.direction === anim.direction ? selected.spec : undefined
      const exactQ = anim.special && anim.pose === 'cast' ? qInDirection(heroId, anim.direction) : undefined
      const exactDash = !anim.special && anim.pose === 'dash' ? dashInDirection(heroId, dashDirection) : undefined
      const exactRun = !anim.special && anim.pose === 'run' ? runInDirection(heroId, anim.direction) : undefined
      // Explicit West originals take precedence over the one approved shared run.
      const reflectedRun = !anim.special && !exactRun && anim.pose === 'run' &&
        heroId === 'shadowblade' && anim.direction === west ? runInDirection(heroId, east) : undefined
      const exactIdle = !anim.special && anim.pose === 'idle' ? idleInDirection(heroId, idleDirection) : undefined
      const exactHurt = !anim.special && anim.pose === 'hurt' ? hurtInDirection(heroId, anim.direction) : undefined
      const spec = terminal ?? matchingBasic ?? exactQ ?? exactDash ?? exactRun ?? reflectedRun ?? exactIdle ?? exactHurt
      const liveHurtPhase = anim.pose === 'hurt' && finite(impactPhase) && impactPhase >= 0 && impactPhase < 1
        ? impactPhase : undefined
      if (liveHurtPhase === undefined) currentHurt = undefined
      else if (!spec || !finite(x) || !finite(y)) currentHurt = { accepted: false, phase: liveHurtPhase }
      if (spec?.pose !== 'q') currentQ = undefined
      if (anim.pose !== 'dash') currentDash = undefined
      else if (!spec) currentDash = { accepted: false, phase: anim.phase }
      if (!spec || !finite(x) || !finite(y)) {
        // This can warm an exact Q but never use it as the ordinary
        // idle, travel, or basic casting body.
        const anticipatedQ = !anim.special && (anim.pose === 'idle' || anim.pose === 'run' ||
          (heroId === 'wizard' && anim.pose === 'cast')) ? qInDirection(heroId, anim.direction) : undefined
        if (anticipatedQ) {
          const activation = selectMain(heroId, anticipatedQ)
          if (!activation.attempt) load(activation)
        }
        const originalKnightWarm = heroId === 'knight' && anim.direction !== east
          ? basicInDirection(heroId, south) : undefined
        if (originalKnightWarm && !anim.special && (anim.pose === 'idle' || anim.pose === 'run')) {
          // Retain the planted Knight's ordinary prewarm when locomotion has
          // no exact clip. Never substitute basic cels for actual movement.
          const activation = selectMain(heroId, originalKnightWarm)
          if (!activation.attempt) load(activation)
        }
        return false
      }
      // Invulnerability lasts longer than the real hit reaction. Only the
      // existing visual impact clock advances these one-shot authored cels.
      const index = spec.pose === 'basic' && basic
        ? basic.stage === 'prep' ? nativeBasicPrepFrame(basic.remaining, basic.duration)
          : nativeBasicStrikeFrame(basic.remaining, basic.duration)
        : spec.pose === 'hurt'
        ? liveHurtPhase === undefined ? undefined : Math.floor(liveHurtPhase * spec.frames)
        : spec.pose === 'q'
          ? finite(anim.phase) && anim.phase >= 0 && anim.phase < 1
            ? Math.floor(anim.phase * spec.frames) : undefined
          : frameIndex(anim, spec.frames)
      if (index === undefined && spec.pose !== 'basic') return false
      let lane: Selection
      if (spec.pose === 'hurt') {
        lane = selectHurt(heroId, spec)
      } else if (spec.pose === 'dash') {
        lane = selectDash(heroId, spec)
      } else {
        // Normal motion stays in one lane, except a bounded exact-position
        // neutral body that may resume without decoding again after travel.
        lane = selectMain(heroId, spec)
      }
      if (!lane.attempt) load(lane)
      if (horizontalRun(spec)) {
        const reverse = runInDirection(heroId, spec.direction === east ? west : east)
        if (reverse && !retainedHorizontalRuns.has(reverse) && !attemptedHorizontalWarm.has(reverse)) {
          attemptedHorizontalWarm.add(reverse)
          const standby = { heroId, spec: reverse }
          retainedHorizontalRuns.set(reverse, standby)
          load(standby)
        }
      }
      const ready = lane.attempt?.ready
      if (spec === matchingBasic && basic) {
        // Loading starts while the real target is in range, before prep. A
        // cold start, retarget or movement must not attach a different
        // body to the middle of an attack. An admitted sheet can survive
        // a single unsampled cel inside the real frame interval.
        if (index === undefined) {
          currentBasic = undefined
          return false
        }
        const previous = currentBasic
        const start = basic.stage === 'prep' && index === 0 && (!previous || previous.index > 0 || previous.spec !== spec)
        const paint = { stage: basic.stage, index, remaining: basic.remaining }
        const continuous = previous?.accepted === true && previous.spec === spec && continuesNativeBasicPaint(previous, paint)
        currentBasic = { spec, ...paint, accepted: ready !== undefined && (start || continuous) }
        if (!currentBasic.accepted) return false
      }
      if (index === undefined) return false
      if (spec.pose === 'hurt' && liveHurtPhase !== undefined) {
        const previous = currentHurt
        // Pick the whole native reaction or the whole fallback at real contact.
        // Repainting the exact zero-age tick may keep a newly warm first cel;
        // no async decode may switch bodies after impact starts advancing.
        if (!previous || liveHurtPhase < previous.phase ||
            (liveHurtPhase === 0 && previous.phase === 0 && previous.spec === spec)) {
          currentHurt = { spec, phase: liveHurtPhase, accepted: index === 0 && ready !== undefined }
        } else {
          previous.phase = liveHurtPhase
          if (previous.spec !== spec) previous.accepted = false
        }
        if (!currentHurt?.accepted) return false
      }
      if (spec.pose === 'dash') {
        if (!currentDash || anim.phase < currentDash.phase)
          currentDash = { spec, accepted: index === 0 && ready !== undefined, phase: anim.phase }
        else if (currentDash.spec !== spec) currentDash.accepted = false
        currentDash.phase = anim.phase
        if (!currentDash.accepted) return false
      }
      if (spec.pose === 'q') {
        // A cold stream never switches bodies halfway into the same cast.
        if (!currentQ || anim.phase < currentQ.lastPhase)
          currentQ = { spec, accepted: index === 0 && ready !== undefined, lastPhase: anim.phase }
        else if (currentQ.spec !== spec) currentQ.accepted = false
        currentQ.lastPhase = anim.phase
        if (!currentQ.accepted) return false
      }
      if (!ready) return false
      const { clip, images } = ready
      const { page, rect: [sx, sy, w, h], anchor: [ax, ay] } = clip.frames[index]!
      const { scale } = clip
      const left = x - ax * scale, top = y + 4 - ay * scale
      // FX are strictly cosmetic and separate. Never show them over the
      // ordinary fallback, which already contains its own familiar/glow.
      paintCosmetics(ctx, clip, ready.cosmetics, 'behind', index, x, y, left, top, reduceFlashing)
      const reflected = spec === reflectedRun
      if (reflected) {
        ctx.save()
        ctx.translate(2 * x, 0)
        ctx.scale(-1, 1)
      }
      try { ctx.drawImage(images[page]!, sx, sy, w, h, left, top, w * scale, h * scale) }
      catch (error) {
        if (!terminal) throw error
        return false // Fail open if Canvas lost the intact terminal body.
      } finally {
        if (reflected) ctx.restore()
      }
      paintCosmetics(ctx, clip, ready.cosmetics, 'front', index, x, y, left, top, reduceFlashing)
      lastPaintedDirection = reflected ? anim.direction : spec.direction
      return true
    },
  }
}
