import { BALANCE } from './config'
import { LOW_HP_PCT } from './constants'

export type LowHealthTier = 'normal' | 'warning' | 'critical' | 'emergency' | 'dead'

/** Shared visual/audio classification; the engine owns HP and game-over decisions. */
export function lowHealthTier(percent: number): LowHealthTier {
  if (!Number.isFinite(percent)) return 'normal'
  // Engine HP division can produce 12.000000000000002 at an exact 12% boundary.
  const hp = Math.round(percent * 100) / 100
  if (hp <= 0) return 'dead'
  if (hp <= BALANCE.world.lowHpEmergencyPct) return 'emergency'
  if (hp <= LOW_HP_PCT) return 'critical'
  if (hp <= BALANCE.world.lowHpWarningPct) return 'warning'
  return 'normal'
}

export function isLowHealthDanger(percent: number): boolean {
  const tier = lowHealthTier(percent)
  return tier === 'critical' || tier === 'emergency'
}
