import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { sampleReviewStep, type ReviewStep } from './hero-run-projection'
import type { HeroRigClip } from './hero-skeleton'

const directions = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const
const clips = (['wizard', 'spirit-summoner'] as const).flatMap(hero => directions.map((facing, direction) => ({
  hero, facing, direction,
  folder: (hero === 'wizard' ? facing === 'e' : facing === 's') ? '' : facing,
})))
type Transform = readonly [x: number, y: number, rotation: number]
type RunTrack = readonly (readonly [phase: number, value: number])[]
type DepthBone = HeroRigClip['bones'][number] & { readonly runDepthScale?: RunTrack }

function runTrack(keys: RunTrack | undefined, phase: number, fallback: number): number {
  if (!keys) return fallback
  if (phase <= 0) return keys[0]![1]
  if (phase >= 1) return keys.at(-1)![1]
  const hi = keys.findIndex(([t]) => t >= phase)
  if (hi <= 0) return keys[hi === 0 ? 0 : keys.length - 1]![1]
  const [t0, a] = keys[hi - 1]!
  const [t1, b] = keys[hi]!
  return a + (b - a) * (phase - t0) / (t1 - t0)
}

function runProjection(clip: HeroRigClip, phase: number) {
  const world: Transform[] = []
  function at(index: number): Transform {
    if (world[index]) return world[index]!
    const bone = clip.bones[index]!
    const angle = runTrack(bone.angles?.run, phase, 0)
    const [x, y] = bone.pivot
    if (bone.parent < 0) return world[index] = [x, y, angle]
    const [px, py, pr] = at(bone.parent)
    const parent = clip.bones[bone.parent]! as DepthBone
    const [ax, ay] = parent.pivot
    const [dx, dy] = [x - ax, (y - ay) * runTrack(parent.runDepthScale, phase, 1)]
    const [s, c] = [Math.sin(pr), Math.cos(pr)]
    return world[index] = [px + dx * c - dy * s, py + dx * s + dy * c, pr + angle]
  }
  return clip.bones.map((_, index) => at(index))
}

it.each(clips)('$hero $facing plants each boot during a closed, depth-aware stride', ({ hero, folder, direction }) => {
  const path = join('docs/art-review/es4-hero-rig', hero, folder, 'manifest.json')
  const clip = JSON.parse(readFileSync(path, 'utf8')) as HeroRigClip & { relativeRunContact: boolean }
  expect(clip.direction).toBe(direction)
  expect(clip.relativeRunContact).toBe(true)
  const boots = clip.bones.flatMap((bone, i) => bone.role === 'foot' &&
    clip.bones[bone.parent]?.role === 'shin' ? [i] : [])
  expect(boots).toHaveLength(2)
  const scale = clip.display[1] / clip.reference[1]
  const support = [0, 0]
  const lateral = [[Infinity, -Infinity], [Infinity, -Infinity]]
  let aLift = 0
  let bLift = 0
  let bobs = [Infinity, -Infinity]
  const head = clip.bones.findIndex(bone => bone.role === 'head')
  for (let step = 0; step < 48; step++) {
    const frame = runProjection(clip, step / 48)
    const offsets = boots.map(index => (frame[index]![1] - clip.bones[index]!.pivot[1]) * scale)
    const rise = Math.max(...offsets)
    const stance = offsets[0]! > offsets[1]! ? 0 : 1
    support[stance] = support[stance]! + 1
    for (const [slot, index] of boots.entries()) {
      const x = frame[index]![0] * clip.display[0] / clip.reference[0]
      const extent = lateral[slot]!
      extent[0] = Math.min(extent[0]!, x)
      extent[1] = Math.max(extent[1]!, x)
    }
    aLift = Math.max(aLift, rise - offsets[0]!)
    bLift = Math.max(bLift, rise - offsets[1]!)
    const screenY = frame[head]![1] * scale - rise
    bobs = [Math.min(bobs[0]!, screenY), Math.max(bobs[1]!, screenY)]
  }
  expect(Math.min(...support)).toBeGreaterThan(17)
  // True profiles should read as a run, not alternate in place on the spot.
  if (direction === 0 || direction === 4) {
    for (const [left, right] of lateral) expect(right! - left!).toBeGreaterThan(24)
  }
  expect(aLift).toBeGreaterThan(3)
  expect(bLift).toBeGreaterThan(3)
  expect(bobs[1]! - bobs[0]!).toBeLessThan(6)
  const projected = (clip.bones as readonly DepthBone[]).filter(bone => bone.runDepthScale)
  expect(projected).toHaveLength(direction === 2 || direction === 6 ? 4 : 0)
  for (const bone of projected) {
    expect(['thigh', 'shin']).toContain(bone.role)
    expect(Math.min(...bone.runDepthScale!.map(([, value]) => value))).toBeGreaterThanOrEqual(.82)
    expect(Math.max(...bone.runDepthScale!.map(([, value]) => value))).toBeLessThanOrEqual(1.08)
    expect(Math.min(...bone.runDepthScale!.map(([, value]) => value))).toBeLessThan(.91)
    expect(bone.runDepthScale![0]![1]).toBe(bone.runDepthScale!.at(-1)![1])
  }
  expect(runProjection(clip, 1)).toEqual(runProjection(clip, 0))
})

