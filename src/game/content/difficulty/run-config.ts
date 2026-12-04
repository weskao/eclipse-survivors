import { BALANCE } from '../../config'
import { getMode, isObjectiveModeId, MODES } from '../../../meta/modes'
import type { RunModeId, RunStats } from '../../../meta/types'
import type { GameState } from '../../types'
import type { BossId } from '../bosses/definitions'

export type DifficultyId = 'd0' | 'd1' | 'd2'
export const difficultyIds = ['d0', 'd1', 'd2'] as const
export function isDifficultyId(value: unknown): value is DifficultyId {
  return value === 'd0' || value === 'd1' || value === 'd2'
}
const adventurerModes: readonly RunModeId[] = ['quick', 'standard', 'endless', 'relic-hunt']

/** Stage 02 candidate only. Consumed by isolated screening, not production selection or wallet. */
export function resolveRunConfig(mode: RunModeId, requested: DifficultyId, enabled: boolean, unlocked: readonly DifficultyId[]) {
  if (!Object.hasOwn(MODES, mode)) throw new RangeError('Unknown expedition mode')
  const difficulty = enabled ? requested : 'd1'
  if (!difficultyIds.includes(difficulty)) throw new RangeError('Unknown difficulty')
  if (enabled && !unlocked.includes(difficulty)) throw new RangeError('Difficulty locked')
  if (difficulty === 'd0' && !adventurerModes.includes(mode)) throw new RangeError('Difficulty incompatible with mode')
  const base = getMode(mode).modifiers
  const tier = BALANCE.difficulties.tiers[difficulty]
  const caps = BALANCE.difficulties.caps
  const modifiers = difficulty === 'd1' ? { ...base, enemySpeed: 1 } : {
    enemyHp: Math.min(caps.enemyHp, base.enemyHp + tier.enemyHp - 1),
    enemyDamage: Math.min(caps.enemyDamage, base.enemyDamage + tier.enemyDamage - 1),
    spawnFrequency: Math.min(caps.spawnFrequency, base.spawnFrequency + tier.spawnFrequency - 1),
    enemySpeed: Math.min(caps.enemySpeed, tier.enemySpeed),
  }
  // Historically unscaled faction actors retain their D1 baseline; apply tier increments only.
  const unscaledModifiers = Object.freeze({ enemyHp: tier.enemyHp, enemyDamage: tier.enemyDamage, enemySpeed: tier.enemySpeed, spawnFrequency: tier.spawnFrequency })
  return Object.freeze({ mode, difficulty, modifiers: Object.freeze(modifiers), unscaledModifiers, eligibleRewardBonus: tier.eligibleRewardBonus })
}

export type RunDifficultyConfig = ReturnType<typeof resolveRunConfig> | ReturnType<typeof resolveMasteryRunConfig>
export type RunModifiers = Readonly<{ enemyHp: number; enemyDamage: number; spawnFrequency: number; enemySpeed?: number }>

/** No allocations in consumers; use the original static mode config when absent. */
export function runModifiers(state: Pick<GameState, 'runMode' | 'difficulty' | 'endgameModifiers'>): RunModifiers {
  return state.endgameModifiers ?? state.difficulty?.modifiers ?? getMode(state.runMode).modifiers
}

export type MasteryDifficultyId = keyof typeof BALANCE.difficulties.masteryCandidates
type StatOathId = keyof typeof BALANCE.difficulties.statOathCandidates

