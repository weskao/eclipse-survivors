import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { HeroRigClip } from './hero-skeleton'

const directions = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const
const clips = (['wizard', 'spirit-summoner'] as const).flatMap(hero => directions.map((facing, direction) => ({
  hero, facing, direction,
  folder: (hero === 'wizard' ? facing === 'e' : facing === 's') ? '' : facing,
})))
type Transform = readonly [x: number, y: number, rotation: number]

function runAngle(bone: HeroRigClip['bones'][number], phase: number): number {
  const keys = bone.angles?.run
  if (!keys) return 0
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
    const angle = runAngle(bone, phase)
    const [x, y] = bone.pivot
    if (bone.parent < 0) return world[index] = [x, y, angle]
    const [px, py, pr] = at(bone.parent)
    const [ax, ay] = clip.bones[bone.parent]!.pivot
    const [dx, dy] = [x - ax, y - ay]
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
  const [a, b] = boots
  const scale = clip.display[1] / clip.reference[1]
  const support = new Set<number>()
  let aLift = 0
  let bLift = 0
  let bobs = [Infinity, -Infinity]
  const head = clip.bones.findIndex(bone => bone.role === 'head')
  for (let step = 0; step < 48; step++) {
    const frame = runProjection(clip, step / 48)
    const offsets = boots.map(index => (frame[index]![1] - clip.bones[index]!.pivot[1]) * scale)
    const rise = Math.max(...offsets)
    support.add(offsets[0]! > offsets[1]! ? a! : b!)
    aLift = Math.max(aLift, rise - offsets[0]!)
    bLift = Math.max(bLift, rise - offsets[1]!)
    const screenY = frame[head]![1] * scale - rise
    bobs = [Math.min(bobs[0]!, screenY), Math.max(bobs[1]!, screenY)]
  }
  expect(support.size).toBe(2)
  expect(aLift).toBeGreaterThan(3)
  expect(bLift).toBeGreaterThan(3)
  expect(bobs[1]! - bobs[0]!).toBeLessThan(6)
  expect(runProjection(clip, 1)).toEqual(runProjection(clip, 0))
})
