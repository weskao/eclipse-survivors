import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import type { HeroAnimation } from './animation'
import { createFakeCtx } from './fakes'
import { createHeroSkeleton, type HeroRigClip } from './hero-skeleton'

const facings = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const
const casterCases = (['wizard', 'spirit-summoner'] as const).flatMap(hero =>
  facings.map((facing, direction) => ({
    hero, facing, direction,
    folder: (hero === 'wizard' && facing === 'e') || (hero === 'spirit-summoner' && facing === 's') ? '' : facing,
  })))

type Pose = 'idle' | 'run' | 'windup' | 'hold' | 'cast' | 'special'
type Joint = HeroRigClip['bones'][number] & { readonly name: string }
type Transform = readonly [x: number, y: number, rotation: number]
type Pair = readonly [x: number, y: number]

function angleAt(joint: Joint, pose: Pose, phase: number): number {
  const keys = joint.angles?.[pose]
  if (!keys) return 0
  if (phase <= 0) return keys[0]![1]
  if (phase >= 1) return keys.at(-1)![1]
  const index = keys.findIndex(([at]) => at >= phase)
  const [a, x] = keys[index - 1]!
  const [b, y] = keys[index]!
  return x + (y - x) * (phase - a) / (b - a)
}

it.each(casterCases)('$hero $facing carries and works its own staff through real draw ownership', ({ hero, folder, direction }) => {
  const path = join('docs/art-review/es4-hero-rig', hero, folder)
  const clip = JSON.parse(readFileSync(join(path, 'manifest.json'), 'utf8')) as Omit<HeroRigClip, 'bones'> & { readonly bones: readonly Joint[] }
  const { bones } = clip
  const root = bones.findIndex(joint => joint.parent < 0 && joint.role === 'torso')
  const grip = bones.findIndex(joint => joint.role === 'weapon' && joint.name.includes('grip'))
  const socket = bones.findIndex(joint => joint.launchSocket)
  expect([root, grip, socket].every(index => index >= 0)).toBe(true)
  const crown = bones[socket]!.parent
  const shaft = bones.flatMap((joint, i) => joint.parent === grip && joint.role === 'weapon' && joint.rect ? [i] : [])
  expect(shaft).toContain(crown)
  expect(bones[socket]!.rect).toBeUndefined()
  for (const i of shaft) expect(bones[i]!.pivot).toEqual(bones[grip]!.pivot)
  const [sx, sy] = [clip.display[0] / clip.reference[0], clip.display[1] / clip.reference[1]]
  function poseAt(pose: Pose, phase: number) {
    const world: Transform[] = []
    function project(i: number): Transform {
      if (world[i]) return world[i]!
      const joint = bones[i]!
      const [x, y] = joint.pivot
      const angle = angleAt(joint, pose, phase)
      if (joint.parent < 0) return world[i] = [x, y, angle]
      const [px, py, parentAngle] = project(joint.parent)
      const [ax, ay] = bones[joint.parent]!.pivot
      const [c, s] = [Math.cos(parentAngle), Math.sin(parentAngle)]
      const [vx, vy] = [x - ax, y - ay]
      return world[i] = [px + vx * c - vy * s, py + vx * s + vy * c, angle + parentAngle]
    }
    const feet = bones.flatMap((joint, index) => joint.role === 'foot' && !joint.rect &&
      (!joint.supportPoses || joint.supportPoses.includes(pose)) ? [index] : [])
    const ground = Math.max(...feet.map(i => bones[i]!.pivot[1])) - Math.max(...feet.map(i => project(i)[1]))
    const pos = (i: number): Pair => {
      const [x, y] = project(i)
      return [(x - clip.anchor[0]) * sx, 4 + (y - clip.anchor[1] + ground) * sy]
    }
    const gem = pos(socket)
    const hand = pos(grip)
    return { gem, hand, pitch: Math.atan2(gem[0] - hand[0], hand[1] - gem[1]), project, pos }
  }

  const faceX = Math.cos(direction * Math.PI / 4)
  const carrySide = Math.abs(faceX) > .2 ? Math.sign(faceX)
    : Math.sign(bones[grip]!.pivot[0] - bones[root]!.pivot[0])
  const minCarry = hero === 'wizard' ? Math.PI / 45 : Math.PI / 29
  for (let frame = 0; frame < 24; frame++) {
    const carry = poseAt('run', frame / 24)
    expect(carry.pitch * carrySide).toBeGreaterThan(minCarry)
    expect(Math.abs(carry.pitch)).toBeLessThan(Math.PI / 12)
    for (const i of shaft) {
      expect(carry.pos(i)).toEqual(carry.hand)
      expect(carry.project(i)[2]).toBeCloseTo(carry.project(crown)[2], 6)
    }
  }

  const hold = poseAt('hold', 1)
  const release = poseAt('cast', .105)
  const gemTravel = Math.hypot(hold.gem[0] - release.gem[0], hold.gem[1] - release.gem[1])
  expect(gemTravel).toBeGreaterThan(hero === 'wizard' ? 10 : 5)
  expect(poseAt('windup', 1).gem).toEqual(poseAt('hold', 0).gem)
  expect(hold.gem).toEqual(poseAt('cast', 0).gem)
  const special = poseAt('special', .37)
  const idle = poseAt('idle', 0)
  if (hero === 'wizard') {
    // An aimed release and a broader staff sweep, not the Summoner's lift.
    expect(Math.abs(release.pitch - hold.pitch)).toBeGreaterThan(.23)
    expect(Math.abs(special.pitch - poseAt('special', .18).pitch)).toBeGreaterThan(.43)
  } else {
    expect(idle.hand[1] - release.hand[1]).toBeGreaterThan(6)
    expect(idle.hand[1] - special.hand[1]).toBeGreaterThan(12)
    expect(Math.abs(special.pitch)).toBeLessThan(.19)
  }

  const image = { complete: true, naturalWidth: clip.atlas[0], naturalHeight: clip.atlas[1], src: '' } as HTMLImageElement
  const rig = createHeroSkeleton([{ ...clip, url: join(path, 'hero-rig-atlas.webp') }], true, () => image)
  const { ctx } = createFakeCtx()
  const base: HeroAnimation = { pose: 'cast', actionStage: 'release', phase: .105, frame: 1, count: 12, reducedMotion: false, direction }
  const arc = vi.spyOn(ctx, 'arc')
  for (const prep of ['windup', 'hold'] as const) {
    arc.mockClear()
    const phase = prep === 'hold' ? 0 : .6
    const gem = poseAt(prep, phase).gem
    expect(rig.draw(ctx, hero, { ...base, pose: 'idle', actionStage: prep, actionPhase: phase }, prep === 'hold' ? .5 : 0)).toBe(true)
    if (hero === 'wizard') {
      expect(arc).toHaveBeenCalledTimes(2)
      for (const [x, y] of arc.mock.calls) {
        expect(x).toBeCloseTo(gem[0], 6)
        expect(y).toBeCloseTo(gem[1], 6)
      }
    } else expect(arc).not.toHaveBeenCalled()
    expect(rig.launchSocket()).toBeUndefined()
  }
  arc.mockClear()
  expect(rig.draw(ctx, hero, base, 1)).toBe(true)
  expect(arc).not.toHaveBeenCalled()
  const launch = rig.launchSocket()
  expect(launch?.[0]).toBeCloseTo(release.gem[0], 6)
  expect(launch?.[1]).toBeCloseTo(release.gem[1], 6)
  expect(rig.draw(ctx, hero, { ...base, actionStage: 'recover', phase: .4 }, 1.2)).toBe(true)
  expect(rig.launchSocket()).toBeUndefined()
  expect(arc).not.toHaveBeenCalled()
})