/** Isolated mastery candidate only; no UI unlock, mythic activation or wallet settlement. */
export function resolveMasteryRunConfig(mode: RunModeId, difficulty: MasteryDifficultyId, unlocked: readonly MasteryDifficultyId[], requested: readonly string[] = []) {
  const config=BALANCE.difficulties
  if (!Object.hasOwn(MODES,mode) || mode==='quick' || !Object.hasOwn(config.masteryCandidates,difficulty) || !unlocked.includes(difficulty)) throw new RangeError('Mastery difficulty unavailable')
  if (new Set(requested).size!==requested.length) throw new RangeError('Duplicate oath')
  const tier=config.masteryCandidates[difficulty],caps=config.caps,base=getMode(mode).modifiers
  const raw={enemyHp:tier.enemyHp,enemyDamage:tier.enemyDamage,enemySpeed:tier.enemySpeed,spawnFrequency:tier.spawnFrequency}
  const modifiers={enemyHp:Math.min(caps.enemyHp,base.enemyHp+raw.enemyHp-1),enemyDamage:Math.min(caps.enemyDamage,base.enemyDamage+raw.enemyDamage-1),enemySpeed:Math.min(caps.enemySpeed,raw.enemySpeed),spawnFrequency:Math.min(caps.spawnFrequency,base.spawnFrequency+raw.spawnFrequency-1)}
  let points=0
  let healingMultiplier=1
  let ordinaryRerollReduction=0
  let bloodMoonHorde=false
  let chaosGate=false
  let eternalHunter=false
  for(const id of requested) {
    if(id==='awakened-kings'||id==='final-trial') {
      if(mode!=='standard'||(id==='final-trial'&&!requested.includes('awakened-kings')))throw new RangeError('Boss oath incompatible')
      points+=config.bossOathCandidate.points[id]
      continue
    }
    if (id==='soul-sanctum' || id==='eclipse-corruption') {
      if (mode!=='standard' || requested.includes(id==='soul-sanctum'?'eclipse-corruption':'soul-sanctum')) throw new RangeError('Environmental oath incompatible')
      points+=config.environmentOathCandidates[id].points
      continue
    }
    if (id==='eternal-hunter') {
      if (mode!=='standard' && mode!=='endless' && mode!=='challenge') throw new RangeError('Oath incompatible with mode')
      eternalHunter=true
      points+=config.eternalHunterOathCandidate.points
      continue
    }
    if (id==='chaos-gate') {
      if (mode!=='standard' && mode!=='endless' && mode!=='challenge') throw new RangeError('Oath incompatible with mode')
      chaosGate=true
      points+=config.chaosGateOathCandidate.points
      continue
    }
    if (id==='blood-moon-horde') {
      if (mode==='chaos-arena' || mode==='boss-rush') throw new RangeError('Oath incompatible with mode')
      bloodMoonHorde=true
      points+=config.bloodMoonOathCandidate.points
      continue
    }
    if (id==='broken-pact') {
      ordinaryRerollReduction=config.rerollOathCandidate.reduction
      points+=config.rerollOathCandidate.points
      continue
    }
    if (id==='barren-land') {
      healingMultiplier=config.healingOathCandidate.multiplier
      points+=config.healingOathCandidate.points
      continue
    }
    if (!Object.hasOwn(config.statOathCandidates,id)) throw new RangeError('Unimplemented oath')
    const oath=config.statOathCandidates[id as StatOathId]
    const stat=oath.stat as 'enemyDamage'|'enemyHp'|'enemySpeed'
    const effective=Math.min(caps[stat],modifiers[stat]+oath.delta)-modifiers[stat]
    if (effective<=1e-9) throw new RangeError('Oath has no effective modifier')
    modifiers[stat]+=effective
    raw[stat]=Math.min(caps[stat],raw[stat]+oath.delta)
    points+=oath.points
  }
  if(points>config.oathPointCap)throw new RangeError('Oath budget exceeded')
  return Object.freeze({mode,difficulty,modifiers:Object.freeze(modifiers),unscaledModifiers:Object.freeze(raw),healingMultiplier,ordinaryRerollReduction,bloodMoonHorde,chaosGate,eternalHunter,oaths:Object.freeze([...requested]),eligibleRewardBonus:Math.min(config.masteryRewardCap,tier.eligibleRewardBonus+points*config.oathRewardPerPoint)})
}

/** Isolated Standard encounter host: no unsupported boss/tier fallback. */
export function resolveMasteryScreening(difficulty: MasteryDifficultyId, bossId: BossId, oaths: readonly string[] = []) {
  if (!Object.hasOwn(BALANCE.bosses.masteryHealthCandidate, bossId) || (difficulty === 'd3' && bossId !== 'abyss-monarch' && bossId !== 'frost-sovereign')) return null
  try {
    return Object.freeze({ bossId, run: resolveMasteryRunConfig('standard', difficulty, [difficulty], oaths) })
  } catch (error) { if (error instanceof RangeError) return null; throw error }
}

/** Candidate playtest only: all authored tiers may be inspected, never a production entitlement. */
export function resolveDifficultyPreview(mode: RunModeId, difficulty: DifficultyId): ReturnType<typeof resolveRunConfig> | null {
  try { return resolveRunConfig(mode, difficulty, true, difficultyIds) }
  catch (error) { if (error instanceof RangeError) return null; throw error }
}


/** Resolve the local normal-run difficulty grant inside the original atomic receipt. */
export function resolveDifficultySettlement(state: { difficultyVeteranUnlocked?: true; cloudWallet?: unknown },
  stats: RunStats, modeId: string, difficulty: DifficultyId, base: number) {
  if (state.cloudWallet || modeId !== (isObjectiveModeId(stats.mode) ? 'modes:' + stats.mode : stats.mode)) return null
  if (!Number.isSafeInteger(base) || base < 0) return null
  try {
    const config = resolveRunConfig(stats.mode, difficulty, true, state.difficultyVeteranUnlocked ? difficultyIds : ['d0', 'd1'])
    return {
      unlockVeteran: !state.difficultyVeteranUnlocked && config.difficulty === 'd1' && stats.mode === 'standard'
        && stats.victory && stats.bossDefeated && Number.isFinite(stats.seconds) && stats.seconds >= (getMode('standard').duration ?? Infinity),
      bonus: Math.floor(base * config.eligibleRewardBonus),
    }
  } catch (error) { if (error instanceof RangeError) return null; throw error }
}
