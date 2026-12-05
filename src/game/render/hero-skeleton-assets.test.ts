import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createHeroSkeleton, type HeroRigClip } from './hero-skeleton'
import type { HeroAnimation } from './animation'
import { createFakeCtx } from './fakes'

const root = 'docs/art-review/es4-hero-rig'
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
const manifests = files.filter(file => file.endsWith('/manifest.json'))
const heroIds = ['crimson-paladin', 'knight', 'ranger', 'shadowblade', 'spirit-summoner', 'wizard']
const hexDigest = /^[a-f0-9]{64}$/

function checkWebp(path: string, dimensions: readonly number[], bytes: number, checksum: string) {
  const data = readFileSync(path)
  expect(data.toString('ascii', 0, 16)).toMatch(/^RIFF....WEBPVP8X$/s)
  expect(data.readUInt32LE(4) + 8).toBe(bytes)
  expect(data.length).toBe(bytes)
  expect(data[20]! & 0x10).toBe(0x10)
  expect([data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]).toEqual(dimensions)
  expect(hash(data)).toBe(checksum)
}

interface RigProvenance {
  source?: string
  sourceSha256?: string
  canonicalCell?: number[]
  sourceDimensions?: number[]
  canonicalWebp?: string
  canonicalSha256?: string
  atlasSha256?: string
  bytes?: number
  decodedBytesRgba8?: number
  alphaSha256?: string
  packer?: string
  authoredBodyBounds?: number[]
  minimumNative3xReference?: number[]
  gutter?: number
  referenceRun?: {
    atlas: { path: string; sha256: string; pixels: number[] }
    originalSheet: { path: string; sha256: string; pixels: number[] }
    supersedesReviewAtlasSha256: string
  }
}

type SourcedBone = HeroRigClip['bones'][number] & {
  authoredPixels?: number[]
  sourceCrop?: number[]
  sourcePngDimensions?: number[]
  sourcePngSha256?: string
  drawSize?: readonly number[]
}

describe('Shadowblade joint chains and rear-diagonal gait', () => {
  const facings = manifests.filter(file => file.startsWith('shadowblade/')).map(file =>
    JSON.parse(readFileSync(join(root, file), 'utf8')) as HeroRigClip)
  const chain = (bones: HeroRigClip['bones'], bone: HeroRigClip['bones'][number]): string =>
    bone.parent < 0 ? bone.role : `${chain(bones, bones[bone.parent]!)} > ${bone.role}`

  it.each(facings)('shares the complete joint and socket structure in direction $direction', ({ bones }) => {
    expect(bones).toHaveLength(19)
    const heads = bones.filter(bone => bone.role === 'head')
    expect(heads).toHaveLength(1)
    expect(heads[0]!.rect).toBeDefined()
    expect(chain(bones, heads[0]!)).toBe('torso > head')
    for (const side of [0, 1]) {
      const onSide = bones.filter(bone => bone.side === side)
      const sole = onSide.filter(bone => bone.role === 'foot' && !bone.rect)
      expect(sole).toHaveLength(1)
      expect(chain(bones, sole[0]!)).toBe('torso > thigh > shin > foot > foot')
      expect(bones[sole[0]!.parent]!.rect).toBeDefined()

      const daggers = onSide.filter(bone => bone.role === 'weapon' && bone.name?.endsWith('-dagger'))
      expect(daggers).toHaveLength(1)
      const [dagger] = daggers
      expect(chain(bones, dagger!)).toBe('torso > weapon-arm > forearm > weapon > weapon')
      expect(dagger!.pivot).toEqual(bones[dagger!.parent]!.pivot)
      expect(bones[dagger!.parent]!.rect).toBeUndefined()
    }
  })

  it.each(facings.filter(clip => clip.direction === 5 || clip.direction === 7))(
    'keys both arms and a counter-rotating hood in rear octant $direction', ({ bones, direction }) => {
      const run = (name: string) => {
        const track = bones.find(bone => bone.name === name)?.angles?.run
        expect(track, name).toBeDefined()
        expect(track!.at(-1)![1], name).toBe(track![0]![1])
        return track!
      }
      const near = new Map(run('near-upper'))
      const far = new Map(run('far-upper'))
      for (const phase of [.25, .75]) expect(near.get(phase)! * far.get(phase)!).toBeLessThan(0)
      expect(near.get(.25)! * near.get(.75)!).toBeLessThan(0)
      expect(far.get(.25)! * far.get(.75)!).toBeLessThan(0)
      const flexSign = direction === 7 ? -1 : 1
      for (const name of ['near-forearm', 'far-forearm']) {
        const angles = run(name).map(([, angle]) => flexSign * angle)
        expect(Math.min(...angles), name).toBeGreaterThan(0)
        expect(Math.max(...angles) - Math.min(...angles), name).toBeGreaterThan(.05)
      }
      const head = new Map(run('head'))
      for (const [phase, angle] of run('body')) expect(angle * head.get(phase)!).toBeLessThan(0)
    },
  )
})

