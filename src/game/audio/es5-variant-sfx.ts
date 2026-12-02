import type { SfxTone } from './sfx'

// Stable cue index shared across Stage 03 and Stage 05; no run RNG, asset fetch or second context.
const IDS = ["phantom-hunter","abyss-priest","night-sniper","corruption-apostle","spellguard","void-walker","molten-bomber","frost-weaver","ragebreaker","astral-artillery"] as const
const PALETTE = [[47,67,19,"triangle"],[43,62,12,"sine"],[70,82,7,"triangle"],[38,49,6,"sawtooth"],[50,74,12,"triangle"],[55,70,8,"sine"],[33,55,12,"sawtooth"],[76,88,7,"sine"],[36,53,12,"triangle"],[45,81,12,"sawtooth"]] as const
export function variantCueIndex(id: string | undefined): number {
  return id === undefined ? -1 : IDS.findIndex(value => value === id)
}
const warnings: readonly (readonly SfxTone[])[] = PALETTE.map(([low, high, interval, wave]) => [
  [low,0,.14,.027,wave], [high,.055,.19,.023,'sine'], [high+interval,.13,.12,.012,'triangle'],
])
const releases: readonly (readonly SfxTone[])[] = PALETTE.map(([low, high, interval, wave]) => [
  [low-12,0,.23,.053,'triangle'], [high,0,.13,.035,wave], [high-interval,.065,.24,.022,'sine'],
])
const deaths: readonly (readonly SfxTone[])[] = PALETTE.map(([low, high, interval, wave]) => [
  [high,0,.09,.036,wave], [low,.035,.16,.042,'triangle'], [low-interval,.12,.23,.024,'sine'],
])
export function variantTones(stage: 'warning' | 'release' | 'death', index: number): readonly SfxTone[] {
  return (stage === 'warning' ? warnings : stage === 'release' ? releases : deaths)[index] ?? []
}
