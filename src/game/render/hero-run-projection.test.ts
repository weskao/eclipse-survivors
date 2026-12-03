import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { HeroRigClip } from './hero-skeleton'
import { createDirectionalReviewRun, sampleReviewStep, reviewRunAccent, reviewRunArmDepth, reviewRunClothDepth, type ReviewStep } from './hero-run-projection'

const hero = 'ranger' as const
const cases = [[1, Math.SQRT1_2, Math.SQRT1_2], [2, 0, 1], [3, -Math.SQRT1_2, Math.SQRT1_2],
  [5, -Math.SQRT1_2, -Math.SQRT1_2], [6, 0, -1], [7, Math.SQRT1_2, -Math.SQRT1_2]] as const
function step(direction: number, phase: number, side = 0) {
  const out = {} as ReviewStep
  sampleReviewStep(out, hero, direction, phase, side)
  return out
}
describe('projected review run', () => {
  it.each(cases)('keeps boot contact world-locked in octant %s', (dir, dx, dy) => {
    const a = step(dir, .03)
    const b = step(dir, .26)
    const moved = .23 * Math.PI * 36
    expect(a.planted && b.planted).toBe(true)
    expect(b.x - a.x + dx * moved).toBeCloseTo(0)
    expect(b.y - a.y + dy * moved).toBeCloseTo(0)
    expect(step(dir, .26, 1).planted).toBe(false)
    expect(step(dir, .56, 1).planted).toBe(true)
  })
  it.each(cases)('keeps both feet continuous at toe-off and wrap in octant %s', (dir) => {
    for (const phase of [.27, 1]) {
      const a = step(dir, phase - .00001), b = step(dir, phase + .00001)
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(.01)
      expect(Math.abs(a.pitch - b.pitch)).toBeLessThan(.01)
    }
  })
  it('counter-swings the free arm more than the bow arm and moves cloth without driving the grip', () => {
    const s = 'weapon-arm'
    expect(Math.abs(reviewRunAccent(hero, 1, .2, s, 0, true))).toBeLessThan(Math.abs(reviewRunAccent(hero, 1, .2, s, 0, false)))
    expect(reviewRunAccent(hero, 1, .2, s, 0, false)).toBeCloseTo(-reviewRunAccent(hero, 1, .2, s, 1, false))
    expect(reviewRunAccent(hero, 1, .2, 'weapon', 0, true)).toBe(0)
    expect(reviewRunArmDepth(6, .2, 0, false)).not.toEqual(reviewRunArmDepth(6, .2, 1, false))
    expect(reviewRunArmDepth(6, .2, 0, true)).toBeGreaterThan(reviewRunArmDepth(6, .2, 0, false))
    expect(reviewRunAccent(hero, 6, .2, s, 0, false)).toBeCloseTo(-reviewRunAccent(hero, 6, .2, s, 1, false))
    expect(reviewRunClothDepth(6, 0)).not.toEqual(reviewRunClothDepth(6, .2))
    expect(reviewRunClothDepth(6, 0)).toBeCloseTo(reviewRunClothDepth(6, 1))
  })
})


const shelf = 'docs/art-review/es4-hero-rig'
const heroes = ['shadowblade', 'ranger', 'knight', 'crimson-paladin', 'wizard', 'spirit-summoner'] as const
type Slot = HeroRigClip['bones'][number] & { name: string }
type Clip = Omit<HeroRigClip, 'bones'> & { bones: readonly Slot[] }
const clips = heroes.flatMap(id => {
  const directory = join(shelf, id)
  return ['manifest.json', ...readdirSync(directory, { withFileTypes: true }).filter(e => e.isDirectory())
    .filter(e => /^[ns][ew]?$/.test(e.name) || e.name === 'w' || e.name === 'e')
    .map(e => join(e.name, 'manifest.json'))].map(file => ({
      heroId: id,
      clip: JSON.parse(readFileSync(join(directory, file), 'utf8')) as Clip,
    }))
})
describe('the six authored models', () => {
  it('opts in every requested facing without changing either side profile', () => {
    expect(clips).toHaveLength(48)
    for (const { heroId, clip } of clips) {
      const isSide = clip.direction === 0 || clip.direction === 4
      expect(!!createDirectionalReviewRun(clip), heroId + ':' + clip.direction).toBe(!isSide)
    }
  })
  it('keeps the planted soles and flexed joints together across the full authored roster', () => {
    for (const { heroId, clip } of clips) {
      const solver = createDirectionalReviewRun(clip)
      if (!solver) continue
      const sx = clip.display[0] / clip.reference[0], sy = clip.display[1] / clip.reference[1]
      const soles = clip.bones.flatMap((b, i) => b.role !== 'foot' || b.rect || b.supportPoses ? [] : [i])
      expect(soles).toHaveLength(2)
      for (let frame = 0; frame < 40; frame++) {
        const phase = frame / 40
        const [x, y] = solver.body(phase)
        const world = clip.bones.map(b => ({ x: b.pivot[0] + x, y: b.pivot[1] + y, rotation: 0, depthScale: 1 }))
        solver.feet(world, new Float64Array(world.length), phase, 1)
        for (const i of soles) {
          const b = clip.bones[i]!, parent = clip.bones[b.parent]!
          const side = (parent.role === 'foot' ? clip.bones[parent.parent]!.side : parent.side) ?? 0
          const ideal = {} as ReviewStep
          sampleReviewStep(ideal, clip.hero, clip.direction, phase, side)
          const got = world[i]!
          const error = Math.hypot((got.x - b.pivot[0]) * sx - ideal.x, (got.y - b.pivot[1]) * sy - ideal.y)
          expect(error, `${heroId} ${clip.direction} ${b.name} p=${phase}`).toBeLessThan(ideal.planted ? 1.5 : 4.5)
        }
        expect(world.every(b => b.depthScale >= .60 && b.depthScale <= 1.22 && Number.isFinite(b.rotation))).toBe(true)
      }
    }
  })
})
