import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it, vi } from 'vitest'
import type { HeroId } from '../types'
import type { HeroAnimation } from './animation'
import { createFakeCtx } from './fakes'
import { createApprovedHeroSkeleton, selectApprovedHeroRigClips, type ApprovedHeroRigImport } from './hero-skeleton-approved'
import { createHeroSkeleton, type HeroRigClip } from './hero-skeleton'

const dirs = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const
type Pose = HeroRigClip['poses'][number]
type Manifest = Omit<HeroRigClip, 'url' | 'additionalAtlases'> & { asset: string }
type Fixture = ApprovedHeroRigImport & { manifest: Manifest }
const expectedBasic = {
  knight: 'attack', ranger: 'attack', wizard: 'cast',
  shadowblade: 'attack', 'spirit-summoner': 'cast', 'crimson-paladin': 'attack',
} as const

function fixture(hero: HeroId, direction: number): Fixture {
  const dir = dirs[direction]!
  const name = `approved-native-rig-${dir}`
  const from = `src/assets/es4/approved-hero-rigs/${hero}/${name}`
  const poses = ['idle', 'run', expectedBasic[hero], 'windup', 'hold', 'special', 'dash', 'hurt', 'death', 'victory'] as const
  const angles = Object.fromEntries(poses.filter(p => p !== 'idle').map(p =>
    [p, p === 'hold' ? [[0, .05], [1, .05]] : [[0, 0], [.5, .15], [1, 0]]])) as HeroRigClip['bones'][number]['angles']
  return {
    manifestPath: from + '.json', atlasPath: from + '.webp', atlasUrl: '/assets/' + name + '-test-' + hero + '.webp',
    manifest: {
      hero, direction, asset: name + '.webp', approval: 'APPROVED', native3x: true,
      atlas: [64, 64], display: [18, 18], reference: [72, 72], anchor: [36, 60], poses,
      bones: [{ parent: -1, role: 'torso', pivot: [34, 20], origin: [4, 4], rect: [4, 4, 56, 56], angles }],
    },
  }
}

function catalog(hero: HeroId): Fixture[] {
  return dirs.map((_, i) => fixture(hero, i))
}

function replaceLast(hero: HeroId, edit: (entry: Fixture) => ApprovedHeroRigImport): ApprovedHeroRigImport[] {
  const all = catalog(hero)
  return [...all.slice(0, -1), edit(all[7]!)]
}

function poseSample(direction: number, pose: Pose): HeroAnimation {
  const common = { direction, phase: .5, frame: 1, count: 8, reducedMotion: false }
  if (pose === 'windup' || pose === 'hold')
    return { ...common, pose: 'idle', actionStage: pose, actionPhase: .5 }
  if (pose === 'special') return { ...common, pose: 'cast', special: true }
  return { ...common, pose }
}