function checkGeneratedClip(clip: HeroRigClip, provenance: RigProvenance) {
  expect(provenance.packer).toBe('es4-hero-rig-pack-v1')
  expect(provenance.gutter).toBe(4)
  expect(clip.native3x).toBe(true)
  const minimum = clip.display.map(size => Math.ceil(3 * size))
  expect(provenance.minimumNative3xReference).toEqual(minimum)
  for (const [axis, nativeMinimum] of minimum.entries()) {
    expect(clip.reference[axis]).toBeGreaterThanOrEqual(nativeMinimum)
    const bounds = provenance.authoredBodyBounds!
    expect(bounds[axis + 2]! - bounds[axis]!).toBeGreaterThanOrEqual(nativeMinimum - 1e-9)
  }
  expect(clip.atlas.every(size => size <= 1152)).toBe(true)
  expect(clip.atlas[0] * clip.atlas[1] * 4).toBeLessThanOrEqual(5 * 1024 * 1024)
  const rects: Array<readonly number[]> = []
  for (const [index, bone] of (clip.bones as readonly SourcedBone[]).entries()) {
    if (!bone.rect) continue
    const [x, y, width, height] = bone.rect
    expect(bone.sourcePngSha256).toMatch(hexDigest)
    expect(bone.authoredPixels).toEqual([width, height])
    const crop = bone.sourceCrop!
    for (const [axis, native] of [width, height].entries()) {
      expect(crop[axis]).toBeGreaterThanOrEqual(0)
      expect(crop[axis + 2]).toBeLessThanOrEqual(bone.sourcePngDimensions![axis]!)
      expect(crop[axis + 2]! - crop[axis]!).toBe(native)
      const display = (bone.drawSize?.[axis] ?? native) * clip.display[axis]! / clip.reference[axis]!
      expect(native + 1e-9).toBeGreaterThanOrEqual(3 * display)
      expect(bone.origin![axis]!).toBeGreaterThanOrEqual(-1e-9)
      expect(bone.origin![axis]! + (bone.drawSize?.[axis] ?? native)).toBeLessThanOrEqual(clip.reference[axis]! + 1e-9)
    }
    expect(x).toBeGreaterThanOrEqual(4)
    expect(y).toBeGreaterThanOrEqual(4)
    expect(x + width + 4).toBeLessThanOrEqual(clip.atlas[0])
    expect(y + height + 4).toBeLessThanOrEqual(clip.atlas[1])
    for (const [a, b, w, h] of rects) {
      expect(x + width + 8 <= a! || a! + w! + 8 <= x || y + height + 8 <= b! || b! + h! + 8 <= y,
        `atlas padding around bone ${index}`).toBe(true)
    }
    rects.push(bone.rect)
  }
  expect(rects.length).toBeGreaterThan(0)
}

