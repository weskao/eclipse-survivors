import type { HeroId } from '../types'
import type { drawHeroReviewCape, isHeroReviewCape } from './hero-review-cape'
import type { createDirectionalReviewRun } from './hero-run-projection'
import type { HeroAnimation, HeroPose } from './animation'
import type { Ctx2D } from './ctx'
import { sampleGait, type GaitPose } from './gait'

type Point = readonly [number, number]
type Rect = readonly [number, number, number, number]
type RigPose = HeroPose | 'special' | 'windup' | 'hold'
type AngularTrack = ReadonlyArray<readonly [phase: number, radians: number]>
type Joint = 'torso' | 'head' | 'cloth' | 'weapon-arm' | 'forearm' | 'weapon' | 'thigh' | 'shin' | 'foot'
interface Bone {
  readonly name?: string
  /** Parent and rest pivot in the untrimmed canonical reference image. */
  readonly parent: number
  readonly role: Joint
  readonly pivot: Point
  readonly rect?: Rect
  /** Texture page for a painted crop; the legacy primary page is 0. */
  readonly atlasPage?: 0 | 1
  /** Destination width and height in reference pixels; defaults to the source crop size. */
  readonly drawSize?: Point
  readonly origin?: Point
  readonly side?: 0 | 1
  readonly motion?: number
  /** Unpainted attachment for the bow nock or the caster's staff crystal. */
  readonly launchSocket?: true
  /** Unpainted secondary contacts (e.g. cloth touching down during a fall). */
  readonly supportPoses?: readonly RigPose[]
  readonly bowstring?: { readonly upper: Point; readonly lower: Point; readonly drawHand: number }
  /** Authored local offsets from rest, sampled at the game's actual visual phase. */
  readonly angles?: Readonly<Partial<Record<RigPose, AngularTrack>>>
  /** Authored projected limb or cloth depth in local Y; sampled only during run. */
  readonly runDepthScale?: ReadonlyArray<readonly [phase: number, scale: number]>
}

type AtlasPage = { readonly url: string; readonly atlas: Point }

export interface HeroRigClip extends AtlasPage {
  readonly hero: HeroId
  readonly direction: number
  readonly approval: 'QA_PENDING' | 'APPROVED'
  readonly native3x: boolean
  /** Optional second production texture. Both pages are admitted and loaded atomically. */
  readonly additionalAtlases?: readonly AtlasPage[]
  readonly display: Point
  readonly reference: Point
  /** Rear/three-quarter soles have different projected rest depths. */
  readonly relativeRunContact?: boolean
  readonly anchor: Point
  readonly poses: readonly RigPose[]
  /** Paint order is independent of the hierarchy solve order. */
  readonly bones: readonly Bone[]
}

type Transform = { x: number; y: number; rotation: number; depthScale: number }
type ReviewCape = { draw: typeof drawHeroReviewCape; select: typeof isHeroReviewCape }
type PreparedAngles = ReadonlyMap<RigPose, ReadonlyArray<Float64Array | undefined>>
const rigPoses = new Set<RigPose>(['idle', 'run', 'attack', 'cast', 'dash', 'hurt', 'death', 'victory',
  'special', 'windup', 'hold'])
const loopingPoses = new Set<RigPose>(['idle', 'run', 'victory'])
const isPrepPose = (pose: RigPose | undefined): boolean => pose === 'windup' || pose === 'hold'

function validBowstring(bone: Bone, clip: HeroRigClip, index: number): boolean {
  const string = bone.bowstring
  if (string === undefined) return true
  if (!string || clip.hero !== 'ranger' || bone.role !== 'weapon' || !bone.rect || !bone.origin ||
      !Number.isSafeInteger(string.drawHand) || string.drawHand === index || !clip.bones[string.drawHand] ||
      clip.bones[string.drawHand]!.rect !== undefined) return false
  const inside = (point: Point): boolean => Array.isArray(point) && point.length === 2 &&
    point.every((v, axis) => Number.isFinite(v) && v >= -16 && v <= clip.reference[axis]! + 16)
  if (!inside(string.upper) || !inside(string.lower)) return false
  return Math.hypot(string.upper[0] - string.lower[0], string.upper[1] - string.lower[1]) >= 6
}