describe('separate approved hero rig catalog', () => {
  it('is empty by default with no asset or review-glob imports', () => {
    expect(createApprovedHeroSkeleton()).toBeUndefined()
    expect(selectApprovedHeroRigClips([])).toEqual([])
    const path = 'src/game/render/hero-skeleton-approved.ts'
    const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true)
    const allowed = /^\.\.\/\.\.\/assets\/es4\/approved-hero-rigs\/(knight|ranger|wizard|shadowblade|spirit-summoner|crimson-paladin)\/approved-native-rig-(e|se|s|sw|w|nw|n|ne)(?:\.json|(?:-p2)?\.webp\?url)$/
    function visit(node: ts.Node): void {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
          node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        const specifier = node.moduleSpecifier.text
        expect(specifier === '../types' || specifier === './hero-skeleton' || allowed.test(specifier)).toBe(true)
      }
      if (ts.isCallExpression(node)) {
        expect(node.expression.kind).not.toBe(ts.SyntaxKind.ImportKeyword)
        expect(node.expression.getText(source)).not.toMatch(/^import\.meta\.(?:glob|globEager)$/)
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  })

  it.each(Object.keys(expectedBasic) as HeroId[])('selects only all eight exact %s facings and paints every required pose', hero => {
    const clips = selectApprovedHeroRigClips(catalog(hero).reverse())
    expect(clips.map(c => c.direction)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(clips.map(c => c.poses.length)).toEqual(Array(8).fill(10))
    const factory = vi.fn(() => ({ src: '', complete: true, naturalWidth: 64, naturalHeight: 64 }) as HTMLImageElement)
    const rig = createHeroSkeleton(clips, false, factory)
    const { ctx, drawn } = createFakeCtx()
    let time = 0
    for (const clip of clips) {
      expect(rig.draw(ctx, hero, poseSample(clip.direction, expectedBasic[hero] === 'attack' ? 'cast' : 'attack'), time)).toBe(false)
      expect(rig.draw(ctx, hero, { ...poseSample(clip.direction, 'hold'), actionPhase: undefined }, time)).toBe(false)
      for (const pose of clip.poses)
        expect(rig.draw(ctx, hero, poseSample(clip.direction, pose), time += .016)).toBe(true)
    }
    expect(factory).toHaveBeenCalledTimes(8)
    expect(drawn).toHaveLength(8 * 10)
    expect(rig.draw(ctx, hero, { ...poseSample(2, 'idle'), reducedMotion: true }, time)).toBe(false)
    expect(rig.draw(ctx, hero, poseSample(8, 'idle'), time)).toBe(false)
    expect(factory).toHaveBeenCalledTimes(8)
  })

  it('rejects missing/duplicate facings without blocking unrelated complete heroes', () => {
    expect(selectApprovedHeroRigClips(catalog('knight').slice(1))).toEqual([])
    const imports = [...catalog('knight').slice(0, -1), fixture('knight', 1), ...catalog('ranger')]
    expect(selectApprovedHeroRigClips(imports).map(c => c.hero)).toEqual(Array(8).fill('ranger'))
    expect(selectApprovedHeroRigClips([...catalog('knight'), fixture('knight', 1)])).toEqual([])
  })

  it('rejects approval, origin or asset mismatches atomically', () => {
    const cases: Array<(entry: Fixture) => ApprovedHeroRigImport> = [
      e => ({ ...e, manifest: { ...e.manifest, approval: 'QA_PENDING' } }),
      e => ({ ...e, manifest: { ...e.manifest, native3x: false } }),
      e => ({ ...e, manifestPath: 'docs/art-review/es4-hero-rig/knight/ne/manifest.json' }),
      e => ({ ...e, manifestPath: e.manifestPath.replace('/knight/', '/ranger/') }),
      e => ({ ...e, atlasPath: 'docs/art-review/es4-hero-rig/knight/ne/hero-rig-atlas.webp' }),
      e => ({ ...e, atlasUrl: '/docs/art-review/assets/approved-native-rig-ne-approved.webp' }),
      e => ({ ...e, atlasUrl: 'https://different-origin.invalid/assets/approved-native-rig-ne-invalid.webp' }),
      e => ({ ...e, atlasUrl: '/assets/approved-native-rig-se-other.webp' }),
      e => ({ ...e, manifest: { ...e.manifest, asset: 'hero-rig-atlas.webp' } }),
      e => ({ ...e, manifest: { ...e.manifest, direction: 1 } }),
      e => ({ ...e, manifest: {} }),
    ]
    for (const edit of cases) expect(selectApprovedHeroRigClips(replaceLast('knight', edit))).toEqual([])
    const local = replaceLast('knight', e => ({ ...e, atlasUrl: '/' + e.atlasPath }))
    expect(selectApprovedHeroRigClips(local)).toHaveLength(8)
  })

  it('fails closed if approved heroes would resolve to the same single texture', () => {
    const shared = fixture('knight', 7).atlasUrl
    const source = [...catalog('knight'), ...replaceLast('wizard', e => ({ ...e, atlasUrl: shared }))]
    expect(selectApprovedHeroRigClips(source)).toEqual([])
  })

  it('rejects fake pose coverage, neutral-only tracks and unattached authored motion', () => {
    const cases: Array<(manifest: Manifest) => unknown> = [
      m => ({ ...m, poses: m.poses.filter(k => k !== 'hold') }),
      m => ({ ...m, poses: m.poses.map(k => k === 'cast' ? 'attack' : k) }),
      m => ({ ...m, poses: [...m.poses, 'cast'] }),
      m => ({ ...m, poses: m.poses.map(k => k === 'hurt' ? 'dash' : k) }),
      m => {
        const [root] = m.bones
        return { ...m, bones: [{ ...root, angles: { ...root!.angles, run: [[0, 0], [1, 0]] } }] }
      },
      m => {
        const [root] = m.bones
        return { ...m, bones: [{ ...root, angles: { ...root!.angles, hold: [[0, 0], [1, 0]] } }] }
      },
      m => {
        const [root] = m.bones
        return { ...m, bones: [{ ...root, angles: {} },
          { role: 'foot', parent: 0, pivot: [20, 28], angles: root!.angles }] }
      },
    ]
    for (const edit of cases)
      expect(selectApprovedHeroRigClips(replaceLast('wizard', e => ({ ...e, manifest: edit(e.manifest) })))).toEqual([])
  })

  it('accepts authored parent motion that actually moves a painted descendant', () => {
    const source = replaceLast('ranger', e => {
      const [part] = e.manifest.bones
      return { ...e, manifest: { ...e.manifest, bones: [
        { role: 'torso', parent: -1, pivot: part!.pivot, angles: part!.angles },
        { ...part, role: 'head', parent: 0, angles: undefined },
      ] } }
    })
    expect(selectApprovedHeroRigClips(source)).toHaveLength(8)
  })

  it('uses the real runtime bounds/density/hierarchy and track validation before admitting any facing', () => {
    const cases: Array<(manifest: Manifest) => unknown> = [
      m => ({ ...m, atlas: [1025, 1024] }),
      m => ({ ...m, atlas: [1024, 1025] }),
      m => ({ ...m, reference: [53, 62] }),
      m => ({ ...m, bones: [{ ...m.bones[0], rect: [4, 4, 5, 5], drawSize: [56, 56] }] }),
      m => ({ ...m, bones: [{ ...m.bones[0], rect: [16, 16, 56, 56] }] }),
      m => ({ ...m, bones: [{ ...m.bones[0], parent: 0 }] }),
      m => ({ ...m, bones: [{ ...m.bones[0], parent: 8 }] }),
      m => ({ ...m, bones: [{ ...m.bones[0], pivot: undefined }] }),
      m => ({ ...m, bones: [{ ...m.bones[0], angles: { ...m.bones[0]!.angles, run: [[0, 0], [1, .2]] } }] }),
      m => ({ ...m, bones: [{ ...m.bones[0], angles: { ...m.bones[0]!.angles, dash: [[0, 0], [1, Math.PI]] } }] }),
    ]
    for (const edit of cases)
      expect(selectApprovedHeroRigClips(replaceLast('shadowblade', e => ({ ...e, manifest: edit(e.manifest) })))).toEqual([])
    const limit = replaceLast('knight', e => ({ ...e, manifest: { ...e.manifest, atlas: [1024, 1024] } }))
    expect(selectApprovedHeroRigClips(limit)).toHaveLength(8)
  })

  it('retains Shadowblade’s original E/W run when requested by an approved renderer', () => {
    const clips = selectApprovedHeroRigClips(catalog('shadowblade'))
    const loaded = vi.fn(() => ({ src: '', complete: true, naturalWidth: 64, naturalHeight: 64 }) as HTMLImageElement)
    const { ctx, drawn } = createFakeCtx()
    const rig = createHeroSkeleton(clips, false, loaded, { originalShadowbladeSideRun: true })
    for (const direction of [0, 4]) expect(rig.draw(ctx, 'shadowblade', poseSample(direction, 'run'), 0)).toBe(false)
    expect(loaded).not.toHaveBeenCalled()
    expect(drawn).toEqual([])
    expect(rig.draw(ctx, 'shadowblade', poseSample(1, 'run'), .016)).toBe(true)
    expect(rig.draw(ctx, 'shadowblade', poseSample(0, 'attack'), .032)).toBe(true)
    expect(rig.draw(ctx, 'shadowblade', poseSample(4, 'idle'), .048)).toBe(true)
    expect(loaded).toHaveBeenCalledTimes(3)

    const optedOut = createHeroSkeleton(clips, false, loaded)
    expect(optedOut.draw(ctx, 'shadowblade', poseSample(0, 'run'), 0)).toBe(true)
  })

  it('retains exact-image loading fallback after metadata is admitted', () => {
    const image = { src: '', complete: false, naturalWidth: 0, naturalHeight: 0 }
    const { ctx, drawn } = createFakeCtx()
    const rig = createHeroSkeleton(selectApprovedHeroRigClips(catalog('knight')), false, () => image as HTMLImageElement)
    expect(rig.draw(ctx, 'knight', poseSample(1, 'idle'), 0)).toBe(false)
    Object.assign(image, { complete: true, naturalWidth: 63, naturalHeight: 64 })
    expect(rig.draw(ctx, 'knight', poseSample(1, 'idle'), .016)).toBe(false)
    Object.assign(image, { naturalWidth: 64 })
    expect(rig.draw(ctx, 'knight', poseSample(1, 'idle'), .032)).toBe(true)
    expect(image.src).toBe(new URL(fixture('knight', 1).atlasUrl, location.href).href)
    expect(drawn).toEqual([image])
  })
})

function twoPageEntry(entry: Fixture) {
  const [root] = entry.manifest.bones
  const stem = entry.manifest.asset.replace('.webp', '')
  const atlasPath = entry.atlasPath.replace('.webp', '-p2.webp')
  const atlasUrl = `/assets/${stem}-p2-test-${entry.manifest.hero}.webp`
  return {
    ...entry,
    additionalAtlasImports: [{ atlasPath, atlasUrl }],
    manifest: {
      ...entry.manifest,
      additionalAtlases: [{ atlas: [128, 64] as const, asset: stem + '-p2.webp' }],
      bones: [root!, { ...root!, role: 'head' as const, parent: 0, atlasPage: 1 as const,
        rect: [64, 4, 56, 56] as const, angles: undefined }],
    },
  }
}

describe('approved multipage catalog', () => {
  it('joins the declared second page to its exact static URL without activating the default catalog', () => {
    const entries = replaceLast('knight', twoPageEntry)
    const clips = selectApprovedHeroRigClips(entries)
    expect(clips).toHaveLength(8)
    expect(clips[0]).not.toHaveProperty('additionalAtlases')
    expect(clips[7]).toHaveProperty('additionalAtlases', [
      { atlas: [128, 64], url: new URL('/assets/approved-native-rig-ne-p2-test-knight.webp', location.href).href },
    ])
    expect(createApprovedHeroSkeleton()).toBeUndefined()
  })

  it('rejects missing, stray, mismatched, shared or out-of-bounds atlas pages for a complete hero', () => {
    type Entry = ReturnType<typeof twoPageEntry>
    const cases: Array<(entry: Entry) => ApprovedHeroRigImport> = [
      e => ({ ...e, additionalAtlasImports: undefined }),
      e => ({ ...e, additionalAtlasImports: [...e.additionalAtlasImports, ...e.additionalAtlasImports] }),
      e => ({ ...e, manifest: { ...e.manifest, additionalAtlases: undefined } }),
      e => ({ ...e, manifest: { ...e.manifest, additionalAtlases: [{ ...e.manifest.additionalAtlases[0]!, asset: '/source.webp' }] } }),
      e => ({ ...e, additionalAtlasImports: [{ ...e.additionalAtlasImports[0]!, atlasPath: e.atlasPath }] }),
      e => ({ ...e, additionalAtlasImports: [{ ...e.additionalAtlasImports[0]!, atlasUrl: 'https://wrong-origin.invalid/assets/approved-native-rig-ne-p2-test-knight.webp' }] }),
      e => ({ ...e, additionalAtlasImports: [{ ...e.additionalAtlasImports[0]!, atlasUrl: e.atlasUrl }] }),
      e => ({ ...e, atlasUrl: e.additionalAtlasImports[0]!.atlasUrl }),
      e => ({ ...e, manifest: { ...e.manifest, additionalAtlases: [{ ...e.manifest.additionalAtlases[0]!, atlas: [64, 64] }] } }),
      e => ({ ...e, manifest: { ...e.manifest, additionalAtlases: [{ ...e.manifest.additionalAtlases[0]!, atlas: [1025, 1024] }] } }),
      e => ({ ...e, manifest: { ...e.manifest, bones: [{ ...e.manifest.bones[0]!, atlasPage: 1 }, e.manifest.bones[1]!] } }),
      e => ({ ...e, manifest: { ...e.manifest, bones: [e.manifest.bones[0]!, { ...e.manifest.bones[1]!, atlasPage: 2 }] } }),
    ]
    for (const edit of cases) {
      const entries = [...catalog('ranger'), ...replaceLast('knight', e => edit(twoPageEntry(e)))]
      expect(selectApprovedHeroRigClips(entries).map(clip => clip.hero)).toEqual(Array(8).fill('ranger'))
    }
  })

  it('admits an approved run-depth track, but keeps QA_PENDING and invalid expansion out of the catalog', () => {
    const writeTrack = (entry: Fixture, height: number, approval: Manifest['approval']) => ({
      ...entry, manifest: {
        ...entry.manifest, approval, reference: [54, 54],
        bones: [...entry.manifest.bones, {
          parent: 0, role: 'thigh', pivot: [34, 40], origin: [10, 24], rect: [4, 4, 12, 18],
          drawSize: [12, height], runDepthScale: [[0, 1], [.5, 1.08], [1, 1]],
        }],
      },
    })
    expect(selectApprovedHeroRigClips(replaceLast('knight', e => writeTrack(e, 16, 'APPROVED')))).toHaveLength(8)
    expect(selectApprovedHeroRigClips(replaceLast('knight', e => writeTrack(e, 18, 'APPROVED')))).toEqual([])
    expect(selectApprovedHeroRigClips(replaceLast('knight', e => writeTrack(e, 16, 'QA_PENDING')))).toEqual([])
  })

  it('loads the URL that was validated even if an import getter later returns another value', () => {
    const entry = twoPageEntry(fixture('knight', 7))
    const stablePrimary = entry.atlasUrl, stableSecondary = entry.additionalAtlasImports[0]!.atlasUrl
    let primaryReads = 0, secondaryReads = 0
    const clips = selectApprovedHeroRigClips(replaceLast('knight', () => ({
      ...entry,
      get atlasUrl() { return ++primaryReads === 1 ? stablePrimary : 'https://wrong-origin.invalid/primary' },
      additionalAtlasImports: [{ atlasPath: entry.additionalAtlasImports[0]!.atlasPath,
        get atlasUrl() { return ++secondaryReads === 1 ? stableSecondary : 'https://wrong-origin.invalid/secondary' } }],
    })))
    expect(clips[7]?.url).toBe(new URL(stablePrimary, location.href).href)
    expect(clips[7]?.additionalAtlases?.[0]?.url).toBe(new URL(stableSecondary, location.href).href)
    expect(primaryReads).toBe(1)
    expect(secondaryReads).toBe(1)
  })

  it('rejects duplicate second-page URLs even when different heroes declare them', () => {
    const shared = twoPageEntry(fixture('knight', 7)).additionalAtlasImports[0]!.atlasUrl
    const wizard = replaceLast('wizard', e => {
      const entry = twoPageEntry(e)
      return { ...entry, additionalAtlasImports: [{ ...entry.additionalAtlasImports[0]!, atlasUrl: shared }] }
    })
    expect(selectApprovedHeroRigClips([...replaceLast('knight', twoPageEntry), ...wizard])).toEqual([])
  })
})
