import { BALANCE } from '../config'
import { RESEARCH } from '../content/meta/catalog'
import { HALL_GROUPS, HALL_TALENTS, hallTalent } from '../content/meta/hall-talents'
import { emptyHall, equipHall, purchaseHallTalent, resolveHallRunSnapshot, type HallRunSnapshot } from '../content/meta/hall-state'
import { buyResearch, masteryLevelForXp } from '../content/meta/progression'
import { createMetaState, validateMetaState, type MetaState } from '../content/meta/state'
import type { HeroId } from '../types'

export type InvestmentStage = 'fresh' | 'legacy' | 'early' | 'mid' | 'mature'
export interface RunFixture {
  heroId: HeroId
  stage: InvestmentStage
  meta: MetaState
  hall: HallRunSnapshot
  investedEmbers: number
}

// Offline screening presets, not a second progression system or production balance.
const presets: Record<HeroId, { resonance: string; signature: string }> = {
  knight: { resonance: 'synergy-blade-and-bastion', signature: 'knight-bulwark' },
  ranger: { resonance: 'synergy-hunter-instinct', signature: 'ranger-piercing-moon' },
  wizard: { resonance: 'synergy-spellwind', signature: 'wizard-star-collapse' },
  shadowblade: { resonance: 'synergy-reaper', signature: 'shadowblade-assassin' },
  'spirit-summoner': { resonance: 'synergy-soulforge', signature: 'spirit-summoner-legion' },
  'crimson-paladin': { resonance: 'synergy-guardian-spirits', signature: 'crimson-paladin-blood-sanctuary' },
}
const heroGroups = HALL_GROUPS.filter(group => group.kind === 'hero').map(group => group.id)
const investmentRanks: Record<InvestmentStage, number> = { fresh: 0, legacy: 5, early: 1, mid: 3, mature: 5 }

export function makeFixture(heroId: HeroId, stage: InvestmentStage): RunFixture {
  if (!Object.hasOwn(presets, heroId) || !Object.hasOwn(investmentRanks, stage)) throw new RangeError('Unknown balance fixture')
  let meta = createMetaState()
  const funding = stage === 'fresh' ? 0 : 100_000
  meta.embers = funding
  for (const research of RESEARCH) {
    const target = Math.min(research.maxRank, investmentRanks[stage])
    for (let rank = 0; rank < target; rank++) {
      const result = buyResearch(meta, research.id)
      if (!result.ok) throw new Error('Fixture research rejected: ' + research.id)
      meta = result.state
    }
  }
  if (stage !== 'fresh' && stage !== 'legacy') {
    meta.version = 4
    meta.hall = emptyHall()
    const level = stage === 'mature' ? 6 : stage === 'mid' ? 3 : 1
    const xp = (level - 1) ** 2 * BALANCE.meta.runRewards.masteryLevelDivisor
    for (const id of stage === 'mature' ? heroGroups : [heroId]) {
      const key = ['knight', 'ranger', 'wizard'].includes(id) ? id : 'heroes:' + id
      meta.mastery[key] = { xp, level: masteryLevelForXp(xp) }
    }
    const preset = presets[heroId]
    const resonance = hallTalent(preset.resonance)
    if (!resonance) throw new Error('Missing fixture resonance')
    const universal = resonance.requires.map(req => req.id)
    const disciplines = universal.map(id => hallTalent(id)?.group)
    for (const node of HALL_TALENTS) {
      const selected = node.group === heroId || disciplines.includes(node.group)
      const target = stage === 'mature' ? node.maxRank
        : !selected ? 0
        : stage === 'early' ? (node.requires.every(req => !hallTalent(req.id)) && node.masteryGate <= level ? 1 : 0)
        : node.maxRank > 1 ? Math.min(3, node.maxRank) : node.id === universal[0] ? 1 : 0
      for (let rank = 0; rank < target; rank++) {
        const next = purchaseHallTalent(meta, node.id, heroGroups.includes(node.group) ? node.group : heroId, rank)
        if (!next) throw new Error('Fixture talent rejected: ' + node.id)
        meta = next
      }
    }
    const equipped = equipHall(meta, heroId, stage === 'mature' ? universal : stage === 'mid' ? universal.slice(0, 1) : [],
      stage === 'mature' ? preset.signature : null, stage === 'mature' ? preset.resonance : null)
    if (!equipped) throw new Error('Fixture attunement rejected: ' + heroId)
    meta = equipped
  }
  const investedEmbers = funding - meta.embers
  meta.embers = 0
  if (!validateMetaState(meta) || meta.cloudWallet) throw new Error('Invalid offline fixture')
  return { heroId, stage, meta, hall: resolveHallRunSnapshot(meta, heroId), investedEmbers }
}
