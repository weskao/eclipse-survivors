import type { HeroId } from '../types'
import type { HeroAnimation, HeroPose } from './animation'
import type { Ctx2D } from './ctx'
import { sampleGait, type GaitPose } from './gait'

type Point = readonly [number, number]
type Rect = readonly [number, number, number, number]
type RigPose = HeroPose | 'special' | 'windup' | 'hold'
type AngularTrack = ReadonlyArray<readonly [phase: number, radians: number]>
type Joint = 'torso' | 'head' | 'cloth' | 'weapon-arm' | 'forearm' | 'weapon' | 'thigh' | 'shin' | 'foot'
interface Bone {
  /** Parent and rest pivot in the untrimmed canonical reference image. */
  readonly parent: number
  readonly role: Joint
  readonly pivot: Point
  readonly rect?: Rect
  /** Destination width and height in reference pixels; defaults to the source crop size. */
  readonly drawSize?: Point
  readonly origin?: Point
  readonly side?: 0 | 1
  readonly motion?: number
  /** Authored local offsets from rest, sampled at the game's actual visual phase. */
  readonly angles?: Readonly<Partial<Record<RigPose, AngularTrack>>>
}

export interface HeroRigClip {
  readonly hero: HeroId
  readonly direction: number
  readonly approval: 'QA_PENDING' | 'APPROVED'
  readonly native3x: boolean
  readonly url: string
  readonly atlas: Point
  readonly display: Point
  readonly reference: Point
  readonly anchor: Point
  readonly poses: readonly RigPose[]
  /** Paint order is independent of the hierarchy solve order. */
  readonly bones: readonly Bone[]
}

type Transform = { x: number; y: number; rotation: number }
type PreparedAngles = ReadonlyMap<RigPose, ReadonlyArray<Float64Array | undefined>>
const rigPoses = new Set<RigPose>(['idle', 'run', 'attack', 'cast', 'dash', 'hurt', 'death', 'victory',
  'special', 'windup', 'hold'])
const loopingPoses = new Set<RigPose>(['idle', 'run', 'victory'])
const isPrepPose = (pose: RigPose | undefined): boolean => pose === 'windup' || pose === 'hold'

function prepareAngularTrack(value: unknown, pose: RigPose): Float64Array | undefined {
  if (!Array.isArray(value) || value.length < 2 || value.length > 16) return
  const keys = new Float64Array(value.length * 2)
  for (let i = 0; i < value.length; i++) {
    const key: unknown = value[i]
    if (!Array.isArray(key) || key.length !== 2) return
    const [phase, radians] = key
    if (!Number.isFinite(phase) || phase < 0 || phase > 1 || (i > 0 && phase <= keys[(i - 1) * 2]!) ||
      !Number.isFinite(radians) || Math.abs(radians) > Math.PI / 2) return
    keys[i * 2] = phase
    keys[i * 2 + 1] = radians
  }
  if (keys[0] !== 0 || keys[keys.length - 2] !== 1 ||
      (loopingPoses.has(pose) && keys[1] !== keys[keys.length - 1])) return
  return keys
}

function sampleAngularTrack(keys: Float64Array, phase: number): number {
  if (phase <= 0) return keys[1]!
  if (phase >= 1) return keys[keys.length - 1]!
  let low = 0, high = keys.length / 2 - 1
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (keys[mid * 2]! <= phase) low = mid
    else high = mid
  }
  const left = low * 2, right = high * 2
  const t = (phase - keys[left]!) / (keys[right]! - keys[left]!)
  const start = keys[left + 1]!, end = keys[right + 1]!
  return start + (end - start) * t
}

