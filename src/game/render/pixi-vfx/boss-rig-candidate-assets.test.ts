import { afterEach, expect, it, vi } from 'vitest'
import type { BossSnapshot } from '../../content/bosses/controller'
import { ABYSS_CANDIDATE_PARTS, ABYSS_CANDIDATE_P3_ORNAMENTS, ABYSS_CANDIDATE_RECIPES, FROST_CANDIDATE_PARTS, FROST_CANDIDATE_P3_ORNAMENTS, FROST_CANDIDATE_RECIPES, loadBossP2ArtQa, loadBossRigCandidateImages, SERAPH_CANDIDATE_PARTS, SERAPH_CANDIDATE_RECIPES, TITAN_CANDIDATE_PARTS, TITAN_CANDIDATE_RECIPES } from './boss-rig-candidate-assets'
import { isAbyssBossRigCandidate, isFrostBossRigCandidate, isTitanBossRigCandidate, selectBossRigForFrame, type AbyssBossRigCandidateId, type BossRigCandidateId, type FrostBossRigCandidateId, type SeraphBossRigCandidateId, type TitanBossRigCandidateId } from './boss-rig'
import { FROST_CANDIDATE_LAYOUT, frostArtworkOffset, frostHeldStaffLocalRotation } from './boss-rig-frost-layout'

const base = '../../../assets/es2/production/bosses/candidates/rigs'
const candidateIds: readonly SeraphBossRigCandidateId[] = ['eclipse-seraph/phase-1', 'eclipse-seraph/phase-3']
const pathFor = (batch: number, id: BossRigCandidateId, leaf: string) => base + '/batch-' + batch + '/' + id + '/' + leaf

const abyssIds: readonly AbyssBossRigCandidateId[] = ['abyss-monarch/phase-1', 'abyss-monarch/phase-3']

const titanIds: readonly TitanBossRigCandidateId[] = ['infernal-titan/phase-1', 'infernal-titan/phase-3']
const frostIds: readonly FrostBossRigCandidateId[] = ['frost-sovereign/phase-1', 'frost-sovereign/phase-3']

