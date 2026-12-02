import { describe, expect, it, vi } from 'vitest'
import { createFakeCtx } from '../../render/fakes'
import { createState } from '../../state'
import { drawEclipseWorld } from './eclipse-render'

function scene(width: number, height: number, x: number, y: number, released = false) {
  const state = createState()
  state.W = width
  state.H = height
  state.time = 8.5
  state.eclipseWorld = {
    cycle: 2, nextAt: 18,
    hazard: {
      kind: 'invasion', start: 8, releaseAt: 9.8, clearAt: 10.25, released,
      points: [{ x, y, kind: 'shadow-assassin' }],
    },
  }
  const { ctx, calls } = createFakeCtx()
  return { state, ctx, calls, move: vi.spyOn(ctx, 'moveTo'), text: vi.spyOn(ctx, 'fillText') }
}

describe('Chapter IV invasion warnings in the Battle Scene', () => {
  it.each([
    [320, 640, 480, 320, 'right'],
    [640, 320, 320, -160, 'up'],
    [375, 812, -160, 406, 'left'],
    [812, 375, 406, 535, 'down'],
  ] as const)('keeps a static offscreen tell inside %i×%i when (%i,%i) lies %s', (w, h, x, y, direction) => {
    const s = scene(w, h, x, y)
    drawEclipseWorld(s.ctx, s.state, 0, 0, true)
    expect(s.move).toHaveBeenCalledTimes(1)
    const [tipX, tipY] = s.move.mock.calls[0]!
    expect(tipX).toBeGreaterThan(0)
    expect(tipX).toBeLessThan(w)
    expect(tipY).toBeGreaterThan(50)
    expect(tipY).toBeLessThan(h - 70)
    if (direction === 'right') expect(tipX).toBeGreaterThan(w / 2)
    if (direction === 'left') expect(tipX).toBeLessThan(w / 2)
    if (direction === 'up') expect(tipY).toBeLessThan(h / 2)
    if (direction === 'down') expect(tipY).toBeGreaterThan(h / 2)
    expect(s.text).toHaveBeenCalledTimes(1)
    expect(s.calls.filter(name => name === 'arc')).toHaveLength(0)
    expect(s.calls.filter(name => name === 'save')).toHaveLength(1)
    expect(s.calls.at(-1)).toBe('restore')
  })

  it('keeps the same in-world marker and never adds a duplicate direction indicator', () => {
    const s = scene(400, 640, 205, 280)
    drawEclipseWorld(s.ctx, s.state, 0, 0, true)
    expect(s.calls.filter(name => name === 'arc')).toHaveLength(1)
    expect(s.text).toHaveBeenCalledTimes(1)
    expect(s.move).not.toHaveBeenCalled()
  })

  it('groups multiple offscreen points under one label and respects the camera offset', () => {
    const s = scene(320, 640, 580, 320)
    const hazard = s.state.eclipseWorld!.hazard!
    if (hazard.kind !== 'invasion') throw Error('expected invasion')
    hazard.points.push({ x: -300, y: 320, kind: 'frost-wraith' })
    drawEclipseWorld(s.ctx, s.state, -100, 0, false)
    expect(s.move).toHaveBeenCalledTimes(2)
    expect(s.move.mock.calls.map(([x]) => x < 160)).toEqual([false, true])
    expect(s.text).toHaveBeenCalledTimes(1)
  })

  it('does not retain an offscreen indicator after release', () => {
    const s = scene(320, 640, 480, 320, true)
    drawEclipseWorld(s.ctx, s.state, 0, 0, true)
    expect(s.move).not.toHaveBeenCalled()
    expect(s.text).not.toHaveBeenCalled()
  })
})
