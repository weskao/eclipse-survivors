import { createHeroSkeleton, type HeroRigClip } from './hero-skeleton'

const manifests = import.meta.glob<Omit<HeroRigClip, 'url'>>(
  '../../../docs/art-review/es4-hero-rig/**/manifest.json',
  { eager: true, import: 'default' },
)
const atlasUrls = import.meta.glob<string>(
  '../../../docs/art-review/es4-hero-rig/**/hero-rig-atlas.webp',
  { eager: true, import: 'default', query: '?url' },
)

export function createHeroSkeletonReview() {
  const clips: HeroRigClip[] = []
  for (const [path, manifest] of Object.entries(manifests)) {
    const url = atlasUrls[path.replace(/manifest\.json$/, 'hero-rig-atlas.webp')]
    if (url) clips.push({ ...manifest, url })
  }
  return createHeroSkeleton(clips, true, undefined, { originalShadowbladeSideRun: true })
}
