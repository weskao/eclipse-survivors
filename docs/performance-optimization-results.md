# Performance evidence log

Baseline SHA: 4d406a63ebc159c5e24d0579fd39e079e29022d6.

## Initial inspection
- Canvas 2D main renderer, Pixi VFX bridge; existing depth-order reuse and culling, bounded tint and glow caches, particle sprite cache, weather gradient cache.
- Existing `tests/es2/performance/browser-harness.ts` and `src/game/performance/es2/metrics.ts` provide browser scenarios and percentile summaries.
- `make verify` is the project verification gate.
- Runtime baseline and device thermal measurements: not yet obtained. No FPS, draw-call or memory improvement is claimed.

## Evidence format
For each task: SHA; workload and environment; baseline and optimized values; RED and GREEN test output; full-suite and CI results; visual/gameplay parity; limitations. Keep unfinished tasks unchecked in performance-optimization.md.
