import { UP } from '../game/constants'
import { EVOLUTIONS } from '../game/evolutions'
import type { MobType } from '../game/types'
import { ES5_VARIANT_IDS, ES5_CHAPTER_BOSS_IDS, isChapterBoss, isEvolvedMonster, LEGACY_MONSTER_IDS, type MonsterId } from '../game/monster-catalog'
import { ENEMY_DEFINITIONS } from '../game/content/enemies/definitions'
import { BOSS_DEFINITIONS } from '../game/content/bosses/definitions'
import { ES5_VARIANT_NAMES, ES5_BOSS_NAMES } from '../game/content/enemies/es5-monster-names'
import type { Profile } from './types'

const legacy: ReadonlyArray<{ id: MobType; icon: string; label: string; description: string }> = [
  { id: 'slime', icon: '◉', label: '異界史萊姆', description: '接近並包圍旅人的潛伏魔物' },
  { id: 'bat', icon: '✦', label: '幽暮蝙蝠', description: '從暗處快速逼近的飛行魔物' },
  { id: 'goblin', icon: '⚔', label: '荒野哥布林', description: '行動狡詐的小型戰士' },
  { id: 'golem', icon: '⬡', label: '遠古巨像', description: '緩慢但危險的重裝造物' },
  { id: 'warlock', icon: '✶', label: '深淵術士', description: '施放魔法彈幕，與玩家保持距離的遠程魔物' },
  { id: 'boss', icon: '♛', label: '深淵魔王', description: '在遠征中現身的首領' },
]
export const MONSTER_ENTRIES: ReadonlyArray<{ id: MonsterId; icon: string; label: string; description: string }> = [
  ...LEGACY_MONSTER_IDS.map(id => {
    const entry = legacy.find(item => item.id === id)
    if (!entry) throw Error('Missing legacy monster archive metadata: ' + id)
    return entry
  }),
  ...Object.entries(ENEMY_DEFINITIONS).map(([id, def]) => ({ id: id as MonsterId, icon: '✦', label: def.title, description: def.title })),
  ...Object.values(BOSS_DEFINITIONS).map(def => ({ id: def.id, icon: '♛', label: def.title, description: '擁有多階段招式的遠征首領。' })),
  ...ES5_VARIANT_IDS.map(id => ({ id, icon: '✦', label: ES5_VARIANT_NAMES[id], description: '進化魔物' })),
  ...ES5_CHAPTER_BOSS_IDS.map(id => ({ id, icon: '♛', label: ES5_BOSS_NAMES[id], description: '擁有多階段招式的遠征首領。' })),
]
export function encyclopedia(profile: Profile) {
  return {
    monsters: MONSTER_ENTRIES.filter(e => import.meta.env.VITE_ES5_EDITION === '1' || import.meta.env.DEV || (!isEvolvedMonster(e.id) && !isChapterBoss(e.id))).map(e => ({ ...e, count: profile.discoveredMonsters[e.id] ?? 0 })),
    abilities: [...UP, ...EVOLUTIONS].map(e => ({ ...e, discovered: profile.discoveredAbilities.includes(e.id) })),
  }
}
