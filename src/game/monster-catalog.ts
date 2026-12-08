import { BALANCE } from './config'
import type { MobType } from './types'
import { ENEMY_DEFINITIONS, type FactionKind } from './content/enemies/definitions'
import { BOSS_DEFINITIONS, type BossId } from './content/bosses/definitions'

import { FACTION_VARIANT_RULES, type FactionVariant } from './content/enemies/runtime'
import { chapterBossPresentation, type ChapterBossId } from './content/chapters/encounter'

export type MonsterId = MobType | FactionKind | BossId | FactionVariant | ChapterBossId
export type EnemyMonsterId = Exclude<MobType, 'boss'> | FactionKind | FactionVariant
export type Es5MonsterId = FactionVariant | ChapterBossId
export const ES5_VARIANT_IDS = Object.keys(FACTION_VARIANT_RULES) as FactionVariant[]
export const ES5_CHAPTER_BOSS_IDS = Object.keys(chapterBossPresentation) as ChapterBossId[]
export const ES5_MONSTER_IDS: readonly Es5MonsterId[] = [...ES5_VARIANT_IDS, ...ES5_CHAPTER_BOSS_IDS]
export function isEvolvedMonster(id: MonsterId): id is FactionVariant { return Object.hasOwn(FACTION_VARIANT_RULES, id) }
export function isChapterBoss(id: MonsterId): id is ChapterBossId { return Object.hasOwn(chapterBossPresentation, id) }
export type MonsterKills = Partial<Record<MonsterId, number>>
export const LEGACY_MONSTER_IDS = Object.keys(BALANCE.enemies.baseHp) as MobType[]
export const BASE_MONSTER_IDS: readonly (MobType | FactionKind | BossId)[] = [
  ...LEGACY_MONSTER_IDS, ...Object.keys(ENEMY_DEFINITIONS) as FactionKind[], ...Object.keys(BOSS_DEFINITIONS) as BossId[],
]
export const MONSTER_IDS: readonly MonsterId[] = [...BASE_MONSTER_IDS, ...ES5_MONSTER_IDS]
export function isFactionMonster(id: MonsterId): id is FactionKind { return Object.hasOwn(ENEMY_DEFINITIONS, id) }
export function isNamedBoss(id: MonsterId): id is BossId { return Object.hasOwn(BOSS_DEFINITIONS, id) }
export function isEnemyMonster(id: MonsterId): id is EnemyMonsterId { return id !== 'boss' && !isNamedBoss(id) && !isChapterBoss(id) }
export function validMonsterKills(value: unknown): value is MonsterKills {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.entries(value).every(([id, count]) => MONSTER_IDS.includes(id as MonsterId) &&
      typeof count === 'number' && Number.isSafeInteger(count) && count >= 0)
}
export function mergeMonsterKills(base: MonsterKills, additions: MonsterKills): MonsterKills {
  const result = { ...base }
  for (const id of MONSTER_IDS) {
    const count = additions[id] ?? 0
    if (count > 0) result[id] = Math.min(Number.MAX_SAFE_INTEGER, (result[id] ?? 0) + count)
  }
  return result
}
export function runMonsterKills(legacy: Partial<Record<MobType, number>>, factions: Partial<Record<FactionKind, number>>, bosses: Partial<Record<BossId | ChapterBossId, number>>, variants: Partial<Record<FactionVariant, number>> = {}): MonsterKills {
  const namedCount = Object.values(bosses).reduce((sum, count) => sum + (count ?? 0), 0)
  const base = { ...factions }
  for (const [id, count] of Object.entries(variants) as [FactionVariant, number][]) {
    const kind = FACTION_VARIANT_RULES[id].base
    base[kind] = Math.max(0, (base[kind] ?? 0) - count)
  }
  return { ...legacy, boss: Math.max(0, (legacy.boss ?? 0) - namedCount), ...base, ...bosses, ...variants }
}
