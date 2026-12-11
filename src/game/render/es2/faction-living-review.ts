import type { FactionKind } from '../../content/enemies/definitions'
import { FACTION_VISUAL_SIZE, type FactionArtwork, type FactionReviewGrid } from './production-factions'

type Source = FactionReviewGrid & { url: () => Promise<string> }
type Registry = Partial<Record<FactionKind, Source>>

async function decodeReviewGrid(kind: FactionKind, source: Source, makeImage: () => HTMLImageElement) {
  const { cell, columns, frames, url } = source
  if (!Number.isInteger(cell) || cell < FACTION_VISUAL_SIZE[kind] * 3 ||
      ![3,4,6].includes(columns) || (frames !== 6 && frames !== 7)) return
  const width = cell * columns, height = cell * Math.ceil(frames / columns)
  if (width > 4096 || height > 4096) return
  try {
    const image = makeImage()
    image.src = await url()
    await image.decode()
    if (image.complete && image.naturalWidth === width && image.naturalHeight === height)
      return { image, cell, columns, frames }
  } catch { /* The caller keeps the original same-character art. */ }
}

/** Each candidate is decoded at most once per mounted rig, never per actor. A
 * failed candidate is isolated and may be retried without evicting good art. */
export function createFactionLivingReviewLoader(registry: Registry) {
  const pending = new WeakMap<FactionArtwork, Promise<void>>()
  return async (art: FactionArtwork, makeImage: () => HTMLImageElement = () => new Image()): Promise<void> => {
    if (!import.meta.env.DEV) return
    const request = pending.get(art)
    if (request) return request
    const loading = Promise.all((Object.keys(registry) as FactionKind[]).map(async kind => {
      const pair = art[kind], source = registry[kind]
      if (!pair || !source || pair.livingReview) return
      const decoded = await decodeReviewGrid(kind, source, makeImage)
      if (decoded) pair.livingReview = decoded
    })).then(() => {})
    pending.set(art, loading)
    try { await loading } finally { pending.delete(art) }
  }
}

// Explicit release sources only; no candidate-directory glob.
const urls = import.meta.glob<string>([
  '../../../assets/es3/production/enemies/candidates/faction-living-heavy-native3x/berserker-living@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-living-heavy-native3x/crystal-sentinel-living@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-living-native-a/dark-archer-living@3x.webp',
  '../../../assets/es2/production/enemies/candidates/phantom-imp-native-living/fire-imp-living@3x.webp',
  '../../../assets/es3/production/enemies/candidates/faction-living-native-a/necromancer-living@3x.webp',
  '../../../assets/es2/production/enemies/candidates/phantom-imp-native-living/phantom-living@3x.webp',
  '../../../assets/es2/production/enemies/candidates/faction-living-plague-shield/plague-carrier-living-candidate@3x.webp',
  '../../../assets/es2/production/enemies/candidates/faction-living-plague-shield/shield-guardian-living-candidate@3x.webp',
], { query: '?url', import: 'default' })

const registry: Registry = {}
function register(kind: FactionKind, path: string, cell: number, columns: number, frames: 6|7): void {
  const url = urls['../../../assets/' + path]
  if (typeof url === 'function') registry[kind] = { url, cell, columns, frames }
}
{
  const ordinary = 'es3/production/enemies/candidates/faction-living-native-a/'
  const heavy = 'es3/production/enemies/candidates/faction-living-heavy-native3x/'
  const shield = 'es2/production/enemies/candidates/faction-living-plague-shield/'
  const air = 'es2/production/enemies/candidates/phantom-imp-native-living/'
  register('dark-archer', ordinary + 'dark-archer-living@3x.webp', 704, 4, 7)
  register('necromancer', ordinary + 'necromancer-living@3x.webp', 704, 4, 7)
  register('berserker', heavy + 'berserker-living@3x.webp', 600, 6, 6)
  register('crystal-sentinel', heavy + 'crystal-sentinel-living@3x.webp', 600, 6, 6)
  register('plague-carrier', shield + 'plague-carrier-living-candidate@3x.webp', 640, 4, 7)
  register('shield-guardian', shield + 'shield-guardian-living-candidate@3x.webp', 672, 4, 7)
  register('phantom', air + 'phantom-living@3x.webp', 616, 3, 7)
  register('fire-imp', air + 'fire-imp-living@3x.webp', 624, 3, 7)
}
export const loadFactionLivingReviewArt = createFactionLivingReviewLoader(registry)

type ReviewPortrait = {src:string;columns:number;rows:number}
const portraits = new Map<FactionKind,Promise<ReviewPortrait | undefined>>()

/** Catalog uses the same approved source and exact grid; hold only
 * scalar metadata here so the UI is not another permanent texture owner. */
export async function resolveFactionLivingReviewPortrait(kind: FactionKind): Promise<ReviewPortrait | undefined> {
  const source = registry[kind]
  if (!source) return
  let pending = portraits.get(kind)
  if (!pending) {
    pending = decodeReviewGrid(kind,source,()=>new Image()).then(decoded=>decoded
      ? {src:decoded.image.src,columns:decoded.columns,rows:Math.ceil(decoded.frames/decoded.columns)}
      : undefined)
    portraits.set(kind,pending)
  }
  return pending
}

/** Install callbacks, not textures. The renderer calls a callback after its
 * owned visibility test. An epoch prevents stale decodes surviving menu exit. */
export function armFactionLivingReviewRequests(
  art: FactionArtwork, sources: Registry = registry, makeImage: () => HTMLImageElement = () => new Image(),
) {
  let epoch = 0, disposed = false, active = 0
  const queued: Array<() => Promise<void>> = []
  const pump = () => {
    // Even a fixture that reveals every species at once cannot start an
    // unbounded decode burst. Originals remain visible during loading.
    while (!disposed && active < 2 && queued.length) {
      const next = queued.shift()!
      active++
      void next().finally(() => { active--; pump() })
    }
  }
  const kinds = Object.keys(sources) as FactionKind[]
  const clear = () => {
    epoch++
    queued.length = 0
    for (const kind of kinds) {
      const pair = art[kind]
      if (!pair) continue
      delete pair.requestLivingReview
      delete pair.livingReview
    }
  }
  const reset = () => {
    if (disposed) return
    clear()
    const run = epoch
    for (const kind of kinds) {
      const pair = art[kind], source = sources[kind]
      if (!pair || !source) continue
      let requested = false
      pair.requestLivingReview = () => {
        if (requested || disposed || epoch !== run) return
        requested = true
        delete pair.requestLivingReview
        queued.push(async ()=>{
          const decoded = await decodeReviewGrid(kind,source,makeImage)
          if (decoded && !disposed && epoch === run) pair.livingReview = decoded
        })
        pump()
      }
    }
  }
  reset()
  return { reset, dispose: () => { disposed = true; clear() } }
}
