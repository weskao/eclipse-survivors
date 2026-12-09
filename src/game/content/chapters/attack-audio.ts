import profiles from './attack-audio.json'
import type { ChapterBossAttack, ChapterBossId } from './encounter'

export const CHAPTER_ATTACK_AUDIO: Readonly<Record<ChapterBossAttack, {
  boss: ChapterBossId; offset: number; windup: number; pitch: number; material: string
}>> = profiles as Record<ChapterBossAttack, {
  boss: ChapterBossId; offset: number; windup: number; pitch: number; material: string
}>

export function isChapterBossAttack(id: string): id is ChapterBossAttack {
  return Object.hasOwn(CHAPTER_ATTACK_AUDIO, id)
}
