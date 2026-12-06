import type { HeroId } from '../types'
import {
  createHeroSkeleton, HERO_RIG_MAX_DECODED_CACHE_BYTES, isValidApprovedHeroRigClip,
  type HeroRigClip, type HeroSkeleton,
} from './hero-skeleton'

type RigPose = HeroRigClip['poses'][number]
type ApprovedManifest = Omit<HeroRigClip, 'url' | 'additionalAtlases'> & {
  readonly asset: string
  readonly additionalAtlases?: readonly { readonly atlas: HeroRigClip['atlas']; readonly asset: string }[]
}

/**
 * The only production source. Populate with reviewed, explicit static imports
 * from src/assets/es4/approved-hero-rigs/{hero}/approved-native-rig-{facing}.{json,webp}.
 * Import the WebP and its optional -p2.webp as ?url. Never discover assets by glob or load a review manifest
 * before filtering: that would put the unapproved asset in the release bundle.
 */
const approvedRigImports: readonly ApprovedHeroRigImport[] = []
const approvedRoot = 'src/assets/es4/approved-hero-rigs/'
const facings = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const
const basicPose = {
  knight: 'attack', ranger: 'attack', wizard: 'cast',
  shadowblade: 'attack', 'crimson-paladin': 'attack', 'spirit-summoner': 'cast',
} as const satisfies Readonly<Record<HeroId, RigPose>>
const sharedPoses = ['idle', 'run', 'windup', 'hold', 'special', 'dash', 'hurt', 'death', 'victory'] as const
const jointRoles = new Set(['torso', 'head', 'cloth', 'weapon-arm', 'forearm', 'weapon', 'thigh', 'shin', 'foot'])
const manifestPathPattern = /^src\/assets\/es4\/approved-hero-rigs\/([a-z-]+)\/approved-native-rig-(e|se|s|sw|w|nw|n|ne)\.json$/

export interface ApprovedHeroRigImport {
  /** Source paths of the two explicit audited static imports, not request URLs. */
  readonly manifestPath: string
  readonly atlasPath: string
  readonly manifest: unknown
  readonly atlasUrl: string
  readonly additionalAtlasImports?: readonly { readonly atlasPath: string; readonly atlasUrl: string }[]
}

