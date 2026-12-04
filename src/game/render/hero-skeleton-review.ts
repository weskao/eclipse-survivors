import type { HeroId } from '../types'
import { createHeroSkeleton, type HeroRigClip, type HeroSkeleton } from './hero-skeleton'
import { createShadowbladeSideStage } from './shadowblade-side-stage'
import { createShadowbladeRunStage } from './shadowblade-run-stage'
import { createDirectionalReviewRun, isOriginalReviewRun } from './hero-run-projection'
import shadowbladeRunUrl from '../../../docs/art-review/es4-hero-rig/shadowblade/run-stage/shadowblade-run-stage.webp?url'
import shadowbladeStride from '../../../docs/art-review/es4-hero-rig/shadowblade/run-stage/stride.json'
import shadowbladeSideUrl from '../../../docs/art-review/es4-hero-rig/shadowblade/side-stage/shadowblade-side-stage.webp?url'
import shadowbladeSideFrames from '../../../docs/art-review/es4-hero-rig/shadowblade/side-stage/frames.json'

const manifests = import.meta.glob<Omit<HeroRigClip, 'url'>>(
  '../../../docs/art-review/es4-hero-rig/**/manifest.json',
  { eager: true, import: 'default' },
)
const atlasUrls = import.meta.glob<string>(
  '../../../docs/art-review/es4-hero-rig/**/hero-rig-atlas.webp',
  { eager: true, import: 'default', query: '?url' },
)

export function createHeroSkeletonReview(): HeroSkeleton {
  const clips: HeroRigClip[] = []
  for (const [path, manifest] of Object.entries(manifests)) {
    const url = atlasUrls[path.replace(/manifest\.json$/, 'hero-rig-atlas.webp')]
    if (url) clips.push({ ...manifest, url })
  }
  const skeleton = createHeroSkeleton(clips, true, undefined, { originalShadowbladeSideRun: true, steadyAdjacentTurns: true, continuousRunPrep: true, reviewRangerVolley: true, directionalReviewRun: createDirectionalReviewRun })
  const sideStage = createShadowbladeSideStage(shadowbladeSideUrl, shadowbladeSideFrames)
  const runStage = createShadowbladeRunStage(shadowbladeRunUrl, shadowbladeStride)
  let usedStage = false
  let previousRunHero: HeroId | undefined
  let previousRunClock = -Infinity
  return {
    clear() {
      runStage.clear()
      sideStage.clear()
      skeleton.clear()
      usedStage = false
      previousRunHero = undefined
      previousRunClock = -Infinity
    },
    draw(ctx, hero, anim, clock) {
      const running = anim.pose === 'run' && !anim.reducedMotion && !anim.special && Number.isFinite(clock)
      const sameStride = running && hero === previousRunHero && clock >= previousRunClock && clock - previousRunClock < .12
      previousRunHero = running ? hero : undefined
      previousRunClock = running ? clock : -Infinity
      if ((isOriginalReviewRun(anim.direction) && runStage.draw(ctx, hero, anim, clock)) || sideStage.draw(ctx, hero, anim, clock)) {
        usedStage = true
        return true
      }
      usedStage = false
      return skeleton.draw(ctx, hero, anim, clock, sameStride)
    },
    launchSocket: () => usedStage ? undefined : skeleton.launchSocket(),
    specialSocket: () => usedStage ? undefined : skeleton.specialSocket(),
  }
}
