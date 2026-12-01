import { BALANCE } from '../../config'
import { BOSS_DEFINITIONS, type BossId } from '../bosses/definitions'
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

/** Isolated daily candidate; date and ruleset identify the same legal virtual build for everyone. */
export function createDailyApexChallenge(utcDate: string, buildVersion: string) {
  if (typeof buildVersion!=='string' || !buildVersion || buildVersion!==buildVersion.trim()) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(utcDate)) return null
  const date = new Date(utcDate + 'T00:00:00Z')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==utcDate) return null
  const ruleset = 'apex-daily-v1'
  let seed = 2166136261
  for (const c of ruleset + ':' + utcDate) seed = Math.imul(seed ^ c.charCodeAt(0),16777619) >>> 0
  const heroes = HALL_GROUPS.filter(g=>g.kind==='hero')
  const hero = heroes[seed % heroes.length]?.id
  if (!hero) return null
  const preset = BALANCE.modes.apex.dailyPreset
  const snapshot = createApexSnapshot(hero,preset.budget,{ranks:preset.ranks,universal:[],signature:null,resonance:null})
  if (!snapshot) return null
  const ranks = Object.entries(preset.ranks).sort(([a],[b])=>a<b?-1:a>b?1:0)
  const recordKey = JSON.stringify([ruleset,utcDate,hero,buildVersion,seed,preset.budget,ranks])
  return Object.freeze({utcDate,ruleset,buildVersion,seed,snapshot,recordKey})
}

/** AT02 isolated candidate. The host selects the published seed; no loadout input or account mutation. */
export function createHeroApexChallenge(hero: string, seed: number, buildVersion: string) {
  if (typeof buildVersion!=='string' || !buildVersion || buildVersion!==buildVersion.trim()) return null
  if (!Number.isSafeInteger(seed) || seed<0 || seed>0xffffffff) return null
  const preset = BALANCE.modes.apex.heroPreset
  if (!Object.hasOwn(preset.roots,hero)) return null
  const root = preset.roots[hero as keyof typeof preset.roots]
  const ranks = {...preset.ranks,[root]:preset.rootRank}
  const snapshot = createApexSnapshot(hero,preset.budget,{ranks,universal:[],signature:null,resonance:null})
  if (!snapshot) return null
  const ruleset = 'apex-hero-v1'
  const recordKey = JSON.stringify([ruleset,hero,buildVersion,seed,preset.budget,Object.entries(ranks).sort(([a],[b])=>a<b?-1:a>b?1:0)])
  return Object.freeze({ruleset,buildVersion,seed,snapshot,recordKey})
}

/** AT03 fixed virtual build and named dedicated duel identity. */
export function createMythicApexChallenge(bossId: string, hero: string, seed: number, buildVersion: string) {
  if (typeof bossId!=='string' || !Object.hasOwn(BOSS_DEFINITIONS,bossId)) return null
  const fixed = createHeroApexChallenge(hero,seed,buildVersion)
  if (!fixed) return null
  const ruleset = 'apex-mythic-v1'
  const recordKey = JSON.stringify([ruleset,bossId,fixed.recordKey])
  return Object.freeze({...fixed,bossId:bossId as BossId,ruleset,recordKey})
}

/** AT01 candidate: validated virtual build and a canonical local record identity. */
export function createFairApexChallenge(hero: string, budget: number, seed: number, buildVersion: string, loadout: ApexLoadout) {
  if (typeof buildVersion!=='string' || !buildVersion || buildVersion!==buildVersion.trim()) return null
  if (!Number.isSafeInteger(seed) || seed<0 || seed>0xffffffff) return null
  const snapshot = createApexSnapshot(hero,budget,loadout)
  if (!snapshot) return null
  const ruleset = 'apex-fair-v1'
  const ranks = Object.entries(loadout.ranks).filter(([,rank])=>rank>0).sort(([a],[b])=>a<b?-1:a>b?1:0)
  const recordKey = JSON.stringify([ruleset,hero,buildVersion,seed,budget,ranks,[...loadout.universal].sort(),loadout.signature,loadout.resonance])
  return Object.freeze({ruleset,buildVersion,seed,snapshot,recordKey})
}


export type ApexHostRequest =
  | { kind?: 'fair'; hero: string; budget: number; seed: number; buildVersion: string; loadout: ApexLoadout }
  | { kind: 'hero'; hero: string; seed: number; buildVersion: string }
  | { kind: 'daily'; utcDate: string; buildVersion: string }
  | { kind: 'mythic'; bossId: string; hero: string; seed: number; buildVersion: string }

export function createApexHostChallenge(request: ApexHostRequest) {
  switch (request.kind) {
    case 'daily': return createDailyApexChallenge(request.utcDate, request.buildVersion)
    case 'hero': return createHeroApexChallenge(request.hero, request.seed, request.buildVersion)
    case 'mythic': return createMythicApexChallenge(request.bossId, request.hero, request.seed, request.buildVersion)
    case 'fair': case undefined: return createFairApexChallenge(request.hero, request.budget, request.seed, request.buildVersion, request.loadout)
    default: return null
  }
}
