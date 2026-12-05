import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { createFakeCtx } from './fakes'
import { createHeroSkeleton, type HeroRigClip } from './hero-skeleton'
import { createDirectionalReviewRun } from './hero-run-projection'

const facings = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const
const clips = facings.map((face, direction) => ({
  ...JSON.parse(readFileSync(
    `docs/art-review/es4-hero-rig/knight/${direction === 0 ? '' : face + '/'}manifest.json`, 'utf8',
  )),
  url: `/${face}.webp`,
}) as HeroRigClip)

it.each(clips)('knight octant $direction uses the same painted limbs and sole contacts', clip => {
  const { bones } = clip
  const root = bones.findIndex(bone => bone.parent === -1)
  expect(bones[root]?.role).toBe('torso')
  expect(bones).toHaveLength(17)
  expect(bones.filter(bone => bone.role === 'head').map(bone => bone.parent)).toEqual([root])
  for (const side of [0, 1]) {
    const soles = bones.filter(bone => bone.role === 'foot' && !bone.rect && bone.side === side)
    expect(soles).toHaveLength(1)
    const boot = bones[soles[0]!.parent]!
    const shin = bones[boot.parent]!
    const thigh = bones[shin.parent]!
    for (const [part, role] of [[boot, 'foot'], [shin, 'shin'], [thigh, 'thigh']] as const) {
      expect(part).toMatchObject({ role, side })
      expect(part.rect).toBeDefined()
    }
    expect(thigh.parent).toBe(root)
    const forearm = bones.find(bone => bone.role === 'forearm' && bone.side === side)!
    const upper = bones[forearm.parent]!
    expect(upper).toMatchObject({ role: 'weapon-arm', side, parent: root })
    const flex = shin.angles!.run!.map(([, angle]) => angle)
    expect(Math.max(...flex) - Math.min(...flex)).toBeGreaterThan(.3)
  }
  const sword = bones.find(bone => bone.role === 'weapon' && bone.rect)!
  const grip = bones[sword.parent]!
  expect(grip.pivot).toEqual(sword.pivot)
  expect(grip).toMatchObject({ role: 'weapon', side: 0 })
  expect(grip.rect).toBeUndefined()
  expect(bones[grip.parent]).toMatchObject({ role: 'forearm', side: 0 })
})

it('lets the shared idle breathing drive all eight Knight facings', () => {
  for (const clip of clips) {
    expect(clip.bones.filter(bone => bone.angles?.idle), 'octant ' + clip.direction).toEqual([])
  }
})

it('gives both NE thighs their own recovery motion after impact', () => {
  const thighs = clips[7]!.bones.filter(bone => bone.role === 'thigh')
  for (const thigh of thighs) {
    const hurt = thigh.angles?.hurt?.map(([, angle]) => angle) ?? [0]
    expect(Math.max(...hurt) - Math.min(...hurt), thigh.name).toBeGreaterThan(.08)
    expect(hurt.at(-1)).toBe(0)
  }
})

type Point = readonly [number, number]
type Matrix = readonly [Point, Point, Point]
const move = ([[a, b], [c, d], [e, f]]: Matrix, [x, y]: Point): Point =>
  [a * x + c * y + e, b * x + d * y + f]

function recordPartTransforms() {
  let matrix: Matrix = [[1, 0], [0, 1], [0, 0]]
  const stack: Matrix[] = []
  const { ctx } = createFakeCtx()
  const parts = new Map<string, Matrix>()
  ctx.save = () => { stack.push(matrix) }
  ctx.restore = () => { matrix = stack.pop()! }
  ctx.translate = (x, y) => { matrix = [matrix[0], matrix[1], move(matrix, [x, y])] }
  ctx.rotate = angle => {
    const [a, b] = matrix
    const c = Math.cos(angle), s = Math.sin(angle)
    matrix = [[a[0] * c + b[0] * s, a[1] * c + b[1] * s],
      [b[0] * c - a[0] * s, b[1] * c - a[1] * s], matrix[2]]
  }
  ctx.scale = (x, y) => {
    matrix = [[matrix[0][0] * x, matrix[0][1] * x], [matrix[1][0] * y, matrix[1][1] * y], matrix[2]]
  }
  ctx.drawImage = (_image, ...args: number[]) => { parts.set(args.slice(0, 4).join(','), matrix) }
  return { ctx, parts }
}

it.each([0, 4])('keeps both painted boots planted during stance in Knight octant %i', direction => {
  const clip = clips[direction]!
  const sign = direction === 0 ? 1 : -1
  const image = { complete: true, naturalWidth: clip.atlas[0], naturalHeight: clip.atlas[1] } as HTMLImageElement
  const rig = createHeroSkeleton([clip], true, () => image, { directionalReviewRun: createDirectionalReviewRun })
  const { ctx, parts } = recordPartTransforms()
  for (const sole of clip.bones.filter(bone => bone.role === 'foot' && !bone.rect)) {
    const boot = clip.bones[sole.parent]!
    const shin = clip.bones[boot.parent]!
    const thigh = clip.bones[shin.parent]!
    const root = clip.bones[thigh.parent]!
    const arm = clip.bones.find(bone => bone.role === 'weapon-arm' && bone.side === sole.side)!
    const foot: Point = [sole.pivot[0] - boot.pivot[0], sole.pivot[1] - boot.pivot[1]]
    const world: Point[] = []
    const bends: number[] = []
    const armSwing: number[] = []
    for (let frame = 0; frame < 100; frame++) {
      const cycle = frame / 100
      const phase = (cycle + .5 * (sole.side ?? 0)) % 1
      expect(rig.draw(ctx, 'knight', { direction, pose: 'run', frame: 0, count: 6,
        phase, special: false, actionStage: 'none', reducedMotion: false }, frame / 60)).toBe(true)
      const [x, y] = move(parts.get(boot.rect!.join(','))!, foot)
      if (cycle <= .26) world.push([x + sign * cycle * Math.PI * 36, y])
      const [hipX, hipY] = parts.get(thigh.rect!.join(','))![2]
      const [kneeX, kneeY] = parts.get(shin.rect!.join(','))![2]
      const [ankleX, ankleY] = parts.get(boot.rect!.join(','))![2]
      const upper = Math.atan2(kneeY - hipY, kneeX - hipX)
      const lower = Math.atan2(ankleY - kneeY, ankleX - kneeX)
      bends.push(sign * (lower - upper))
      const [ax, ay] = parts.get(arm.rect!.join(','))![0]
      const [rx, ry] = parts.get(root.rect!.join(','))![0]
      armSwing.push(sign * (Math.atan2(ay, ax) - Math.atan2(ry, rx)))
    }
    const [plantedX, plantedY] = world[0]!
    const drift = Math.max(...world.map(([x, y]) => Math.hypot(x - plantedX, y - plantedY)))
    expect(drift, sole.name).toBeLessThan(1)
    expect(Math.min(...bends), sole.name).toBeGreaterThan(0)
    expect(Math.max(...bends) - Math.min(...bends), sole.name).toBeGreaterThan(.35)
    // The hand trails at same-side heel strike and drives ahead at toe-off.
    expect(armSwing[0]! - armSwing[27]!, sole.name).toBeGreaterThan(.1)
  }
})
