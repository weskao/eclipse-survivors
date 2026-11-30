import { BALANCE } from '../../config'
import { HALL_GROUPS, hallTalent } from '../meta/hall-talents'
import { RESEARCH } from '../meta/catalog'
import { createMetaState } from '../meta/state'
import { emptyHall, validHall, resolveHallRunSnapshot } from '../meta/hall-state'

export interface ApexLoadout {
  readonly ranks: Readonly<Record<string,number>>
  readonly universal: readonly string[]
  readonly signature: string | null
  readonly resonance: string | null
}

/** DEV candidate only: isolated virtual build, never an account or settlement receipt. */
export function createApexSnapshot(hero: string, budget: number, loadout: ApexLoadout) {
  if (!BALANCE.modes.apex.budgets.includes(budget) || !HALL_GROUPS.some(g=>g.kind==='hero'&&g.id===hero)) return null
  if (!loadout || !loadout.ranks || typeof loadout.ranks!=='object' || Array.isArray(loadout.ranks)
    || !Array.isArray(loadout.universal) || (loadout.signature!==null&&typeof loadout.signature!=='string')
    || (loadout.resonance!==null&&typeof loadout.resonance!=='string')) return null
  const virtual=createMetaState()
  virtual.version=4
  const hall=emptyHall()
  virtual.hall=hall
  virtual.mastery[hero]={xp:0,level:BALANCE.meta.runRewards.masteryMaxLevel}
  let spent=0
  for (const [id,rank] of Object.entries(loadout.ranks)) {
    const research=RESEARCH.find(node=>node.id===id)
    const node=hallTalent(id)
    const group=node&&HALL_GROUPS.find(g=>g.id===node.group)
    const cap=research?.maxRank??node?.maxRank
    if (cap===undefined || !Number.isSafeInteger(rank) || rank<0 || rank>cap || (group?.kind==='hero'&&group.id!==hero)) return null
    spent+=rank
    if (spent>budget) return null
    if (research) virtual.research[id]=rank
    else if (rank>0) hall.ownership[id]=rank
  }
  for (const node of RESEARCH) if ((virtual.research[node.id]??0)>0 && node.requires?.some(req=>(virtual.research[req.id]??0)<req.rank)) return null
  hall.attunement={universal:[...loadout.universal],hero:loadout.signature===null?{}:{[hero]:loadout.signature},resonance:loadout.resonance}
  if (!validHall(hall,virtual)) return null
  if (loadout.resonance!==null&&!hallTalent(loadout.resonance)?.requires.every(req=>hall.attunement.universal.includes(req.id))) return null
  return Object.freeze({hero,budget,spent,research:Object.freeze({...virtual.research}),hall:resolveHallRunSnapshot(virtual,hero)})
}
