import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { HeroAnimation } from './animation'
import { createFakeCtx } from './fakes'
import { createDirectionalReviewRun } from './hero-run-projection'
import { createHeroSkeleton, type HeroRigClip } from './hero-skeleton'

const facings = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const
// Measured from the opaque distal blade samples of the native review atlases.
// Positions are local reference pixels from each existing anatomical sword pivot.
const tips = {
  knight: [[-.13, 231.63], [-.13, 179.46], [-.13, 179.46], [-.13, 180.43],
    [-1.15, 188.2], [-.13, 182.37], [-.17, 142.19], [.43, 184.33]],
  'crimson-paladin': [[-158.82, 258.3], [-155.96, 247.49], [-158.99, 251.49], [-155.05, 244.69],
    [-164.68, 226.86], [-139.76, 129.49], [-131.8, 216.42], [129.32, 239.8]],
} as const
type Point = readonly [number, number]
type Matrix = readonly [number, number, number, number, number, number]
type Clip = Omit<HeroRigClip, 'bones'> & { bones: readonly (HeroRigClip['bones'][number] & { readonly name: string })[] }

function paint(clip: Clip, anim: HeroAnimation, projectedRun = false): ReadonlyMap<string, Matrix> {
  const { ctx } = createFakeCtx()
  const stack: Matrix[] = []
  let m: Matrix = [1, 0, 0, 1, 0, 0]
  const draws = new Map<string, Matrix>()
  ctx.save = () => stack.push(m)
  ctx.restore = () => { m = stack.pop()! }
  ctx.translate = (x, y) => { m = [m[0], m[1], m[2], m[3], m[4] + m[0] * x + m[2] * y, m[5] + m[1] * x + m[3] * y] }
  ctx.scale = (x, y) => { m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]] }
  ctx.rotate = (a) => {
    const c = Math.cos(a), s = Math.sin(a)
    m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, m[2] * c - m[0] * s, m[3] * c - m[1] * s, m[4], m[5]]
  }
  ctx.drawImage = (...args: unknown[]) => { draws.set(args.slice(1, 5).join(','), m) }
  const image = new Image()
  Object.defineProperties(image, { complete: { value: true }, naturalWidth: { value: clip.atlas[0] }, naturalHeight: { value: clip.atlas[1] } })
  const rig = createHeroSkeleton([clip], true, () => image, {
    directionalReviewRun: projectedRun ? createDirectionalReviewRun : undefined,
  })
  expect(rig.draw(ctx, clip.hero, anim, 1, projectedRun)).toBe(true)
  expect(stack).toHaveLength(0)
  return draws
}

function limb(clip: Clip, name: string) { return clip.bones.find(b => b.name === name)! }

function bladeTip(m: Matrix, p: Point): Point {
  return [m[0] * p[0] + m[2] * p[1], m[1] * p[0] + m[3] * p[1]]
}

function readClip(hero: keyof typeof tips, facing: typeof facings[number]): Clip {
  const root = hero === 'knight' ? facing === 'e' : facing === 'n'
  const file = join('docs/art-review/es4-hero-rig', hero, root ? '' : facing, 'manifest.json')
  return { ...JSON.parse(readFileSync(file, 'utf8')), url: '/hero.webp' }
}

