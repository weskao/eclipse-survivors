import { ABYSS_CLOTH_PARTS, SERAPH_HALO_PARTS, SERAPH_SEGMENTED_WINGS, TITAN_SEGMENTED_LEGS, hasRigParts, type BossRigId, type BossRigCandidateId, type BossRigPart, type SeraphBossRigCandidateId } from './boss-rig'

// On-demand DEV module. The production P2 loader neither knows these recipes nor
// imports their paths. The phase-specific studies are not production-approved.
const base = '../../../assets/es2/production/bosses/candidates/rigs'
const manifests = import.meta.glob<unknown>(
  [
    '../../../assets/es2/production/bosses/candidates/rigs/batch-{49,54,55,57,70,73}/eclipse-seraph/phase-{1,3}/manifest.json',
    '../../../assets/es2/production/bosses/candidates/rigs/batch-{45,48,58,64,65,66,75,78}/abyss-monarch/phase-{1,3}/manifest.json',
    '../../../assets/es2/production/bosses/candidates/rigs/batch-{71,72}/{abyss-monarch,eclipse-seraph,frost-sovereign}/phase-2/manifest.json',
    '../../../assets/es2/production/bosses/candidates/rigs/batch-79/abyss-monarch/phase-2/manifest.json',
    '../../../assets/es2/production/bosses/candidates/rigs/batch-{46,50,51,52,53,59,74}/infernal-titan/phase-{1,3}/manifest.json',
    '../../../assets/es2/production/bosses/candidates/rigs/batch-{45,48,54,55,56,60,62,68,69,76,77}/frost-sovereign/phase-{1,3}/manifest.json',
  ],
  { import: 'default' },
)
const images = import.meta.glob<string>(
  [
    '../../../assets/es2/production/bosses/candidates/rigs/batch-{49,54,55,57,70,73}/eclipse-seraph/phase-{1,3}/*.webp',
    '../../../assets/es2/production/bosses/candidates/rigs/batch-{45,48,58,64,65,66,75,78}/abyss-monarch/phase-{1,3}/*.webp',
    '../../../assets/es2/production/bosses/candidates/rigs/batch-{71,72}/{abyss-monarch,eclipse-seraph,frost-sovereign}/phase-2/*.webp',
    '../../../assets/es2/production/bosses/candidates/rigs/batch-79/abyss-monarch/phase-2/*.webp',
    '../../../assets/es2/production/bosses/candidates/rigs/batch-{46,50,51,52,53,59,74}/infernal-titan/phase-{1,3}/*.webp',
    '../../../assets/es2/production/bosses/candidates/rigs/batch-{45,48,54,55,56,60,62,68,69,76,77}/frost-sovereign/phase-{1,3}/*.webp',
  ],
  { query: '?url', import: 'default' },
)
const armParts = ['upper-left', 'fore-left', 'upper-right', 'fore-right'] as const
export const SERAPH_CANDIDATE_PARTS = ['torso', 'robe-back', ...SERAPH_HALO_PARTS, ...SERAPH_SEGMENTED_WINGS, ...armParts] as const
export const ABYSS_CANDIDATE_PARTS = ['head', 'halo', 'torso', ...ABYSS_CLOTH_PARTS, ...armParts] as const
export const ABYSS_CANDIDATE_P3_ORNAMENTS = ['crescent-left', 'crescent-right', 'orb'] as const
export const TITAN_CANDIDATE_PARTS = ['head', 'torso', 'waist', ...armParts, ...TITAN_SEGMENTED_LEGS] as const
export const FROST_CANDIDATE_PARTS = [
  'head', 'torso', 'cloak-back', 'robe-front', 'robe-left', 'robe-right',
  'shin-foot-left', 'shin-foot-right', ...armParts,
] as const
export const FROST_CANDIDATE_P3_ORNAMENTS = ['halo', ...SERAPH_SEGMENTED_WINGS] as const
type FrostPart = typeof FROST_CANDIDATE_PARTS[number]
type FrostOrnament = typeof FROST_CANDIDATE_P3_ORNAMENTS[number]
type TitanPart = typeof TITAN_CANDIDATE_PARTS[number]
type SeraphPart = typeof SERAPH_CANDIDATE_PARTS[number]
type AbyssPart = typeof ABYSS_CANDIDATE_PARTS[number]
type AbyssOrnament = typeof ABYSS_CANDIDATE_P3_ORNAMENTS[number]
type CandidateImages = Partial<Record<BossRigPart, HTMLImageElement>>
interface CandidateRecipe<Part extends BossRigPart> {
  readonly status: 'QA_PENDING'
  readonly boss: 'eclipse-seraph' | 'abyss-monarch' | 'infernal-titan' | 'frost-sovereign'
  readonly phase: 1 | 2 | 3
  readonly batches: Readonly<Record<Part, number>>
}
export const SERAPH_CANDIDATE_RECIPES: Readonly<Record<SeraphBossRigCandidateId, CandidateRecipe<SeraphPart>>> = {
  'eclipse-seraph/phase-1': { status: 'QA_PENDING', boss: 'eclipse-seraph', phase: 1, batches: {
    torso: 49, 'robe-back': 73, 'head-no-halo': 57, halo: 57,
    'wing-root-left': 54, 'wing-root-right': 54, 'wing-outer-left': 54, 'wing-outer-right': 54,
    'upper-left': 70, 'fore-left': 70, 'upper-right': 70, 'fore-right': 70,
  } },
  'eclipse-seraph/phase-3': { status: 'QA_PENDING', boss: 'eclipse-seraph', phase: 3, batches: {
    torso: 49, 'robe-back': 73, 'head-no-halo': 54, halo: 54,
    'wing-root-left': 55, 'wing-root-right': 55, 'wing-outer-left': 55, 'wing-outer-right': 55,
    'upper-left': 70, 'fore-left': 70, 'upper-right': 70, 'fore-right': 70,
  } },
}