function prepare(clip: HeroRigClip) {
  const { bones, atlas: [width, height] } = clip
  // Large native sources stay in the DEV review cache; keep the production cap unchanged.
  const reviewNative = clip.approval === 'QA_PENDING' && clip.native3x
  const maxSide = reviewNative ? 1152 : 1024
  const maxBytes = (reviewNative ? 5 : 4) * 1024 * 1024
  if (!bones.length || bones.length > 32 || !clip.url || clip.direction < 0 || clip.direction > 7 ||
    !Number.isInteger(clip.direction) || width > maxSide || height > maxSide || width * height * 4 > maxBytes ||
    !Number.isInteger(width) || !Number.isInteger(height) || !clip.anchor.every(Number.isFinite) ||
    ![...clip.atlas, ...clip.display, ...clip.reference].every(n => Number.isFinite(n) && n > 0) ||
    clip.bones.every(bone => !bone.rect)) return null
  if (!Array.isArray(clip.poses) || clip.poses.length === 0) return null
  const poses = new Set<RigPose>(clip.poses)
  if (poses.size !== clip.poses.length || [...poses].some(pose => !rigPoses.has(pose))) return null
  const sx = clip.display[0] / clip.reference[0], sy = clip.display[1] / clip.reference[1]
  const visited = new Uint8Array(bones.length)
  const order: number[] = []
  const angles = new Map<RigPose, Array<Float64Array | undefined>>()
  function visit(index: number): boolean {
    const bone = bones[index]
    if (!bone || visited[index] === 1) return false
    if (visited[index] === 2) return true
    if (!bone.pivot.every(Number.isFinite) || !Number.isFinite(bone.motion ?? 1) ||
      !Number.isInteger(bone.parent) || bone.parent < -1) return false
    if (bone.drawSize !== undefined && (!bone.rect || !Array.isArray(bone.drawSize) || bone.drawSize.length !== 2 ||
        !Number.isFinite(bone.drawSize[0]) || !Number.isFinite(bone.drawSize[1]) ||
        bone.drawSize[0] <= 0 || bone.drawSize[1] <= 0)) return false
    if (bone.rect) {
      const [x, y, w, h] = bone.rect
      if (!bone.origin?.every(Number.isFinite) || !bone.rect.every(Number.isInteger) ||
        x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > width || y + h > height) return false
      const [drawWidth, drawHeight] = bone.drawSize ?? [w, h]
      if (clip.native3x && (w < 3 * (drawWidth * sx) || h < 3 * (drawHeight * sy))) return false
    }
    if (bone.angles !== undefined) {
      if (!bone.angles || typeof bone.angles !== 'object' || Array.isArray(bone.angles)) return false
      for (const [pose, track] of Object.entries(bone.angles)) {
        const key = pose as RigPose
        if (!poses.has(key)) return false
        const prepared = prepareAngularTrack(track, key)
        if (!prepared) return false
        let byBone = angles.get(key)
        if (!byBone) angles.set(key, byBone = new Array<Float64Array | undefined>(bones.length))
        byBone[index] = prepared
      }
    }
    visited[index] = 1
    if (bone.parent !== -1 && !visit(bone.parent)) return false
    visited[index] = 2
    order.push(index)
    return true
  }
  if (!bones.every((_, i) => visit(i))) return null
  return { clip, order, angles }
}

function localAngle(bone: Bone, anim: HeroAnimation, gait: GaitPose | null, travel: number): number {
  const p = anim.phase
  const pulse = Math.sin(Math.PI * p)
  const i = bone.side ?? 0
  const action = anim.pose === 'attack' || anim.pose === 'cast'
    ? anim.special ? pulse : anim.actionStage === 'release' ? .65 + .35 * Math.min(1, p / .22) : (1 - p) / .78
    : anim.pose === 'idle' || anim.pose === 'run'
      ? anim.actionStage === 'windup' ? -.28 : anim.actionStage === 'hold' ? -.4 : 0
      : 0
  const recoil = anim.pose === 'hurt' ? 1 - p : 0
  const collapse = anim.pose === 'death' ? p : 0
  const cheer = anim.pose === 'victory' ? pulse : 0
  const breathe = anim.pose === 'idle' ? Math.sin(p * 2 * Math.PI) : 0
  switch (bone.role) {
    case 'torso': return travel * ((gait?.lean ?? 0) + action * .08 - recoil * .17 + collapse * .4 - cheer * .06)
    case 'head': return -travel * ((gait?.lean ?? 0) * .45 + action * .06 + breathe * .02)
    case 'cloth': return travel * (gait ? gait.thigh[i] * .21 : breathe * .04 + action * .12)
    case 'weapon-arm': return travel * ((gait?.arm[i] ?? 0) * .60 + action * .29 + recoil * .12 - cheer * .22)
    case 'forearm': return travel * ((gait?.arm[i] ?? 0) * .21 + action * .36 + recoil * .08)
    case 'thigh': return -travel * ((gait?.thigh[i] ?? 0) + collapse * .38)
    case 'shin': return travel * ((gait?.knee[i] ?? 0) + collapse * .73)
    case 'foot': return travel * ((gait?.thigh[i] ?? 0) - (gait?.knee[i] ?? 0))
    case 'weapon': return 0
  }
}

