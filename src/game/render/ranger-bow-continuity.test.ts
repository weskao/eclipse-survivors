import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createHeroSkeleton, type HeroRigClip } from './hero-skeleton'
import { createFakeCtx } from './fakes'
import type { HeroAnimation } from './animation'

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

describe('Ranger eight-facing scale and foot origin', () => {
  it('keeps the hood-to-sole stature and physical support plane aligned', () => {
    const contacts: number[] = []
    const heights: number[] = []
    for (const facing of facings) {
      const { bones, display, reference, anchor } = rangerFacing(facing)
      expect(display).toEqual([111, 144])
      const sx = display[0] / reference[0]
      const sy = display[1] / reference[1]
      const soles = bones.filter(b => b.role === 'foot' && !b.rect)
      const head = bones.find(b => b.role === 'head')!
      const torso = bones.find(b => b.role === 'torso')!
      const ground = Math.max(...soles.map(b => b.pivot[1]))
      heights.push((ground - head.origin![1]) * sy)
      contacts.push(4 + (ground - anchor[1]) * sy)

      const middleBoot = soles.reduce((sum, b) => sum + b.pivot[0], 0) / soles.length
      const core = .50 * torso.pivot[0] + .25 * head.pivot[0] + .25 * middleBoot
      // The aim socket and draping cape are not scale or centering landmarks.
      expect(Math.abs((core - anchor[0]) * sx)).toBeLessThan(2)
    }
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(2)
    expect(Math.max(...contacts) - Math.min(...contacts)).toBeLessThan(.1)
    expect(contacts.every(height => height > 3.35 && height < 3.65)).toBe(true)
  })
})

describe('Ranger original-gait timing and prepared travel', () => {
  it.each(facings)('%s alternates swing feet while keeping the equipped bow and support', (facing) => {
    const clip = rangerFacing(facing)
    const { bones } = clip
    const painted = bones.filter(b => b.rect)
    const side = (which: 'l' | 'r') => {
      const shin = bones.findIndex(b => b.name === which + '-shin')
      const thigh = bones[shin]!.parent
      const marker = bones.find(b => b.parent === shin && b.role === 'foot' && !b.rect)!
      return { marker, upper: painted.indexOf(bones[thigh]!), lower: painted.indexOf(bones[shin]!) }
    }
    const legs = [side('l'), side('r')]
    const bow = painted.findIndex(b => b.bowstring)
    const sy = clip.display[1] / clip.reference[1]
    const newImage = () => {
      const image = new Image()
      Object.defineProperties(image, {
        complete: { value: true }, naturalWidth: { value: clip.atlas[0] }, naturalHeight: { value: clip.atlas[1] },
      })
      return image
    }
    const paintAt = (phase: number, actionStage: HeroAnimation['actionStage'] = 'none') => {
      const rig = createHeroSkeleton([{ ...clip, url: 'ranger-rig' }], true, newImage)
      const { ctx } = createFakeCtx()
      const rotations = vi.spyOn(ctx, 'rotate')
      const translations = vi.spyOn(ctx, 'translate')
      const anim: HeroAnimation = {
        pose: 'run', frame: Math.floor(phase * 10), count: 10, phase,
        direction: clip.direction, reducedMotion: false, actionStage, actionPhase: .67,
      }
      expect(rig.draw(ctx, 'ranger', anim, 0)).toBe(true)
      const turns = rotations.mock.calls.map(([r]) => r)
      const worldTop = translations.mock.calls[0]![1]
      const offsets = legs.map(({ marker, lower }) => {
        const [dx, dy] = marker.pivot.map((v, i) => v - painted[lower]!.pivot[i]!) as [number, number]
        const rot = turns[lower]!
        const top = translations.mock.calls[lower + 1]![1]
        const paintedY = worldTop + (top + Math.sin(rot) * dx + Math.cos(rot) * dy) * sy
        return paintedY - (4 + (marker.pivot[1] - clip.anchor[1]) * sy)
      })
      return {
        knee: legs.map(({ upper, lower }) => turns[lower]! - turns[upper]!),
        bow: turns[bow]!,
        offsets,
      }
    }
    const passing = [.25, .75].map(p => paintAt(p))
    expect(Math.abs(passing[0]!.knee[1]!)).toBeGreaterThan(Math.abs(passing[0]!.knee[0]!) * 2)
    expect(Math.abs(passing[1]!.knee[0]!)).toBeGreaterThan(Math.abs(passing[1]!.knee[1]!) * 2)
    for (const [i, { knee, offsets, bow: pitch }] of passing.entries()) {
      const phase = [.25, .75][i]!
      const hold = paintAt(phase, 'hold')
      for (const [j, value] of knee.entries()) expect(hold.knee[j]).toBeCloseTo(value)
      // Prep moves the upper body independently but still uses the same planted foot plane.
      expect(hold.bow).not.toBeCloseTo(pitch)
      expect(Math.max(...offsets)).toBeCloseTo(0)
      expect(Math.max(...hold.offsets)).toBeCloseTo(0)
      expect(Math.min(...offsets)).toBeLessThan(-2)
    }
    const pitch = [0, .25, .5, .75, 1].map(p => paintAt(p).bow)
    expect(Math.max(...pitch) - Math.min(...pitch)).toBeLessThan(.13)
    expect(paintAt(0)).toEqual(paintAt(1))
  })
})

