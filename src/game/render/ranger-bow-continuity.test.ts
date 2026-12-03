import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { HeroRigClip } from './hero-skeleton'

const facings = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'] as const
const actions = ['windup', 'hold', 'attack', 'special'] as const
const signByFacing = { e: -1, se: -1, s: -1, sw: 1, w: -1, nw: -1, n: -1, ne: 1 } as const

type AuthoredRangerClip = Omit<HeroRigClip, 'bones'> & { readonly bones: readonly (HeroRigClip['bones'][number] & { readonly name: string })[] }

function rangerFacing(facing: typeof facings[number]): AuthoredRangerClip {
  const file = join('docs/art-review/es4-hero-rig/ranger', facing === 'e' ? '' : facing, 'manifest.json')
  return JSON.parse(readFileSync(file, 'utf8')) as AuthoredRangerClip
}

describe('Ranger bow draw and recovery authoring', () => {
  it.each(facings)('%s preserves equipped bow attachments and plant markers', (facing) => {
    const { bones } = rangerFacing(facing)
    const bowIndex = bones.findIndex(b => b.bowstring)
    const bow = bones[bowIndex]!
    const grip = bones[bow.parent]!
    const fingers = bones[bow.bowstring!.drawHand]!
    expect(bow.pivot).toEqual(grip.pivot)
    expect(bones[grip.parent]!.role).toBe('forearm')
    expect(bones[fingers.parent]!.name).toMatch(/^r-fore(?:arm)?$/)
    expect(bones.find(b => b.launchSocket)?.parent).toBe(bowIndex)
    expect(bones.filter(b => b.role === 'foot' && !b.rect)).toHaveLength(2)
  })

  it.each(facings)('%s joins a single draw-elbow branch to release and to the lowered guard', (facing) => {
    const { bones } = rangerFacing(facing)
    const elbow = bones.find(b => /^r-fore(?:arm)?$/.test(b.name))!
    for (const bone of [elbow, bones[elbow.parent]!]) {
      const track = bone.angles!
      const rest = track.idle?.[0]?.[1] ?? 0
      expect(track.windup?.[0]?.[1]).toBe(rest)
      expect(track.windup?.at(-1)?.[1]).toBe(track.hold?.[0]?.[1])
      expect(track.hold?.at(-1)?.[1]).toBe(track.attack?.[0]?.[1])
      expect(track.attack?.at(-1)?.[1]).toBe(rest)
      expect(track.special?.[0]?.[1]).toBe(rest)
      expect(track.special?.at(-1)?.[1]).toBe(rest)
      for (const pose of actions) {
        const values = track[pose]!
        expect(values.length).toBeGreaterThanOrEqual(3)
        for (let i = 0; i < values.length; i++) {
          const [at, radians] = values[i]!
          if (bone === elbow) expect(radians * signByFacing[facing]).toBeGreaterThanOrEqual(0)
          if (i === 0) continue
          const [previousAt, previousRadians] = values[i - 1]!
          // Adjacent keys must not recreate the old west volley elbow reversal.
          expect(Math.abs(radians - previousRadians)).toBeLessThan(.70)
          expect(Math.abs(radians - previousRadians) / (at - previousAt)).toBeLessThan(10)
        }
      }
    }
  })
})
