import type { ChapterBossId } from './encounter'

/** Stable identities for the two new locations, not the old ModeChooser groups.
 * The rollout owner must provide the real preceding campaign receipt context.
 * Admission here does not enable the public selector, write unlocks, or treat
 * the developer sandbox's unrestricted cards as acquired progression. */
const chapters = {
  'shattered-heaven': { number:3, boss:'celestial-archon', mode:'standard' },
  'total-eclipse': { number:4, boss:'eclipse-devourer', mode:'standard' },
} as const satisfies Record<string,{number:3|4;boss:ChapterBossId;mode:'standard'}>
export type CampaignChapterId = keyof typeof chapters
export const isStableChapterId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z][a-z0-9-]{0,62}$/.test(value)
export function validCampaignUnlocked(ids: unknown): ids is string[] {
  return Array.isArray(ids) && ids.length <= 64 && ids.every(isStableChapterId) && new Set(ids).size === ids.length
    && (!ids.includes('total-eclipse') || ids.includes('shattered-heaven'))
}
const eligibleTiers: ReadonlySet<string> = new Set(['d1','d2','d3','d4','d5'])
export function isChapterStandardTier(difficulty: string): boolean {
  return eligibleTiers.has(difficulty)
}
export function describeChapter(id:string) {
  return Object.hasOwn(chapters,id) ? chapters[id as CampaignChapterId] : undefined
}
export type ChapterAdmission =
  | { readonly ok:true }
  | { readonly ok:false; readonly reason:'unknown-chapter'|'locked'|'incompatible-mode'|'incompatible-difficulty' }

export function canStartChapter(id:string, mode:string, difficulty:string, knownUnlocks:readonly string[]):ChapterAdmission {
  const details=describeChapter(id)
  if(!details) return {ok:false,reason:'unknown-chapter'}
  if(!knownUnlocks.includes(id)) return {ok:false,reason:'locked'}
  if(mode!==details.mode) return {ok:false,reason:'incompatible-mode'}
  // D0 remains available for replay, never as an unlock prerequisite.
  if(difficulty!=='d0' && !isChapterStandardTier(difficulty)) return {ok:false,reason:'incompatible-difficulty'}
  return {ok:true}
}