function isHeroId(value: unknown): value is HeroId {
  return typeof value === 'string' && Object.hasOwn(basicPose, value)
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function tuple(value: unknown, n: number): boolean {
  return Array.isArray(value) && value.length === n && value.every(Number.isFinite)
}

/** Shape guard for the runtime validator, which takes a typed clip, not raw JSON. */
function approvedManifest(value: unknown): value is ApprovedManifest {
  if (!record(value) || !isHeroId(value.hero) || value.approval !== 'APPROVED' || value.native3x !== true ||
      typeof value.asset !== 'string' || !Number.isInteger(value.direction) ||
      !tuple(value.atlas, 2) || !tuple(value.display, 2) || !tuple(value.reference, 2) || !tuple(value.anchor, 2) ||
      !Array.isArray(value.poses) || !value.poses.every(p => typeof p === 'string') || !Array.isArray(value.bones)) return false
  const pages = value.additionalAtlases
  if (pages !== undefined && (!Array.isArray(pages) || pages.length !== 1 ||
      !record(pages[0]) || typeof pages[0].asset !== 'string' || !tuple(pages[0].atlas, 2))) return false
  return value.bones.every(b => record(b) && typeof b.role === 'string' && jointRoles.has(b.role) &&
    Number.isInteger(b.parent) && tuple(b.pivot, 2) &&
    (b.rect === undefined || tuple(b.rect, 4)) &&
    (b.atlasPage === undefined || b.atlasPage === 0 || b.atlasPage === 1) &&
    (b.origin === undefined || tuple(b.origin, 2)) &&
    (b.drawSize === undefined || tuple(b.drawSize, 2)) &&
    (b.side === undefined || b.side === 0 || b.side === 1) &&
    (b.motion === undefined || Number.isFinite(b.motion)))
}

function approvedAtlasUrl(raw: unknown, importedPath: string, stem: string, secondary = false): string | undefined {
  if (typeof raw !== 'string' || !raw || /[\\%?#\s]/.test(raw)) return
  const environment = globalThis.location
  const here = environment?.protocol === 'http:' || environment?.protocol === 'https:'
    ? environment.href : 'https://approved-rig.invalid/'
  try {
    const url = new URL(raw, here)
    if (url.origin !== new URL(here).origin || url.username || url.password ||
        url.pathname.includes('/docs/') || url.pathname.includes('/art-review/')) return
    // Vite serves the exact source path in DEV and a local, hashed URL in a release build.
    if (url.pathname === '/' + importedPath) return url.href
    // A page-two filename is not a hashed primary filename.
    const name = secondary ? stem + '-p2' : stem + '(?!-p2(?:[-.]|$))'
    return new RegExp(`/assets/${name}(?:-[A-Za-z0-9_-]+)?\\.webp$`).test(url.pathname) ? url.href : undefined
  } catch {
    return undefined
  }
}

/** Idle can be the authored rig at rest; the other eight dynamics must move a
 * painted chain, while a deliberately static, non-neutral hold is also valid. */
function hasCompleteAuthoredCoverage(clip: HeroRigClip): boolean {
  const required = new Set<RigPose>([...sharedPoses, basicPose[clip.hero]])
  if (clip.poses.length !== required.size || new Set(clip.poses).size !== required.size ||
      clip.poses.some(p => !required.has(p))) return false
  // Already structurally validated, so indexes and angles are safe to inspect.
  const paintedChain = new Set<number>()
  for (const [index, bone] of clip.bones.entries()) {
    if (!bone.rect) continue
    for (let i = index; i >= 0 && !paintedChain.has(i); i = clip.bones[i]!.parent) paintedChain.add(i)
  }
  const paintedBones = [...paintedChain].map(i => clip.bones[i]!)
  for (const pose of required) {
    if (pose === 'idle') continue
    if (!paintedBones.some(bone => {
      const track = bone.angles?.[pose]
      return track?.some(([, angle]) => pose === 'hold' ? angle !== 0 : angle !== track[0]![1])
    })) return false
  }
  return true
}

/** All eight exact facings qualify atomically per hero. A bad or duplicate
 * declared entry invalidates that hero, not unrelated complete catalogs. */
export function selectApprovedHeroRigClips(entries: readonly ApprovedHeroRigImport[]): HeroRigClip[] {
  const groups = new Map<HeroId, Map<number, HeroRigClip>>()
  const owners = new Map<string, HeroId>()
  const blocked = new Set<HeroId>()
  for (const entry of entries) {
    const declared = record(entry.manifest) && isHeroId(entry.manifest.hero) ? entry.manifest.hero : undefined
    const sourceHero = manifestPathPattern.exec(entry.manifestPath)?.[1]
    if (!declared || sourceHero !== declared || !approvedManifest(entry.manifest)) {
      if (declared) blocked.add(declared)
      if (isHeroId(sourceHero)) blocked.add(sourceHero)
      continue
    }
    const manifest = entry.manifest
    const facing = facings[manifest.direction]
    const stem = `approved-native-rig-${facing}`
    const prefix = `${approvedRoot}${declared}/${stem}`
    if (!facing || entry.manifestPath !== `${prefix}.json` ||
        entry.atlasPath !== `${prefix}.webp` || manifest.asset !== `${stem}.webp`) {
      blocked.add(declared)
      continue
    }
    const rawUrl = entry.atlasUrl
    const url = approvedAtlasUrl(rawUrl, prefix + '.webp', stem)
    const group = groups.get(declared) ?? new Map<number, HeroRigClip>()
    const { additionalAtlases: pages, ...clipManifest } = manifest
    const imports = entry.additionalAtlasImports
    if (!url || group.has(manifest.direction) ||
        (pages ? (!Array.isArray(imports) || imports.length !== 1) : imports !== undefined)) {
      blocked.add(declared)
      continue
    }
    const urls = [url]
    let additional: HeroRigClip['additionalAtlases']
    if (pages) {
      const page = pages[0]!, pair = imports![0]
      const atlasPath = prefix + '-p2.webp'
      const rawPageUrl = pair?.atlasUrl
      const pageUrl = pair?.atlasPath === atlasPath && page.asset === stem + '-p2.webp'
        ? approvedAtlasUrl(rawPageUrl, atlasPath, stem, true) : undefined
      if (!pageUrl || pageUrl === url) {
        blocked.add(declared)
        continue
      }
      urls.push(pageUrl)
      additional = [{ atlas: page.atlas, url: pageUrl }]
    }
    const duplicateOwners = urls.flatMap(page => owners.get(page) ?? [])
    if (duplicateOwners.length) {
      for (const owner of duplicateOwners) blocked.add(owner)
      blocked.add(declared)
      continue
    }
    const clip: HeroRigClip = {
      ...clipManifest, url, ...(additional ? { additionalAtlases: additional } : {}),
    }
    if (!isValidApprovedHeroRigClip(clip) || !hasCompleteAuthoredCoverage(clip)) {
      blocked.add(declared)
      continue
    }
    for (const page of urls) owners.set(page, declared)
    group.set(clip.direction, clip)
    groups.set(declared, group)
  }
  return [...groups]
    .filter(([hero, group]) => !blocked.has(hero) && group.size === facings.length)
    .flatMap(([, group]) => [...group.values()].sort((a, b) => a.direction - b.direction))
}

export function createApprovedHeroSkeleton(): HeroSkeleton | undefined {
  const clips = selectApprovedHeroRigClips(approvedRigImports)
  return clips.length ? createHeroSkeleton(clips, false, undefined, {
    maxDecodedBytes: HERO_RIG_MAX_DECODED_CACHE_BYTES,
    originalShadowbladeSideRun: true,
  }) : undefined
}

