import { describe, expect, it } from 'vitest'
import { summarizePixiComparison, type PixiSceneSnapshot } from './pixi-scene-sample'

const starting: PixiSceneSnapshot = { backingSize: [780, 1688], biome: 0, scenePasses: 30, sceneFallbacks: 22 }

describe('Pixi scene timing evidence', () => {
  it('subtracts earlier rendering and reports actual backing dimensions', () => {
    expect(summarizePixiComparison(true, starting, { ...starting, scenePasses: 1250, sceneFallbacks: 25 })).toEqual({
      requested: true, backingSize: [780, 1688], biome: 0, pixiPasses: 1220, canvasFallbacks: 3,
    })
  })

  it('keeps requested mode distinct from an actual paint or fallback', () => {
    expect(summarizePixiComparison(true, starting, starting)).toMatchObject({ requested: true, pixiPasses: 0, canvasFallbacks: 0 })
    expect(summarizePixiComparison(true, starting, { ...starting, sceneFallbacks: 34 })).toMatchObject({
      requested: true, pixiPasses: 0, canvasFallbacks: 12,
    })
    expect(summarizePixiComparison(false, starting, starting)).toMatchObject({ requested: false, pixiPasses: 0, canvasFallbacks: 0 })
  })

  it('does not label changed scenes, surfaces or reset counters as comparable', () => {
    expect(summarizePixiComparison(true, undefined, starting)).toBeNull()
    expect(summarizePixiComparison(true, starting, { ...starting, backingSize: [585, 1266] })).toBeNull()
    expect(summarizePixiComparison(true, starting, { ...starting, biome: 1 })).toBeNull()
    expect(summarizePixiComparison(true, starting, { ...starting, scenePasses: 0 })).toBeNull()
  })
})
