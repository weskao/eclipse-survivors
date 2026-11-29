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

## Chromium pixel verification — minimap experiment rejected

Chromium 144.0.7559.96, headless Linux, software rendering; exact optimized helper compared against the original marker loop on real Canvas 2D with seeded fixtures. This is an isolated renderer probe, not a full game or physical device benchmark.

| Fixture / DPR | Baseline fills | Batched fills | Changed RGBA channels | Max channel delta |
|---|---:|---:|---:|---:|
| 12 disjoint / 1 | 12 | 1 | 168 | 5 |
| overlap + boss / 1 | 5 | 4 | 12 | 5 |
| 130 seeded / 1 | 62 | 8 | 1,354 | 44 |
| 500 seeded / 1 | 234 | 30 | 4,635 | 44 |
| 500 seeded / 3 | 234 | 30 | 14,276 | 56 |

The experiment changes antialiasing edge pixels even on disjoint paths. It is rejected despite reducing fill calls; `minimap.ts` restored to baseline blob `1db34ac73e2ce6b460f62d03e27ac2e71c0230c1`. Removed experiment module and its test from the active suite. Four retained tint/particle cache unit tests remain. Do not advertise a shipped minimap draw-call or GPU improvement.

Existing ES3 automated QA and ES4 ecosystem verification now include the optimization branch, ensuring its pushes trigger full verification, long-run simulation and browser QA. CI results remain pending until verified.

## Accepted menu shade cache

RED: 2 failures on extracted original shade logic (120 gradient allocations rather than 1; repeated viewport created an unnecessary gradient). GREEN: 2 passed; 120 original fillRect calls retained and one gradient allocated, correct geometry/stops, context isolation, resize and DPR invalidation.

Retained focused command:
```sh
node --experimental-strip-types --test scripts/performance-tint-cache.test.mjs scripts/performance-particle-cache.test.mjs scripts/performance-menu-shade.test.mjs
```
Observed: 6 passed, 0 failed. Remote source/test blobs matched the locally executed files.

Real Chromium 144 isolated Canvas shade pixel comparison: eight cases (800x600 @ 1, repeated; 390x844 @ 1.5, repeated; 844x390 @ 2, repeated; DPR change to 1; return to 800x600 @ 1). All cases had zero changed RGBA channels against original shade. This confirms isolated shade parity, not full-app visual parity or measured FPS.

## Comparative CI
ES3 automated QA is configured to use a separate worktree at the fixed ES4 base SHA, same runner and current browser benchmark driver, producing `artifacts/es4-performance-baseline/` separately from optimized reports. The baseline step executes after successful optimized browser diagnostics. ES4 ecosystem CI runs the full test/typecheck/build/release-check and Hall browser checks. These workflows are configured, not yet verified green. No device thermal, GPU draw-call, startup or whole-app performance figures have been obtained.