// Do not give phase one phase-two effects. Phase three requires its own paired
// crescents and orb; no available P2 ornament or mirrored half is substituted.
export const ABYSS_CANDIDATE_RECIPES: Readonly<{
  'abyss-monarch/phase-1': CandidateRecipe<AbyssPart>
  'abyss-monarch/phase-3': CandidateRecipe<AbyssPart | AbyssOrnament>
}> = {
  'abyss-monarch/phase-1': { status: 'QA_PENDING', boss: 'abyss-monarch', phase: 1, batches: {
    head: 45, halo: 45, torso: 48, 'cloak-back': 75, 'robe-left': 58, 'robe-right': 58,
    'upper-left': 65, 'fore-left': 65, 'upper-right': 65, 'fore-right': 65,
  } },
  'abyss-monarch/phase-3': { status: 'QA_PENDING', boss: 'abyss-monarch', phase: 3, batches: {
    head: 45, halo: 45, torso: 75, 'cloak-back': 75, 'robe-left': 58, 'robe-right': 58,
    'upper-left': 66, 'fore-left': 66, 'upper-right': 66, 'fore-right': 66,
    'crescent-left': 78, 'crescent-right': 78, orb: 64,
  } },
}
// Batch 46 torso owns the visible center core; never overlay its separate core
// study. Phase 3 uses its own rear halo, not the visually similar P2 one.
export const TITAN_CANDIDATE_RECIPES: Readonly<{
  'infernal-titan/phase-1': CandidateRecipe<TitanPart>
  'infernal-titan/phase-3': CandidateRecipe<TitanPart | 'halo'>
}> = {
  'infernal-titan/phase-1': { status: 'QA_PENDING', boss: 'infernal-titan', phase: 1, batches: {
    head: 46, torso: 46, waist: 74, 'upper-left': 53, 'fore-left': 53, 'upper-right': 53, 'fore-right': 53,
    'thigh-left': 50, 'thigh-right': 50, 'shin-foot-left': 50, 'shin-foot-right': 50,
  } },
  'infernal-titan/phase-3': { status: 'QA_PENDING', boss: 'infernal-titan', phase: 3, batches: {
    head: 46, torso: 46, waist: 74, 'upper-left': 52, 'fore-left': 52, 'upper-right': 52, 'fore-right': 52,
    'thigh-left': 51, 'thigh-right': 51, 'shin-foot-left': 51, 'shin-foot-right': 51, halo: 59,
  } },
}
// Human face and boot silhouettes are required in both phases. No faceless
// head, phase-two staff, or extra floating crystal substitutes.
export const FROST_CANDIDATE_RECIPES: Readonly<{
  'frost-sovereign/phase-1': CandidateRecipe<FrostPart | 'staff'>
  'frost-sovereign/phase-3': CandidateRecipe<FrostPart | FrostOrnament>
}> = {
  'frost-sovereign/phase-1': { status: 'QA_PENDING', boss: 'frost-sovereign', phase: 1, batches: {
    head: 77, torso: 48, 'cloak-back': 76, 'robe-front': 62, 'robe-left': 62, 'robe-right': 62,
    'shin-foot-left': 77, 'shin-foot-right': 77, 'upper-left': 68, 'fore-left': 68, 'upper-right': 68, 'fore-right': 68,
    staff: 56,
  } },
  'frost-sovereign/phase-3': { status: 'QA_PENDING', boss: 'frost-sovereign', phase: 3, batches: {
    head: 77, torso: 48, 'cloak-back': 76, 'robe-front': 60, 'robe-left': 60, 'robe-right': 60,
    'shin-foot-left': 77, 'shin-foot-right': 77, 'upper-left': 69, 'fore-left': 69, 'upper-right': 69, 'fore-right': 69,
    halo: 45, 'wing-root-left': 55, 'wing-root-right': 55, 'wing-outer-left': 54, 'wing-outer-right': 54,
  } },
}
const recipes = { ...SERAPH_CANDIDATE_RECIPES, ...ABYSS_CANDIDATE_RECIPES, ...TITAN_CANDIDATE_RECIPES, ...FROST_CANDIDATE_RECIPES }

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
  const recipe = recipes[id]
  if (!recipe || !Object.hasOwn(recipes, id)) return null
  return loadPinnedParts(id, recipe, inputs)
}

