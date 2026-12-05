import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { createFakeCtx } from './fakes'
import { createDirectionalReviewRun } from './hero-run-projection'
import { createHeroSkeleton, type HeroRigClip } from './hero-skeleton'

const facings = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
const clips = facings.map(facing => {
  const path = 'docs/art-review/es4-hero-rig/wizard/' + (facing === 'e' ? '' : facing + '/')
  return { facing, clip: {
    ...JSON.parse(readFileSync(path + 'manifest.json', 'utf8')),
    url: path + 'hero-rig-atlas.webp',
  } as HeroRigClip }
})
type Bone = HeroRigClip['bones'][number]

it.each(clips)('$facing uses two thigh–shin–sole chains rooted at the pelvis', ({ clip }) => {
  const { bones } = clip
  const [torso] = bones.filter(bone => bone.role === 'torso')
  expect(torso?.parent).toBe(-1)
  expect(bones.filter(bone => bone.role === 'thigh')).toHaveLength(2)
  expect(bones.filter(bone => bone.role === 'shin')).toHaveLength(2)
  const soles = bones.filter(bone => bone.role === 'foot')
  expect(soles).toHaveLength(2)
  expect(bones.filter(bone => bone.role === 'head' && bones[bone.parent] === torso)).toHaveLength(1)
  expect(bones.filter(bone => bone.role === 'weapon-arm')).toHaveLength(2)
  expect(bones.filter(bone => bone.role === 'forearm')).toHaveLength(2)
  for (const side of [0, 1]) {
    const thigh = bones.find(bone => bone.role === 'thigh' && bone.side === side)
    const shin = bones.find(bone => bone.role === 'shin' && bone.side === side)
    expect(thigh?.rect).toBeDefined()
    expect(bones[thigh!.parent]).toBe(torso)
    expect(bones[shin!.parent]).toBe(thigh)
    const sole = soles.find(bone => bones[bone.parent] === shin)
    expect(sole).toBeDefined()
    expect(sole?.rect).toBeUndefined()
    expect(sole?.supportPoses).toBeUndefined()
    const forearm = bones.find(bone => bone.role === 'forearm' && bone.side === side)!
    expect(bones[forearm.parent]).toMatchObject({ role: 'weapon-arm', side })
    expect(bones[bones[forearm.parent]!.parent]).toBe(torso)
  }
  const staff = bones[bones.find(bone => bone.launchSocket)!.parent]!
  const grip = bones[staff.parent]!
  expect(staff.rect).toBeDefined()
  expect(grip.pivot).toEqual(staff.pivot)
  expect(bones[grip.parent]).toMatchObject({ role: 'forearm', side: 0 })
})

it.each(clips)('$facing bends both knees during the looping victory weight shift', ({ clip }) => {
  const legs = clip.bones.filter(bone => bone.role === 'thigh' || bone.role === 'shin')
  for (const joint of legs) {
    const track = joint.angles?.victory
    expect(track, joint.name).toBeDefined()
    const angles = track!.map(([, angle]) => angle)
    expect(Math.max(...angles) - Math.min(...angles), joint.name).toBeGreaterThan(.003)
    expect(angles[0]).toBe(angles.at(-1))
  }
})

function sampleRun(clip: HeroRigClip) {
  const { ctx } = createFakeCtx()
  const image = { complete: true, naturalWidth: clip.atlas[0], naturalHeight: clip.atlas[1], src: '' } as HTMLImageElement
  const rig = createHeroSkeleton([clip], true, () => image, { directionalReviewRun: createDirectionalReviewRun })
  const poses = new Map<string, { x: number; y: number; rotation: number; depth: number }>()
  let x = 0, y = 0, rotation = 0, depth = 1, ground = 0
  let translated = false
  ctx.translate = (dx, dy) => {
    if (!translated) ground = dy
    translated = true
    x = dx
    y = dy
    depth = 1
  }
  ctx.rotate = angle => { rotation = angle }
  ctx.scale = (horizontal, vertical) => { if (horizontal === 1) depth = vertical }
  ctx.drawImage = (_image: CanvasImageSource, ...rect: number[]) => { poses.set(rect.slice(0, 4).join(','), { x, y, rotation, depth }) }
  const [sx, sy] = [clip.display[0] / clip.reference[0], clip.display[1] / clip.reference[1]]
  return (phase: number) => {
    poses.clear()
    translated = false
    expect(rig.draw(ctx, 'wizard', { pose: 'run', direction: clip.direction,
      phase, frame: Math.floor(phase * 10), count: 10, reducedMotion: false }, 1 + phase, true)).toBe(true)
    return (bone: Bone, at = bone.pivot) => {
      const paint = poses.get(bone.rect!.join(','))!
      const dx = at[0] - bone.pivot[0], dy = (at[1] - bone.pivot[1]) * paint.depth
      return [
        (paint.x + dx * Math.cos(paint.rotation) - dy * Math.sin(paint.rotation)) * sx,
        (paint.y + dx * Math.sin(paint.rotation) + dy * Math.cos(paint.rotation)) * sy + ground,
      ] as const
    }
  }
}

it.each(clips.filter(({ clip }) => clip.direction % 4 !== 2))(
  '$facing follows forward knee flexion throughout the painted stride', ({ clip }) => {
    const pointAt = sampleRun(clip)
    const forward = Math.sign(Math.cos(clip.direction * Math.PI / 4))
    for (let frame = 0; frame < 80; frame++) {
      const phase = frame / 80
      const point = pointAt(phase)
      for (const sole of clip.bones.filter(bone => bone.role === 'foot')) {
        const shin = clip.bones[sole.parent]!
        const thigh = clip.bones[shin.parent]!
        const hip = point(thigh), knee = point(shin), foot = point(shin, sole.pivot)
        const ax = knee[0] - hip[0], ay = knee[1] - hip[1]
        const bx = foot[0] - knee[0], by = foot[1] - knee[1]
        // Allow a small apparent bend near straight for the two oblique profiles.
        const flexion = forward * Math.atan2(ax * by - ay * bx, ax * bx + ay * by)
        expect(flexion, `side ${shin.side}, phase ${phase}`).toBeGreaterThan(-.06)
      }
    }
  },
)

it.each(clips.filter(({ clip }) => clip.direction % 4 === 0))(
  '$facing keeps the planted sole fixed on the world floor', ({ clip }) => {
    const pointAt = sampleRun(clip)
    const forward = clip.direction === 0 ? 1 : -1
    const cycleDistance = 36 * Math.PI
    const soles = clip.bones.filter(bone => bone.role === 'foot')
    const sy = clip.display[1] / clip.reference[1]
    for (const sole of soles) {
      const shin = clip.bones[sole.parent]!
      const heelStrike = shin.side === 0 ? 0 : .5
      const initialX = pointAt(heelStrike)(shin, sole.pivot)[0]
      const floor = 4 + (sole.pivot[1] - clip.anchor[1]) * sy
      for (const elapsed of [.04, .09, .15, .21, .265]) {
        const [x, y] = pointAt(heelStrike + elapsed)(shin, sole.pivot)
        expect(Math.abs(x - initialX + forward * elapsed * cycleDistance)).toBeLessThan(1.5)
        expect(y).toBeCloseTo(floor, 0)
      }
    }
  },
)
