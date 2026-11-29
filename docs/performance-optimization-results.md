# Performance evidence log

Baseline SHA: 4d406a63ebc159c5e24d0579fd39e079e29022d6.

## Initial inspection
- Canvas 2D main renderer, Pixi VFX bridge; existing depth-order reuse and culling, bounded tint and glow caches, particle sprite cache, weather gradient cache.
- Existing `tests/es2/performance/browser-harness.ts` and `src/game/performance/es2/metrics.ts` provide browser scenarios and percentile summaries.
- `make verify` is the project verification gate.
- Runtime baseline and device thermal measurements: not yet obtained. No FPS, draw-call or memory improvement is claimed.

## Evidence format
For each task: SHA; workload and environment; baseline and optimized values; RED and GREEN test output; full-suite and CI results; visual/gameplay parity; limitations. Keep unfinished tasks unchecked in performance-optimization.md.

## Focused regression evidence (2026-11-29)

Implementation HEAD before documentation: `1dfc14c9ede99062163aae8d6380b93e6a60d288`.

| Task | RED | GREEN | Bound/operation result |
|---|---|---|---|
| Mob tint | 1 failed, 1 passed (hot raster evicted) | 2 passed | 8 variants/source; hot raster reused after ninth distinct variant |
| Particle sprites | 1 failed, 1 passed (cache collapsed from 64 to 1) | 2 passed | 64 entries retained; evict one cold entry rather than clearing all |
| Minimap enemy markers | 2 failed (12 fills instead of 1; separate paths) | 2 passed | 12 disjoint markers: 12 to 1 Canvas fill calls; preserve color, marker geometry, culling and flush before overlap |

Focused command (Node 22.16.0 isolated environment; stripped TypeScript):
```sh
node --experimental-strip-types --test scripts/performance-tint-cache.test.mjs scripts/performance-particle-cache.test.mjs scripts/performance-minimap.test.mjs
```
Result: 6 passed, 0 failed. Tint baseline blob matched GitHub exactly. Particle/minimap RED used extracted original functions; GREEN module/test blobs matched uploaded GitHub files. All three tests are wired into `pnpm test` on the project's Node 24 toolchain. Fake Canvas operation counts are not GPU draw calls, FPS or measured device speedups.

Limitations: direct git clone is blocked by DNS in the execution environment; full dependencies, browser, complete typecheck/build and device tests were not available locally. Existing integration imports are updated but require CI verification. Real-world cache hit rate, CPU overhead, browser pixel parity, thermal benefit and full-app baseline remain unverified. Do not mark the release gate complete.
