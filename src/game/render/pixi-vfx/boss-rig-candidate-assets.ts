import { SERAPH_HALO_PARTS, SERAPH_SEGMENTED_WINGS, type BossRigCandidateId, type BossRigPart } from './boss-rig'

// On-demand DEV module. The production P2 loader neither knows these recipes nor
// imports their paths. The phase-specific studies are not production-approved.
const base = '../../../assets/es2/production/bosses/candidates/rigs'
const manifests = import.meta.glob<unknown>(
  '../../../assets/es2/production/bosses/candidates/rigs/batch-{47,49,54,55,57,70}/eclipse-seraph/phase-{1,3}/manifest.json',
  { import: 'default' },
)
const images = import.meta.glob<string>(
  '../../../assets/es2/production/bosses/candidates/rigs/batch-{47,49,54,55,57,70}/eclipse-seraph/phase-{1,3}/*.webp',
  { query: '?url', import: 'default' },
)
const armParts = ['upper-left', 'fore-left', 'upper-right', 'fore-right'] as const
export const SERAPH_CANDIDATE_PARTS = ['torso', 'robe-back', ...SERAPH_HALO_PARTS, ...SERAPH_SEGMENTED_WINGS, ...armParts] as const
type CandidatePart = typeof SERAPH_CANDIDATE_PARTS[number]
type CandidateImages = Partial<Record<BossRigPart, HTMLImageElement>>
interface CandidateRecipe {
  readonly status: 'QA_PENDING'
  readonly phase: 1 | 3
  readonly batches: Readonly<Record<CandidatePart, number>>
}
export const SERAPH_CANDIDATE_RECIPES: Readonly<Record<BossRigCandidateId, CandidateRecipe>> = {
  'eclipse-seraph/phase-1': { status: 'QA_PENDING', phase: 1, batches: {
    torso: 49, 'robe-back': 47, 'head-no-halo': 57, halo: 57,
    'wing-root-left': 54, 'wing-root-right': 54, 'wing-outer-left': 54, 'wing-outer-right': 54,
    'upper-left': 70, 'fore-left': 70, 'upper-right': 70, 'fore-right': 70,
  } },
  'eclipse-seraph/phase-3': { status: 'QA_PENDING', phase: 3, batches: {
    torso: 49, 'robe-back': 47, 'head-no-halo': 54, halo: 54,
    'wing-root-left': 55, 'wing-root-right': 55, 'wing-outer-left': 55, 'wing-outer-right': 55,
    'upper-left': 70, 'fore-left': 70, 'upper-right': 70, 'fore-right': 70,
  } },
}

interface LoaderInputs {
  manifests: Record<string, () => Promise<unknown>>
  images: Record<string, () => Promise<string>>
  createImage: () => HTMLImageElement
}
const object = (x: unknown): Record<string, unknown> | null => x !== null && typeof x === 'object'
  ? x as Record<string, unknown> : null

/** Any missing/mislabeled/malformed layer fails the entire review recipe closed. */
export async function loadBossRigCandidateImages(
  id: BossRigCandidateId,
  inputs: LoaderInputs = { manifests, images, createImage: () => new Image() },
): Promise<CandidateImages | null> {
  if (!import.meta.env.DEV) return null
  const recipe = SERAPH_CANDIDATE_RECIPES[id]
  if (!recipe || !Object.hasOwn(SERAPH_CANDIDATE_RECIPES, id)) return null
  try {
    const source = (batch: number) => base + '/batch-' + batch + '/' + id + '/'
    const pinned = SERAPH_CANDIDATE_PARTS.map(part => {
      const batch = recipe.batches[part]
      const path = source(batch)
      return { part, batch, file: part + '.webp', path }
    })
    if (pinned.some(({ path, file }) => !inputs.manifests[path + 'manifest.json'] || !inputs.images[path + file])) return null
    const loadedManifests = new Map(await Promise.all([...new Set(pinned.map(p => p.batch))].map(async batch => {
      const manifest = object(await inputs.manifests[source(batch) + 'manifest.json']!())
      if (!manifest || manifest.status !== recipe.status || manifest.rigId !== id || manifest.phase !== recipe.phase ||
          manifest.boss !== 'eclipse-seraph' || manifest.batch !== batch || !Array.isArray(manifest.parts))
        throw new Error('Invalid candidate manifest')
      return [batch, manifest.parts] as const
    })))
    const verified = pinned.map(pin => {
      const parts = loadedManifests.get(pin.batch)!.map(object).filter(part => part?.id === pin.part)
      const entry = parts.length === 1 ? parts[0] : null
      const size: unknown = entry?.sourcePixels
      if (entry?.file !== pin.file || !Array.isArray(size) || size.length !== 2 ||
          !size.every(value => Number.isInteger(value) && value > 0))
        throw new Error('Invalid candidate metadata')
      return { ...pin, size }
    })
    const layers = await Promise.all(verified.map(async ({ part, path, file, size }) => {
      const image = inputs.createImage()
      image.src = await inputs.images[path + file]!()
      await image.decode()
      if (image.naturalWidth !== size[0] || image.naturalHeight !== size[1]) throw new Error('Invalid candidate image dimensions')
      return [part, image] as const
    }))
    return Object.fromEntries(layers) as CandidateImages
  } catch {
    return null
  }
}