describe('authored Knight and Crimson Paladin weapon silhouettes', () => {
  for (const hero of ['knight', 'crimson-paladin'] as const) {
    for (const [direction, facing] of facings.entries()) {
      it(`${hero} ${facing} carries its sword diagonally and shows the directional cut`, () => {
        const clip = readClip(hero, facing)
        expect(clip.direction).toBe(direction)
        const sword = limb(clip, 'sword')
        const key = sword.rect!.join(',')
        expect(sword.pivot).toEqual(clip.bones[sword.parent]!.pivot)
        const anim = { direction, frame: 0, count: 10, phase: 0, reducedMotion: false } as const
        const tip = tips[hero][direction]!
        for (let i = 0; i <= 48; i++) {
          const transform = paint(clip, { ...anim, pose: 'run', phase: i / 48 }).get(key)!
          const [dx, dy] = bladeTip(transform, tip)
          expect(dy).toBeGreaterThan(0)
          expect(Math.atan2(Math.abs(dx), dy) * 180 / Math.PI).toBeGreaterThan(30)
          expect(transform[5] + dy).toBeLessThan(0)
        }
        const hold = paint(clip, { ...anim, pose: 'idle', actionStage: 'hold', actionPhase: 1 })
        const release = paint(clip, { ...anim, pose: 'attack', phase: .20, actionStage: 'release' })
        const heldBlade = bladeTip(hold.get(key)!, tip)
        const cut = bladeTip(release.get(key)!, tip)
        expect(Math.hypot(cut[0] - heldBlade[0], cut[1] - heldBlade[1])).toBeGreaterThan(5)
        const octant = direction * Math.PI / 4
        expect(Math.cos(octant) * cut[0] + Math.sin(octant) * cut[1]).toBeGreaterThan(10)
        if (hero === 'crimson-paladin' && (facing === 'e' || facing === 'ne')) {
          // A nearby pair of early keys used to rotate the blade nearly 180°
          // in one display tick. Check the painted blade, not one joint.
          const angles = [0, .065, .12, .18, .235].map(phase => {
            const m = paint(clip, { ...anim, pose: 'attack', phase, actionStage: 'release' }).get(key)!
            const [x, y] = bladeTip(m, tip)
            return Math.atan2(y, x)
          })
          for (let k = 1; k < angles.length; k++) {
            const delta = angles[k]! - angles[k - 1]!
            expect(Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)))).toBeLessThan(1.62)
          }
        }
        if (hero === 'crimson-paladin') {
          const shield = limb(clip, 'shield')
          expect(shield.pivot).toEqual(clip.bones[shield.parent]!.pivot)
          const idle = paint(clip, { ...anim, pose: 'idle' })
          const shieldKey = shield.rect!.join(',')
          expect(hold.get(shieldKey)![5]).toBeLessThan(idle.get(shieldKey)![5] - 2)
        }
      })
    }
  }
})

