import { RELIC_BY_ID, type RelicId } from './content/relics/catalog'
import { treasureArtUrl } from './render/es2/production-world'
import type { TreasureTier } from './types'

// One static URL owner for archive, reward cards, combat HUD and run results.
// A missing final illustration retains the existing tier art until promotion;
// no HTTP probes, image decoding, animation or per-frame asset discovery.
const art = import.meta.glob('../assets/es2/production/relics/*@3x.webp', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>

export function relicArtUrl(id: string, tier?: TreasureTier, cursed?: boolean): string {
  const relic = RELIC_BY_ID.get(id as RelicId)
  const authored = relic && art[`../assets/es2/production/relics/${relic.id.slice('relics:'.length)}@3x.webp`]
  return authored || treasureArtUrl(relic?.rarity ?? tier, relic?.cursed ?? cursed)
}
