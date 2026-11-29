# ES4 whole-app performance optimization

Base: feature/es4-adventurer-hall-skill-ecosystem @ 4d406a63ebc159c5e24d0579fd39e079e29022d6.
Target: feature/es4-app-performance-optimization. No deployment or upstream merge.

Completion convention: mark `- [x]` only for verified work; record SHA, commands, results and remaining caveats in performance-optimization-results.md. Implementation without runtime evidence remains unchecked. Preserve all six heroes, modes, ES4 flag, saves, accessibility, audio continuity, visual layering, hitboxes and gameplay timing. Do not add dependencies or degrade default graphics to manufacture gains.

## Wave 0 — baseline
- [x] Inventory existing renderer: Canvas 2D with dedicated Pixi VFX; viewport culling before depth sorting, reused depth array, particle/tint/weather/glow caches and ES2 performance harness already exist.
- [x] Configure same-runner Chromium baseline capture using the immutable ES4 source SHA and existing benchmark script; publish separate artifacts.
- [ ] Capture and compare completed baseline/optimized runs with matching scenario, viewport, DPR, graphics settings and browser; physical-device baseline remains separate.
- [ ] Report p50/p95/p99 frame intervals, CPU draw/step time, missed frames, Canvas paint operations, Pixi draw calls (if available), heap and texture memory.
- [ ] Benchmark menu, skill tree, loading, normal combat, crowded combat, bosses and Q skills, repeated scene transitions.

## Wave 1 — Canvas 2D and draw operations
- [x] Evaluate minimap batching in isolated unit tests and real Chromium; reject experiment due to antialiasing pixel differences, restore original renderer.
- [ ] Find a pixel-preserving minimap optimization and verify actual frame cost before accepting it.
- [x] Cache the menu radial shade by Canvas context, viewport and DPR: 120 allocations to 1; six retained tests and eight Chromium shade cases passed with zero changed channels.
- [ ] Profile background tiling and evaluate cached repeat surfaces/patterns with identical camera phase and resize behavior.
- [ ] Audit offscreen culling for projectiles, damage numbers, particles, world markers and faction entities; preserve large boss/telegraph bounds.
- [ ] Audit hero rig tile draws, depth ordering, state changes, alpha, compositing and gradients; optimize only measured hot spots.
- [ ] Profile Pixi pass submissions, texture reuse, blend-mode breaks, batching, fallback and resource disposal; no duplicate Canvas/Pixi effects.

## Wave 2 — Cache and memory
- [x] Implement and unit-test bounded LRU retention for mob tint rasters (8 variants/source) and particle sprites (64 variants); preserve quantization and context fallback.
- [ ] Audit real-workload hit/miss, image readiness and source changes (including glow caches); compare CPU and allocation cost.
- [ ] Measure decode cost, sprite atlas sizes, texture memory, menu/skill-card loading and preload priorities; preserve WebP and visual fidelity.
- [ ] Audit transient allocations, particle buffers and pooling, with evidence before introducing pools.
- [ ] Verify cache invalidation and cleanup on resize, quality changes, run reset and unmount; no unbounded memory growth.

## Wave 3 — Simulation and scheduling
- [ ] Profile combat, AI, spatial queries, collisions, spawn, progression and effects; preserve deterministic results and gameplay balance.
- [ ] Audit frame scheduling, pause/visibility and resume delta, minimap/HUD cadence, high-refresh devices and background idle work.
- [ ] Profile Vue reactive updates, computed dependencies, menu transitions and ES4 skill-tree rerenders; avoid unnecessary DOM work.
- [ ] Audit audio graph, decode reuse and lifecycle without disrupting iOS continuity or mixing.

## Wave 4 — App load and UX
- [ ] Measure cold/warm startup, network requests, bundle chunks, decoded assets and first interactive screen.
- [ ] Optimize responsive layout, scroll/animation cost, reduced motion and touch handling without changing behavior.
- [ ] Audit storage and cloud subscriptions, payloads and duplicate writes; preserve account isolation and offline saves.

## Wave 5 — release gate
- [ ] Red/Green/Refactor evidence for every code optimization; focused regression tests and operation counts.
- [ ] Run pnpm test, pnpm typecheck, pnpm build and pnpm check-release (make verify).
- [ ] Run relevant browser performance and visual/interaction regression workflows on latest HEAD.
- [ ] Compare before/after results at matching settings; reject material regressions or unverified claims.
- [ ] Desktop and mobile portrait/landscape; real iPhone Safari/Chrome thermal and sustained-play checks where available.
- [x] Enable existing ES3 automated QA and ES4 ecosystem verification workflows for this branch only; no deployment.
- [ ] All relevant latest-HEAD CI workflows green; record any manual acceptance gaps. No release without approval.