describe('Crimson Paladin directional motion', () => {
  const clips = facings.map(facing => readClip('crimson-paladin', facing))
  const animation = (clip: Clip, phase: number, pose: HeroAnimation['pose'] = 'run'): HeroAnimation =>
    ({ direction: clip.direction, frame: 0, count: 10, phase, reducedMotion: false, pose })
  function point(paints: ReadonlyMap<string, Matrix>, bone: Clip['bones'][number], pivot = bone.pivot): Point {
    const matrix = paints.get(bone.rect!.join(','))!
    const [x, y] = bladeTip(matrix, [pivot[0] - bone.pivot[0], pivot[1] - bone.pivot[1]])
    return [matrix[4] + x, matrix[5] + y]
  }

  it.each(facings)('%s keeps the same joint chains and anatomical grips', facing => {
    const { bones } = clips[facings.indexOf(facing)]!
    const roles = ['cloth', 'foot', 'foot', 'forearm', 'forearm', 'head', 'shin', 'shin',
      'thigh', 'thigh', 'torso', 'weapon', 'weapon', 'weapon', 'weapon', 'weapon-arm', 'weapon-arm']
    expect(bones.map(b => b.role).sort()).toEqual(roles)
    for (const sole of bones.filter(b => b.role === 'foot')) {
      expect(sole.rect).toBeUndefined()
      const shin = bones[sole.parent]!
      const thigh = bones[shin.parent]!
      expect([shin.role, thigh.role, bones[thigh.parent]!.role]).toEqual(['shin', 'thigh', 'torso'])
      expect([shin.side, thigh.side]).toEqual([sole.side, sole.side])
    }
    for (const gear of bones.filter(b => b.name === 'sword' || b.name === 'shield')) {
      const grip = bones[gear.parent]!
      const forearm = bones[grip.parent]!
      const arm = bones[forearm.parent]!
      expect([grip.role, forearm.role, arm.role, bones[arm.parent]!.role])
        .toEqual(['weapon', 'forearm', 'weapon-arm', 'torso'])
      const side = gear.name === 'sword' ? 0 : 1
      const gaitSide = facing === 'nw' ? 1 - side : side
      expect([grip.side, forearm.side, arm.side]).toEqual([gaitSide, gaitSide, gaitSide])
      expect(gear.pivot).toEqual(grip.pivot)
    }
  })

  it.each(['e', 'se', 'sw', 'w', 'nw', 'ne'] as const)('%s keeps running knee flexion on the forward side', facing => {
    const clip = clips[facings.indexOf(facing)]!
    const forward = Math.sign(Math.cos(clip.direction * Math.PI / 4))
    for (let i = 0; i <= 64; i++) {
      const paints = paint(clip, animation(clip, i / 64), true)
      for (const sole of clip.bones.filter(b => b.role === 'foot')) {
        const shin = clip.bones[sole.parent]!, thigh = clip.bones[shin.parent]!
        const hip = point(paints, thigh), knee = point(paints, shin), foot = point(paints, shin, sole.pivot)
        const ux = knee[0] - hip[0], uy = knee[1] - hip[1], vx = foot[0] - knee[0], vy = foot[1] - knee[1]
        const bend = (ux * vy - uy * vx) / (Math.hypot(ux, uy) * Math.hypot(vx, vy))
        expect(forward * bend, `${facing} ${shin.name} at ${i}/64`).toBeGreaterThanOrEqual(-.06)
      }
    }
  })

  it.each(['e', 'w'] as const)('%s plants the stance foot and counters with a braced shield', facing => {
    const clip = clips[facings.indexOf(facing)]!
    const forward = facing === 'e' ? 1 : -1
    for (const sole of clip.bones.filter(b => b.role === 'foot')) {
      const shin = clip.bones[sole.parent]!
      const gear = clip.bones.find(b => b.side === sole.side && b.rect && b.role === 'weapon')!
      const grip = clip.bones[gear.parent]!, forearm = clip.bones[grip.parent]!, arm = clip.bones[forearm.parent]!
      const torso = clip.bones[arm.parent]!
      const samples = Array.from({ length: 13 }, (_, index) => {
        const stancePhase = .018 + .019 * index
        const phase = stancePhase + .5 * sole.side!
        const paints = paint(clip, animation(clip, phase), true)
        const [x, y] = point(paints, shin, sole.pivot)
        const hand = point(paints, gear)[0] - point(paints, torso, arm.pivot)[0]
        return { x: x + forward * stancePhase * Math.PI * 36, y, hand }
      })
      const span = (coordinate: 'x' | 'y') => Math.max(...samples.map(p => p[coordinate])) - Math.min(...samples.map(p => p[coordinate]))
      expect(span('x'), `${facing} ${shin.name} horizontal sole drift`).toBeLessThan(1.25)
      expect(span('y'), `${facing} ${shin.name} vertical sole drift`).toBeLessThan(.75)
      expect(forward * (samples.at(-1)!.hand - samples[0]!.hand), gear.name).toBeGreaterThan(1)
    }
  })

  it.each(['w', 'nw', 'n'] as const)('%s releases smoothly from the held sword angle', facing => {
    const clip = clips[facings.indexOf(facing)]!
    const sword = limb(clip, 'sword').rect!.join(',')
    const phases = [0, .045, .085, .125, .17]
    const blade = (pose: HeroAnimation) => {
      const [a, b] = paint(clip, pose).get(sword)!
      return Math.atan2(b, a)
    }
    const held = blade({ ...animation(clip, 0, 'idle'), actionStage: 'hold', actionPhase: 1 })
    const angles = phases.map(phase => blade({ ...animation(clip, phase, 'attack'), actionStage: 'release' }))
    expect(angles[0]).toBeCloseTo(held, 4)
    for (let i = 1; i < angles.length; i++) {
      const forward = facing === 'n' ? -1 : 1
      expect(forward * (angles[i]! - angles[i - 1]!), `${facing} at ${phases[i]}`).toBeGreaterThanOrEqual(-.04)
    }
    expect(Math.abs(angles.at(-1)! - held)).toBeGreaterThan(.3)
  })
})