const travelAxes = [1, .8, .65, -.8, -1, -.8, .65, .8]
function activePose(anim: HeroAnimation): RigPose {
  if (anim.special) return 'special'
  if ((anim.pose === 'idle' || anim.pose === 'run') && (anim.actionStage === 'windup' || anim.actionStage === 'hold')) {
    return anim.actionStage
  }
  return anim.pose
}

function createPlayer(clip: HeroRigClip, order: readonly number[], authoredAngles: PreparedAngles) {
  const { bones } = clip
  const world: Transform[] = bones.map(() => ({ x: 0, y: 0, rotation: 0 }))
  const angles = new Float64Array(bones.length)
  const from = new Float64Array(bones.length)
  const travel = travelAxes[clip.direction]!
  // Where the artist supplied unpainted plant markers they are the soles,
  // not the ankle pivots of the painted boot pieces. Do not mix the two.
  const hasSoles = bones.some(b => b.role === 'foot' && !b.rect)
  const support = bones.map(b => b.role === 'foot' && (!hasSoles || !b.rect))
  const restContact = Math.max(-Infinity, ...bones.flatMap((b, i) => support[i] ? [b.pivot[1]] : []))
  const sx = clip.display[0] / clip.reference[0], sy = clip.display[1] / clip.reference[1]
  let lastClock = NaN
  let start = -Infinity
  let blendSeconds = .10
  let previousPose: RigPose | undefined

  function paint(ctx: Ctx2D, image: HTMLImageElement, anim: HeroAnimation, clock: number, pose: RigPose, trackPhase: number): void {
    const tracks = authoredAngles.get(pose)
    const travelingPrep = anim.pose === 'run' && isPrepPose(pose)
    const runTracks = travelingPrep ? authoredAngles.get('run') : undefined
    if (!Number.isFinite(lastClock) || clock < lastClock || clock - lastClock > .25) {
      start = -Infinity
      blendSeconds = .10
    } else if (pose !== previousPose) {
      from.set(angles)
      start = clock
      // Hold can be a single sampled frame. The pose's first key joins the windup endpoint.
      // Fit a short release crossfade after owned prep without muting the brief launch.
      blendSeconds = tracks && pose === 'hold' ? 0 : tracks && pose === 'windup' ? .024
        : tracks && (pose === 'attack' || pose === 'cast') && anim.actionStage === 'release' && isPrepPose(previousPose) ? .032
          : pose === 'hurt' ? .038 : pose === 'dash' ? .048 : .10
    }
    lastClock = clock
    previousPose = pose
    const phase = blendSeconds === 0 ? 1 : Math.max(0, Math.min(1, (clock - start) / blendSeconds))
    const blend = phase * phase * (3 - 2 * phase)
    const gait = sampleGait(anim, false, true)
    let contact = -Infinity
    for (const i of order) {
      const bone = bones[i]!
      const frame = world[i]!
      const lowerBody = bone.role === 'thigh' || bone.role === 'shin' || bone.role === 'foot'
      const stride = travelingPrep && lowerBody
      const track = stride ? runTracks?.[i] : tracks?.[i]
      const target = track ? sampleAngularTrack(track, stride ? anim.phase : trackPhase) : localAngle(bone, anim, gait, travel) * (bone.motion ?? 1)
      const angle = from[i]! + (target - from[i]!) * blend
      angles[i] = angle
      const parent = world[bone.parent]
      if (parent) {
        const base = bones[bone.parent]!.pivot
        const dx = bone.pivot[0] - base[0], dy = bone.pivot[1] - base[1]
        const c = Math.cos(parent.rotation), s = Math.sin(parent.rotation)
        frame.x = parent.x + c * dx - s * dy
        frame.y = parent.y + s * dx + c * dy
        frame.rotation = parent.rotation + angle
      } else {
        frame.x = bone.pivot[0]
        frame.y = bone.pivot[1]
        frame.rotation = angle
      }
      if (support[i]) contact = Math.max(contact, frame.y)
    }
    const groundCorrection = Number.isFinite(contact) ? restContact - contact : 0
    ctx.save()
    ctx.translate(-clip.anchor[0] * sx, 4 - (clip.anchor[1] - groundCorrection) * sy)
    ctx.scale(sx, sy)
    for (let i = 0; i < bones.length; i++) {
      const { rect, origin, pivot, drawSize } = bones[i]!
      if (!rect || !origin) continue
      const frame = world[i]!
      const [x, y, w, h] = rect
      ctx.save()
      ctx.translate(frame.x, frame.y)
      ctx.rotate(frame.rotation)
      ctx.drawImage(image, x, y, w, h, origin[0] - pivot[0], origin[1] - pivot[1], drawSize?.[0] ?? w, drawSize?.[1] ?? h)
      ctx.restore()
    }
    ctx.restore()
  }
  return { paint, reset: () => { lastClock = NaN } }
}

