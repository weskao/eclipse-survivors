import type { FactionVariant } from '../../content/enemies/runtime'

// The dedicated ES5 edition and the isolated DEV preview share these assets.
// A normal production build never includes the variant pack.
const enabled = import.meta.env.VITE_ES5_EDITION === '1' ||
  (import.meta.env.DEV && import.meta.env.VITE_ES2_UNLOCKED === '1')
const cues = enabled
  ? import.meta.glob<string>('../../../assets/es5/evolved-cues/*-ability@3x.webp', { query: '?url', import: 'default' })
  : {}
const portraits = enabled
  ? import.meta.glob<string>('../../../assets/es5/evolved-portraits/*-portrait@3x.webp', { query: '?url', import: 'default' })
  : {}

const actions = enabled
  ? import.meta.glob<string>('../../../assets/es5/evolved-actions/*-actions@3x.webp', { query: '?url', import: 'default' })
  : {}

export function evolvedMonsterActions(id: FactionVariant): Promise<string> | undefined {
  return actions[`../../../assets/es5/evolved-actions/${id}-actions@3x.webp`]?.()
}

export function evolvedMonsterCue(id: FactionVariant): Promise<string> | undefined {
  return cues[`../../../assets/es5/evolved-cues/${id}-ability@3x.webp`]?.()
}

export function evolvedMonsterPortrait(id: FactionVariant): Promise<string> | undefined {
  return portraits[`../../../assets/es5/evolved-portraits/${id}-portrait@3x.webp`]?.()
}
