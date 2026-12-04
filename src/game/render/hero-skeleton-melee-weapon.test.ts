import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { HeroAnimation } from './animation'
import { createFakeCtx } from './fakes'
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

function paint(clip: Clip, anim: HeroAnimation): ReadonlyMap<string, Matrix> {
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
  const rig = createHeroSkeleton([clip], true, () => image)
  expect(rig.draw(ctx, clip.hero, anim, 1)).toBe(true)
  expect(stack).toHaveLength(0)
  return draws
}

function limb(clip: Clip, name: string) { return clip.bones.find(b => b.name === name)! }

function bladeTip(m: Matrix, p: Point): Point {
  return [m[0] * p[0] + m[2] * p[1], m[1] * p[0] + m[3] * p[1]]
}

describe('authored Knight and Crimson Paladin weapon silhouettes', () => {
  for (const hero of ['knight', 'crimson-paladin'] as const) {
    for (const [direction, facing] of facings.entries()) {
      it(`${hero} ${facing} carries its sword diagonally and shows the directional cut`, () => {
        const root = hero === 'knight' ? facing === 'e' : facing === 'n'
        const clip = { ...JSON.parse(readFileSync(join('docs/art-review/es4-hero-rig', hero, root ? '' : facing, 'manifest.json'), 'utf8')), url: '/hero.webp' } as Clip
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