const artRecipes = {
  'abyss-monarch/phase-2': { status: 'QA_PENDING', boss: 'abyss-monarch', phase: 2,
    batches: { 'cloak-back': 71, torso: 72, 'robe-left': 79, 'robe-right': 79 },
    existing: ['robe-left', 'robe-right'] },
  'eclipse-seraph/phase-2': { status: 'QA_PENDING', boss: 'eclipse-seraph', phase: 2,
    batches: { 'robe-back': 71, torso: 72 }, existing: [...SERAPH_SEGMENTED_WINGS, ...SERAPH_HALO_PARTS] },
  'frost-sovereign/phase-2': { status: 'QA_PENDING', boss: 'frost-sovereign', phase: 2,
    batches: { 'cloak-back': 71, torso: 72, staff: 72 }, existing: ['fore-left', 'crystal'] },
} as const satisfies Partial<Record<BossRigId,
  Omit<CandidateRecipe<never>, 'batches'> & { batches: Partial<Record<BossRigPart, number>>; existing: readonly BossRigPart[] }>>

/** The entire material pair and its original linked attachments must be ready. */
export async function loadBossP2ArtQa(
  id: BossRigId,
  original: CandidateImages | null,
  inputs: LoaderInputs = { manifests, images, createImage: () => new Image() },
): Promise<CandidateImages | null> {
  if (!import.meta.env.DEV || (id !== 'abyss-monarch/phase-2' && id !== 'eclipse-seraph/phase-2' && id !== 'frost-sovereign/phase-2')) return null
  const recipe = artRecipes[id]
  if (!original || !hasRigParts(recipe.existing, part => !!original[part])) return null
  const replacements = await loadPinnedParts(id, recipe, inputs)
  return replacements ? { ...original, ...replacements } : null
}

async function loadPinnedParts(
  id: string, recipe: Omit<CandidateRecipe<never>, 'batches'> & { readonly batches: Partial<Record<BossRigPart, number>> },
  inputs: LoaderInputs,
): Promise<CandidateImages | null> {
  try {
    const source = (batch: number) => base + '/batch-' + batch + '/' + id + '/'
    const pinned = (Object.entries(recipe.batches) as [BossRigPart, number][]).map(([part, batch]) => {
      const path = source(batch)
      return { part, batch, file: part + '.webp', path }
    })
    if (pinned.some(({ path, file }) => !inputs.manifests[path + 'manifest.json'] || !inputs.images[path + file])) return null
    const loadedManifests = new Map(await Promise.all([...new Set(pinned.map(p => p.batch))].map(async batch => {
      const manifest = object(await inputs.manifests[source(batch) + 'manifest.json']!())
      if (!manifest || manifest.status !== recipe.status || manifest.rigId !== id || manifest.phase !== recipe.phase ||
          manifest.boss !== recipe.boss || manifest.batch !== batch || !Array.isArray(manifest.parts))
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