describe('documented ES4 hero rig assets', () => {
  it('contains WebP-only review art with unique hero and facing bindings', () => {
    expect(files.filter(file => /\.(png|jpg|jpeg)$/i.test(file))).toEqual([])
    expect(files.filter(file => file.endsWith('hero-rig-atlas.webp')).sort()).toEqual(
      manifests.map(file => join(dirname(file), 'hero-rig-atlas.webp')).sort(),
    )
    const covered = new Set<string>()
    const authoredRuns = new Set<string>()
    const authoredBasics = new Set<string>()
    const authoredSpecials = new Set<string>()
    const facings = new Set<string>()
    for (const file of manifests) {
      const clip = JSON.parse(readFileSync(join(root, file), 'utf8')) as HeroRigClip
      const facing = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'][clip.direction]
      const [hero, folder] = file.split('/')
      expect(clip.hero).toBe(hero)
      expect(facing).toBeDefined()
      if (folder !== 'manifest.json') expect(facing).toBe(folder)
      expect(facings.has(`${clip.hero}/${facing}`)).toBe(false)
      expect(clip.poses).toContain('idle')
      expect(clip.poses).toContain('run')
      expect(clip.native3x).toBe(true)
      if (clip.poses.includes('run')) authoredRuns.add(clip.hero)
      const basicPose = clip.hero === 'wizard' || clip.hero === 'spirit-summoner' ? 'cast' : 'attack'
      if (clip.poses.includes(basicPose)) authoredBasics.add(clip.hero)
      if (clip.poses.includes('special')) authoredSpecials.add(clip.hero)
      covered.add(clip.hero)
      facings.add(`${clip.hero}/${facing}`)
    }
    expect([...covered].sort()).toEqual(heroIds)
    expect(facings.size).toBe(heroIds.length * 8)
    expect([...authoredRuns].sort()).toEqual(heroIds)
    expect([...authoredBasics].sort()).toEqual(heroIds)
    expect([...authoredSpecials].sort()).toEqual(heroIds)
  })

  it.each(manifests)('registers and paints every declared exact pose for %s', file => {
    const clip = JSON.parse(readFileSync(join(root, file), 'utf8')) as HeroRigClip
    const image = {
      complete: true, naturalWidth: clip.atlas[0], naturalHeight: clip.atlas[1], src: '',
    } as HTMLImageElement
    const rig = createHeroSkeleton([{ ...clip, url: join(dirname(file), 'hero-rig-atlas.webp') }], true, () => image)
    const { ctx, drawn } = createFakeCtx()
    const anim: HeroAnimation = {
      pose: 'idle', direction: clip.direction, frame: 1, count: 8, phase: .25, reducedMotion: false,
    }
    for (const [index, pose] of clip.poses.entries()) {
      const sampled: HeroAnimation = pose === 'special' ? { ...anim, pose: 'attack', special: true }
        : pose === 'windup' || pose === 'hold' ? { ...anim, actionStage: pose, actionPhase: .5 }
          : { ...anim, pose }
      const previous = drawn.length
      expect(rig.draw(ctx, clip.hero, sampled, index / 8), pose).toBe(true)
      expect(drawn.slice(previous), pose).toEqual(Array(clip.bones.filter(part => part.rect).length).fill(image))
    }
  })

  it.each(manifests)('verifies canonical provenance and atlas fingerprint for %s', file => {
    const clip = JSON.parse(readFileSync(join(root, file), 'utf8')) as HeroRigClip & {
      provenance: RigProvenance
      integrity?: { webpSha256: string; webpBytes: number; decodedAtlasBytes: number; decodedAlphaSha256: string }
    }
    const { provenance, integrity } = clip
    const source = provenance.source ?? provenance.canonicalWebp!
    const northRun = file === 'shadowblade/n/manifest.json'
    const legacyNorthRun = northRun && !provenance.packer
    expect(source).toBe(legacyNorthRun
      ? 'src/assets/es2/production/heroes/shadowblade/candidates/n-2026-11-24-batch-5/source.webp'
      : ['knight', 'ranger', 'wizard'].includes(clip.hero)
        ? `src/assets/${clip.hero}.webp`
        : `src/assets/es2/production/heroes/${clip.hero}/idle-ready@3x.webp`)
    expect(hash(readFileSync(source))).toBe(provenance.sourceSha256 ?? provenance.canonicalSha256)
    if (provenance.canonicalCell) {
      const [x, y, width, height] = provenance.canonicalCell
      expect([x, y]).toEqual([(clip.direction % 4) * 448, Math.floor(clip.direction / 4) * 448])
      expect([width, height]).toEqual(clip.reference)
      expect(provenance.sourceDimensions).toEqual([1792, 1792])
    }
    expect(clip.approval).toBe('QA_PENDING')
    if (clip.poses.includes('windup') && clip.poses.includes('hold')) {
      const prepared = clip.bones.filter(bone => bone.angles?.windup || bone.angles?.hold)
      expect(prepared.length).toBeGreaterThan(0)
      for (const bone of prepared) {
        expect(bone.angles?.windup).toBeDefined()
        expect(bone.angles?.hold).toBeDefined()
        expect(bone.angles!.windup!.at(-1)?.[1]).toBe(bone.angles!.hold![0]![1])
      }
    }
    if (provenance.packer) checkGeneratedClip(clip, provenance)
    else {
      expect(clip.native3x).toBe(false)
      expect(clip.poses).toEqual(legacyNorthRun ? ['run'] : ['idle'])
    }
    if (legacyNorthRun) {
      expect(clip.hero).toBe('shadowblade')
      expect(clip.direction).toBe(6)
      expect(clip.bones).toHaveLength(13)
      expect(clip.bones.filter(bone => bone.role === 'cloth')).toHaveLength(1)
      expect(clip.bones.filter(bone => bone.role === 'forearm')).toHaveLength(2)
      expect(clip.bones.filter(bone => bone.role === 'shin')).toHaveLength(2)
      expect(clip.atlas.every(size => size <= 1024)).toBe(true)
      expect(clip.reference).toEqual([930, 1045])
    } else if (northRun) {
      expect(clip.hero).toBe('shadowblade')
      expect(clip.direction).toBe(6)
      expect(clip.poses).toEqual(expect.arrayContaining(['idle', 'run']))
      const old = provenance.referenceRun!
      expect(old.supersedesReviewAtlasSha256).toBe('746287e6b3d1fd0c7943a3c061196ffdeddff13b51fc989a32126c2f946f76b5')
      expect(old.atlas.path).toBe('src/assets/es2/production/heroes/shadowblade/candidates/n-2026-11-24-batch-5/run-n-4frames@3x.webp')
      for (const source of [old.atlas, old.originalSheet]) {
        expect(hash(readFileSync(source.path))).toBe(source.sha256)
        expect(source.pixels.every(value => value > 1000)).toBe(true)
      }
      const shins = clip.bones.filter(bone => bone.role === 'shin')
      expect(shins).toHaveLength(2)
      for (const shin of shins) {
        expect(clip.bones[shin.parent]?.role).toBe('thigh')
        expect(shin.angles?.run?.length).toBeGreaterThanOrEqual(3)
        expect(clip.bones.some(bone => bone.role === 'foot' && clip.bones[bone.parent] === shin)).toBe(true)
      }
    }
    expect(clip.atlas[0] * clip.atlas[1] * 4).toBe(integrity?.decodedAtlasBytes ?? provenance.decodedBytesRgba8)
    expect(integrity?.decodedAlphaSha256 ?? provenance.alphaSha256).toMatch(hexDigest)
    checkWebp(join(root, dirname(file), 'hero-rig-atlas.webp'), clip.atlas,
      integrity?.webpBytes ?? provenance.bytes!, integrity?.webpSha256 ?? provenance.atlasSha256!)
  })

  it('keeps each uncalibrated material swatch review-only at its native crop dimensions', () => {
    const directory = join(root, 'overlap-materials')
    const { repairs } = JSON.parse(readFileSync(join(directory, 'underpaint.json'), 'utf8')) as { repairs: Array<{
      hero: string; file: string; status: string; native3x: boolean; decodedDimensions: number[]
      authoredPixels: number[]; proposedMaximumDisplay: number[]; alphaBounds: number[]; alphaSha256: string
      canonicalReference: string; canonicalReferenceSha256: string; sourcePngSha256: string
      cropFromOriginal: number[]; webpBytes: number; webpSha256: string
    }> }
    expect(repairs.map(repair => repair.hero).sort()).toEqual(heroIds)
    for (const repair of repairs) {
      expect(repair.status).toBe('QA_PENDING')
      expect(repair.native3x).toBe(false)
      expect(repair.alphaSha256).toMatch(hexDigest)
      expect(repair.sourcePngSha256).toMatch(hexDigest)
      expect(hash(readFileSync(repair.canonicalReference))).toBe(repair.canonicalReferenceSha256)
      for (const [i, size] of repair.decodedDimensions.entries()) {
        expect(repair.cropFromOriginal[i + 2]! - repair.cropFromOriginal[i]!).toBe(size)
        expect(repair.alphaBounds[i + 2]! - repair.alphaBounds[i]!).toBe(repair.authoredPixels[i])
        expect(repair.authoredPixels[i]).toBeGreaterThanOrEqual(repair.proposedMaximumDisplay[i]! * 3)
      }
      checkWebp(join(directory, repair.file), repair.decodedDimensions, repair.webpBytes, repair.webpSha256)
    }
  })
})
