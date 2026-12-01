import type { HeroId } from '../game/types'
import type { HeroTrialId, HeroTrialTier, TrialStars } from '../game/content/objectives/hero-trials'

export function resolveTrialPanelId(variant: 'menu' | 'hud' | 'result', hero: HeroId, tier: HeroTrialTier, progressId?: HeroTrialId, resultId?: HeroTrialId): HeroTrialId {
  const selected: HeroTrialId = `hero-trial:${hero}:${tier}`
  if (variant === 'menu') return selected
  return variant === 'result' ? resultId ?? progressId ?? selected : progressId ?? selected
}

export function trialStarsEarned(record?: TrialStars): number {
  return record ? Number(record.clear) + Number(record.role) + Number(record.time) : 0
}
