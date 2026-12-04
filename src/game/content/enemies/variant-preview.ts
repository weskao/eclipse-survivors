import { hallFeature } from '../meta/hall-feature'

/** Explicit developer review, isolated from normal expeditions and all wallet runtimes. */
export function factionPreviewOptions(search: string) {
  if (!import.meta.env.DEV || import.meta.env.VITE_ES2_FIREBASE_EMULATOR === '1' ||
      new URLSearchParams(search).get('es5Variants') !== '1' || !hallFeature().playable) return
  return { screeningDifficulty: 'd2', screeningVariantShare: 1 } as const
}