function prepareTrack(value: unknown, pose: RigPose, minValue = -Math.PI / 2, maxValue = Math.PI / 2): Float64Array | undefined {
  if (!Array.isArray(value) || value.length < 2 || value.length > 16) return
  const keys = new Float64Array(value.length * 2)
  for (let i = 0; i < value.length; i++) {
    const key: unknown = value[i]
    if (!Array.isArray(key) || key.length !== 2) return
    const [phase, radians] = key
    if (!Number.isFinite(phase) || phase < 0 || phase > 1 || (i > 0 && phase <= keys[(i - 1) * 2]!) ||
      !Number.isFinite(radians) || radians < minValue || radians > maxValue) return
    keys[i * 2] = phase
    keys[i * 2 + 1] = radians
  }
  if (keys[0] !== 0 || keys[keys.length - 2] !== 1 ||
      (loopingPoses.has(pose) && keys[1] !== keys[keys.length - 1])) return
  return keys
}

function sampleTrack(keys: Float64Array, phase: number): number {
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
  const { bones, additionalAtlases } = clip
  // Large native sources stay in the DEV review cache; each production
  // texture retains the existing per-file limits even when a facing has two.
  const reviewNative = clip.approval === 'QA_PENDING' && clip.native3x
  const maxSide = reviewNative ? 1152 : 1024
  const maxBytes = (reviewNative ? 5 : 4) * 1024 * 1024
  if (!bones.length || bones.length > 32 || clip.direction < 0 || clip.direction > 7 ||
    !Number.isInteger(clip.direction) || !clip.anchor.every(Number.isFinite) ||
    ![...clip.display, ...clip.reference].every(n => Number.isFinite(n) && n > 0) ||
    (additionalAtlases !== undefined && (clip.approval !== 'APPROVED' ||
      !Array.isArray(additionalAtlases) || additionalAtlases.length !== 1))) return null
  const pages: AtlasPage[] = []
  const usedPages = new Set<number>()
  const urls = new Set<string>()
  let decodedBytes = 0
  for (const page of [clip, ...(additionalAtlases ?? [])]) {
    if (!page) return null
    const { url, atlas } = page
    if (typeof url !== 'string' || !url || urls.has(url) || !Array.isArray(atlas) || atlas.length !== 2) return null
    const [width, height] = atlas
    if (width === undefined || height === undefined || !Number.isInteger(width) || !Number.isInteger(height) ||
        width <= 0 || height <= 0 || width > maxSide || height > maxSide) return null
    const bytes = width * height * 4
    if (bytes > maxBytes) return null
    urls.add(url)
    // Use the same validated pages and dimensions for requests and draw
    // bounds, even if the caller later replaces its source metadata.
    pages.push({ url, atlas: [width, height] })
    decodedBytes += bytes
  }
  if (!Array.isArray(clip.poses) || clip.poses.length === 0) return null
  const poses = new Set<RigPose>(clip.poses)
  if (poses.size !== clip.poses.length || [...poses].some(pose => !rigPoses.has(pose))) return null
  const sx = clip.display[0] / clip.reference[0], sy = clip.display[1] / clip.reference[1]
  const visited = new Uint8Array(bones.length)
  const order: number[] = []
  const angles = new Map<RigPose, Array<Float64Array | undefined>>()
  const runDepth = new Array<Float64Array | undefined>(bones.length)
  function visit(index: number): boolean {
    const bone = bones[index]
    if (!bone || visited[index] === 1) return false
    if (visited[index] === 2) return true
    if (!bone.pivot.every(Number.isFinite) || !Number.isFinite(bone.motion ?? 1) ||
      !Number.isInteger(bone.parent) || bone.parent < -1) return false
    if (bone.supportPoses !== undefined && (bone.role !== 'foot' || bone.rect ||
        !Array.isArray(bone.supportPoses) || !bone.supportPoses.length ||
        new Set(bone.supportPoses).size !== bone.supportPoses.length ||
        bone.supportPoses.some((pose: RigPose) => !poses.has(pose)))) return false
    if (bone.drawSize !== undefined && (!bone.rect || !Array.isArray(bone.drawSize) || bone.drawSize.length !== 2 ||
        !Number.isFinite(bone.drawSize[0]) || !Number.isFinite(bone.drawSize[1]) ||
        bone.drawSize[0] <= 0 || bone.drawSize[1] <= 0)) return false
    if (bone.atlasPage !== undefined && (!bone.rect || (bone.atlasPage !== 0 && bone.atlasPage !== 1))) return false
    if (bone.rect) {
      const [x, y, w, h] = bone.rect
      const page = bone.atlasPage ?? 0
      const dimensions = pages[page]?.atlas
      if (!dimensions || !bone.origin?.every(Number.isFinite) || !bone.rect.every(Number.isInteger) ||
        x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > dimensions[0] || y + h > dimensions[1]) return false
      const [drawWidth, drawHeight] = bone.drawSize ?? [w, h]
      if (clip.native3x && (w < 3 * (drawWidth * sx) || h < 3 * (drawHeight * sy))) return false
      usedPages.add(page)
    }
    if (bone.runDepthScale !== undefined) {
      const cloth = bone.role === 'cloth' && bone.rect !== undefined
      if (!clip.native3x || !poses.has('run') || (!cloth && bone.role !== 'thigh' && bone.role !== 'shin')) return false
      const track = prepareTrack(bone.runDepthScale, 'run', cloth ? .70 : .82, 1.08)
      if (!track) return false
      if (clip.approval === 'APPROVED' && bone.rect) {
        let maximumDepth = 1 // Non-running poses retain their neutral depth.
        for (let i = 1; i < track.length; i += 2) maximumDepth = Math.max(maximumDepth, track[i]!)
        const sourceHeight = bone.rect[3]
        const authoredHeight = bone.drawSize?.[1] ?? sourceHeight
        // Local Y can rotate into either screen axis. Use the larger scale
        // so even the widest projected run sample retains native density.
        if (sourceHeight < 3 * authoredHeight * Math.max(sx, sy) * maximumDepth) return false
      }
      runDepth[index] = track
    }
    if (bone.angles !== undefined) {
      if (!bone.angles || typeof bone.angles !== 'object' || Array.isArray(bone.angles)) return false
      for (const [pose, track] of Object.entries(bone.angles)) {
        const key = pose as RigPose
        if (!poses.has(key)) return false
        const prepared = prepareTrack(track, key)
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
  if (bones.filter(b => b.launchSocket !== undefined).length > 1 ||
      bones.some(b => b.launchSocket !== undefined && (b.launchSocket !== true || b.rect || b.role !== 'weapon' ||
        clip.hero !== 'ranger' && clip.hero !== 'wizard' && clip.hero !== 'spirit-summoner')) ||
      bones.filter(b => b.bowstring !== undefined).length > 1 ||
      !bones.every((b, i) => validBowstring(b, clip, i) && visit(i)) || usedPages.size !== pages.length) return null
  return { clip, order, angles, runDepth, pages, decodedBytes }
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


/** Pixel-only cord. It follows the actual released pose, never writes shot state. */
function paintBowstring(ctx: Ctx2D, frame: Transform, bone: Bone,
  hand: Transform, pullWeight: number, inverseScale: number): void {
  const { upper, lower } = bone.bowstring!
  const c = Math.cos(frame.rotation), s = Math.sin(frame.rotation)
  const tx = upper[0] - bone.pivot[0], ty = upper[1] - bone.pivot[1]
  const bx = lower[0] - bone.pivot[0], by = lower[1] - bone.pivot[1]
  const ux = frame.x + tx * c - ty * s, uy = frame.y + tx * s + ty * c
  const lx = frame.x + bx * c - by * s, ly = frame.y + bx * s + by * c
  const mx = (ux + lx) / 2, my = (uy + ly) / 2
  const dx = hand.x - mx, dy = hand.y - my
  // Guard a corrupt or crossed pose from pulling the line off the body.
  const limit = .82 * Math.hypot(lx - ux, ly - uy)
  const weight = pullWeight * Math.min(1, limit / Math.max(1, Math.hypot(dx, dy)))
  ctx.save()
  ctx.strokeStyle = '#d9c7a4'
  ctx.lineWidth = .85 * inverseScale
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(ux, uy)
  if (weight > 0) ctx.lineTo(mx + dx * weight, my + dy * weight)
  ctx.lineTo(lx, ly)
  ctx.stroke()
  ctx.restore()
}

function createPlayer(clip: HeroRigClip, images: readonly HTMLImageElement[], order: readonly number[], authoredAngles: PreparedAngles, runDepth: readonly (Float64Array | undefined)[], continuousRunPrep: boolean, reviewRangerVolley: boolean, directionalRun?: ReturnType<typeof createDirectionalReviewRun>, reviewCape?: ReviewCape) {
  const { bones } = clip
  const primaryImage = images[0]!, secondaryImage = images[1]
  const world: Transform[] = bones.map(() => ({ x: 0, y: 0, rotation: 0, depthScale: 1 }))
  const angles = new Float64Array(bones.length)
  const from = new Float64Array(bones.length)
  const travel = travelAxes[clip.direction]!
  // Where the artist supplied unpainted plant markers they are the soles,
  // not the ankle pivots of the painted boot pieces. Do not mix the two.
  const hasSoles = bones.some(b => b.role === 'foot' && !b.rect)
  const support = bones.map(b => b.role === 'foot' && (!hasSoles || !b.rect))
  const launchIndex = bones.findIndex(b => b.launchSocket === true)
  const sx = clip.display[0] / clip.reference[0], sy = clip.display[1] / clip.reference[1]
  const inverseScale = 1 / Math.sqrt(sx * sy)
  let lastClock = NaN
  let start = -Infinity
  let blendSeconds = .10
  let previousPose: RigPose | undefined
  let wasRunning = false
  let runSince = 0, visualRunPhase = 0, releaseSince = -Infinity

  function paint(ctx: Ctx2D, anim: HeroAnimation, clock: number, pose: RigPose, trackPhase: number, continuingReviewRun = false, travelWind?: Point): Point | undefined {
    const sameStride = continuousRunPrep && wasRunning && anim.pose === 'run'
    const running = anim.pose === 'run'
    if (directionalRun || reviewCape) {
      const recent = Number.isFinite(lastClock) && clock >= lastClock && clock - lastClock <= .25
      if (!recent) releaseSince = -Infinity
      if (running) {
        if (!wasRunning || !recent) runSince = continuingReviewRun ? clock - .10 : clock
        visualRunPhase = anim.phase
      } else if (wasRunning && recent) releaseSince = clock
    }
    wasRunning = running
    const transition = directionalRun || reviewCape ? running ? Math.min(1, (clock - runSince + .025) / .10)
      : pose === 'idle' ? Math.max(0, 1 - (clock - releaseSince) / .10) : 0 : 0
    const runMix = transition * transition * (3 - 2 * transition)
    const runBody = directionalRun && runMix > 0 ? directionalRun.body(visualRunPhase) : undefined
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
        : tracks && (pose === 'attack' || pose === 'cast') && anim.actionStage === 'release' && (continuousRunPrep || isPrepPose(previousPose)) ? .032
          : tracks && pose === 'special' ? .045 : pose === 'hurt' ? .038 : pose === 'dash' ? .048 : .10
    }
    lastClock = clock
    previousPose = pose
    const phase = blendSeconds === 0 ? 1 : Math.max(0, Math.min(1, (clock - start) / blendSeconds))
    const blend = phase * phase * (3 - 2 * phase)
    const drawPhase = Math.max(0, Math.min(1, trackPhase))
    // Starfall's first visual arrow releases at .06 s of the .56 s body
    // animation. Only Ranger's reviewed cast should pull/release the cord.
    const qVolley = reviewRangerVolley && clip.hero === 'ranger' && pose === 'special'
    const takeUp = Math.min(1, drawPhase / .065)
    const qPull = qVolley ? takeUp * takeUp * (3 - 2 * takeUp) *
      Math.max(0, Math.min(1, (.125 - drawPhase) / .046)) : 0
    const stringPull = pose === 'hold' ? 1 : pose === 'windup' ? drawPhase * drawPhase * (3 - 2 * drawPhase) : qPull
    const gait = sampleGait(anim, false, true)
    const relative = clip.relativeRunContact === true && anim.pose === 'run'
    let contact = -Infinity, restContact = -Infinity
    for (const i of order) {
      const bone = bones[i]!
      const frame = world[i]!
      const depth = anim.pose === 'run' ? runDepth[i] : undefined
      frame.depthScale = depth ? sampleTrack(depth, anim.phase) : 1
      if (directionalRun && runMix > 0 && bone.role === 'cloth' && bone.rect) {
        const hang = directionalRun.clothDepth(visualRunPhase)
        // The loose cloth trails, but paired crop slices use one transform.
        frame.depthScale += (hang - frame.depthScale) * runMix
      }
      if (directionalRun && pose === 'run' && (bone.role === 'weapon-arm' || bone.role === 'forearm')) {
        frame.depthScale = 1 + (directionalRun.armDepth(i, visualRunPhase) - 1) * runMix
      }
      if (directionalRun && runMix > 0 && bone.role === 'torso' && (pose === 'run' || pose === 'idle')) {
        frame.depthScale = 1 + (directionalRun.torsoDepth() - 1) * runMix
      }
      const lowerBody = bone.role === 'thigh' || bone.role === 'shin' || bone.role === 'foot'
      const stride = travelingPrep && lowerBody
      const track = stride ? runTracks?.[i] : tracks?.[i]
      let target = track ? sampleTrack(track, stride ? anim.phase : trackPhase) : localAngle(bone, anim, gait, travel) * (bone.motion ?? 1)
      if (directionalRun && runMix > 0 && (pose === 'run' || pose === 'idle') &&
          (bone.role === 'torso' || bone.role === 'head' || bone.role === 'cloth' ||
            bone.role === 'weapon-arm' || bone.role === 'forearm')) {
        // Retain each direction's painted carry and inherited equipment.
        const authored = authoredAngles.get('run')?.[i]
        const center = authored ? (sampleTrack(authored, .25) + sampleTrack(authored, .75)) / 2 : 0
        const strength = bone.role === 'cloth' ? .82
          : clip.hero === 'shadowblade' && (bone.role === 'weapon-arm' || bone.role === 'forearm') ? .92 : .67
        const accent = directionalRun.accent(i, visualRunPhase)
        target += (center + accent - target) * strength * runMix
      }
      if (directionalRun && runMix > 0 && bone.role === 'weapon' && (pose === 'run' || pose === 'idle')) {
        target += directionalRun.gearAccent(i, visualRunPhase) * runMix
      }
      // Drawing a bow or priming a spell may change the upper half, but
      // entering or leaving prep cannot slow the moving feet mid-stance.
      const angle = sameStride && lowerBody ? target : from[i]! + (target - from[i]!) * blend
      angles[i] = angle
      const parent = world[bone.parent]
      if (parent) {
        const base = bones[bone.parent]!.pivot
        const dx = bone.pivot[0] - base[0], dy = (bone.pivot[1] - base[1]) * parent.depthScale
        const c = Math.cos(parent.rotation), s = Math.sin(parent.rotation)
        frame.x = parent.x + c * dx - s * dy
        frame.y = parent.y + s * dx + c * dy
        frame.rotation = parent.rotation + angle
      } else {
        frame.x = bone.pivot[0] + (bone.role === 'torso' ? (runBody?.[0] ?? 0) * runMix : 0)
        frame.y = bone.pivot[1] + (bone.role === 'torso' ? (runBody?.[1] ?? 0) * runMix : 0)
        frame.rotation = angle
      }
      if (directionalRun && runMix > 0 && pose === 'run' && bone.role === 'weapon') {
        const blade = directionalRun.bladeAngle(i, visualRunPhase)
        if (blade !== undefined) {
          const delta = blade - frame.rotation
          frame.rotation += Math.atan2(Math.sin(delta), Math.cos(delta)) * runMix
        }
      }
      if (support[i] && (!bone.supportPoses || bone.supportPoses.includes(pose))) {
        restContact = Math.max(restContact, relative ? 0 : bone.pivot[1])
        contact = Math.max(contact, frame.y - (relative ? bone.pivot[1] : 0))
      }
    }
    if (directionalRun && runMix > 0) directionalRun.feet(world, angles, visualRunPhase, runMix)
    // The solved sole already includes its ground-plane displacement. Do not
    // globally pin the lowest pixel again; that would erase depth travel.
    const groundCorrection = Number.isFinite(contact) ? (restContact - contact) * (directionalRun ? 1 - runMix : 1) : 0
    ctx.save()
    ctx.translate(-clip.anchor[0] * sx, 4 - (clip.anchor[1] - groundCorrection) * sy)
    ctx.scale(sx, sy)
    for (let i = 0; i < bones.length; i++) {
      const bone = bones[i]!
      const { rect, origin, pivot, drawSize, bowstring } = bone
      if (!rect || !origin) continue
      const image = bone.atlasPage === 1 ? secondaryImage! : primaryImage
      const frame = world[i]!
      const [x, y, w, h] = rect
      ctx.save()
      ctx.translate(frame.x, frame.y)
      ctx.rotate(frame.rotation)
      if (frame.depthScale !== 1) ctx.scale(1, frame.depthScale)
      const dx = origin[0] - pivot[0], dy = origin[1] - pivot[1]
      const dw = drawSize?.[0] ?? w, dh = drawSize?.[1] ?? h
      const capePainted = bone.role === 'cloth' && reviewCape?.select(clip.hero, bone.name) &&
        reviewCape.draw(ctx, image, rect, [dx, dy, dw, dh], clip.hero, clip.direction, visualRunPhase, runMix,
          [sx, sy * frame.depthScale], travelWind)
      if (!capePainted) ctx.drawImage(image, x, y, w, h, dx, dy, dw, dh)
      ctx.restore()
      if (bowstring) paintBowstring(ctx, frame, bone, world[bowstring.drawHand]!, stringPull, inverseScale)
    }
    ctx.restore()
    const charging = clip.hero === 'wizard' && isPrepPose(pose)
    const launching = qVolley || anim.actionStage === 'release' && (pose === 'attack' || pose === 'cast')
    if (launchIndex >= 0 && (charging || launching)) {
      const socket = world[launchIndex]!
      const x = (socket.x - clip.anchor[0]) * sx
      const y = 4 + (socket.y - clip.anchor[1] + groundCorrection) * sy
      if (charging) {
        // Use the solved crystal after foot correction; the charge and release
        // agree even while the upper body prepares during a moving stride.
        const power = pose === 'hold' ? 1 : drawPhase
        const radius = 2 + power * 2
        ctx.save()
        ctx.fillStyle = 'rgba(120, 171, 255, .24)'
        ctx.beginPath()
        ctx.arc(x, y, radius, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(223, 239, 255, .65)'
        ctx.beginPath()
        ctx.arc(x, y, radius * .38, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      if (launching) return [x, y]
    }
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

function hasAtlasSize(image: HTMLImageElement, page: AtlasPage): boolean {
  return image.naturalWidth === page.atlas[0] && image.naturalHeight === page.atlas[1]
}

// 1: all pages ready, 0: still pending, -1: an invalid complete page.
// Preserve a straight-line, allocation-free check for single-page frames.
function atlasState(images: readonly HTMLImageElement[], pages: readonly AtlasPage[]): -1 | 0 | 1 {
  const primary = images[0]!, secondary = images[1]
  const primaryReady = primary.complete
  if (primaryReady && !hasAtlasSize(primary, pages[0]!)) return -1
  if (!secondary) return primaryReady ? 1 : 0
  const secondaryReady = secondary.complete
  if (secondaryReady && !hasAtlasSize(secondary, pages[1]!)) return -1
  return primaryReady && secondaryReady ? 1 : 0
}

export const HERO_RIG_MAX_DECODED_CACHE_BYTES = 12 * 1024 * 1024

export interface HeroSkeletonCacheOptions {
  /** Opt-in aggregate RGBA atlas reservation ceiling, independent of per-file admission.
   * This does not measure transient decoding or the browser's internal image cache. */
  readonly maxDecodedBytes?: number
  /** Keep the original Shadowblade side-step artwork when this owning registry opts in. */
  readonly originalShadowbladeSideRun?: boolean
  /** Keep one immediately previous locomotion silhouette while an adjacent turn decodes. DEV only. */
  readonly steadyAdjacentTurns?: boolean
  /** QA: keep lower-body gait continuous while the upper body enters/leaves prep. */
  readonly continuousRunPrep?: boolean
  /** QA: sample the held longbow during the Starfall release. */
  readonly reviewRangerVolley?: boolean
  readonly directionalReviewRun?: typeof createDirectionalReviewRun
  readonly reviewCape?: ReviewCape
}

export function createHeroSkeleton(
  clips: readonly HeroRigClip[],
  allowReview = false,
  makeImage = () => new Image(),
  { maxDecodedBytes, originalShadowbladeSideRun = false, steadyAdjacentTurns = false, continuousRunPrep = false, reviewRangerVolley = false, directionalReviewRun, reviewCape }: HeroSkeletonCacheOptions = {},
) {
  if (maxDecodedBytes !== undefined && (!Number.isSafeInteger(maxDecodedBytes) || maxDecodedBytes < 0 ||
      maxDecodedBytes > HERO_RIG_MAX_DECODED_CACHE_BYTES)) {
    throw new RangeError('Hero rig decoded cache budget must be an integer between 0 and 12 MiB')
  }
  const registry = new Map<HeroId, Map<number, NonNullable<ReturnType<typeof prepare>>>>()
  let hasMultipage = false
  for (const clip of clips) {
    const prepared = clip.approval === 'APPROVED' ? prepareApprovedClip(clip) :
      allowReview && clip.approval === 'QA_PENDING' ? prepare(clip) : null
    if (!prepared) continue
    if (prepared.pages.length > 1) hasMultipage = true
    const directions = registry.get(clip.hero) ?? new Map()
    directions.set(clip.direction, prepared)
    registry.set(clip.hero, directions)
  }
  const maxDirections = 3
  // Preserve the legacy unbounded-by-bytes single-page DEV behavior. A
  // multipage catalog always reserves bytes before assigning either src.
  const byteLimit = maxDecodedBytes ?? (hasMultipage ? HERO_RIG_MAX_DECODED_CACHE_BYTES : undefined)
  const bounded = byteLimit !== undefined
  type CacheEntry = { images: readonly HTMLImageElement[]; player: ReturnType<typeof createPlayer>; decodedBytes: number }
  const cache = new Map<number, CacheEntry>()
  // A broken asset should not reserve bytes or restart every animation frame.
  // At most eight tombstones exist in one hero's lifecycle.
  const failedDirections = new Set<number>()
  let reservedDecodedBytes = 0
  let previousHero: HeroId | undefined
  let previousDirection: number | undefined
  let renderedSocket: Point | undefined
  let specialSocket: Point | undefined
  let lastClock = NaN
  let previousPaintClock = NaN
  let previousPaintPose: RigPose | undefined
  const turnGrace = .085
  function release(direction: number, entry: CacheEntry): void {
    if (cache.get(direction) !== entry) return // Obsolete asynchronous load event.
    cache.delete(direction)
    reservedDecodedBytes -= entry.decodedBytes
    for (const image of entry.images) {
      if (bounded) {
        image.onload = null
        image.onerror = null
      }
      if (image.src) image.src = ''
    }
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
    renderedSocket = undefined
    specialSocket = undefined
    lastClock = NaN
    previousPaintClock = NaN
    previousPaintPose = undefined
  }
  return {
    clear,
    launchSocket: () => renderedSocket,
    specialSocket: () => specialSocket,
    draw(ctx: Ctx2D, hero: HeroId, anim: HeroAnimation, clock: number, continuingReviewRun = false, travelWind?: Point): boolean {
      renderedSocket = undefined
      specialSocket = undefined
      if (hero !== previousHero || clock < lastClock || anim.reducedMotion) clear()
      if (anim.reducedMotion || !Number.isFinite(clock) || !Number.isFinite(anim.phase)) {
        previousDirection = undefined
        return false
      }
      previousHero = hero
      lastClock = clock
      if (originalShadowbladeSideRun && hero === 'shadowblade' && anim.pose === 'run' &&
          !anim.special && (anim.direction === 0 || anim.direction === 4)) {
        // Preserve the original footprint and step sequence without layering
        // two bodies. Reset entry to the next native pose when switching back.
        previousDirection = undefined
        return false
      }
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
      const { pages, decodedBytes } = ready
      let entry = cache.get(direction)
      if (!entry) {
        if (failedDirections.has(direction) || (byteLimit !== undefined && decodedBytes > byteLimit)) {
          previousDirection = undefined
          return false
        }
        // Evict complete facings before starting either page. Pending images
        // are charged the full reservation, just like ready images.
        while (cache.size >= maxDirections ||
            (byteLimit !== undefined && reservedDecodedBytes + decodedBytes > byteLimit)) {
          const oldest = cache.keys().next().value!
          release(oldest, cache.get(oldest)!)
        }
        const images = pages.map(() => makeImage())
        const pending: CacheEntry = { images, player: createPlayer(ready.clip, images, ready.order, ready.angles, ready.runDepth, allowReview && continuousRunPrep, allowReview && reviewRangerVolley, allowReview ? directionalReviewRun?.(ready.clip) : undefined, allowReview ? reviewCape : undefined), decodedBytes }
        cache.set(direction, pending)
        reservedDecodedBytes += decodedBytes
        try {
          for (let i = 0; i < pages.length && cache.get(direction) === pending; i++) {
            const image = images[i]!, page = pages[i]!
            if (bounded) {
              image.onload = () => { if (!hasAtlasSize(image, page)) reject(direction, pending) }
              image.onerror = () => reject(direction, pending)
            }
            image.src = page.url
          }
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
      const pageState = atlasState(entry.images, pages)
      if (pageState !== 1) {
        if (bounded && pageState === -1) reject(direction, entry)
        // Network/decode fallback should not flash an entirely different
        // character sheet on an ordinary 45° turn. Never hold stale aim for
        // an attack, or mask a missing image longer than the brief budget.
        if (allowReview && steadyAdjacentTurns && pageState === 0 && previousDirection !== undefined &&
            (pose === 'idle' || pose === 'run') && pose === previousPaintPose &&
            clock - previousPaintClock <= turnGrace &&
            (Math.abs(direction - previousDirection) === 1 || Math.abs(direction - previousDirection) === 7)) {
          const prior = cache.get(previousDirection)
          const artwork = registry.get(hero)?.get(previousDirection)
          if (prior && artwork?.clip.poses.includes(pose) && atlasState(prior.images, artwork.pages) === 1) {
            prior.player.paint(ctx, anim, clock, pose, trackPhase, continuingReviewRun, travelWind)
            return true
          }
        }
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
      previousPaintClock = clock
      previousPaintPose = pose
      const socket = entry.player.paint(ctx, anim, clock, pose, trackPhase, continuingReviewRun, travelWind)
      if (pose === 'special') specialSocket = socket
      else renderedSocket = socket
      return true
    },
  }
}
type RuntimeSkeleton = ReturnType<typeof createHeroSkeleton>
export type HeroSkeleton = Pick<RuntimeSkeleton, 'clear' | 'draw'> & Partial<Pick<RuntimeSkeleton, 'launchSocket' | 'specialSocket'>>
