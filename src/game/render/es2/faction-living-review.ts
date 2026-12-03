import type { FactionKind } from '../../content/enemies/definitions'
import { FACTION_VISUAL_SIZE, type FactionArtwork, type FactionReviewGrid } from './production-factions'

type Source = FactionReviewGrid & { url: () => Promise<string> }
type Registry = Partial<Record<FactionKind, Source>>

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
      const { cell, columns, frames, url } = source
      if (!Number.isInteger(cell) || cell < FACTION_VISUAL_SIZE[kind] * 3 ||
          ![3,4,6].includes(columns) || (frames !== 6 && frames !== 7)) return
      const width = cell * columns, height = cell * Math.ceil(frames / columns)
      if (width > 4096 || height > 4096) return
      try {
        const image = makeImage()
        image.src = await url()
        await image.decode()
        if (image.complete && image.naturalWidth === width && image.naturalHeight === height) {
          pair.livingReview = { image, cell, columns, frames }
        }
      } catch { /* Keep the original same-character atlas on request or decode failure. */ }
    })).then(() => {})
    pending.set(art, loading)
    try { await loading } finally { pending.delete(art) }
  }
}

const urls = import.meta.env.DEV
  ? import.meta.glob([
    '../../../assets/es3/production/enemies/candidates/faction-living-native-a/*-living@3x.webp',
    '../../../assets/es3/production/enemies/candidates/faction-living-heavy-native3x/*-living@3x.webp',
    '../../../assets/es2/production/enemies/candidates/faction-living-plague-shield/*-living-candidate@3x.webp',
    '../../../assets/es2/production/enemies/candidates/phantom-imp-native-living/*-living@3x.webp',
  ], { query:'?url', import:'default' }) as Record<string,()=>Promise<string>>
  : {}

const registry: Registry = {}
function register(kind: FactionKind, path: string, cell: number, columns: number, frames: 6|7): void {
  const url = urls['../../../assets/' + path]
  if (url) registry[kind] = { url, cell, columns, frames }
}
if (import.meta.env.DEV) {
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
