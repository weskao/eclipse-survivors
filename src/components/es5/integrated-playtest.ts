import type { AudioSystem } from '../../game/audio/types'
import { createEngine, type Engine } from '../../game/engine'
import { isEs5Edition } from '../../game/content/es5-edition'
import { openLocalCampaign, type CampaignRouteId } from '../../game/content/chapters/campaign-routes'
import type { BossId } from '../../game/content/bosses/definitions'
import type { MasteryDifficultyId } from '../../game/content/difficulty/run-config'

export type IntegratedMasterySelection = { difficulty: MasteryDifficultyId; bossId: BossId; oaths: readonly string[] }
export function openIntegratedMastery(selection: IntegratedMasterySelection, audio?: AudioSystem): Engine | null {
  if (!isIntegratedPlaytestEnabled()) return null
  return createEngine({ ...audioOptions(audio), masteryScreening: selection })
}

export const INTEGRATED_PLAYTESTS = [
  { id: 'expedition', label: '一般遠征', english: 'Expedition' },
  { id: 'evolved-enemies', label: '進化魔物試玩', english: 'Evolved Enemies' },
  { id: 'difficulty', label: '遠征難度', english: 'Expedition Difficulty' },
  { id: 'mastery-d3', label: '高難度首領試玩', english: 'Mastery Bosses' },
  { id: 'hero-trials', label: '英雄試煉', english: 'Hero Trials' },
  { id: 'build-lab', label: '配裝訓練場', english: 'Build Lab' },
  { id: 'endgame', label: '終局挑戰', english: 'Endgame Challenges' },
  { id: 'apex', label: '巔峰試煉', english: 'Apex Trials' },
  { id: 'chapter-iii', label: '第三章沙盒', english: 'Chapter III Sandbox' },
  { id: 'chapter-iv', label: '第四章沙盒', english: 'Chapter IV Sandbox' },
] as const

export type IntegratedPlaytestId = typeof INTEGRATED_PLAYTESTS[number]['id']

export function isIntegratedPlaytestEnabled(): boolean {
  return isEs5Edition() || (import.meta.env.DEV && import.meta.env.VITE_ES5_INTEGRATED === '1'
    && import.meta.env.VITE_ES2_UNLOCKED === '1' && import.meta.env.VITE_ES4_HALL === '1'
    && import.meta.env.VITE_ES2_FIREBASE_EMULATOR !== '1')
}

const audioOptions = (audio?: AudioSystem) => audio ? { audio, hostOwnsAudio: true } : {}

export function openIntegratedPlaytest(id: IntegratedPlaytestId, audio?: AudioSystem): Engine | null {
  if (!isIntegratedPlaytestEnabled()) return null
  // Apex requests need a selected rule/hall budget first, owned by its embedded panel.
  if (id === 'expedition') return createEngine(audioOptions(audio))
  if (id === 'evolved-enemies') return createEngine({ ...audioOptions(audio), screeningDifficulty: 'd2', screeningVariantShare: 1 })
  if (id === 'difficulty') return createEngine({ ...audioOptions(audio), difficultyScreening: 'progression' })
  if (id === 'mastery-d3') return createEngine({ masteryScreening: { difficulty: 'd3', bossId: 'frost-sovereign' } })
  if (id === 'hero-trials') return createEngine({ ...audioOptions(audio), heroTrials: true })
  if (id === 'build-lab') return createEngine({ ...audioOptions(audio), buildLab: true, diagnosticDamageSources: true })
  if (id === 'endgame') {
    const engine = createEngine({ ...audioOptions(audio), endgameScreening: true })
    engine.selectRunMode('endless-eclipse', false)
    return engine
  }
  if (id === 'chapter-iii') return createEngine({ ...audioOptions(audio), chapterScreening: true })
  if (id === 'chapter-iv') return createEngine({ ...audioOptions(audio), eclipseScreening: true })
  return null
}

export async function readIntegratedCampaign() {
  if (!isIntegratedPlaytestEnabled()) return null
  const result = await openLocalCampaign().run(store =>
    store.get().status === 'ready' ? store.campaign?.unlocked() ?? null : null)
  return result.ok ? result.value : null
}

export async function openIntegratedCampaign(id: CampaignRouteId, audio?: AudioSystem): Promise<Engine | null> {
  if (!(await readIntegratedCampaign())?.includes(id)) return null
  return createEngine({ ...audioOptions(audio), campaignChapter: id })
}
