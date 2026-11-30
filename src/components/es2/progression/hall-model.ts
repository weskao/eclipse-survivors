import { t } from '../../../i18n'
import { getResearchStates, getEquipmentStates, getBonusStates } from '../../../game/content/meta/progression'
import type { MetaState } from '../../../game/content/meta/state'
import type { Profile } from '../../../meta/types'
import type { AbilityId } from '../../../game/types'
import { BALANCE, researchCost } from '../../../game/config'

export type HallNumericValue = {value:number;precision:number;format:(value:number)=>string}

export interface HallNode {
  id: string
  kind: 'research' | 'equipment' | 'bonus' | 'legacy'
  title: string
  description: string
  art: string
  rank: number
  maxRank: number
  cost: number | null
  locked: boolean
  canBuy: boolean
  requires: readonly { id: string; rank: number; title: string }[]
  requirements: readonly string[]
  talentType?: 'rank' | 'keystone' | 'signature' | 'resonance'
  attunementStatus?: string
  current?: string
  currentTally?: readonly HallNumericValue[]
  next?: string
  increment?: string
}

export type HallNodeState = 'maxed' | 'locked' | 'available' | 'poor'
export const hallNodeState = (node: HallNode): HallNodeState =>
  node.maxRank > 0 && node.rank >= node.maxRank ? 'maxed' : node.locked ? 'locked' : node.canBuy ? 'available' : 'poor'

const icons: Record<string, AbilityId> = {
  power: 'damage', vitality: 'maxhp', insight: 'orb', scavenging: 'magnet', 'ember-study': 'blaze',
  'knight-aegis': 'shield', 'ranger-quiver': 'multi', 'wizard-focus': 'bolt',
  'ember-spark': 'orb', 'wanderer-kit': 'magnet', 'guardian-vow': 'maxhp',
}
// Same authored stills as the original skill cards, now with Vite content hashes.
const legacyStills = import.meta.glob<string>('/assets/skill-icons/*@3x.webp', {
  eager: true, query: '?url', import: 'default',
})
const art = (id: string) => legacyStills['/assets/skill-icons/' + icons[id] + '@3x.webp'] ?? ''
const effectPart = (rank:number,perRank:number,flat:boolean):HallNumericValue=>({
  value:Number((rank*perRank*(flat?1:100)).toFixed(2)),precision:2,
  format:value=>'+'+value+(flat?'':'%'),
})
const effect=(rank:number,perRank:number,flat:boolean)=>{
  const part=effectPart(rank,perRank,flat)
  return part.format(part.value)
}

export function researchHallNodes(state: MetaState): HallNode[] {
  const research = getResearchStates(state)
  return research.map(node => {
    const flat = node.benefit === 'hpFlat'
    const requires = (node.requires ?? []).map(req => ({ ...req, title: research.find(entry => entry.id === req.id)?.title ?? req.id }))
    return {
      id: node.id, kind: 'research', talentType: 'rank', title: node.title, art: art(node.id),
      description: t(node.description, { value: Number((node.benefitPerRank * (flat ? 1 : 100)).toFixed(2)) }),
      rank: node.rank, maxRank: node.maxRank, cost: node.nextCost, locked: node.locked, canBuy: node.canBuy,
      requires, requirements: requires.map(req => t(req.title) + ' · Lv. ' + req.rank),
      increment: effect(1, node.benefitPerRank, flat),
      current: effect(node.rank, node.benefitPerRank, flat),
      currentTally:[effectPart(node.rank,node.benefitPerRank,flat)],
      next: node.nextCost === null ? undefined : effect(node.rank + 1, node.benefitPerRank, flat),
    }
  })
}

export function unlockHallNodes(state: MetaState, hero: string): HallNode[] {
  const research = getResearchStates(state)
  return [
    ...getEquipmentStates(state, hero).map(node => ({
      id: node.id, kind: 'equipment' as const, title: node.title, description: t(node.description), art: art(node.id),
      rank: Number(node.unlocked), maxRank: 1, cost: node.unlocked ? null : node.cost, locked: node.locked,
      canBuy: node.canBuy, requires: [], requirements: node.masteryLevel ? [t('英雄專精') + ' · Lv. ' + node.masteryLevel] : [],
    })),
    ...getBonusStates(state).map(node => ({
      id: node.id, kind: 'bonus' as const, title: node.title,
      description: t(node.description, { value: Number(((node.bonus ?? 0) * 100).toFixed(2)) }), art: art(node.id),
      rank: Number(node.unlocked), maxRank: 1, cost: node.unlocked ? null : node.cost, locked: node.locked,
      canBuy: node.canBuy, requires: [], requirements: node.research ? [t(research.find(req => req.id === node.research)?.title ?? node.research) + ' · Lv. 1'] : [],
    })),
  ]
}

export function legacyHallNodes(profile: Profile): HallNode[] {
  return ([
    { id: 'power', title: '破曉之刃', description: '每級 +{value}% 起始攻擊', flat: false },
    { id: 'vitality', title: '不滅之心', description: '每級 +{value} 起始生命', flat: true },
  ] as const).map(node => {
    const rank = profile.upgrades[node.id]
    const { maxRank, benefitPerRank } = BALANCE.meta.research[node.id]
    const cost = rank >= maxRank ? null : researchCost(node.id, rank)
    return { id: node.id, kind: 'legacy', title: node.title, description: t(node.description, { value: Number((benefitPerRank * (node.flat ? 1 : 100)).toFixed(2)) }), art: art(node.id),
      rank, maxRank, cost, locked: false, canBuy: cost !== null && profile.embers >= cost, requires: [], requirements: [],
      increment: effect(1, benefitPerRank, node.flat),
      current: effect(rank, benefitPerRank, node.flat), currentTally:[effectPart(rank,benefitPerRank,node.flat)], next: cost === null ? undefined : effect(rank + 1, benefitPerRank, node.flat) }
  })
}

export function hallRows(nodes: readonly HallNode[]): HallNode[][] {
  const depths = new Map<string, number>()
  const depth = (node: HallNode, visited = new Set<string>()): number => {
    const cached = depths.get(node.id)
    if (cached !== undefined) return cached
    if (visited.has(node.id)) return 0
    const seen = new Set(visited).add(node.id)
    const parents = node.requires.map(req => nodes.find(parent => parent.id === req.id)).filter((parent): parent is HallNode => !!parent)
    const value = parents.length ? 1 + Math.max(...parents.map(parent => depth(parent, seen))) : 0
    depths.set(node.id, value)
    return value
  }
  const rows: HallNode[][] = []
  for (const node of nodes) (rows[depth(node)] ??= []).push(node)
  return rows.filter(Boolean)
}

export function hallEdges(previous: readonly HallNode[], row: readonly HallNode[]) {
  return row.flatMap((node, to) => node.requires.flatMap(req => {
    const from = previous.findIndex(parent => parent.id === req.id)
    const parent = previous[from]
    return parent ? [{ id: req.id + ':' + node.id, from: (from + .5) / previous.length * 100,
      to: (to + .5) / row.length * 100, active: parent.rank >= req.rank }] : []
  }))
}
