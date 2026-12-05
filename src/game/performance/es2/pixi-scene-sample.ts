export interface PixiSceneSnapshot {
  backingSize: [number, number]
  biome: number
  scenePasses: number
  sceneFallbacks: number
}

// A receipt of paint ownership during the rAF window, not a GPU timer.
export function summarizePixiComparison(requested: boolean, start?: PixiSceneSnapshot, end?: PixiSceneSnapshot) {
  if (!start || !end || start.biome !== end.biome ||
    start.backingSize.some((size, axis) => size <= 0 || size !== end.backingSize[axis]) ||
    end.scenePasses < start.scenePasses || end.sceneFallbacks < start.sceneFallbacks) return null
  return {
    requested, backingSize: start.backingSize, biome: start.biome,
    pixiPasses: end.scenePasses - start.scenePasses,
    canvasFallbacks: end.sceneFallbacks - start.sceneFallbacks,
  }
}