it.each(['wizard', 'spirit-summoner'] as const)('%s keeps a stable authored head-to-boot scale through the turn', hero => {
  const heights = clips.filter(entry => entry.hero === hero).map(({ folder }) => {
    const path = join('docs/art-review/es4-hero-rig', hero, folder, 'manifest.json')
    const clip = JSON.parse(readFileSync(path, 'utf8')) as HeroRigClip
    // The crown crop and boot contact are character landmarks. Weapons, hair
    // length, trailing silk, and spell artwork must not set body scale.
    const crown = Math.min(...clip.bones.flatMap(bone =>
      bone.role === 'head' && bone.rect && bone.origin ? [bone.origin[1]] : []))
    const planted = Math.max(...clip.bones.flatMap(bone =>
      bone.role === 'foot' && clip.bones[bone.parent]?.role === 'shin' ? [bone.pivot[1]] : []))
    expect(Number.isFinite(crown) && Number.isFinite(planted)).toBe(true)
    return (planted - crown) * clip.display[1] / clip.reference[1]
  })
  const [min, max] = [Math.min(...heights), Math.max(...heights)]
  expect(heights).toHaveLength(8)
  expect(min).toBeGreaterThan(hero === 'wizard' ? 140 : 132)
  expect(max).toBeLessThan(hero === 'wizard' ? 143 : 136)
  expect(max - min).toBeLessThan(1.25)
})

const summonerClips = clips.filter(({ hero }) => hero === 'spirit-summoner')

it.each(summonerClips)('spirit-summoner $facing joins both elbows, knees, soles and the staff', ({ hero, folder }) => {
  const path = join('docs/art-review/es4-hero-rig', hero, folder, 'manifest.json')
  const { bones } = JSON.parse(readFileSync(path, 'utf8')) as HeroRigClip
  const torso = bones.findIndex(bone => bone.role === 'torso' && bone.parent === -1)
  const head = bones.filter(bone => bone.role === 'head')
  expect(head.length).toBeGreaterThan(0)
  expect(head.every(bone => bone.parent === torso && bone.pivot.join() === head[0]!.pivot.join())).toBe(true)

  const forearms = bones.filter(bone => bone.role === 'forearm')
  expect(forearms.map(bone => bone.side).sort()).toEqual([0, 1])
  const thighs = bones.filter(bone => bone.role === 'thigh')
  expect(thighs.map(bone => bone.side).sort()).toEqual([0, 1])
  const soles = bones.filter(bone => bone.role === 'foot' && !bone.supportPoses)
  expect(soles.map(bone => bone.side).sort()).toEqual([0, 1])
  for (const side of [0, 1]) {
    const elbow = forearms.find(bone => bone.side === side)!
    const shoulder = bones[elbow.parent]!
    expect(shoulder).toMatchObject({ role: 'weapon-arm', side, parent: torso })
    expect(elbow.rect).toBeDefined()
    expect(elbow.pivot).not.toEqual(shoulder.pivot)
    for (const pose of ['run', 'cast', 'special'] as const) {
      const angles = elbow.angles?.[pose]?.map(([, angle]) => angle) ?? []
      expect(Math.max(...angles) - Math.min(...angles), pose).toBeGreaterThan(.02)
    }
    const sole = soles.find(bone => bone.side === side)!
    const shin = bones[sole.parent]!
    const thigh = bones[shin.parent]!
    expect(sole.rect).toBeUndefined()
    expect(shin).toMatchObject({ role: 'shin', side })
    expect(thigh).toMatchObject({ role: 'thigh', side, parent: torso })
  }
  const clothContacts = bones.filter(bone => bone.supportPoses)
  expect(clothContacts).toHaveLength(1)
  expect(clothContacts[0]).toMatchObject({ role: 'foot', supportPoses: ['death'] })
  expect(bones[clothContacts[0]!.parent]?.role).toBe('cloth')

  const launch = bones.find(bone => bone.launchSocket)!
  const crown = bones[launch.parent]!
  const grip = bones[crown.parent]!
  expect(grip).toMatchObject({ role: 'weapon', side: 0 })
  expect(bones[grip.parent]).toBe(forearms.find(bone => bone.side === 0))
  expect(crown.pivot).toEqual(grip.pivot)
})

it.each(summonerClips.filter(({ direction }) => direction === 0 || direction === 4))(
  'spirit-summoner $facing plants both boots in world space and flexes knees forward', ({ hero, folder, direction }) => {
    const path = join('docs/art-review/es4-hero-rig', hero, folder, 'manifest.json')
    const clip = JSON.parse(readFileSync(path, 'utf8')) as HeroRigClip
    const [sx, sy] = [clip.display[0] / clip.reference[0], clip.display[1] / clip.reference[1]]
    const feet = clip.bones.flatMap((bone, index) => bone.role === 'foot' && !bone.supportPoses ? [index] : [])
    for (const index of feet) {
      const sole = clip.bones[index]!
      const shin = clip.bones[sole.parent]!
      const step = {} as ReviewStep
      const plantedX: number[] = [], plantedY: number[] = []
      let leastFlex = Infinity
      for (let frame = 0; frame < 100; frame++) {
        const phase = frame / 100
        const world = runProjection(clip, phase)
        const [x, y] = world[index]!
        const [kx, ky] = world[sole.parent]!
        const [hx, hy] = world[shin.parent]!
        // Signed cross product of the visible thigh and shin axes.
        const flex = (direction === 0 ? 1 : -1) * ((kx - hx) * (y - ky) - (ky - hy) * (x - kx))
        leastFlex = Math.min(leastFlex, flex)
        sampleReviewStep(step, hero, direction, phase, shin.side!)
        if (!step.planted) continue
        const correction = Math.max(...feet.map(i => world[i]![1] - clip.bones[i]!.pivot[1]))
        plantedX.push(x * sx - step.x)
        plantedY.push((y - sole.pivot[1] - correction) * sy)
      }
      expect(Math.max(...plantedX) - Math.min(...plantedX), sole.name).toBeLessThan(2.5)
      expect(Math.min(...plantedY), sole.name).toBeGreaterThan(-1.5)
      expect(leastFlex, sole.name).toBeGreaterThanOrEqual(-1)
    }
  },
)