function sourceFixture(id: BossRigCandidateId) {
  const recipe = isAbyssBossRigCandidate(id) ? ABYSS_CANDIDATE_RECIPES[id]
    : isTitanBossRigCandidate(id) ? TITAN_CANDIDATE_RECIPES[id]
      : isFrostBossRigCandidate(id) ? FROST_CANDIDATE_RECIPES[id] : SERAPH_CANDIDATE_RECIPES[id]
  const images: Record<string, () => Promise<string>> = {}
  const manifests: Record<string, () => Promise<unknown>> = {}
  const data = new Map<number, { batch: number; status: string; phase: number; boss: string; rigId: string; parts: Array<{ id: string; file: string; sourcePixels: number[] }> }>()
  for (const [key, batch] of Object.entries(recipe.batches)) {
    const file = key + '.webp'
    images[pathFor(batch, id, file)] = async () => file
    let manifest = data.get(batch)
    if (!manifest) {
      manifest = { batch, status: 'QA_PENDING', phase: recipe.phase, boss: recipe.boss, rigId: id, parts: [] }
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

it.each(abyssIds)('only permits complete phase-specific Abyss parts: %s', async id => {
  const source = sourceFixture(id)
  const expected = id === 'abyss-monarch/phase-3'
    ? [...ABYSS_CANDIDATE_PARTS, ...ABYSS_CANDIDATE_P3_ORNAMENTS] : [...ABYSS_CANDIDATE_PARTS]
  const selected = await loadBossRigCandidateImages(id, source)
  expect(Object.keys(selected ?? {}).sort()).toEqual(expected.sort())
  expect(source.createImage).toHaveBeenCalledTimes(expected.length)
  expect(ABYSS_CANDIDATE_RECIPES[id].batches['cloak-back']).toBe(75)
  expect(ABYSS_CANDIDATE_RECIPES[id].batches.torso).toBe(id === 'abyss-monarch/phase-3' ? 75 : 48)
})

it('does not substitute a missing Abyss P3 crescent with its mirror or a P2 part', async () => {
  const id = 'abyss-monarch/phase-3'
  const source = sourceFixture(id)
  delete source.images[pathFor(ABYSS_CANDIDATE_RECIPES[id].batches['crescent-right'], id, 'crescent-right.webp')]
  source.images[base + '/batch-39/abyss-monarch/phase-2/crescent.webp'] = async () => 'crescent.webp'
  expect(await loadBossRigCandidateImages(id, source)).toBeNull()
  expect(source.createImage).not.toHaveBeenCalled()
})

it.each(titanIds)('pins the Titan torso, waist and articulated legs without a second core: %s', async id => {
  const source = sourceFixture(id)
  const selected = await loadBossRigCandidateImages(id, source)
  const expected = id === 'infernal-titan/phase-3' ? [...TITAN_CANDIDATE_PARTS, 'halo'] : [...TITAN_CANDIDATE_PARTS]
  expect(Object.keys(selected ?? {}).sort()).toEqual(expected.sort())
  expect(TITAN_CANDIDATE_RECIPES[id].batches.torso).toBe(46)
  expect(TITAN_CANDIDATE_RECIPES[id].batches.waist).toBe(74)
  expect(source.createImage).toHaveBeenCalledTimes(expected.length)
})

it.each(['waist', 'shin-foot-right', 'halo'] as const)('declines the Titan P3 recipe when its pinned %s is absent', async part => {
  const id = 'infernal-titan/phase-3'
  const source = sourceFixture(id)
  delete source.images[pathFor(TITAN_CANDIDATE_RECIPES[id].batches[part], id, part + '.webp')]
  source.images[pathFor(51, id, 'waist.webp')] = async () => 'waist.webp'
  expect(await loadBossRigCandidateImages(id, source)).toBeNull()
  expect(source.createImage).not.toHaveBeenCalled()
})

it.each(frostIds)('requires the face and feet and preserves phase-specific Frost silhouettes: %s', async id => {
  const source = sourceFixture(id)
  const expected = id === 'frost-sovereign/phase-1'
    ? [...FROST_CANDIDATE_PARTS, 'staff'] : [...FROST_CANDIDATE_PARTS, ...FROST_CANDIDATE_P3_ORNAMENTS]
  expect(Object.keys(await loadBossRigCandidateImages(id, source) ?? {}).sort()).toEqual(expected.sort())
  const pins = FROST_CANDIDATE_RECIPES[id].batches
  expect([pins.head, pins['shin-foot-left'], pins['shin-foot-right']]).toEqual([77, 77, 77])
  expect(pins['cloak-back']).toBe(76)
})

it.each(['head', 'shin-foot-left', 'shin-foot-right'] as const)("won't substitute missing P3 Frost %s", async part => {
  const id = 'frost-sovereign/phase-3'
  const source = sourceFixture(id)
  delete source.images[pathFor(77, id, part + '.webp')]
  source.images[pathFor(64, id, 'head.webp')] = async () => 'faceless-old-head.webp'
  expect(await loadBossRigCandidateImages(id, source)).toBeNull()
  expect(source.createImage).not.toHaveBeenCalled()
})

it('keeps the measured Frost grip fixed while bounding the staff world rotation', () => {
  const layout = FROST_CANDIDATE_LAYOUT['frost-sovereign/phase-1']
  const [fore] = layout.arms
  const hand = frostArtworkOffset(fore.foreRoot, layout.staff.handGrip, .2, .25)
  expect(hand[0]).toBeCloseTo(.082)
  expect(hand[1]).toBeCloseTo(.1325)
  for (const parentRotation of [-1.4, -.35, -.2, 0, .3, .6, 1.4]) {
    const local = frostHeldStaffLocalRotation(parentRotation, layout.staff.restRotation)
    expect(parentRotation + local).toBeCloseTo(Math.max(-.35, Math.min(.35, parentRotation)))
    expect(frostArtworkOffset(fore.foreRoot, layout.staff.handGrip, .2, .25)).toEqual(hand)
  }
  expect(FROST_CANDIDATE_LAYOUT['frost-sovereign/phase-3'].staff.canonicalVisible).toBe(false)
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
  const abyss = { ...snapshot, id: 'abyss-monarch' } as const
  expect(selectBossRigForFrame(true, false, abyss, p1)).toBeNull()
  expect(selectBossRigForFrame(false, false, abyss, 'abyss-monarch/phase-1')).toBe('abyss-monarch/phase-1')
  expect(selectBossRigForFrame(true, false, abyss)).toBeNull()
  expect(selectBossRigForFrame(true, false, snapshot, 'abyss-monarch/phase-1')).toBeNull()
  const titan = { ...snapshot, id: 'infernal-titan' } as const
  expect(selectBossRigForFrame(false, false, titan, 'infernal-titan/phase-1')).toBe('infernal-titan/phase-1')
  expect(selectBossRigForFrame(true, false, titan, 'infernal-titan/phase-3')).toBeNull()
  expect(selectBossRigForFrame(true, false, titan)).toBeNull()
  const frost = { ...snapshot, id: 'frost-sovereign' } as const
  expect(selectBossRigForFrame(false, false, frost, 'frost-sovereign/phase-1')).toBe('frost-sovereign/phase-1')
  expect(selectBossRigForFrame(true, false, frost, 'frost-sovereign/phase-3')).toBeNull()
  expect(selectBossRigForFrame(true, false, frost)).toBeNull()
  for (const pose of ['transform', 'death'] as const) {
    expect(selectBossRigForFrame(true, false, { ...snapshot, bodyMotion: { ...snapshot.bodyMotion!, pose } }, p1)).toBeNull()
  }
  vi.stubEnv('DEV', false)
  expect(selectBossRigForFrame(true, false, snapshot, p1)).toBeNull()
  const source = sourceFixture(p1!)
  expect(await loadBossRigCandidateImages(p1!, source)).toBeNull()
  expect(source.createImage).not.toHaveBeenCalled()
})

it('pins the Abyss P2 torso, back cloak and two distinct robe tails atomically', async () => {
  const id = 'abyss-monarch/phase-2'
  const batches = { 71: ['cloak-back'], 72: ['torso'], 79: ['robe-left', 'robe-right'] }
  const path = (batch: string, file: string) => base + '/batch-' + batch + '/' + id + '/' + file
  const fake = (src = '') => ({ src, naturalWidth: 64, naturalHeight: 128, decode: async () => {} }) as HTMLImageElement
  const original = { 'robe-left': fake('left'), 'robe-right': fake('right'), torso: fake('old') }
  const sources = {
    createImage: () => fake(),
    images: Object.fromEntries(Object.entries(batches).flatMap(([batch, parts]) => parts.map(part => {
      const file = path(batch, part + '.webp')
      return [file, async () => file]
    }))),
    manifests: Object.fromEntries(Object.entries(batches).map(([batch, parts]) => [path(batch, 'manifest.json'),
      async () => ({ status: 'QA_PENDING', phase: 2, batch: Number(batch), boss: 'abyss-monarch', rigId: id,
        parts: parts.map(part => ({ id: part, file: part + '.webp', sourcePixels: [64, 128] })),
      })])),
  }
  const variants = await loadBossP2ArtQa(id, original, sources)
  expect(variants?.torso?.src).toBe(path('72', 'torso.webp'))
  expect(variants?.['cloak-back']?.src).toBe(path('71', 'cloak-back.webp'))
  expect(variants?.['robe-left']?.src).toBe(path('79', 'robe-left.webp'))
  expect(variants?.['robe-right']?.src).toBe(path('79', 'robe-right.webp'))
  expect(original.torso.src).toBe('old')
  expect(original['robe-left'].src).toBe('left')
  expect(await loadBossP2ArtQa(id, { ...original, 'robe-left': undefined }, sources)).toBeNull()
  const right = path('79', 'robe-right.webp')
  const rightImage = sources.images[right]
  delete sources.images[right]
  expect(await loadBossP2ArtQa(id, original, sources)).toBeNull()
  sources.images[right] = rightImage!
  vi.stubEnv('DEV', false)
  expect(await loadBossP2ArtQa(id, original, sources)).toBeNull()
})

it('requires explicit latches to draw the P2 material during a real transition or defeat', () => {
  const s = { id: 'abyss-monarch', phase: 2, bodyMotion: { pose: 'move', phase: 2, progress: .4 } } as BossSnapshot
  const select = (state = s, reduced = false, qa = true) =>
    selectBossRigForFrame(false, reduced, state, undefined, false, undefined, undefined, qa)
  expect(select()).toBe('abyss-monarch/phase-2')
  expect(select(s, false, false)).toBeNull()
  expect(select(s, true)).toBeNull()
  expect(select({ ...s, id: 'eclipse-seraph' })).toBe('eclipse-seraph/phase-2')
  expect(select({ ...s, id: 'frost-sovereign' })).toBe('frost-sovereign/phase-2')
  expect(select({ ...s, id: 'infernal-titan' })).toBeNull()
  expect(select({ ...s, bodyMotion: { ...s.bodyMotion!, pose: 'death' } })).toBeNull()
  expect(select({ ...s, bodyMotion: { ...s.bodyMotion!, pose: 'transform' } })).toBeNull()
  const id = 'abyss-monarch/phase-2'
  const transform: BossSnapshot = { ...s, bodyMotion: { ...s.bodyMotion!, pose: 'transform' } }
  const death: BossSnapshot = { ...s, bodyMotion: { ...s.bodyMotion!, pose: 'death' } }
  expect(selectBossRigForFrame(false, false, transform, undefined, false, undefined, id, true)).toBe(id)
  expect(selectBossRigForFrame(true, false, transform, undefined, false, undefined, false, true)).toBeNull()
  expect(selectBossRigForFrame(false, false, death, undefined, false, id, id, true)).toBe(id)
  expect(selectBossRigForFrame(false, false, death, undefined, false, 'frost-sovereign/phase-2', id, true)).toBeNull()
  expect(selectBossRigForFrame(false, true, death, undefined, false, id, id, true)).toBeNull()

  vi.stubEnv('DEV', false)
  expect(select()).toBeNull()
})

it('keeps both original wing and halo groups with the Seraph P2 material pair', async () => {
  const id = 'eclipse-seraph/phase-2'
  const fake = (src = '') => ({ src, naturalWidth: 64, naturalHeight: 128, decode: async () => {} }) as HTMLImageElement
  const original = {
    'wing-root-left': fake('left-root'), 'wing-root-right': fake('right-root'),
    'wing-outer-left': fake('left-outer'), 'wing-outer-right': fake('right-outer'),
    'head-no-halo': fake('head'), halo: fake('halo'), torso: fake('old'),
  }
  const parts = ['robe-back', 'torso'] as const
  const manifests = Object.fromEntries(parts.map((part, i) => [base + '/batch-' + (71 + i) + '/' + id + '/manifest.json',
    async () => ({ status: 'QA_PENDING', boss: 'eclipse-seraph', phase: 2, rigId: id, batch: 71 + i,
      parts: [{ id: part, file: part + '.webp', sourcePixels: [64, 128] }] })]))
  const images = Object.fromEntries(parts.map((part, i) => [base + '/batch-' + (71 + i) + '/' + id + '/' + part + '.webp',
    async () => part]))
  const inputs = { manifests, images, createImage: () => fake() }
  const next = await loadBossP2ArtQa(id, original, inputs)
  expect(next?.['robe-back']?.src).toBe('robe-back')
  expect(next?.torso?.src).toBe('torso')
  expect(next?.['wing-outer-left']).toBe(original['wing-outer-left'])
  expect(next?.halo).toBe(original.halo)
  expect(await loadBossP2ArtQa(id, { ...original, 'wing-outer-left': undefined }, inputs)).toBeNull()
  expect(await loadBossP2ArtQa(id, { ...original, halo: undefined }, inputs)).toBeNull()
  expect(await loadBossP2ArtQa('infernal-titan/phase-2', original, inputs)).toBeNull()
})
