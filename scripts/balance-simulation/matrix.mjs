// Offline screening inputs only; this does not execute a battle or grant talents.
const stages = ['fresh', 'legacy', 'early', 'mid', 'mature']
const policies = ['casual', 'experienced', 'expert']
const endlessHorizonSeconds = 900

export function buildMatrix(heroes, modes, seeds) {
  if (!seeds.length || new Set(seeds).size !== seeds.length || seeds.some(seed => !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)) {
    throw new RangeError('Expected unique uint32 seeds')
  }
  const heroIds = Object.keys({ ...heroes.classic, ...heroes.special }).sort()
  const modeEntries = Object.entries({ ...modes.classic, ...modes.objectives }).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
  return heroIds.flatMap(heroId => stages.flatMap(stage => modeEntries.flatMap(([mode, config]) => {
    const horizonSeconds = config.duration ?? config.timeLimitSeconds ?? endlessHorizonSeconds
    return policies.flatMap(policy => seeds.map(seed => ({ heroId, stage, mode, policy, seed, horizonSeconds })))
  })))
}