function prepareApprovedClip(clip: HeroRigClip) {
  if (clip.approval !== 'APPROVED' || !clip.native3x ||
      clip.reference.some((n, i) => n < clip.display[i]! * 3)) return null
  return prepare(clip)
}

/** Exactly the renderer's production admission predicate; does not request an image. */
export function isValidApprovedHeroRigClip(clip: HeroRigClip): boolean {
  return prepareApprovedClip(clip) !== null
}

function hasAtlasSize(image: HTMLImageElement, width: number, height: number): boolean {
  return image.naturalWidth === width && image.naturalHeight === height
}

export const HERO_RIG_MAX_DECODED_CACHE_BYTES = 12 * 1024 * 1024

export interface HeroSkeletonCacheOptions {
  /** Opt-in aggregate RGBA atlas reservation ceiling, independent of per-file admission.
   * This does not measure transient decoding or the browser's internal image cache. */
  readonly maxDecodedBytes?: number
}

export function createHeroSkeleton(
  clips: readonly HeroRigClip[],
  allowReview = false,
  makeImage = () => new Image(),
  { maxDecodedBytes }: HeroSkeletonCacheOptions = {},
) {
  if (maxDecodedBytes !== undefined && (!Number.isSafeInteger(maxDecodedBytes) || maxDecodedBytes < 0 ||
      maxDecodedBytes > HERO_RIG_MAX_DECODED_CACHE_BYTES)) {
    throw new RangeError('Hero rig decoded cache budget must be an integer between 0 and 12 MiB')
  }
  const registry = new Map<HeroId, Map<number, NonNullable<ReturnType<typeof prepare>>>>()
  for (const clip of clips) {
    const prepared = clip.approval === 'APPROVED' ? prepareApprovedClip(clip) :
      allowReview && clip.approval === 'QA_PENDING' ? prepare(clip) : null
    if (!prepared) continue
    const directions = registry.get(clip.hero) ?? new Map()
    directions.set(clip.direction, prepared)
    registry.set(clip.hero, directions)
  }
  const maxDirections = 3
  const bounded = maxDecodedBytes !== undefined
  type CacheEntry = { image: HTMLImageElement; player: ReturnType<typeof createPlayer>; decodedBytes: number }
  const cache = new Map<number, CacheEntry>()
  // A broken asset should not reserve bytes or restart every animation frame.
  // At most eight tombstones exist in one hero's lifecycle.
  const failedDirections = new Set<number>()
  let reservedDecodedBytes = 0
  let previousHero: HeroId | undefined
  let previousDirection: number | undefined
  let lastClock = NaN
  function release(direction: number, entry: CacheEntry): void {
    if (cache.get(direction) !== entry) return // Obsolete asynchronous load event.
    cache.delete(direction)
    reservedDecodedBytes -= entry.decodedBytes
    if (bounded) {
      entry.image.onload = null
      entry.image.onerror = null
    }
    entry.image.src = ''
  }
  function reject(direction: number, entry: CacheEntry): void {
    if (cache.get(direction) !== entry) return
    failedDirections.add(direction)
    if (previousDirection === direction) previousDirection = undefined
    release(direction, entry)
  }
  function clear() {
    for (const [direction, entry] of cache) release(direction, entry)
    failedDirections.clear()
    previousHero = undefined
    previousDirection = undefined
    lastClock = NaN
  }
  return {
    clear,
    draw(ctx: Ctx2D, hero: HeroId, anim: HeroAnimation, clock: number): boolean {
      if (hero !== previousHero || clock < lastClock || anim.reducedMotion) clear()
      if (anim.reducedMotion || !Number.isFinite(clock) || !Number.isFinite(anim.phase)) {
        previousDirection = undefined
        return false
      }
      previousHero = hero
      lastClock = clock
      const ready = registry.get(hero)?.get(anim.direction)
      const pose = activePose(anim)
      const prep = isPrepPose(pose)
      const trackPhase = prep ? anim.actionPhase : anim.phase
      // Cyclic idle/run gait cannot stand in for a missing one-shot prep sample.
      if (!ready || !ready.clip.poses.includes(pose) || trackPhase === undefined ||
          (prep && (!Number.isFinite(trackPhase) || trackPhase < 0 || trackPhase > 1))) {
        previousDirection = undefined
        return false
      }
      const { direction } = anim
      const [width, height] = ready.clip.atlas
      let entry = cache.get(direction)
      if (!entry) {
        const decodedBytes = width * height * 4
        if (failedDirections.has(direction) || (maxDecodedBytes !== undefined && decodedBytes > maxDecodedBytes)) {
          previousDirection = undefined
          return false
        }
        // Evict before requesting or decoding the next atlas. Pending images
        // are already charged the full reservation, just like ready images.
        while (cache.size >= maxDirections ||
            (maxDecodedBytes !== undefined && reservedDecodedBytes + decodedBytes > maxDecodedBytes)) {
          const oldest = cache.keys().next().value!
          release(oldest, cache.get(oldest)!)
        }
        const image = makeImage()
        const pending: CacheEntry = { image, player: createPlayer(ready.clip, ready.order, ready.angles), decodedBytes }
        cache.set(direction, pending)
        reservedDecodedBytes += decodedBytes
        if (bounded) {
          image.onload = () => { if (!hasAtlasSize(image, width, height)) reject(direction, pending) }
          image.onerror = () => reject(direction, pending)
        }
        try {
          image.src = ready.clip.url
        } catch (error) {
          if (!bounded) {
            release(direction, pending)
            throw error
          }
          reject(direction, pending)
        }
        if (cache.get(direction) !== pending) {
          previousDirection = undefined
          return false
        }
        entry = pending
      }
      const { image } = entry
      if (!image.complete || !hasAtlasSize(image, width, height)) {
        if (bounded && image.complete) reject(direction, entry)
        previousDirection = undefined
        return false
      }
      // A different silhouette or the legacy fallback starts a fresh pose, not a blend across bodies.
      if (previousDirection !== anim.direction) {
        entry.player.reset()
        cache.delete(anim.direction)
        cache.set(anim.direction, entry)
      }
      previousDirection = anim.direction
      entry.player.paint(ctx, image, anim, clock, pose, trackPhase)
      return true
    },
  }
}
export type HeroSkeleton = ReturnType<typeof createHeroSkeleton>