describe('Ranger weapon is visibly carried, then raised for the shot', () => {
  it.each(facings)('%s cants its one held bow during travel and aims it through the volley', (facing) => {
    const clip = rangerFacing(facing)
    const painted = clip.bones.filter(b => b.rect)
    const bowPaint = painted.findIndex(b => b.bowstring)
    const { upper, lower } = painted[bowPaint]!.bowstring!
    const [dx, dy] = [upper[0] - lower[0], upper[1] - lower[1]]
    const sx = clip.display[0] / clip.reference[0], sy = clip.display[1] / clip.reference[1]
    const paintAt = (pose: HeroAnimation['pose'], phase: number, special = false, hold = false) => {
      const image = new Image()
      Object.defineProperties(image, {
        complete: { value: true }, naturalWidth: { value: clip.atlas[0] }, naturalHeight: { value: clip.atlas[1] },
      })
      const rig = createHeroSkeleton([{ ...clip, url: 'ranger-rig' }], true, () => image)
      const { ctx } = createFakeCtx()
      const rotate = vi.spyOn(ctx, 'rotate')
      const translate = vi.spyOn(ctx, 'translate')
      const draw = vi.spyOn(ctx, 'drawImage')
      expect(rig.draw(ctx, 'ranger', {
        pose, direction: clip.direction, frame: 0, count: 12, phase,
        actionStage: hold ? 'hold' : 'release', actionPhase: hold ? .62 : undefined,
        reducedMotion: false, special,
      }, 0)).toBe(true)
      const bow = painted[bowPaint]!
      expect(draw.mock.calls.filter(args => args.slice(1, 5).every((arg, i) => arg === bow.rect![i])))
        .toHaveLength(1)
      const radians = rotate.mock.calls[bowPaint]![0]
      const x = (dx * Math.cos(radians) - dy * Math.sin(radians)) * sx
      const y = (dx * Math.sin(radians) + dy * Math.cos(radians)) * sy
      return {
        pitch: Math.atan2(x, -y), // tip projected left/right of nock plane, relative to floor normal
        y: translate.mock.calls[0]![1] + translate.mock.calls[bowPaint + 1]![1] * sy,
      }
    }
    const mustLeanLeft = ['sw', 'w', 'nw', 'n'].includes(facing)
    for (const p of [0, .25, .50, .75, 1]) {
      const result = paintAt('run', p)
      expect(Math.abs(result.pitch)).toBeGreaterThan(.21) // >12° from world-up, even at the wrist's sway limits
      expect(Math.abs(result.pitch)).toBeLessThan(.46)
      expect(result.pitch < 0).toBe(mustLeanLeft)
    }
    const guard = paintAt('idle', 0)
    const hold = paintAt('idle', .62, false, true)
    expect(hold.y).toBeLessThan(guard.y - 15)
    const earlyVolley = paintAt('cast', .06 / .56, true)
    const lastArrow = paintAt('cast', .22 / .56, true)
    expect(earlyVolley.y).toBeLessThan(guard.y - 10)
    expect(lastArrow.y).toBeLessThan(guard.y - 16)
    expect(paintAt('cast', 1, true).y).toBeCloseTo(guard.y)
  })
})
