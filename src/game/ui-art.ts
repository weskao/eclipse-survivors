import type { AbilityId, HeroId } from './types'

// Shared original-art cutouts; URL imports do not decode images or start animations.
const heroCutouts = import.meta.glob('../assets/es2/production/heroes/*@3x-cutout*.webp', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>
const heroChoiceStems: Readonly<Record<string, string>> = {
  'heroes:shadow-daggers': 'shadowblade-special',
  'heroes:shadow-precision': 'shadowblade-precision',
  'heroes:spirit-orb': 'spirit-summoner-special',
  'heroes:spirit-bond': 'spirit-summoner-bond',
  'heroes:crimson-guard': 'crimson-paladin-special',
  'heroes:crimson-vow': 'crimson-paladin-vow',
}
function cutoutArt(stem: string, animated: boolean): string | undefined {
  return heroCutouts[`../assets/es2/production/heroes/${stem}@3x-cutout${animated ? '-animated' : ''}.webp`]
}
export function resolveHeroActiveArt(id: HeroId, suppliedSrc: string) {
  const stem = `${id}-special`
  const reducedMotionSrc = cutoutArt(stem, false) ?? suppliedSrc
  return { imageSrc: cutoutArt(stem, true) ?? reducedMotionSrc, reducedMotionSrc }
}

/** These ten skills share the existing HUD atlas; this is not a file-format test. */
const generatedIcons = new Set<AbilityId>([
  'damage', 'multi', 'blaze', 'frost', 'chain',
  'vortex', 'meteor', 'orb', 'shield', 'heal',
])

export function hasGeneratedSkillArt(id: AbilityId): boolean {
  return generatedIcons.has(id)
}

export function skillImageSrc(id: AbilityId): string {
  return `./assets/skill-icons/${id}@3x.webp`
}

/** Browser-native animated WebP; static art is kept for reduced-motion fallback. */
export function animatedSkillImageSrc(id: AbilityId): string {
  return `./assets/skill-icons/${id}@3x-animated.webp`
}

/** Canonical ES2 stills remain the source of truth; animated WebP is presentation-only. */
const es2StaticArt = import.meta.glob('../assets/es2/production/{weapons,evolutions}/*@3x.webp', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>
const es2AnimatedArt = import.meta.glob('../assets/es2/production/{weapons,evolutions}/*@3x-animated.webp', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>

function es2ArtKey(id: AbilityId, animated: boolean): string | undefined {
  const colon = id.indexOf(':')
  if (colon < 0) return undefined
  const namespace = id.slice(0, colon)
  const slug = id.slice(colon + 1)
  if ((namespace !== 'weapons' && namespace !== 'evolution2') || !/^[a-z][a-z0-9-]*$/.test(slug)) return undefined
  return `../assets/es2/production/${namespace === 'weapons' ? 'weapons' : 'evolutions'}/${slug}@3x${animated ? '-animated' : ''}.webp`
}

export function stillEs2ImageSrc(id: AbilityId): string | undefined {
  const key = es2ArtKey(id, false)
  return key ? es2StaticArt[key] : undefined
}

export function animatedEs2ImageSrc(id: AbilityId): string | undefined {
  const key = es2ArtKey(id, true)
  return key ? es2AnimatedArt[key] : undefined
}

/** One art-resolution path for every upgrade: legacy, weapon, evolution and future packs. */
export function resolveSkillChoiceArt(
  id: AbilityId, suppliedSrc?: string, still = false,
): { imageSrc?: string; reducedMotionSrc?: string } {
  const builtIn = !id.includes(':')
  const stem = heroChoiceStems[id]
  const reducedMotionSrc = (stem ? cutoutArt(stem, false) : undefined) ?? stillEs2ImageSrc(id) ?? suppliedSrc ??
    (builtIn ? skillImageSrc(id) : undefined)
  const animated = (stem ? cutoutArt(stem, true) : undefined) ?? animatedEs2ImageSrc(id) ??
    (builtIn ? animatedSkillImageSrc(id) : undefined)
  return { imageSrc: still ? reducedMotionSrc : (animated ?? reducedMotionSrc), reducedMotionSrc }
}

/** Retry the authored still WebP once; never request retired illustrations. */
export function fallbackSkillImage(event: Event, still?: string, keepSlot = false): void {
  const img = event.target as HTMLImageElement
  img.parentElement?.querySelector('source')?.remove()
  const current = img.getAttribute('src')
  if (still && current !== still) img.src = still
  else if (!keepSlot) img.style.display = 'none'
}
