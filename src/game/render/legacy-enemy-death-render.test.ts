import { describe, expect, it, vi } from 'vitest'
import { createState } from '../state'
import type { Mob } from '../types'
import { drawCharacter } from './characters'
import { createEnemyRigReview } from './enemy-skeleton-review'
import { createFakeCtx, fakeArtwork } from './fakes'

const legacyKinds = ['slime', 'bat', 'goblin', 'golem', 'warlock'] as const
type LegacyKind = (typeof legacyKinds)[number]

function deathAtlas(complete = true, naturalHeight = 872): HTMLImageElement {
  return { complete, naturalWidth: 872, naturalHeight } as HTMLImageElement
}

function render(kind: LegacyKind, atlas: HTMLImageElement | undefined, options: {
  reducedMotion?: boolean
  reduceFlashing?: boolean
  hp?: number
  deathVisual?: number
  useRig?: boolean
} = {}) {
  const state = createState()
  state.W = 800
  state.H = 600
  const actor: Mob = {
    type: kind, x: 320, y: 260, hp: options.hp ?? 0, max: 10,
    r: 20, speed: 50, dmg: 1, phase: 0, hit: 0, slow: 0, stagger: 0, kx: 0, ky: 0,
    deathVisual: options.deathVisual ?? .04, deathVisualTotal: .28,
  }
  const art = fakeArtwork(true)
  const source = art[kind === 'warlock' ? 'wizard' : kind]
  Object.defineProperty(source, 'naturalHeight', { value: 1 })
  const canvas = createFakeCtx()
  Object.assign(canvas.ctx, { transform: vi.fn() })
  const drawImage = vi.spyOn(canvas.ctx, 'drawImage')
  const rig = createEnemyRigReview()
  drawCharacter(canvas.ctx, state, art, {}, actor, 0, 0, options.reducedMotion, undefined,
    undefined, undefined, undefined, undefined, false, options.reduceFlashing,
    atlas, undefined, undefined, options.useRig === false ? undefined : rig)
  const callCount = (name: string) => canvas.calls.filter(call => call === name).length
  expect(callCount('save')).toBe(callCount('restore'))
  return { drawImage, drawn: canvas.drawn, painted: rig.painted, source }
}

describe('authored legacy enemy deaths with the unified DEV rig', () => {
  it.each(legacyKinds)('paints only the decoded %s death cell, never a second body', kind => {
    const atlas = deathAtlas()
    const { drawImage, drawn, painted } = render(kind, atlas, { reduceFlashing: true })
    expect(drawn).toEqual([atlas])
    expect(drawImage).toHaveBeenCalledWith(atlas, 444, 444, 420, 420,
      expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number))
    expect(painted[kind]).toBeUndefined()
  })

  it.each([undefined, deathAtlas(false), deathAtlas(true, 871)])(
    'uses the same goblin rig once if authored art is unavailable (%j)', atlas => {
      const { drawn, painted, source } = render('goblin', atlas)
      expect(painted.goblin).toBe(1)
      expect(drawn.length).toBeGreaterThan(0)
      expect(drawn.every(image => image === source)).toBe(true)
    },
  )

  it('does not play death artwork or the rig in Reduced Motion', () => {
    const { drawn, painted, source } = render('goblin', deathAtlas(), { reducedMotion: true })
    expect(drawn).toEqual([source])
    expect(painted.goblin).toBeUndefined()
  })

  it('keeps living actors in the rig and leaves the no-rig death path intact', () => {
    const atlas = deathAtlas()
    const living = render('goblin', atlas, { hp: 4 })
    expect(living.painted.goblin).toBe(1)
    expect(living.drawn).not.toContain(atlas)
    expect(render('goblin', atlas, { useRig: false }).drawn).toEqual([atlas])
  })
})
