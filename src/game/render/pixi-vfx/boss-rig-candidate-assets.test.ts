import { afterEach, expect, it, vi } from 'vitest'
import type { BossSnapshot } from '../../content/bosses/controller'
import { loadBossRigCandidateImages, SERAPH_CANDIDATE_PARTS, SERAPH_CANDIDATE_RECIPES } from './boss-rig-candidate-assets'
import { selectBossRigForFrame, type BossRigCandidateId } from './boss-rig'

const base = '../../../assets/es2/production/bosses/candidates/rigs'
const candidateIds: readonly BossRigCandidateId[] = ['eclipse-seraph/phase-1', 'eclipse-seraph/phase-3']
const pathFor = (batch: number, id: BossRigCandidateId, leaf: string) => base + '/batch-' + batch + '/' + id + '/' + leaf

function sourceFixture(id: BossRigCandidateId) {
  const recipe = SERAPH_CANDIDATE_RECIPES[id]
  const images: Record<string, () => Promise<string>> = {}
  const manifests: Record<string, () => Promise<unknown>> = {}
  const data = new Map<number, { batch: number; status: string; phase: number; boss: string; rigId: string; parts: Array<{ id: string; file: string; sourcePixels: number[] }> }>()
  for (const key of SERAPH_CANDIDATE_PARTS) {
    const batch = recipe.batches[key]
    const file = key + '.webp'
    images[pathFor(batch, id, file)] = async () => file
    let manifest = data.get(batch)
    if (!manifest) {
      manifest = { batch, status: 'QA_PENDING', phase: recipe.phase, boss: 'eclipse-seraph', rigId: id, parts: [] }
      data.set(batch, manifest)
      manifests[pathFor(batch, id, 'manifest.json')] = async () => manifest
    }
    manifest.parts.push({ id: key, file, sourcePixels: [64, 128] })
  }
  const createImage = vi.fn(() => ({
    src: '', naturalWidth: 64, naturalHeight: 128, decode: async () => {},
  }) as HTMLImageElement)
  return { manifests, images, createImage, data }
}

afterEach(() => vi.unstubAllEnvs())

it.each(candidateIds)('decodes a complete, explicitly pinned phase recipe atomically: %s', async id => {
  const source = sourceFixture(id)
  const selected = await loadBossRigCandidateImages(id, source)
  expect(Object.keys(selected ?? {}).sort()).toEqual([...SERAPH_CANDIDATE_PARTS].sort())
  expect(source.createImage).toHaveBeenCalledTimes(SERAPH_CANDIDATE_PARTS.length)
  expect(SERAPH_CANDIDATE_RECIPES[id].batches['fore-right']).toBe(70)
  expect(SERAPH_CANDIDATE_RECIPES[id].batches['robe-back']).toBe(73)
  expect(selected?.['robe-back']?.src).toBe('robe-back.webp')
})

it.each(candidateIds)('does not silently substitute the old Batch 47 robe: %s', async id => {
  const source = sourceFixture(id)
  const file = 'robe-back.webp'
  const pinned = pathFor(73, id, file)
  source.images[pathFor(47, id, file)] = source.images[pinned]!
  source.manifests[pathFor(47, id, 'manifest.json')] = async () => ({ ...source.data.get(73), batch: 47 })
  delete source.images[pinned]
  expect(await loadBossRigCandidateImages(id, source)).toBeNull()
  expect(source.createImage).not.toHaveBeenCalled()
})

it('rejects missing files, wrong phase manifests, duplicate layers, corrupt files, and mismatched pixels', async () => {
  const id = candidateIds[0]!
  const absent = sourceFixture(id)
  delete absent.images[pathFor(70, id, 'fore-right.webp')]
  expect(await loadBossRigCandidateImages(id, absent)).toBeNull()
  expect(absent.createImage).not.toHaveBeenCalled()

  const wrong = sourceFixture(id)
  wrong.data.get(70)!.phase = 3
  expect(await loadBossRigCandidateImages(id, wrong)).toBeNull()
  expect(wrong.createImage).not.toHaveBeenCalled()

  const duplicate = sourceFixture(id)
  const arm = duplicate.data.get(70)!.parts[0]!
  duplicate.data.get(70)!.parts.push(arm)
  expect(await loadBossRigCandidateImages(id, duplicate)).toBeNull()
  expect(duplicate.createImage).not.toHaveBeenCalled()

  const corrupt = sourceFixture(id)
  corrupt.createImage.mockImplementationOnce(() => ({
    src: '', naturalWidth: 64, naturalHeight: 128,
    decode: async () => { throw new Error('bad WebP') },
  }) as unknown as HTMLImageElement)
  expect(await loadBossRigCandidateImages(id, corrupt)).toBeNull()

  const wrongSize = sourceFixture(id)
  wrongSize.createImage.mockImplementationOnce(() => ({
    naturalWidth: 63, naturalHeight: 128, decode: async () => {},
  }) as HTMLImageElement)
  expect(await loadBossRigCandidateImages(id, wrongSize)).toBeNull()
})

it('requires a matching explicit DEV preview; ordinary settings do not route to candidates', async () => {
  const snapshot: BossSnapshot = {
    id: 'eclipse-seraph', phase: 1, projectiles: [], telegraphs: [],
    bodyMotion: { pose: 'idle', phase: 1, progress: 0, x: 0, y: 0 },
  }
  const [p1, p3] = candidateIds
  expect(selectBossRigForFrame(true, false, snapshot)).toBeNull()
  expect(selectBossRigForFrame(false, false, snapshot, p1)).toBe(p1)
  expect(selectBossRigForFrame(false, true, snapshot, p1)).toBeNull()
  expect(selectBossRigForFrame(true, false, snapshot, p3)).toBeNull()
  expect(selectBossRigForFrame(true, false, { ...snapshot, id: 'abyss-monarch' }, p1)).toBeNull()
  for (const pose of ['transform', 'death'] as const) {
    expect(selectBossRigForFrame(true, false, { ...snapshot, bodyMotion: { ...snapshot.bodyMotion!, pose } }, p1)).toBeNull()
  }
  vi.stubEnv('DEV', false)
  expect(selectBossRigForFrame(true, false, snapshot, p1)).toBeNull()
  const source = sourceFixture(p1!)
  expect(await loadBossRigCandidateImages(p1!, source)).toBeNull()
  expect(source.createImage).not.toHaveBeenCalled()
})
