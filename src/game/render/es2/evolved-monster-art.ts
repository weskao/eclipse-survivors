import type { FactionVariant } from '../../content/enemies/runtime'
import distinctArtManifest from '../../../assets/es5/evolved-distinct/manifest.json'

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

const distinct = enabled
  ? import.meta.glob<string>('../../../assets/es5/evolved-distinct/*@3x.webp', { query: '?url', import: 'default' })
  : {}
type DistinctVersion = Readonly<Record<'body'|'action'|'portrait', {file: string}>>
const roster: Partial<Record<FactionVariant, DistinctVersion>> = enabled ? distinctArtManifest.assets : {}
function distinctAsset(id: FactionVariant, kind: keyof DistinctVersion) {
  const version = roster[id]
  return version && distinct[`../../../assets/es5/evolved-distinct/${version[kind].file}`]?.()
}
export function evolvedMonsterBody(id: FactionVariant): Promise<string> | undefined {
  return distinctAsset(id, 'body')
}

export function evolvedMonsterActions(id: FactionVariant): Promise<string> | undefined {
  return distinctAsset(id, 'action') ?? actions[`../../../assets/es5/evolved-actions/${id}-actions@3x.webp`]?.()
}

export function evolvedMonsterCue(id: FactionVariant): Promise<string> | undefined {
  return cues[`../../../assets/es5/evolved-cues/${id}-ability@3x.webp`]?.()
}

export function evolvedMonsterPortrait(id: FactionVariant): Promise<string> | undefined {
  return distinctAsset(id, 'portrait') ?? portraits[`../../../assets/es5/evolved-portraits/${id}-portrait@3x.webp`]?.()
}
