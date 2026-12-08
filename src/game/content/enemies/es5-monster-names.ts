import type { FactionVariant } from './runtime'
import type { ChapterBossId } from '../chapters/encounter'

export const ES5_VARIANT_NAMES = {
  'molten-bomber': '熔岩爆破者',
  'void-walker': '虛空行者',
  'frost-weaver': '霜織者',
  ragebreaker: '狂怒破陣者',
  'astral-artillery': '星界砲手',
  spellguard: '咒盾衛士',
  'phantom-hunter': '幻影獵手',
  'abyss-priest': '深淵祭司',
  'night-sniper': '夜幕狙擊手',
  'corruption-apostle': '腐化使徒',
} as const satisfies Record<FactionVariant, string>

export const ES5_BOSS_NAMES = {
  'celestial-archon': '天界執政官',
  'eclipse-devourer': '蝕界吞噬者',
} as const satisfies Record<ChapterBossId, string>
